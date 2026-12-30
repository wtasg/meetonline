#!/usr/bin/env bash
# SQL linting and auto-fix script using sqlfluff in Docker

set -e

# Move to repo root
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/dry-run.sh
source "$SCRIPT_DIR/lib/dry-run.sh"
parse_dry_run_flags "$@"
print_mode_banner

REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT" || exit 1

if $DRY_RUN; then
    echo "[dry-run] docker build -t meetonline-sql-lint:latest -f database/Dockerfile.lint database/ (if image missing)"
    echo "[dry-run] docker run --rm -v \"$REPO_ROOT:/workspace\" -v \"$REPO_ROOT/.sqlfluff:/workspace/.sqlfluff:ro\" -w /workspace meetonline-sql-lint:latest sqlfluff fix database/init/schema.sql"
    exit 0
fi

# Check if Docker is available
if ! command -v docker &> /dev/null; then
    echo "Error: Docker is not installed."
    echo "Please install Docker to run SQL linting."
    exit 1
fi

# Build the SQL lint image if it doesn't exist
if ! docker image inspect meetonline-sql-lint:latest >/dev/null 2>&1; then
    echo "Building SQL lint Docker image..."
    docker build -t meetonline-sql-lint:latest -f database/Dockerfile.lint database/
fi

# Run sqlfluff fix in Docker (read-write mount for fixing)
echo "Running SQL lint and auto-fix..."
docker run --rm \
    -v "$REPO_ROOT:/workspace" \
    -v "$REPO_ROOT/.sqlfluff:/workspace/.sqlfluff:ro" \
    -w /workspace \
    meetonline-sql-lint:latest \
    sqlfluff fix database/init/schema.sql
