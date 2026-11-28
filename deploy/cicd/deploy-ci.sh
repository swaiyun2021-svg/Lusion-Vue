#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
: "${DEPLOY_HOST:?Missing DEPLOY_HOST}"
: "${DEPLOY_USER:?Missing DEPLOY_USER}"
: "${DEPLOY_SSH_KEY:?Missing DEPLOY_SSH_KEY}"
: "${DEPLOY_KNOWN_HOSTS:?Missing DEPLOY_KNOWN_HOSTS}"
: "${DEPLOY_OPERATION:?Missing DEPLOY_OPERATION}"
# GitHub Secrets can pick up stray whitespace/newlines when pasted; normalize them.
deploy_host=$(printf '%s' "$DEPLOY_HOST" | tr -d '\r\n[:space:]')
deploy_user=$(printf '%s' "$DEPLOY_USER" | tr -d '\r\n[:space:]')
deploy_port=$(printf '%s' "${DEPLOY_PORT:-22}" | tr -cd '0-9')
[ -n "$deploy_host" ] || { echo 'Invalid DEPLOY_HOST' >&2; exit 1; }
[ -n "$deploy_user" ] || { echo 'Invalid DEPLOY_USER' >&2; exit 1; }
[ -n "$deploy_port" ] || deploy_port=22
ci_tmp=$(mktemp -d)
trap 'rm -rf -- "$ci_tmp"' EXIT
printf '%s\n' "$DEPLOY_SSH_KEY" | tr -d '\r' > "$ci_tmp/key"
printf '%s\n' "$DEPLOY_KNOWN_HOSTS" | tr -d '\r' | grep -F "$deploy_host " > "$ci_tmp/known_hosts" || true
[ -s "$ci_tmp/known_hosts" ] || { echo 'Invalid DEPLOY_KNOWN_HOSTS' >&2; exit 1; }
python3 - "$ci_tmp/request.json" <<'REQUEST'
import json,os,sys
request={'operation':os.environ['DEPLOY_OPERATION']}
if request['operation']=='deploy':
 request.update(digest=os.environ['IMAGE_DIGEST'],commit=os.environ['GITHUB_SHA'],registry_user=os.environ['GITHUB_ACTOR'],registry_token=os.environ['REGISTRY_TOKEN'])
with open(sys.argv[1],'w') as f:json.dump(request,f)
REQUEST
ssh -i "$ci_tmp/key" -p "$deploy_port" \
  -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes \
  -o UserKnownHostsFile="$ci_tmp/known_hosts" -o ConnectTimeout=15 \
  -o ServerAliveInterval=15 -o ServerAliveCountMax=8 \
  "$deploy_user@$deploy_host" release < "$ci_tmp/request.json"
