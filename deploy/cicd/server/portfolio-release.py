#!/usr/bin/env python3
"""Fixed-purpose root deployment endpoint; no arbitrary shell commands or image names."""
import contextlib, datetime, fcntl, json, os, pathlib, re, shutil, signal, subprocess, sys, tempfile, time, uuid

ROOT = pathlib.Path('/opt/portfolio/Ubuntu-部署套件')
STATE = ROOT / 'release-state'
REPOS = {
    'frontend': 'swaiyun2021-svg/unseen-studio-vue',
    'platform': 'swaiyun2021-svg/portfolio-mangement-panel',
    'lusion': 'swaiyun2021-svg/lusion-vue',
}
KEYS = {'frontend': 'FRONTEND_IMAGE', 'platform': 'PLATFORM_IMAGE', 'lusion': 'LUSION_IMAGE'}

class ReleaseError(Exception): pass

def run(args, *, env=None, timeout=180, capture=False, input=None):
    result = subprocess.run(args, cwd=ROOT, env=env, input=input, text=True,
                            stdout=subprocess.PIPE if capture else None,
                            stderr=subprocess.PIPE if capture else None, timeout=timeout)
    if result.returncode:
        raise ReleaseError(f'{args[0]} failed ({result.returncode})' +
                           (': ' + result.stderr[-2000:] if capture else ''))
    return result.stdout if capture else ''

def atomic(path, content, mode=0o600):
    fd, name = tempfile.mkstemp(dir=path.parent, prefix='.' + path.name + '.')
    try:
        os.fchmod(fd, mode)
        with os.fdopen(fd, 'w') as stream:
            stream.write(content); stream.flush(); os.fsync(stream.fileno())
        os.replace(name, path)
    finally:
        with contextlib.suppress(FileNotFoundError): os.unlink(name)

def read_images():
    values = {}
    for line in (ROOT / '.env').read_text().splitlines():
        if '=' in line:
            key, value = line.split('=', 1)
            if key in KEYS.values(): values[key] = value
    if set(values) != set(KEYS.values()): raise ReleaseError('Independent image references are not initialized')
    return values

def set_image(component, image):
    key = KEYS[component]
    lines = (ROOT / '.env').read_text().splitlines()
    atomic(ROOT / '.env', '\n'.join(key + '=' + image if line.startswith(key + '=') else line for line in lines) + '\n')

def compose(component, image, args, **kwargs):
    env = {**os.environ, KEYS[component]: image}
    return run(['docker', 'compose', '--env-file', '.env', '-f', 'compose.yaml', *args], env=env, **kwargs)

def verify(component, image):
    import urllib.request
    def get(url, decode=True):
        with urllib.request.urlopen(url, timeout=25) as response:
            if response.status != 200: raise ReleaseError('HTTP health check failed')
            body = response.read()
            return body.decode() if decode else body
    if component == 'platform':
        assert json.loads(get('http://127.0.0.1:5199/health'))['ok']
        content = json.loads(get('http://127.0.0.1:5199/api/v1/public/sites/unseen-portfolio/content'))
        if not all(key in content for key in ('settings', 'projects', 'world', 'categories')):
            raise ReleaseError('Published content contract failed')
        get('http://127.0.0.1:5199/admin/')
    elif component == 'frontend':
        html = get('http://127.0.0.1:5188/')
        if '__NUXT' not in html or '<main' not in html: raise ReleaseError('Frontend SSR check failed')
        assets = set(re.findall(r'(?:src|href)="(/_nuxt/[^"<>]+)"', html))
        if not assets: raise ReleaseError('Frontend build assets missing')
        for asset in sorted(assets):
            get('http://127.0.0.1:5188' + asset, decode=False)
    elif component == 'lusion':
        html = get('http://127.0.0.1:5186/lusion/')
        if '__NUXT' not in html or 'astronaut-section' not in html: raise ReleaseError('Lusion SSR check failed')
        get('http://127.0.0.1:5186/lusion/astronaut/baked/helmet.bin', decode=False)
    else:
        raise ReleaseError('Invalid component')
    actual = json.loads(run(['docker', 'inspect', f'portfolio-{component}-1'], capture=True))[0]
    if actual['Config']['Image'] != image: raise ReleaseError('Unexpected running image')
    if actual['State']['Health']['Status'] != 'healthy': raise ReleaseError('Container is not healthy')

