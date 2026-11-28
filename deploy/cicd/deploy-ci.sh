#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
: "${DEPLOY_HOST:?Missing DEPLOY_HOST}"
: "${DEPLOY_USER:?Missing DEPLOY_USER}"
: "${DEPLOY_SSH_KEY:?Missing DEPLOY_SSH_KEY}"
: "${DEPLOY_KNOWN_HOSTS:?Missing DEPLOY_KNOWN_HOSTS}"
: "${DEPLOY_OPERATION:?Missing DEPLOY_OPERATION}"
ci_tmp=$(mktemp -d)
trap 'rm -rf -- "$ci_tmp"' EXIT
printf '%s\n' "$DEPLOY_SSH_KEY" > "$ci_tmp/key"
printf '%s\n' "$DEPLOY_KNOWN_HOSTS" > "$ci_tmp/known_hosts"
python3 - "$ci_tmp/request.json" <<'REQUEST'
import json,os,sys
request={'operation':os.environ['DEPLOY_OPERATION']}
if request['operation']=='deploy':
 request.update(digest=os.environ['IMAGE_DIGEST'],commit=os.environ['GITHUB_SHA'],registry_user=os.environ['GITHUB_ACTOR'],registry_token=os.environ['REGISTRY_TOKEN'])
with open(sys.argv[1],'w') as f:json.dump(request,f)
REQUEST
ssh -i "$ci_tmp/key" -p "${DEPLOY_PORT:-22}" \
  -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes \
  -o UserKnownHostsFile="$ci_tmp/known_hosts" -o ConnectTimeout=15 \
  -o ServerAliveInterval=15 -o ServerAliveCountMax=8 \
  "$DEPLOY_USER@$DEPLOY_HOST" release < "$ci_tmp/request.json"
