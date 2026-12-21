#!/usr/bin/env bash

set -euo pipefail

usage() {
  echo "Usage: $0 <device-reachable-url> <agent-device-command> <target-args...>" >&2
  exit 2
}

[[ $# -ge 3 ]] || usage

target_url="$1"
agent_device_command="$2"
shift 2

if ! "$agent_device_command" open "$target_url" "$@" >/dev/null 2>&1; then
  echo "AgentDevice could not open ${target_url}. Check the Device panel and confirm the dev server is reachable from the device." >&2
  exit 1
fi

echo "Opened ${target_url} on the device."
