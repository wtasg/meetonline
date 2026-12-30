#!/usr/bin/env bash

set -o errexit
set -o nounset
set -o pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/dry-run.sh
source "$SCRIPT_DIR/lib/dry-run.sh"
parse_dry_run_flags "$@"
print_mode_banner

run_cmd cp client/react-client-app/docker.env client/react-client-app/.env
run_cmd cp database/local.env database/.env
run_cmd cp server/node-server-app/local.env server/node-server-app/.env

exit 0
