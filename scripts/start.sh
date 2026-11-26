#!/usr/bin/env bash
set -euo pipefail

PORT="${PORT:-8000}"
HOST="${HOST:-0.0.0.0}"

echo "Starting CodeJudge Engine on http://${HOST}:${PORT}"
python3 backend/server.py --host "${HOST}" --port "${PORT}"
