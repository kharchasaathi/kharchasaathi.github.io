#!/usr/bin/env bash
# Start only in a fresh owner checkout. No credential is accepted on a command line.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
stop() { printf 'KS_SETUP_STOPPED %s\n' "$1" >&2; exit 1; }
case "${1:-offline}" in
  offline|check|pilot|enroll|resume) action="${1:-offline}" ;;
  *) stop "Expected offline, check, pilot, enroll or resume." ;;
esac
[[ $# -le 1 ]] || stop "No extra arguments."
[[ -z "${CLOUDFLARE_API_TOKEN-}${CF_API_TOKEN-}${CF_API_KEY-}${CLOUDFLARE_API_KEY-}${NODE_OPTIONS-}${NODE_PATH-}" ]] ||
  stop "Use a clean terminal without deployment keys or Node overrides."
git diff --quiet HEAD -- . || stop "Use a clean copy of the reviewed commit."
[[ ! -e .npmrc && ! -e node_modules && ! -e package-lock.json ]] ||
  stop "Use a fresh checkout. For recovery in the original shell use private-stage.py resume."
node -e 'const [major,minor]=process.versions.node.split(".").map(Number);process.exit(major>22||major===22&&minor>=13?0:1)' ||
  stop "Node 22.13 or newer required."
python3 -c 'import tomllib' || stop "Python 3.11 or newer required."
if [[ "$action" != offline ]]; then
  command -v gcloud >/dev/null || stop "Google CLI required."
  [[ -t 0 && -t 2 ]] || stop "Use a private interactive terminal."
fi
printf '%s\n' 'Installing the repository dependencies before requesting any credentials.'
npm install --ignore-scripts --no-audit --no-fund --no-package-lock
exec python3 workers/email-otp/private-stage.py "$action"
