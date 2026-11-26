"""HTTP JSON API request router with role authorization and async judge dispatch."""

from copy import deepcopy
import os
import threading
import time
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import parse_qs

from backend.auth.auth_manager import AuthError, AuthManager
from backend.judge.runner import JudgeEngine
from backend.models.schemas import (
    FINAL_VERDICTS,
    ROLE_INSTRUCTOR,
    ROLE_STUDENT,
    VERDICT_ACCEPTED,
    VERDICT_INTERNAL_ERROR,
    VERDICT_PENDING,
    VERDICT_QUEUED,
    VERDICT_RUNNING,
    validate_problem_payload,
    validate_test_case,
)
from backend.storage.json_store import JsonStorage
from backend.utils.helpers import (
    generate_id,
    sanitize_problem_for_student,
    sanitize_submission_for_student,
    utc_now_iso,
)


class ApiRouter:
    """Routes REST JSON API requests to storage, auth, and judge services."""

    def __init__(
        self,
        storage: JsonStorage,
        auth: AuthManager,
        judge: JudgeEngine,
        queue_delay_sec: float = 0.15,
    ) -> None:
        self.storage = storage
        self.auth = auth
        self.judge = judge
        self.queue_delay_sec = queue_delay_sec

    def handle(
        self,
        method: str,
        path: str,
        query_string: str,
        headers: Dict[str, str],
        body: Any,
    ) -> Tuple[int, Dict[str, Any]]:
        """Dispatch an API call and return (status_code, json_payload)."""
        clean_path = path.rstrip("/") or "/"
        query = parse_qs(query_string or "")

        try:
            # ---- Health & Auth ----
            if method == "GET" and clean_path == "/api/health":
                return 200, {
                    "status": "ok",
                    "service": "CodeJudge Engine",
                    "timestamp": utc_now_iso(),
                }

            if method == "GET" and clean_path == "/api/auth/roles":
                return 200, {"users": self.auth.list_roles()}

            if method == "POST" and clean_path == "/api/auth/select-role":
                if not isinstance(body, dict):
                    return 400, {"error": "Request body must be a JSON object."}
                result = self.auth.select_role(
                    role=body.get("role", ""),
                    user_id=body.get("user_id"),
                )
                return 200, result

            if method == "GET" and clean_path in ("/api/auth/me", "/api/auth/role"):
                user = self.auth.authenticate(headers)
                return 200, {"user": user, "role": user["role"]}

            if method == "POST" and clean_path == "/api/auth/logout":
                self.auth.logout(headers)
                return 200, {"logged_out": True}

            # All remaining endpoints require authentication
            user = self.auth.authenticate(headers)

            # ---- Problems ----
            if clean_path == "/api/problems":
                if method == "GET":
                    return self._list_problems(user, query)
                if method == "POST":
                    self.auth.require_instructor(user)
                    return self._create_problem(body)

            if clean_path.startswith("/api/problems/"):
                rest = clean_path[len("/api/problems/") :]
                parts = [p for p in rest.split("/") if p]
                if len(parts) == 1:
                    problem_id = parts[0]
                    if method == "GET":
                        return self._get_problem(user, problem_id)
                    if method == "PUT":
                        self.auth.require_instructor(user)
                        return self._update_problem(problem_id, body)
                    if method == "DELETE":
                        self.auth.require_instructor(user)
                        return self._delete_problem(problem_id)
                elif len(parts) == 2:
                    problem_id, action = parts[0], parts[1]
                    if method == "POST" and action == "publish":
                        self.auth.require_instructor(user)
                        return self._set_published(problem_id, True)
                    if method == "POST" and action == "unpublish":
                        self.auth.require_instructor(user)
                        return self._set_published(problem_id, False)
                    if action == "tests":
                        if method == "GET":
                            return self._get_problem_tests(user, problem_id, query)
                        if method == "PUT":
                            self.auth.require_instructor(user)
                            return self._update_problem_tests(problem_id, body)

            # ---- Submissions ----
            if clean_path == "/api/submissions":
                if method == "GET":
                    return self._list_submissions(user, query)
                if method == "POST":
                    return self._create_submission(user, body)

            if clean_path.startswith("/api/submissions/"):
                rest = clean_path[len("/api/submissions/") :]
                parts = [p for p in rest.split("/") if p]
                if len(parts) == 1 and method == "GET":
                    return self._get_submission(user, parts[0])
                if len(parts) == 2 and method == "GET":
                    sub_id, action = parts[0], parts[1]
                    if action == "status":
                        return self._get_submission_status(user, sub_id)
                    if action == "results":
                        return self._get_submission(user, sub_id)

            # ---- Dashboards ----
            if method == "GET" and clean_path == "/api/dashboard/student":
                return self._student_dashboard(user)

            if method == "GET" and clean_path == "/api/dashboard/instructor":
                self.auth.require_instructor(user)
                return self._instructor_dashboard()

            return 404, {"error": f"Endpoint not found: {method} {clean_path}"}

        except AuthError as exc:
            return exc.status_code, {"error": exc.message}
        except Exception as exc:
            return 500, {"error": f"Internal server error: {exc}"}

    # ---- Helpers ----
    def _student_status_map(self, student_id: str) -> Dict[str, str]:
        subs = [
            s
            for s in self.storage.list_submissions()
            if s.get("student_id") == student_id
        ]
        status_map: Dict[str, str] = {}
        for sub in subs:
            pid = sub.get("problem_id", "")
            if not pid:
                continue
            if sub.get("verdict") == VERDICT_ACCEPTED:
                status_map[pid] = "Solved"
            elif pid not in status_map:
                status_map[pid] = "Attempted"
        return status_map

    def _assign_test_ids(self, tests: List[Dict[str, Any]], test_type: str) -> List[Dict[str, Any]]:
        out = []
        for tc in tests:
            item = deepcopy(tc)
            if not item.get("id"):
                item["id"] = generate_id("tc")
            item["test_type"] = test_type
            out.append(item)
        return out

    # ---- Problem Handlers ----
    def _list_problems(
        self, user: Dict[str, Any], query: Dict[str, List[str]]
    ) -> Tuple[int, Dict[str, Any]]:
        problems = self.storage.list_problems()
        search = (query.get("search", [""])[0] or "").strip().lower()
        difficulty = (query.get("difficulty", [""])[0] or "").strip()
        tag = (query.get("tag", [""])[0] or "").strip().lower()

        if user["role"] == ROLE_STUDENT:
            problems = [p for p in problems if p.get("published", False)]

        if search:
            problems = [
                p
                for p in problems
                if search in p.get("title", "").lower()
                or search in p.get("description", "").lower()
                or any(search in t.lower() for t in p.get("tags", []))
            ]
        if difficulty:
            problems = [
                p for p in problems if p.get("difficulty", "").lower() == difficulty.lower()
            ]
        if tag:
            problems = [
                p
                for p in problems
                if any(t.lower() == tag for t in p.get("tags", []))
            ]

        if user["role"] == ROLE_INSTRUCTOR:
            return 200, {"problems": problems}

        status_map = self._student_status_map(user["id"])
        safe_list = [
            sanitize_problem_for_student(
                p, solved_status=status_map.get(p["id"], "Unsolved")
            )
            for p in problems
        ]
        return 200, {"problems": safe_list}

    def _get_problem(
        self, user: Dict[str, Any], problem_id: str
    ) -> Tuple[int, Dict[str, Any]]:
        problem = self.storage.get_problem(problem_id)
        if not problem:
            return 404, {"error": "Problem not found."}

        if user["role"] == ROLE_STUDENT:
            if not problem.get("published", False):
                return 404, {"error": "Problem not found."}
            status_map = self._student_status_map(user["id"])
            return 200, {
                "problem": sanitize_problem_for_student(
                    problem, solved_status=status_map.get(problem["id"], "Unsolved")
                )
            }

        return 200, {"problem": problem}

    def _create_problem(self, body: Any) -> Tuple[int, Dict[str, Any]]:
        ok, err, cleaned = validate_problem_payload(body, partial=False)
        if not ok:
            return 400, {"error": err}

        now = utc_now_iso()
        problem_id = generate_id("prob")
        cleaned["id"] = problem_id
        cleaned["created_at"] = now
        cleaned["updated_at"] = now
        cleaned["sample_tests"] = self._assign_test_ids(
            cleaned.get("sample_tests", []), "sample"
        )
        cleaned["hidden_tests"] = self._assign_test_ids(
            cleaned.get("hidden_tests", []), "hidden"
        )

        created = self.storage.create_problem(cleaned)
        return 201, {"problem": created}

    def _update_problem(
        self, problem_id: str, body: Any
    ) -> Tuple[int, Dict[str, Any]]:
        existing = self.storage.get_problem(problem_id)
        if not existing:
            return 404, {"error": "Problem not found."}

        ok, err, cleaned = validate_problem_payload(body, partial=True)
        if not ok:
            return 400, {"error": err}

        updated = deepcopy(existing)
        updated.update(cleaned)
        if "sample_tests" in cleaned:
            updated["sample_tests"] = self._assign_test_ids(
                cleaned["sample_tests"], "sample"
            )
        if "hidden_tests" in cleaned:
            updated["hidden_tests"] = self._assign_test_ids(
                cleaned["hidden_tests"], "hidden"
            )
        updated["updated_at"] = utc_now_iso()

        saved = self.storage.update_problem(problem_id, updated)
        return 200, {"problem": saved}

    def _delete_problem(self, problem_id: str) -> Tuple[int, Dict[str, Any]]:
        deleted = self.storage.delete_problem(problem_id)
        if not deleted:
            return 404, {"error": "Problem not found."}
        return 200, {"deleted": True, "id": problem_id}

    def _set_published(
        self, problem_id: str, published: bool
    ) -> Tuple[int, Dict[str, Any]]:
        existing = self.storage.get_problem(problem_id)
        if not existing:
            return 404, {"error": "Problem not found."}

        existing["published"] = published
        existing["updated_at"] = utc_now_iso()
        saved = self.storage.update_problem(problem_id, existing)
        return 200, {"problem": saved}

    def _get_problem_tests(
        self, user: Dict[str, Any], problem_id: str, query: Dict[str, List[str]]
    ) -> Tuple[int, Dict[str, Any]]:
        problem = self.storage.get_problem(problem_id)
        if not problem:
            return 404, {"error": "Problem not found."}

        requested_type = (query.get("type", [""])[0] or "").strip().lower()
        if user["role"] == ROLE_STUDENT:
            if not problem.get("published", False):
                return 404, {"error": "Problem not found."}
            if requested_type == "hidden":
                return 403, {"error": "Forbidden: Hidden test cases are restricted to instructors."}
            return 200, {
                "sample_tests": deepcopy(problem.get("sample_tests", [])),
                "hidden_test_count": len(problem.get("hidden_tests", [])),
            }

        return 200, {
            "sample_tests": deepcopy(problem.get("sample_tests", [])),
            "hidden_tests": deepcopy(problem.get("hidden_tests", [])),
        }

    def _update_problem_tests(
        self, problem_id: str, body: Any
    ) -> Tuple[int, Dict[str, Any]]:
        existing = self.storage.get_problem(problem_id)
        if not existing:
            return 404, {"error": "Problem not found."}
        if not isinstance(body, dict):
            return 400, {"error": "Request body must be a JSON object."}

        updated = deepcopy(existing)

        for key, ttype in (("sample_tests", "sample"), ("hidden_tests", "hidden")):
            if key in body:
                raw_list = body[key]
                if not isinstance(raw_list, list):
                    return 400, {"error": f"'{key}' must be an array."}
                validated = []
                for idx, item in enumerate(raw_list):
                    ok, err, norm = validate_test_case(item, expected_type=ttype)
                    if not ok:
                        return 400, {"error": f"{key}[{idx}]: {err}"}
                    validated.append(norm)
                updated[key] = self._assign_test_ids(validated, ttype)

        updated["updated_at"] = utc_now_iso()
        saved = self.storage.update_problem(problem_id, updated)
        return 200, {
            "problem": saved,
            "sample_tests": saved["sample_tests"],
            "hidden_tests": saved["hidden_tests"],
        }

    # ---- Submission Handlers ----
    def _create_submission(
        self, user: Dict[str, Any], body: Any
    ) -> Tuple[int, Dict[str, Any]]:
        if not isinstance(body, dict):
            return 400, {"error": "Request body must be a JSON object."}

        problem_id = str(body.get("problem_id", "")).strip()
        code = body.get("code")

        if not problem_id:
            return 400, {"error": "problem_id is required."}
        if not isinstance(code, str) or not code.strip():
            return 400, {"error": "Submission code cannot be empty."}
        if len(code) > 50000:
            return 400, {"error": "Submission code exceeds maximum allowed length (50,000 chars)."}

        problem = self.storage.get_problem(problem_id)
        if not problem:
            return 404, {"error": "Problem not found."}
        if user["role"] == ROLE_STUDENT and not problem.get("published", False):
            return 404, {"error": "Problem not found."}

        sample_tests = problem.get("sample_tests", [])
        hidden_tests = problem.get("hidden_tests", [])
        all_tests = [
            {**tc, "test_type": "sample"} for tc in sample_tests
        ] + [
            {**tc, "test_type": "hidden"} for tc in hidden_tests
        ]

        if not all_tests:
            return 400, {"error": "This problem has no test cases configured yet."}

        submission_id = generate_id("sub")
        submission = {
            "id": submission_id,
            "student_id": user["id"],
            "student_name": user["name"],
            "problem_id": problem_id,
            "problem_title": problem["title"],
            "code": code,
            "submitted_at": utc_now_iso(),
            "verdict": VERDICT_QUEUED,
            "execution_time_ms": 0.0,
            "passed_count": 0,
            "total_count": len(all_tests),
            "error_message": "",
            "summary_message": "Queued for evaluation...",
            "test_results": [],
        }
        self.storage.create_submission(submission)

        if os.environ.get("VERCEL") == "1":
            self._run_judge_background(submission_id, problem, all_tests, code)
            submission = self.storage.get_submission(submission_id) or submission
        else:
            worker = threading.Thread(
                target=self._run_judge_background,
                args=(submission_id, problem, all_tests, code),
                daemon=True,
            )
            worker.start()

        response_sub = (
            submission
            if user["role"] == ROLE_INSTRUCTOR
            else sanitize_submission_for_student(submission, problem["title"])
        )
        return 201, {"submission": response_sub}

    def _run_judge_background(
        self,
        submission_id: str,
        problem: Dict[str, Any],
        all_tests: List[Dict[str, Any]],
        code: str,
    ) -> None:
        try:
            if self.queue_delay_sec > 0:
                time.sleep(self.queue_delay_sec)

            self.storage.update_submission(
                submission_id,
                {
                    "verdict": VERDICT_RUNNING,
                    "summary_message": f"Running against {len(all_tests)} test cases...",
                },
            )

            result = self.judge.evaluate(
                code=code,
                function_name=problem["function_name"],
                test_cases=all_tests,
                time_limit=float(problem.get("time_limit", 2.0)),
                float_tolerance=float(problem.get("float_tolerance", 1e-6)),
                order_insensitive=bool(problem.get("order_insensitive", False)),
            )

            self.storage.update_submission(
                submission_id,
                {
                    "verdict": result["verdict"],
                    "passed_count": result["passed_count"],
                    "total_count": result["total_count"],
                    "execution_time_ms": result["execution_time_ms"],
                    "error_message": result["error_message"],
                    "summary_message": result["summary_message"],
                    "test_results": result["test_results"],
                },
            )
        except Exception as exc:
            self.storage.update_submission(
                submission_id,
                {
                    "verdict": VERDICT_INTERNAL_ERROR,
                    "error_message": f"Judge execution failed: {exc}",
                    "summary_message": "Internal Error while evaluating submission.",
                },
            )

    def _list_submissions(
        self, user: Dict[str, Any], query: Dict[str, List[str]]
    ) -> Tuple[int, Dict[str, Any]]:
        subs = self.storage.list_submissions()
        problem_map = {p["id"]: p["title"] for p in self.storage.list_problems()}

        problem_filter = (query.get("problem_id", [""])[0] or "").strip()
        verdict_filter = (query.get("verdict", [""])[0] or "").strip()
        student_filter = (query.get("student_id", [""])[0] or "").strip()

        if user["role"] == ROLE_STUDENT:
            subs = [s for s in subs if s.get("student_id") == user["id"]]
        elif student_filter:
            subs = [s for s in subs if s.get("student_id") == student_filter]

        if problem_filter:
            subs = [s for s in subs if s.get("problem_id") == problem_filter]
        if verdict_filter:
            subs = [
                s
                for s in subs
                if s.get("verdict", "").lower() == verdict_filter.lower()
            ]

        if user["role"] == ROLE_INSTRUCTOR:
            for s in subs:
                if s["problem_id"] in problem_map:
                    s["problem_title"] = problem_map[s["problem_id"]]
            return 200, {"submissions": subs}

        safe_subs = [
            sanitize_submission_for_student(
                s, problem_title=problem_map.get(s["problem_id"], s.get("problem_title", ""))
            )
            for s in subs
        ]
        return 200, {"submissions": safe_subs}

    def _get_submission(
        self, user: Dict[str, Any], submission_id: str
    ) -> Tuple[int, Dict[str, Any]]:
        sub = self.storage.get_submission(submission_id)
        if not sub:
            return 404, {"error": "Submission not found."}
        self.auth.require_submission_access(user, sub)

        problem = self.storage.get_problem(sub["problem_id"])
        title = problem["title"] if problem else sub.get("problem_title", "")

        if user["role"] == ROLE_INSTRUCTOR:
            sub["problem_title"] = title
            return 200, {"submission": sub}

        return 200, {
            "submission": sanitize_submission_for_student(sub, problem_title=title)
        }

    def _get_submission_status(
        self, user: Dict[str, Any], submission_id: str
    ) -> Tuple[int, Dict[str, Any]]:
        sub = self.storage.get_submission(submission_id)
        if not sub:
            return 404, {"error": "Submission not found."}
        self.auth.require_submission_access(user, sub)

        problem = self.storage.get_problem(sub["problem_id"])
        title = problem["title"] if problem else sub.get("problem_title", "")
        safe_or_full = (
            sub
            if user["role"] == ROLE_INSTRUCTOR
            else sanitize_submission_for_student(sub, problem_title=title)
        )
        return 200, {
            "id": safe_or_full["id"],
            "problem_id": safe_or_full["problem_id"],
            "problem_title": title,
            "verdict": safe_or_full["verdict"],
            "is_final": safe_or_full["verdict"] in FINAL_VERDICTS,
            "passed_count": safe_or_full["passed_count"],
            "total_count": safe_or_full["total_count"],
            "execution_time_ms": safe_or_full["execution_time_ms"],
            "error_message": safe_or_full["error_message"],
            "summary_message": safe_or_full["summary_message"],
            "submitted_at": safe_or_full["submitted_at"],
            "test_results": safe_or_full["test_results"],
        }

    # ---- Dashboard Handlers ----
    def _student_dashboard(self, user: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
        published = [
            p for p in self.storage.list_problems() if p.get("published", False)
        ]
        status_map = self._student_status_map(user["id"])
        my_subs = [
            s
            for s in self.storage.list_submissions()
            if s.get("student_id") == user["id"]
        ]
        problem_map = {p["id"]: p["title"] for p in published}

        solved_count = sum(
            1 for p in published if status_map.get(p["id"]) == "Solved"
        )
        attempted_count = sum(
            1 for p in published if status_map.get(p["id"]) in ("Solved", "Attempted")
        )
        total_count = len(published)
        progress_percent = (
            round((solved_count / total_count) * 100.0, 1) if total_count > 0 else 0.0
        )

        recent_subs = [
            sanitize_submission_for_student(
                s, problem_title=problem_map.get(s["problem_id"], s.get("problem_title", ""))
            )
            for s in my_subs[:8]
        ]

        problem_progress = [
            {
                "id": p["id"],
                "title": p["title"],
                "difficulty": p["difficulty"],
                "tags": p.get("tags", []),
                "status": status_map.get(p["id"], "Unsolved"),
            }
            for p in published
        ]

        return 200, {
            "stats": {
                "total_problems": total_count,
                "solved_problems": solved_count,
                "attempted_problems": attempted_count,
                "total_submissions": len(my_subs),
                "progress_percent": progress_percent,
            },
            "recent_submissions": recent_subs,
            "problem_progress": problem_progress,
        }

    def _instructor_dashboard(self) -> Tuple[int, Dict[str, Any]]:
        problems = self.storage.list_problems()
        users = self.storage.list_users()
        subs = self.storage.list_submissions()
        students = [u for u in users if u.get("role") == ROLE_STUDENT]

        accepted_count = sum(
            1 for s in subs if s.get("verdict") == VERDICT_ACCEPTED
        )
        total_subs = len(subs)
        acceptance_rate = (
            round((accepted_count / total_subs) * 100.0, 1) if total_subs > 0 else 0.0
        )

        problem_map = {p["id"]: p["title"] for p in problems}
        problem_stats = []
        for p in problems:
            p_subs = [s for s in subs if s.get("problem_id") == p["id"]]
            p_acc = sum(1 for s in p_subs if s.get("verdict") == VERDICT_ACCEPTED)
            problem_stats.append(
                {
                    "id": p["id"],
                    "title": p["title"],
                    "difficulty": p["difficulty"],
                    "published": bool(p.get("published", False)),
                    "sample_test_count": len(p.get("sample_tests", [])),
                    "hidden_test_count": len(p.get("hidden_tests", [])),
                    "total_submissions": len(p_subs),
                    "accepted_submissions": p_acc,
                    "pass_rate": round((p_acc / len(p_subs)) * 100.0, 1)
                    if p_subs
                    else 0.0,
                }
            )

        recent_activity = []
        for s in subs[:10]:
            item = deepcopy(s)
            item["problem_title"] = problem_map.get(
                s["problem_id"], s.get("problem_title", "")
            )
            recent_activity.append(item)

        return 200, {
            "stats": {
                "total_problems": len(problems),
                "published_problems": sum(
                    1 for p in problems if p.get("published", False)
                ),
                "total_students": len(students),
                "total_submissions": total_subs,
                "accepted_submissions": accepted_count,
                "acceptance_rate": acceptance_rate,
            },
            "recent_activity": recent_activity,
            "problem_stats": problem_stats,
        }
