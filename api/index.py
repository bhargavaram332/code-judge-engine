"""
Vercel Python Serverless Function entrypoint for CodeJudge Engine API.
"""

import os
import shutil
import sys

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

from backend.server import create_app, make_handler_class

# Vercel deployment filesystem is read-only except /tmp
DATA_DIR = "/tmp/codejudge_data" if os.environ.get("VERCEL") else os.path.join(REPO_ROOT, "backend", "data")
SEED_DIR = os.path.join(REPO_ROOT, "backend", "data")

if os.environ.get("VERCEL") and not os.path.exists(DATA_DIR) and os.path.isdir(SEED_DIR):
    shutil.copytree(SEED_DIR, DATA_DIR, dirs_exist_ok=True)

_router, _web_dir = create_app(
    data_dir=DATA_DIR,
    web_dir=os.path.join(REPO_ROOT, "web"),
    queue_delay_sec=0.0 if os.environ.get("VERCEL") else 0.15,
)

handler = make_handler_class(_router, _web_dir)