def start(component, image):
    compose(component, image, ['up', '-d', '--no-deps', '--no-build', '--pull', 'never', '--wait', '--wait-timeout', '180', component], timeout=210)
    verify(component, image)

def backup_database():
    folder = ROOT / 'backups' / 'ci-database'
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    path = folder / (datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + uuid.uuid4().hex[:6] + '.dump')
    with path.open('wb') as stream:
        p = subprocess.run(['docker', 'compose', 'exec', '-T', 'db', 'pg_dump', '-U', 'portfolio', '-d', 'portfolio', '-Fc', '--no-owner', '--no-acl'], cwd=ROOT, stdout=stream, timeout=120)
    if p.returncode:
        path.unlink(missing_ok=True); raise ReleaseError('Pre-deploy database backup failed')
    with path.open('rb') as stream:
        p = subprocess.run(['docker', 'compose', 'exec', '-T', 'db', 'pg_restore', '-l'], cwd=ROOT, stdin=stream, stdout=subprocess.DEVNULL, timeout=30)
    if p.returncode: raise ReleaseError('Database backup validation failed')
    print('Database backup:', path.name, flush=True)
    # Delete only old dumps made by this CI endpoint, never manual/media backups.
    for old in sorted(folder.glob('*.dump'), key=lambda p:p.stat().st_mtime, reverse=True)[14:]: old.unlink()

def prune_images(component, meta):
    history = sorted((STATE / 'history').glob(component + '-*.json'), reverse=True)
    recent = [json.loads(p.read_text()) for p in history[:5]]
    keep = {meta['image'], meta['previous_image']}
    keep.update(r['image'] for r in recent)
    candidates = {json.loads(p.read_text())['image'] for p in history[5:]}
    for image in candidates - keep:
        if image.startswith('ghcr.io/' + REPOS[component] + '@sha256:'):
            subprocess.run(['docker','image','rm',image], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)

@contextlib.contextmanager
def deployment_lock():
    with open(STATE/'deploy.lock','a') as lock:
        deadline = time.monotonic()+900
        while True:
            try: fcntl.flock(lock, fcntl.LOCK_EX|fcntl.LOCK_NB); break
            except BlockingIOError:
                if time.monotonic()>deadline: raise ReleaseError('Another deployment still holds the lock')
                time.sleep(1)
        yield

def main():
    if os.geteuid() != 0: raise ReleaseError('Must run through the configured sudo endpoint')
    if len(sys.argv) != 2 or sys.argv[1] not in REPOS: raise ReleaseError('Invalid component')
    component = sys.argv[1]
    payload = sys.stdin.buffer.read(32769)
    if len(payload)>32768: raise ReleaseError('Request too large')
    request = json.loads(payload)
    operation = request.get('operation')
    if operation not in ('deploy','rollback'): raise ReleaseError('Invalid operation')
    os.umask(0o077)
    STATE.mkdir(mode=0o700, exist_ok=True); (STATE/'history').mkdir(mode=0o700, exist_ok=True)
    with deployment_lock():
        return locked_release(component, request)

