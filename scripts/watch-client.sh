#!/usr/bin/env bash

set -o errexit
set -o nounset
set -o pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/dry-run.sh
source "$SCRIPT_DIR/lib/dry-run.sh"
parse_dry_run_flags "$@"
print_mode_banner

CLIENT_DIR="client/react-client-app"
CONTAINER_NAME="manual-meetonline-client-dev"
CLIENT_CONTAINER="manual-meetonline-client"
PORT=5173

if $DRY_RUN; then
    echo "[dry-run] docker stop/rm $CLIENT_CONTAINER $CONTAINER_NAME"
    echo "[dry-run] docker run --user \"$(id -u):$(id -g)\" --name \"$CONTAINER_NAME\" --network manual-meetonline-network --env-file \"$CLIENT_DIR/local.env\" --volume \"$(pwd)/$CLIENT_DIR:/app\" --workdir /app --publish $PORT:$PORT --detach node:25-bullseye bash -c \"npm run dev\""
    echo "[dry-run] docker logs --follow \"$CONTAINER_NAME\""
    echo "[dry-run] docker stop/rm $CONTAINER_NAME"
    exit 0
fi

cleanup() {
    echo "Stopping dev client..."
    docker stop "$CONTAINER_NAME" >/dev/null 2>&1 || true
    docker rm "$CONTAINER_NAME" >/dev/null 2>&1 || true
    docker stop "$CLIENT_CONTAINER" >/dev/null 2>&1 || true
    docker rm "$CLIENT_CONTAINER" >/dev/null 2>&1 || true
    exit 0
}
trap cleanup INT TERM

# Stop client container if already running
echo "Stopping any existing client container..."
docker stop "$CLIENT_CONTAINER" >/dev/null 2>&1 || true
docker rm "$CLIENT_CONTAINER" >/dev/null 2>&1 || true
docker stop "$CONTAINER_NAME" >/dev/null 2>&1 || true
docker rm "$CONTAINER_NAME" >/dev/null 2>&1 || true

echo "Starting Vite dev server in Docker with live reload..."

docker run \
    --user "$(id -u)":"$(id -g)" \
    --name "$CONTAINER_NAME" \
    --network manual-meetonline-network \
    --env-file "$CLIENT_DIR/local.env" \
    --volume "$(pwd)/$CLIENT_DIR:/app" \
    --workdir /app \
    --publish $PORT:$PORT \
    --detach node:25-bullseye \
    bash -c "npm run dev"

docker logs --follow "${CONTAINER_NAME}"

echo "Stopping container."

docker stop "$CONTAINER_NAME" >/dev/null 2>&1 || true
docker rm "$CONTAINER_NAME" >/dev/null 2>&1 || true

exit 0
