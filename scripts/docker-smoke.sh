#!/usr/bin/env bash
# Smoke test of a Larder image (AC-66, RISK-14): start a container on a new volume, check health,
# the client and the unprivileged user, write to the volume, replace the container with a new one
# on the same volume, and check that the data is still there.
# Usage: scripts/docker-smoke.sh <image> [platform]
set -euo pipefail
# Git Bash on Windows would rewrite container paths such as /data into Windows paths.
export MSYS_NO_PATHCONV=1

image="${1:?usage: scripts/docker-smoke.sh <image> [platform]}"
platform="${2:-}"
suffix="$$"
volume="larder-smoke-$suffix"
port="${LARDER_SMOKE_PORT:-18080}"
platform_args=()
if [ -n "$platform" ]; then platform_args=(--platform "$platform"); fi

cleanup() {
  docker rm -f "larder-smoke-a-$suffix" "larder-smoke-b-$suffix" >/dev/null 2>&1 || true
  docker volume rm "$volume" >/dev/null 2>&1 || true
}
trap cleanup EXIT

start() {
  docker run -d "${platform_args[@]}" --name "$1" -p "127.0.0.1:$port:8080" -v "$volume:/data" "$image" >/dev/null
}

# Waits until the image's own health check passes (up to 120 s, for emulated architectures).
wait_healthy() {
  for _ in $(seq 1 120); do
    status="$(docker inspect --format '{{.State.Health.Status}}' "$1")"
    if [ "$status" = "healthy" ]; then return 0; fi
    if [ "$(docker inspect --format '{{.State.Running}}' "$1")" != "true" ]; then break; fi
    # The health check runs every 30 s; ask the server directly in between.
    if curl -fsS "http://127.0.0.1:$port/api/v1/health" >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  echo "FAIL: $1 did not become healthy" >&2
  docker logs "$1" >&2 || true
  return 1
}

fail() {
  echo "FAIL: $1" >&2
  exit 1
}

docker volume create "$volume" >/dev/null

echo "Start the first container"
start "larder-smoke-a-$suffix"
wait_healthy "larder-smoke-a-$suffix"
health="$(curl -fsS "http://127.0.0.1:$port/api/v1/health")"
echo "health: $health"
[[ "$health" == *'"status":"ok"'* ]] || fail "unexpected health response"
curl -fsS "http://127.0.0.1:$port/" | grep -q '<div id="root">' || fail "client not served"
uid="$(docker exec "larder-smoke-a-$suffix" id -u)"
[ "$uid" != "0" ] || fail "the server runs as root"
echo "user id: $uid"
arch="$(docker exec "larder-smoke-a-$suffix" node -p process.arch)"
echo "architecture: $arch"
docker exec "larder-smoke-a-$suffix" sh -c "echo $suffix > /data/smoke-marker"

echo "Replace it with a new container on the same volume"
docker rm -f "larder-smoke-a-$suffix" >/dev/null
start "larder-smoke-b-$suffix"
wait_healthy "larder-smoke-b-$suffix"
marker="$(docker exec "larder-smoke-b-$suffix" cat /data/smoke-marker)"
[ "$marker" = "$suffix" ] || fail "data in /data did not survive the replacement"

echo "PASS: $image ${platform:-native} ($arch)"
