"""Shared utility functions and student sanitization helpers."""

from copy import deepcopy
from datetime import datetime, timezone
from typing import Any, Dict, Optional
import uuid


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def generate_id(prefix: str) -> str:
    """Generate a short readable unique identifier."""
    return f"{prefix}_{uuid.uuid4().hex[:10]}"


def sanitize_problem_for_student(
    problem: Dict[str, Any], solved_status: Optional[str] = None
) -> Dict[str, Any]:
    """Return a student-safe view of a problem with all hidden test data stripped."""
    hidden_tests = problem.get("hidden_tests", [])
    safe = {
        "id": problem["id"],
        "title": problem["title"],
        "description": problem["description"],
        "markdown_statement": problem["markdown_statement"],
        "difficulty": problem["difficulty"],
        "tags": list(problem.get("tags", [])),
        "function_name": problem["function_name"],
        "function_signature": problem.get("function_signature", ""),
        "starter_code": problem.get("starter_code", ""),
        "constraints": problem.get("constraints", ""),
        "input_description": problem.get("input_description", ""),
        "output_description": problem.get("output_description", ""),
        "sample_tests": deepcopy(problem.get("sample_tests", [])),
        "hidden_test_count": len(hidden_tests),
        "time_limit": problem.get("time_limit", 2.0),
        "float_tolerance": problem.get("float_tolerance", 1e-6),
        "order_insensitive": bool(problem.get("order_insensitive", False)),
        "published": bool(problem.get("published", False)),
        "created_at": problem.get("created_at", ""),
        "updated_at": problem.get("updated_at", ""),
    }
    if solved_status is not None:
        safe["solved_status"] = solved_status
    return safe


def sanitize_submission_for_student(
    submission: Dict[str, Any], problem_title: Optional[str] = None
) -> Dict[str, Any]:
    """Return a student-safe view of a submission without exposing hidden test inputs or expected values."""
    safe_tests = []
    for item in submission.get("test_results", []):
        test_type = item.get("test_type", "hidden")
        if test_type == "sample":
            safe_tests.append(
                {
                    "test_index": item.get("test_index"),
                    "test_type": "sample",
                    "passed": bool(item.get("passed", False)),
                    "verdict": item.get("verdict", ""),
                    "execution_time_ms": item.get("execution_time_ms", 0.0),
                    "input_args": deepcopy(item.get("input_args")),
                    "expected_output": deepcopy(item.get("expected_output")),
                    "actual_output": deepcopy(item.get("actual_output")),
                    "stdout": item.get("stdout", ""),
                    "error": item.get("error", ""),
                }
            )
        else:
            # Never expose input_args, expected_output, actual_output, or stdout/stderr for hidden tests
            safe_tests.append(
                {
                    "test_index": item.get("test_index"),
                    "test_type": "hidden",
                    "passed": bool(item.get("passed", False)),
                    "verdict": item.get("verdict", ""),
                    "execution_time_ms": item.get("execution_time_ms", 0.0),
                }
            )

    # Avoid exposing hidden expected outputs or hidden inputs in student error_message
    raw_error = submission.get("error_message", "")
    verdict = submission.get("verdict", "Pending")
    raw_results = submission.get("test_results", [])
    first_failed = next((r for r in raw_results if not r.get("passed", False)), None)
    if first_failed and first_failed.get("test_type") == "hidden" and verdict == "Wrong Answer":
        safe_error_message = "Output did not match expected result on a hidden test case."
    else:
        safe_error_message = raw_error

    result = {
        "id": submission["id"],
        "student_id": submission["student_id"],
        "student_name": submission.get("student_name", ""),
        "problem_id": submission["problem_id"],
        "problem_title": problem_title if problem_title is not None else submission.get("problem_title", ""),
        "code": submission.get("code", ""),
        "submitted_at": submission.get("submitted_at", ""),
        "verdict": verdict,
        "execution_time_ms": submission.get("execution_time_ms", 0.0),
        "passed_count": submission.get("passed_count", 0),
        "total_count": submission.get("total_count", 0),
        "error_message": safe_error_message,
        "summary_message": submission.get("summary_message", ""),
        "test_results": safe_tests,
    }
    return result
