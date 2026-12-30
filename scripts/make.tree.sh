#!/usr/bin/env bash

set -o errexit
set -o nounset
set -o pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/dry-run.sh
source "$SCRIPT_DIR/lib/dry-run.sh"
parse_dry_run_flags "$@"
print_mode_banner

if $DRY_RUN; then
    echo "[dry-run] tree -I \"node_modules/\" -I \"dist/\" -I \"test-results\" -I \"coverage/\" >.editor/tree.txt"
    exit 0
fi

tree -I "node_modules/" \
    -I "dist/" \
    -I "test-results" \
    -I "coverage/" >.editor/tree.txt
