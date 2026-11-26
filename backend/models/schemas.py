"""Domain constants and payload validation for CodeJudge Engine."""

import json
import re
from typing import Any, Dict, List, Tuple

ROLE_INSTRUCTOR = "INSTRUCTOR"
ROLE_STUDENT = "STUDENT"
VALID_ROLES = {ROLE_INSTRUCTOR, ROLE_STUDENT}

VERDICT_PENDING = "Pending"
VERDICT_QUEUED = "Queued"
VERDICT_RUNNING = "Running"
VERDICT_ACCEPTED = "Accepted"
VERDICT_WRONG_ANSWER = "Wrong Answer"
VERDICT_RUNTIME_ERROR = "Runtime Error"
VERDICT_SYNTAX_ERROR = "Syntax Error"
VERDICT_TLE = "Time Limit Exceeded"
VERDICT_INTERNAL_ERROR = "Internal Error"

ACTIVE_VERDICTS = {VERDICT_PENDING, VERDICT_QUEUED, VERDICT_RUNNING}
FINAL_VERDICTS = {
    VERDICT_ACCEPTED,
    VERDICT_WRONG_ANSWER,
    VERDICT_RUNTIME_ERROR,
    VERDICT_SYNTAX_ERROR,
    VERDICT_TLE,
    VERDICT_INTERNAL_ERROR,
}

VALID_DIFFICULTIES = {"Easy", "Medium", "Hard"}
VALID_TEST_TYPES = {"sample", "hidden"}

IDENTIFIER_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


def validate_test_case(tc: Any, expected_type: str = "") -> Tuple[bool, str, Dict[str, Any]]:
    """Validate a single test case dictionary and normalize its fields."""
    if not isinstance(tc, dict):
        return False, "Test case must be an object.", {}

    test_type = str(tc.get("test_type", expected_type or "sample")).strip().lower()
    if test_type not in VALID_TEST_TYPES:
        return False, "Test type must be 'sample' or 'hidden'.", {}

    if "input_args" not in tc:
        return False, "Test case must include 'input_args'.", {}

    input_args = tc["input_args"]
    if isinstance(input_args, str):
        try:
            input_args = json.loads(input_args)
        except json.JSONDecodeError as exc:
            return False, f"Invalid JSON in input_args: {exc.msg}.", {}

    if not isinstance(input_args, list):
        return False, "input_args must be a JSON array of positional arguments.", {}

    if "expected_output" not in tc:
        return False, "Test case must include 'expected_output'.", {}

    expected_output = tc["expected_output"]
    if isinstance(expected_output, str) and tc.get("parse_expected_json"):
        try:
            expected_output = json.loads(expected_output)
        except json.JSONDecodeError as exc:
            return False, f"Invalid JSON in expected_output: {exc.msg}.", {}

    # Ensure JSON serializability
    try:
        json.dumps(input_args)
        json.dumps(expected_output)
    except (TypeError, ValueError) as exc:
        return False, f"Test case values must be JSON-serializable: {exc}.", {}

    normalized = {
        "id": str(tc.get("id", "")).strip(),
        "input_args": input_args,
        "expected_output": expected_output,
        "description": str(tc.get("description", "")).strip(),
        "test_type": test_type,
    }
    return True, "", normalized


def validate_problem_payload(payload: Any, partial: bool = False) -> Tuple[bool, str, Dict[str, Any]]:
    """Validate problem creation or update payload."""
    if not isinstance(payload, dict):
        return False, "Request body must be a JSON object.", {}

    required = [
        "title",
        "description",
        "markdown_statement",
        "difficulty",
        "function_name",
    ]
    if not partial:
        for field in required:
            val = payload.get(field)
            if not isinstance(val, str) or not val.strip():
                return False, f"Field '{field}' is required and must be a non-empty string.", {}

    cleaned: Dict[str, Any] = {}

    for text_field in (
        "title",
        "description",
        "markdown_statement",
        "function_signature",
        "starter_code",
        "constraints",
        "input_description",
        "output_description",
    ):
        if text_field in payload:
            val = payload[text_field]
            if not isinstance(val, str):
                return False, f"Field '{text_field}' must be a string.", {}
            if text_field in {"title", "description", "markdown_statement"} and not val.strip():
                return False, f"Field '{text_field}' cannot be empty.", {}
            cleaned[text_field] = val.strip() if text_field in {"title", "description"} else val

    if "difficulty" in payload:
        diff = str(payload["difficulty"]).strip()
        if diff not in VALID_DIFFICULTIES:
            return False, "Difficulty must be Easy, Medium, or Hard.", {}
        cleaned["difficulty"] = diff

    if "function_name" in payload:
        fname = str(payload["function_name"]).strip()
        if not IDENTIFIER_RE.match(fname):
            return False, "function_name must be a valid Python identifier.", {}
        cleaned["function_name"] = fname

    if "tags" in payload:
        tags = payload["tags"]
        if isinstance(tags, str):
            tags = [t.strip() for t in tags.split(",") if t.strip()]
        if not isinstance(tags, list) or not all(isinstance(t, str) for t in tags):
            return False, "tags must be a list of strings.", {}
        cleaned["tags"] = [t.strip() for t in tags if t.strip()]

    if "time_limit" in payload:
        try:
            tl = float(payload["time_limit"])
        except (TypeError, ValueError):
            return False, "time_limit must be a positive number (seconds).", {}
        if tl <= 0 or tl > 30:
            return False, "time_limit must be between 0.1 and 30 seconds.", {}
        cleaned["time_limit"] = tl

    if "float_tolerance" in payload:
        tol = payload["float_tolerance"]
        if tol is None:
            cleaned["float_tolerance"] = 1e-6
        else:
            try:
                tol_val = float(tol)
            except (TypeError, ValueError):
                return False, "float_tolerance must be a non-negative number.", {}
            if tol_val < 0 or tol_val > 1:
                return False, "float_tolerance must be between 0 and 1.", {}
            cleaned["float_tolerance"] = tol_val

    if "order_insensitive" in payload:
        cleaned["order_insensitive"] = bool(payload["order_insensitive"])

    if "published" in payload:
        cleaned["published"] = bool(payload["published"])

    for test_key, expected_type in (("sample_tests", "sample"), ("hidden_tests", "hidden")):
        if test_key in payload:
            raw_tests = payload[test_key]
            if not isinstance(raw_tests, list):
                return False, f"'{test_key}' must be an array.", {}
            parsed_tests: List[Dict[str, Any]] = []
            for idx, tc in enumerate(raw_tests):
                ok, err, norm = validate_test_case(tc, expected_type=expected_type)
                if not ok:
                    return False, f"{test_key}[{idx}]: {err}", {}
                parsed_tests.append(norm)
            cleaned[test_key] = parsed_tests

    # Default derived fields for new problems
    if not partial:
        fname = cleaned["function_name"]
        cleaned.setdefault("function_signature", f"def {fname}(*args):")
        cleaned.setdefault("starter_code", f"{cleaned['function_signature']}\n    # Write your solution here\n    pass\n")
        cleaned.setdefault("constraints", "Standard Python 3 execution constraints apply.")
        cleaned.setdefault("input_description", "See problem statement and sample test cases.")
        cleaned.setdefault("output_description", "Return the expected Python value.")
        cleaned.setdefault("tags", [])
        cleaned.setdefault("time_limit", 2.0)
        cleaned.setdefault("float_tolerance", 1e-6)
        cleaned.setdefault("order_insensitive", False)
        cleaned.setdefault("published", False)
        cleaned.setdefault("sample_tests", [])
        cleaned.setdefault("hidden_tests", [])

    return True, "", cleaned