def locked_release(component, request):
    operation = request['operation']
    # Recover a process killed during activation before allowing another deployment.
    journal = STATE/'pending.json'
    if journal.exists():
        pending=json.loads(journal.read_text())
        print('Recovering interrupted deployment:',pending['component'],flush=True)
        start(pending['component'],pending['old_image'])
        set_image(pending['component'],pending['old_image'])
        atomic(STATE/(pending['component']+'.json'),json.dumps(pending['old_meta'],indent=2)+'\n')
        journal.unlink()
    images=read_images(); old_image=images[KEYS[component]]
    state_path=STATE/(component+'.json')
    old_meta=json.loads(state_path.read_text()) if state_path.exists() else {'image':old_image,'commit':'bootstrap'}
    if old_meta['image'] != old_image: raise ReleaseError('Release state differs from .env; reconcile before deploying')
    changed=False; auth_dir=None; image=None
    def interrupted(signum, frame): raise ReleaseError(f'Deployment interrupted by signal {signum}')
    signal.signal(signal.SIGTERM, interrupted); signal.signal(signal.SIGHUP, interrupted)
    try:
        if operation=='deploy':
            digest=request.get('digest',''); commit=request.get('commit','')
            if not re.fullmatch(r'sha256:[a-f0-9]{64}',digest): raise ReleaseError('Invalid image digest')
            if not re.fullmatch(r'[a-f0-9]{40}',commit): raise ReleaseError('Invalid commit')
            user=request.get('registry_user',''); token=request.pop('registry_token','')
            if not re.fullmatch(r'[A-Za-z0-9_\[\]-]{1,100}',user) or not isinstance(token,str) or not (20<=len(token)<=10000): raise ReleaseError('Registry credentials required')
            image='ghcr.io/'+REPOS[component]+'@'+digest
            auth_dir=tempfile.mkdtemp(prefix='portfolio-registry-',dir='/run')
            auth_env={**os.environ,'DOCKER_CONFIG':auth_dir}
            run(['docker','login','ghcr.io','--username',user,'--password-stdin'],env=auth_env,input=token+'\n',capture=True,timeout=60)
            del token
            print('Pulling',image,flush=True)
            run(['docker','pull','--platform','linux/amd64',image],env=auth_env,timeout=600)
            info=json.loads(run(['docker','image','inspect',image],capture=True))[0]
            labels=info['Config'].get('Labels') or {}
            if info['Architecture']!='amd64' or info['Os']!='linux' or labels.get('org.opencontainers.image.revision')!=commit:
                raise ReleaseError('Image platform or revision validation failed')
            if image==old_image:
                verify(component,image); print('Requested image is already healthy; no change needed',flush=True); return
            if component=='platform':
                backup_database()
                compose(component,image,['run','--rm','--no-deps','-T','platform','node','scripts/migrate.js'],timeout=180)
        else:
            image=old_meta.get('previous_image');commit=old_meta.get('previous_commit','bootstrap')
            if not image: raise ReleaseError('No previous release available')
            run(['docker','image','inspect',image],capture=True)
        atomic(journal,json.dumps({'component':component,'old_image':old_image,'candidate':image,'old_meta':old_meta})+'\n')
        changed=True
        start(component,image)
        set_image(component,image)
        meta={'component':component,'operation':operation,'image':image,'commit':commit,
              'previous_image':old_image,'previous_commit':old_meta.get('commit','bootstrap'),
              'time':datetime.datetime.now(datetime.timezone.utc).isoformat()}
        atomic(state_path,json.dumps(meta,indent=2)+'\n')
        history_path=STATE/'history'/(component+'-'+datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')+'.json')
        atomic(history_path,json.dumps(meta,indent=2)+'\n')
        journal.unlink();changed=False
        print('Release healthy:',json.dumps(meta),flush=True)
        try:prune_images(component,meta)
        except Exception as e:print('Old image cleanup deferred:',type(e).__name__,flush=True)
    except BaseException:
        if changed:
            print('Activation failed; restoring previous application image',flush=True)
            try:
                start(component,old_image);set_image(component,old_image)
                atomic(state_path,json.dumps(old_meta,indent=2)+'\n')
                journal.unlink(missing_ok=True)
                print('Previous application restored; any committed DB migrations remain',flush=True)
            except Exception as e:print('Recovery incomplete; pending journal retained:',str(e),flush=True)
        raise
    finally:
        if auth_dir:shutil.rmtree(auth_dir)

if __name__=='__main__':
    try: main()
    except Exception as e:
        print('Deployment failed:',str(e),file=sys.stderr);sys.exit(1)
