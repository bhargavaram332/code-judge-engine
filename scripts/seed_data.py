"""Initialize or reset backend/data JSON files with sample problems, demo users, and sample submissions."""

import argparse
import os
import sys

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

from backend.storage.json_store import JsonStorage
from backend.storage.seed import (
    get_initial_problems,
    get_initial_submissions,
    get_initial_users,
)


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed CodeJudge Engine JSON storage")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Overwrite existing data files with fresh initial sample data",
    )
    parser.add_argument(
        "--data-dir",
        default=os.path.join(REPO_ROOT, "backend", "data"),
        help="Target data directory",
    )
    args = parser.parse_args()

    storage = JsonStorage(args.data_dir)
    if args.reset:
        storage._write_json_atomic(storage.users_path, get_initial_users())
        storage._write_json_atomic(storage.problems_path, get_initial_problems())
        storage._write_json_atomic(storage.submissions_path, get_initial_submissions())
        storage._write_json_atomic(storage.sessions_path, {})
        print(f"Reset sample JSON data in {args.data_dir}")
    else:
        print(f"Ensured sample JSON data exists in {args.data_dir}")


if __name__ == "__main__":
    main()
