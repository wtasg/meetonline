#!/usr/bin/env bash
# Shared helper for --dry-run (default) and --execute flags across scripts.

DRY_RUN=true
REMAINING_ARGS=()

parse_dry_run_flags() {
    local saw_dry_run=false
    local saw_execute=false
    DRY_RUN=true
    REMAINING_ARGS=()

    for arg in "$@"; do
        case "$arg" in
            --dry-run)
                saw_dry_run=true
                DRY_RUN=true
                ;;
            --execute)
                saw_execute=true
                DRY_RUN=false
                ;;
            *)
                REMAINING_ARGS+=("$arg")
                ;;
        esac
    done

    if $saw_dry_run && $saw_execute; then
        echo "Error: cannot pass both --dry-run and --execute." >&2
        exit 1
    fi
}

print_mode_banner() {
    if $DRY_RUN; then
        echo "[dry-run] No changes will be made. Re-run with --execute to run commands."
    fi
}

run_cmd() {
    if $DRY_RUN; then
        echo "[dry-run] $*"
        return 0
    fi
    "$@"
}
