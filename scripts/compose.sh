#!/usr/bin/env bash

set -o errexit
set -o nounset
set -o pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/dry-run.sh
source "$SCRIPT_DIR/lib/dry-run.sh"
parse_dry_run_flags "$@"
print_mode_banner

run_cmd docker compose --file compose.yml down
run_cmd docker volume rm meetonline_client_dist
run_cmd docker compose --file compose.yml up --build

exit 0
