#!/usr/bin/env bash
# One-time root setup for adding the Lusion-Vue frontend to the existing portfolio CI.
# Usage: sudo bash install-lusion-integration.sh /path/to/staging
# Staging directory must contain:
#   portfolio-release.py, portfolio-deploy-gateway, compose.yaml, lusion_ed25519.pub
set -Eeuo pipefail
umask 077

staging=${1:?Supply staging directory with the four prepared files}
root=/opt/portfolio/Ubuntu-部署套件
ak=/home/portfolio-deploy/.ssh/authorized_keys

[ -f "$staging/portfolio-release.py" ]
[ -f "$staging/portfolio-deploy-gateway" ]
[ -f "$staging/compose.yaml" ]
[ -f "$staging/lusion_ed25519.pub" ]
id portfolio-deploy >/dev/null 2>&1 || { echo 'portfolio-deploy user is missing; run the existing bootstrap first.' >&2; exit 1; }

stamp=$(date +%Y%m%d-%H%M%S)
backup=/root/lusion-integration-backup-$stamp
mkdir -m 700 "$backup"
cp -a "$root/.env" "$root/compose.yaml" "$backup/"
cp -a /usr/local/sbin/portfolio-release /usr/local/libexec/portfolio-deploy-gateway \
  /etc/sudoers.d/portfolio-deploy "$ak" "$backup/" 2>/dev/null || true
echo "Backup created: $backup"

# Baseline rollback image: tag the currently running legacy Lusion container image.
if docker ps -a --format '{{.Names}}' | grep -qx 'lusion-lusion-1'; then
  old_image=$(docker inspect -f '{{.Image}}' lusion-lusion-1)
  docker tag "$old_image" portfolio-lusion:baseline-20261128
  echo "Baseline image tagged from $old_image"
  # Free port 5186; the new compose service will own it on first CI deploy.
  docker stop lusion-lusion-1 >/dev/null 2>&1 || true
  echo 'Legacy lusion-lusion-1 container stopped.'
else
  echo 'WARNING: legacy lusion-lusion-1 not found; baseline image may be unavailable.' >&2
fi

# Add the independent image reference used by the release endpoint.
python3 - "$root" <<'PY'
from pathlib import Path
import sys
p = Path(sys.argv[1]) / '.env'
s = p.read_text()
if not any(line.startswith('LUSION_IMAGE=') for line in s.splitlines()):
    s = s.rstrip() + '\nLUSION_IMAGE=portfolio-lusion:baseline-20261128\n'
p.write_text(s)
p.chmod(0o600)
PY

# Seed release state so the first rollback target is the baseline image.
python3 - "$root" <<'PY'
from pathlib import Path
import json, sys
state = Path(sys.argv[1]) / 'release-state'
state.mkdir(mode=0o700, exist_ok=True)
p = state / 'lusion.json'
if not p.exists():
    p.write_text(json.dumps({'image': 'portfolio-lusion:baseline-20261128', 'commit': 'bootstrap'}, indent=2) + '\n')
    p.chmod(0o600)
PY

# Install the extended shared release program and compose file.
install -o root -g root -m 755 "$staging/portfolio-release.py" /usr/local/sbin/portfolio-release
install -o root -g root -m 755 "$staging/portfolio-deploy-gateway" /usr/local/libexec/portfolio-deploy-gateway
install -o root -g root -m 600 "$staging/compose.yaml" "$root/compose.yaml"

# Allow the restricted deploy user to invoke all three components.
cat > /etc/sudoers.d/portfolio-deploy <<'SUDO'
portfolio-deploy ALL=(root) NOPASSWD: /usr/local/sbin/portfolio-release frontend, /usr/local/sbin/portfolio-release platform, /usr/local/sbin/portfolio-release lusion
SUDO
chmod 440 /etc/sudoers.d/portfolio-deploy

# Authorize the Lusion-Vue-specific restricted key; existing keys remain untouched.
pub=$(cat "$staging/lusion_ed25519.pub")
key_body=$(printf '%s' "$pub" | awk '{print $2}')
install -d -m 700 -o portfolio-deploy -g portfolio-deploy /home/portfolio-deploy/.ssh
if ! grep -qF "$key_body" "$ak" 2>/dev/null; then
  printf 'restrict,command="/usr/local/libexec/portfolio-deploy-gateway lusion" %s\n' "$pub" >> "$ak"
fi
chown portfolio-deploy:portfolio-deploy "$ak"
chmod 600 "$ak"

# Validate configuration before reporting success.
visudo -cf /etc/sudoers.d/portfolio-deploy
sshd -t
(cd "$root" && docker compose --env-file .env -f compose.yaml config --quiet)
python3 -m py_compile /usr/local/sbin/portfolio-release

echo 'LUSION_CI_INTEGRATION_READY'
