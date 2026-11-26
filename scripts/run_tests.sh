#!/usr/bin/env bash
set -euo pipefail

echo "Running CodeJudge Engine Python test suite..."
python3 -m unittest discover -s backend/tests -p "test_*.py" -v
