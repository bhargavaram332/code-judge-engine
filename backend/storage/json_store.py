"""Atomic JSON file persistence layer for problems, users, submissions, and sessions."""

from copy import deepcopy
import json
import os
import tempfile
import threading
from typing import Any, Dict, List, Optional

from backend.storage.seed import (
    get_initial_problems,
    get_initial_submissions,
    get_initial_users,
)


class JsonStorage:
    """Thread-safe JSON file store using atomic temporary-file replacement."""

    def __init__(self, data_dir: str) -> None:
        self.data_dir = os.path.abspath(data_dir)
        os.makedirs(self.data_dir, exist_ok=True)
        self._lock = threading.RLock()

        self.users_path = os.path.join(self.data_dir, "users.json")
        self.problems_path = os.path.join(self.data_dir, "problems.json")
        self.submissions_path = os.path.join(self.data_dir, "submissions.json")
        self.sessions_path = os.path.join(self.data_dir, "sessions.json")

        self._ensure_initialized()

    def _read_json(self, path: str, default: Any) -> Any:
        if not os.path.exists(path):
            return deepcopy(default)
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            return data
        except (json.JSONDecodeError, OSError):
            return deepcopy(default)

    def _write_json_atomic(self, path: str, data: Any) -> None:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        fd, tmp_path = tempfile.mkstemp(
            prefix=".tmp_", suffix=".json", dir=os.path.dirname(path)
        )
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2, ensure_ascii=False)
                f.flush()
                os.fsync(f.fileno())
            os.replace(tmp_path, path)
        except Exception:
            if os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass
            raise

    def _ensure_initialized(self) -> None:
        with self._lock:
            if not os.path.exists(self.users_path):
                self._write_json_atomic(self.users_path, get_initial_users())
            if not os.path.exists(self.problems_path):
                self._write_json_atomic(self.problems_path, get_initial_problems())
            if not os.path.exists(self.submissions_path):
                self._write_json_atomic(
                    self.submissions_path, get_initial_submissions()
                )
            if not os.path.exists(self.sessions_path):
                self._write_json_atomic(self.sessions_path, {})

    # ---- Users ----
    def list_users(self) -> List[Dict[str, Any]]:
        with self._lock:
            data = self._read_json(self.users_path, [])
            return deepcopy(data) if isinstance(data, list) else []

    def get_user(self, user_id: str) -> Optional[Dict[str, Any]]:
        for user in self.list_users():
            if user.get("id") == user_id:
                return user
        return None

    # ---- Sessions ----
    def save_session(self, token: str, user_id: str) -> None:
        with self._lock:
            sessions = self._read_json(self.sessions_path, {})
            if not isinstance(sessions, dict):
                sessions = {}
            sessions[token] = user_id
            self._write_json_atomic(self.sessions_path, sessions)

    def get_session_user_id(self, token: str) -> Optional[str]:
        with self._lock:
            sessions = self._read_json(self.sessions_path, {})
            if isinstance(sessions, dict):
                return sessions.get(token)
            return None

    def delete_session(self, token: str) -> None:
        with self._lock:
            sessions = self._read_json(self.sessions_path, {})
            if isinstance(sessions, dict) and token in sessions:
                del sessions[token]
                self._write_json_atomic(self.sessions_path, sessions)

    # ---- Problems ----
    def list_problems(self) -> List[Dict[str, Any]]:
        with self._lock:
            data = self._read_json(self.problems_path, [])
            return deepcopy(data) if isinstance(data, list) else []

    def get_problem(self, problem_id: str) -> Optional[Dict[str, Any]]:
        for prob in self.list_problems():
            if prob.get("id") == problem_id:
                return prob
        return None

    def create_problem(self, problem: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            problems = self.list_problems()
            problems.append(deepcopy(problem))
            self._write_json_atomic(self.problems_path, problems)
            return deepcopy(problem)

    def update_problem(
        self, problem_id: str, updated_problem: Dict[str, Any]
    ) -> Optional[Dict[str, Any]]:
        with self._lock:
            problems = self.list_problems()
            for idx, prob in enumerate(problems):
                if prob.get("id") == problem_id:
                    problems[idx] = deepcopy(updated_problem)
                    self._write_json_atomic(self.problems_path, problems)
                    return deepcopy(updated_problem)
            return None

    def delete_problem(self, problem_id: str) -> bool:
        with self._lock:
            problems = self.list_problems()
            remaining = [p for p in problems if p.get("id") != problem_id]
            if len(remaining) == len(problems):
                return False
            self._write_json_atomic(self.problems_path, remaining)
            return True

    # ---- Submissions ----
    def list_submissions(self) -> List[Dict[str, Any]]:
        with self._lock:
            data = self._read_json(self.submissions_path, [])
            items = deepcopy(data) if isinstance(data, list) else []
            # Most recent first
            items.sort(key=lambda s: s.get("submitted_at", ""), reverse=True)
            return items

    def get_submission(self, submission_id: str) -> Optional[Dict[str, Any]]:
        for sub in self.list_submissions():
            if sub.get("id") == submission_id:
                return sub
        return None

    def create_submission(self, submission: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            subs = self._read_json(self.submissions_path, [])
            if not isinstance(subs, list):
                subs = []
            subs.append(deepcopy(submission))
            self._write_json_atomic(self.submissions_path, subs)
            return deepcopy(submission)

    def update_submission(
        self, submission_id: str, fields: Dict[str, Any]
    ) -> Optional[Dict[str, Any]]:
        with self._lock:
            subs = self._read_json(self.submissions_path, [])
            if not isinstance(subs, list):
                return None
            for idx, sub in enumerate(subs):
                if sub.get("id") == submission_id:
                    sub.update(deepcopy(fields))
                    subs[idx] = sub
                    self._write_json_atomic(self.submissions_path, subs)
                    return deepcopy(sub)
            return None
