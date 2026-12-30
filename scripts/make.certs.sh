#!/usr/bin/env bash

set -o errexit
set -o nounset
set -o pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/dry-run.sh
source "$SCRIPT_DIR/lib/dry-run.sh"
parse_dry_run_flags "$@"
print_mode_banner

cd server/node-server-app
run_cmd npm install --no-fund
run_cmd npm run build:certs
cd ../..

cd client/react-client-app
run_cmd npm install --no-fund
run_cmd npm run build:certs
cd ../..

exit 0
