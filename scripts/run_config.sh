#!/usr/bin/env bash
# Run one configuration (A, B or BEST) through Harbor on held-out ids.
#   scripts/run_config.sh A    copier-org__copier-2646 [more ids ...]
# A and B load the plugin in observe only mode: it logs usage and latency, it never routes.
# Needs: harbor 0.28.0, Docker, GEMINI_API_KEY and OPENROUTER_API_KEY in the environment (never committed).
set -euo pipefail
CFG="${1:?config A|B|BEST}"; shift
export PATH="$PATH:$HOME/.local/bin"
cd "$(dirname "$0")/.."
A_MODEL="gdirect/gemini-4-hydrogen"                          # strongest in the pool, Google direct
B_MODEL="orfree/nvidia/nemotron-3-ultra-550b-a55b:free"      # cheapest in the pool, OpenRouter free
ENVS=(--ae "GEMINI_API_KEY=${GEMINI_API_KEY:?}" --ae "OPENROUTER_API_KEY=${OPENROUTER_API_KEY:?}" --ae "ROUTER_OUT_DIR=/logs/agent/router")
for id in "$@"; do
  case "$CFG" in
    A)    M="$A_MODEL"; X=(--ae ROUTER_MODE=observe) ;;
    B)    M="$B_MODEL"; X=(--ae ROUTER_MODE=observe) ;;
    BEST) M="$B_MODEL"; X=(--ae "ROUTER_ENGINE=${ROUTER_ENGINE:-rules}") ;;
    *) echo "unknown config $CFG"; exit 2 ;;
  esac
  PYTHONPATH=. harbor run --agent harness.routed_pi:RoutedPi --ak version=0.74.0 --model "$M" \
    -t "swe-rebench/$id" --jobs-dir "runs/$CFG" --job-name "${CFG}_${id}" -n 1 "${ENVS[@]}" "${X[@]}"
done
