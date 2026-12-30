#!/usr/bin/env bash

# expanded below # set -euxo pipefail
set -o errexit
set -o nounset
set -o pipefail
# set -o xtrace # disabled in production

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/dry-run.sh
source "$SCRIPT_DIR/lib/dry-run.sh"
parse_dry_run_flags "$@"
print_mode_banner

## CLI params
clean_flag=false
build_flag=false
run_flag=false
no_db_flag=false
no_server_flag=false
no_client_flag=false

## function for exiting gracefully
graceful_exit() {
    echo
    cleanup || true
    exit 130
}

# Handle CTRL+C | SIGINT | 130
trap graceful_exit INT

did_shutdown_db=false

## function for cleaning up the running containers
cleanup() {

    run_cmd docker stop manual-meetonline-client-dev meetonline-client meetonline-server meetonline-database >/dev/null 2>&1 || true
    run_cmd docker rm manual-meetonline-client-dev meetonline-client meetonline-server meetonline-database >/dev/null 2>&1 || true

    ! $no_db_flag && {
        run_cmd docker stop manual-meetonline-database manual-meetonline-adminer >/dev/null 2>&1 || true
        run_cmd docker rm manual-meetonline-database manual-meetonline-adminer >/dev/null 2>&1 || true
        run_cmd docker volume rm manual-meetonline-pgdata >/dev/null 2>&1 || true
        did_shutdown_db=true
    } || true

    ! $no_server_flag && {
        run_cmd docker stop manual-meetonline-server >/dev/null 2>&1 || true
        run_cmd docker rm manual-meetonline-server >/dev/null 2>&1 || true
    } || true

    ! $no_client_flag && {
        run_cmd docker stop manual-meetonline-client >/dev/null 2>&1 || true
        run_cmd docker rm manual-meetonline-client >/dev/null 2>&1 || true
    } || true
}

## function for building images
buildup() {
    ! $no_db_flag && {

        [ -f database/manual.Dockerfile ] || {
            echo "Error: database/manual.Dockerfile not found"
            return 1
        }

        run_cmd docker build \
            --no-cache \
            --tag localhost/meetonline-database:manual \
            --file database/manual.Dockerfile database
    } || true

    ! $no_server_flag && {

        [ -f server/node-server-app/manual.Dockerfile ] || {
            echo "Error: server/node-server-app/manual.Dockerfile not found"
            return 1
        }

        run_cmd docker build \
            --tag localhost/meetonline-server:manual \
            --file server/node-server-app/manual.Dockerfile server/node-server-app/

    } || true

    ! $no_client_flag && {

        [ -f client/react-client-app/manual.Dockerfile ] || {
            echo "Error: client/react-client-app/manual.Dockerfile not found"
            return 1
        }

        run_cmd docker build \
            --build-arg ENV_FILE=local.env \
            --tag localhost/meetonline-client:manual \
            --file client/react-client-app/manual.Dockerfile client/react-client-app/

    } || true
}

## function for running the images
runup() {
    if $DRY_RUN; then
        echo "[dry-run] docker network create manual-meetonline-network (if missing)"
        ! $no_db_flag && {
            echo "[dry-run] docker volume create manual-meetonline-pgdata (if missing)"
            echo "[dry-run] docker run --name manual-meetonline-database ... localhost/meetonline-database:manual"
            echo "[dry-run] docker run --name manual-meetonline-adminer ... adminer"
        } || true
        ! $no_server_flag && echo "[dry-run] docker run --name manual-meetonline-server ... localhost/meetonline-server:manual" || true
        ! $no_client_flag && echo "[dry-run] docker run --name manual-meetonline-client ... localhost/meetonline-client:manual" || true
        return 0
    fi

    netcreated=false
    if docker network inspect manual-meetonline-network >/dev/null 2>&1; then
        echo "Network exists."
    else
        echo "Creating network."
        docker network create manual-meetonline-network 2>/dev/null || true
        netcreated=true
    fi

    $netcreated && sleep 5

    ## checking and/or building a volume for postgres
    (
        ! $no_db_flag && {
            volcreated=false

            if docker volume inspect manual-meetonline-pgdata >/dev/null 2>&1; then
                echo "Volume exists."
            else
                echo "Creating volume."
                docker volume create manual-meetonline-pgdata 2>/dev/null || true
                volcreated=true
            fi

            docker run \
                --user "$(id -u)":"$(id -g)" \
                --name manual-meetonline-database \
                --env DB_INIT_FILE:database/init/schema.sql \
                --env-file database/local.env \
                --network manual-meetonline-network \
                --publish 54321:5432 \
                --volume manual-meetonline-pgdata:/var/lib/postgresql \
                --detach localhost/meetonline-database:manual

            docker run \
                --user "$(id -u)":"$(id -g)" \
                --name manual-meetonline-adminer \
                --publish 54320:8080 \
                --detach adminer

            ($did_shutdown_db || $volcreated) && sleep 10
        }
    ) || true

    (
        ! $no_server_flag && {
            docker run \
                --user "$(id -u)":"$(id -g)" \
                --name manual-meetonline-server \
                --env-file server/node-server-app/local.env \
                --network manual-meetonline-network \
                --publish 9006:9006 \
                --publish 9443:9443 \
                --detach localhost/meetonline-server:manual &&
                sleep 5
        }
    ) || true

    (
        ! $no_client_flag && {
            docker run \
                --user "$(id -u)":"$(id -g)" \
                --name manual-meetonline-client \
                --env-file client/react-client-app/local.env \
                --network manual-meetonline-network \
                --publish 5173:5173 \
                --detach localhost/meetonline-client:manual &&
                sleep 5
        }
    ) || true
}

usage() {
    echo "Usage: $0 [--dry-run | --execute] [--clean | -c] [--build | -b] [--run | -r] [--all | -a] [--no-db] [--no-server] [--no-client]"
    exit 1
}

## EXECECUTION
for arg in "${REMAINING_ARGS[@]+"${REMAINING_ARGS[@]}"}"; do
    case "$arg" in
    -c | --clean) clean_flag=true ;;
    -b | --build) build_flag=true ;;
    -r | --run) run_flag=true ;;
    -a | --all)
        clean_flag=true
        build_flag=true
        run_flag=true
        ;;
    --no-db) no_db_flag=true ;;
    --no-server) no_server_flag=true ;;
    --no-client) no_client_flag=true ;;

    -h | --help) usage ;;
    *)
        echo "Unknown option: $arg"
        usage
        ;;
    esac
done

# Validate that at least one action flag was specified
if ! $clean_flag && ! $build_flag && ! $run_flag; then
    if ! $DRY_RUN; then
        echo "Error: at least one action flag (--clean, --build, --run, or --all) is required with --execute." >&2
        usage
    fi
    clean_flag=true
    build_flag=true
    run_flag=true
fi

($clean_flag && cleanup) || true
($build_flag && buildup) || true
$run_flag && runup

exit 0
