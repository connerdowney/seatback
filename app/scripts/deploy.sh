#!/usr/bin/env bash
# Sets up (first run) and deploys the Seatback API on Fastly Compute. Safe to run repeatedly.
#
# Needs: curl, jq and node/npm. Uses the Fastly CLI if installed, otherwise runs it with npx.
# Reads these from the environment, or from app/.env if it exists:
#   FASTLY_API_TOKEN    Fastly API token with access to create and deploy services (required)
#   ANTHROPIC_API_KEY   Claude API key. Stored in the Fastly secret store. Optional after the first run.
#   SEATBACK_PASSCODE   The passcode the website asks for. Optional after the first run.
#   SEATBACK_DOMAIN     Defaults to seatback-connerdowney.edgecompute.app
#
# Each run clones the active service version, makes sure the backend, domain, secret store
# link and secrets are in place, uploads the new package and activates it.

set -euo pipefail
cd "$(dirname "$0")/.."

if [ -f .env ]; then set -a; . ./.env; set +a; fi

if [ -z "${FASTLY_API_TOKEN:-}" ]; then
  echo "FASTLY_API_TOKEN is not set, so there is nothing to deploy. Skipping."
  exit 0
fi

NAME="seatback"
STORE_NAME="seatback"
DOMAIN="${SEATBACK_DOMAIN:-seatback-connerdowney.edgecompute.app}"
API="${FASTLY_API_BASE:-https://api.fastly.com}"
if [ -n "${FASTLY_CLI:-}" ]; then FASTLY="$FASTLY_CLI"
elif command -v fastly > /dev/null; then FASTLY="fastly"
else FASTLY="npx --yes @fastly/cli@17.3.0"; fi

fapi() { curl -sS --fail-with-body -H "Fastly-Key: $FASTLY_API_TOKEN" -H "Accept: application/json" "$@"; }
status() { curl -sS -o /dev/null -w "%{http_code}" -H "Fastly-Key: $FASTLY_API_TOKEN" "$@"; }

echo "== Service"
SID=$(curl -sS -H "Fastly-Key: $FASTLY_API_TOKEN" "$API/service/search?name=$NAME" | jq -r '.id // empty')
if [ -z "$SID" ]; then
  SID=$(fapi -X POST -d "name=$NAME&type=wasm" "$API/service" | jq -r .id)
  echo "Created Compute service $SID"
else
  echo "Using service $SID"
fi

echo "== Version"
VERSIONS=$(fapi "$API/service/$SID/version")
ACTIVE=$(echo "$VERSIONS" | jq -r '[.[] | select(.active)] | last | .number // empty')
if [ -n "$ACTIVE" ]; then
  V=$(fapi -X PUT "$API/service/$SID/version/$ACTIVE/clone" | jq -r .number)
  echo "Cloned active version $ACTIVE to $V"
else
  V=$(echo "$VERSIONS" | jq -r '[.[] | select(.locked | not)] | last | .number // empty')
  if [ -z "$V" ]; then V=$(fapi -X POST "$API/service/$SID/version" | jq -r .number); fi
  echo "Using draft version $V"
fi

echo "== Backend: api.anthropic.com"
# Long timeouts: Claude's searches can leave gaps of several seconds between streamed bytes.
BACKEND="address=api.anthropic.com&port=443&use_ssl=1&ssl_cert_hostname=api.anthropic.com&ssl_sni_hostname=api.anthropic.com&override_host=api.anthropic.com&connect_timeout=5000&first_byte_timeout=60000&between_bytes_timeout=60000"
if [ "$(status "$API/service/$SID/version/$V/backend/anthropic")" = "200" ]; then
  fapi -X PUT -d "$BACKEND" "$API/service/$SID/version/$V/backend/anthropic" > /dev/null
else
  fapi -X POST -d "name=anthropic&$BACKEND" "$API/service/$SID/version/$V/backend" > /dev/null
fi

echo "== Domain: $DOMAIN"
if [ "$(status "$API/service/$SID/version/$V/domain/$DOMAIN")" != "200" ]; then
  fapi -X POST -d "name=$DOMAIN" "$API/service/$SID/version/$V/domain" > /dev/null
fi

echo "== Secret store"
STORE=$(fapi "$API/resources/stores/secret?limit=200" | jq -r --arg n "$STORE_NAME" '.data[]? | select(.name == $n) | .id' | head -n1)
if [ -z "$STORE" ]; then
  STORE=$(jq -n --arg n "$STORE_NAME" '{name: $n}' | fapi -X POST -H "Content-Type: application/json" --data @- "$API/resources/stores/secret" | jq -r .id)
  echo "Created secret store $STORE"
fi

put_secret() { # name, value (sent on stdin, never on the command line)
  printf '%s' "$2" | base64 | tr -d '\n' | jq -R --arg n "$1" '{name: $n, secret: .}' \
    | fapi -X PUT -H "Content-Type: application/json" --data @- "$API/resources/stores/secret/$STORE/secrets" > /dev/null
  echo "Saved secret $1"
}
[ -n "${ANTHROPIC_API_KEY:-}" ] && put_secret anthropic_api_key "$ANTHROPIC_API_KEY"
[ -n "${SEATBACK_PASSCODE:-}" ] && put_secret access_code "$SEATBACK_PASSCODE"

LINKED=$(fapi "$API/service/$SID/version/$V/resource" 2>/dev/null | jq -r --arg s "$STORE" '.[]? | select(.resource_id == $s) | .id' | head -n1 || true)
if [ -z "$LINKED" ]; then
  $FASTLY service resource-link create --service-id "$SID" --version "$V" --resource-id "$STORE" --name "$STORE_NAME" --token "$FASTLY_API_TOKEN" --non-interactive
fi

echo "== Build"
npm ci --no-audit --no-fund
$FASTLY compute build --non-interactive
PKG=$(ls pkg/*.tar.gz | head -n1)

echo "== Upload and activate version $V"
fapi -X PUT -H "Expect: 100-continue" -F "package=@$PKG" "$API/service/$SID/version/$V/package" > /dev/null
fapi -X PUT "$API/service/$SID/version/$V/activate" > /dev/null

echo
echo "Seatback API is live at https://$DOMAIN (new versions can take a minute to reach every POP)."
