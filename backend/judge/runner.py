"""
Subprocess-based Python Judge Engine.

IMPORTANT SECURITY NOTE:
This judge runs student Python code via subprocess on the host OS for trusted
classroom/demo use. It is NOT a hardened security sandbox. See
docs/security-limitations.md for full details.
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from typing import Any, Callable, Dict, List, Optional

from backend.comparator.comparator import OutputComparator
from backend.models.schemas import (
    VERDICT_ACCEPTED,
    VERDICT_INTERNAL_ERROR,
    VERDICT_RUNNING,
    VERDICT_RUNTIME_ERROR,
    VERDICT_SYNTAX_ERROR,
    VERDICT_TLE,
    VERDICT_WRONG_ANSWER,
)

MAX_OUTPUT_CHARS = 4096

HARNESS_TEMPLATE = '''import importlib.util
import json
import math
import os
import sys
import time
import traceback

def normalize_value(val):
    if isinstance(val, tuple):
        return [normalize_value(x) for x in val]
    if isinstance(val, list):
        return [normalize_value(x) for x in val]
    if isinstance(val, dict):
        return {str(k): normalize_value(v) for k, v in val.items()}
    return val

def main():
    work_dir = os.path.dirname(os.path.abspath(__file__))
    payload_path = os.path.join(work_dir, "test_input.json")
    result_path = os.path.join(work_dir, "test_result.json")
    sub_path = os.path.join(work_dir, "submission.py")

    with open(payload_path, "r", encoding="utf-8") as f:
        payload = json.load(f)

    func_name = payload["function_name"]
    args = payload["input_args"]

    try:
        spec = importlib.util.spec_from_file_location("submission", sub_path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
    except SyntaxError as exc:
        out = {
            "status": "syntax_error",
            "error": f"SyntaxError: {exc.msg} (line {exc.lineno})",
            "elapsed_ms": 0.0,
        }
        with open(result_path, "w", encoding="utf-8") as f:
            json.dump(out, f)
        return
    except BaseException as exc:
        out = {
            "status": "runtime_error",
            "error": f"{type(exc).__name__}: {exc}",
            "traceback": traceback.format_exc(limit=4),
            "elapsed_ms": 0.0,
        }
        with open(result_path, "w", encoding="utf-8") as f:
            json.dump(out, f)
        return

    fn = getattr(module, func_name, None)
    if fn is None or not callable(fn):
        out = {
            "status": "runtime_error",
            "error": f"Function '{func_name}' was not found or is not callable in submission.",
            "elapsed_ms": 0.0,
        }
        with open(result_path, "w", encoding="utf-8") as f:
            json.dump(out, f)
        return

    start = time.perf_counter()
    try:
        ret = fn(*args) if isinstance(args, list) else fn(args)
        elapsed_ms = round((time.perf_counter() - start) * 1000.0, 3)
    except BaseException as exc:
        elapsed_ms = round((time.perf_counter() - start) * 1000.0, 3)
        out = {
            "status": "runtime_error",
            "error": f"{type(exc).__name__}: {exc}",
            "traceback": traceback.format_exc(limit=4),
            "elapsed_ms": elapsed_ms,
        }
        with open(result_path, "w", encoding="utf-8") as f:
            json.dump(out, f)
        return

    try:
        normalized = normalize_value(ret)
        # Validate JSON serializability (disallow NaN/Inf silently failing strict JSON)
        serialized = json.dumps({"status": "ok", "value": normalized, "elapsed_ms": elapsed_ms}, allow_nan=False)
        with open(result_path, "w", encoding="utf-8") as f:
            f.write(serialized)
    except (TypeError, ValueError) as exc:
        out = {
            "status": "runtime_error",
            "error": f"Return value is not JSON-serializable: {exc}",
            "elapsed_ms": elapsed_ms,
        }
        with open(result_path, "w", encoding="utf-8") as f:
            json.dump(out, f)

if __name__ == "__main__":
    main()
'''


def _make_preexec_fn(time_limit_sec: float) -> Optional[Callable[[], None]]:
    """Create POSIX resource-limit hook when running on Unix-like systems."""
    if os.name != "posix":
        return None
    try:
        import resource
    except ImportError:
        return None

    cpu_limit = max(1, int(time_limit_sec) + 1)
    mem_limit = 512 * 1024 * 1024  # 512 MB virtual address space cap
    fsize_limit = 8 * 1024 * 1024  # 8 MB max file creation inside temp dir

    def _apply_limits() -> None:
        for res_name, soft, hard in (
            ("RLIMIT_CPU", cpu_limit, cpu_limit + 1),
            ("RLIMIT_FSIZE", fsize_limit, fsize_limit),
            ("RLIMIT_AS", mem_limit, mem_limit),
        ):
            res_id = getattr(resource, res_name, None)
            if res_id is not None:
                try:
                    resource.setrlimit(res_id, (soft, hard))
                except (ValueError, OSError):
                    pass

    return _apply_limits


def _truncate_text(text: str, limit: int = MAX_OUTPUT_CHARS) -> str:
    if not text:
        return ""
    if len(text) <= limit:
        return text
    return text[:limit] + "\n... [output truncated]"


class JudgeEngine:
    """Executes Python function submissions in isolated temporary directories."""

    def __init__(self, python_executable: Optional[str] = None) -> None:
        self.python_executable = python_executable or sys.executable

    def evaluate(
        self,
        code: str,
        function_name: str,
        test_cases: List[Dict[str, Any]],
        time_limit: float = 2.0,
        float_tolerance: float = 1e-6,
        order_insensitive: bool = False,
        on_progress: Optional[Callable[[str], None]] = None,
    ) -> Dict[str, Any]:
        """
        Evaluate student Python code against provided test cases.

        Returns a verdict payload dict containing verdict, passed_count,
        total_count, execution_time_ms, error_message, summary_message,
        and per-test results.
        """
        if not isinstance(code, str) or not code.strip():
            return {
                "verdict": VERDICT_SYNTAX_ERROR,
                "passed_count": 0,
                "total_count": len(test_cases),
                "execution_time_ms": 0.0,
                "error_message": "Submission code cannot be empty.",
                "summary_message": "Syntax Error: Submission code is empty.",
                "test_results": [],
            }

        if not test_cases:
            return {
                "verdict": VERDICT_INTERNAL_ERROR,
                "passed_count": 0,
                "total_count": 0,
                "execution_time_ms": 0.0,
                "error_message": "No test cases are configured for this problem.",
                "summary_message": "Internal Error: No test cases configured.",
                "test_results": [],
            }

        if on_progress:
            on_progress(VERDICT_RUNNING)

        # Step 1: Fast static syntax check
        try:
            compile(code, "<submission>", "exec")
        except SyntaxError as exc:
            err_msg = f"SyntaxError: {exc.msg} (line {exc.lineno or 1})"
            return {
                "verdict": VERDICT_SYNTAX_ERROR,
                "passed_count": 0,
                "total_count": len(test_cases),
                "execution_time_ms": 0.0,
                "error_message": err_msg,
                "summary_message": f"Syntax Error on line {exc.lineno or 1}: {exc.msg}",
                "test_results": [],
            }

        comparator = OutputComparator(
            float_tolerance=float_tolerance,
            order_insensitive=order_insensitive,
        )

        temp_dir = tempfile.mkdtemp(prefix="codejudge_")
        test_results: List[Dict[str, Any]] = []
        passed_count = 0
        total_count = len(test_cases)
        total_exec_ms = 0.0
        first_failure_verdict: Optional[str] = None
        first_failure_index: Optional[int] = None
        first_failure_error: str = ""

        try:
            sub_path = os.path.join(temp_dir, "submission.py")
            harness_path = os.path.join(temp_dir, "harness.py")
            input_path = os.path.join(temp_dir, "test_input.json")
            result_path = os.path.join(temp_dir, "test_result.json")

            with open(sub_path, "w", encoding="utf-8") as f:
                f.write(code)
            with open(harness_path, "w", encoding="utf-8") as f:
                f.write(HARNESS_TEMPLATE)

            preexec_fn = _make_preexec_fn(time_limit)

            for idx, tc in enumerate(test_cases, start=1):
                test_type = tc.get("test_type", "hidden")
                input_args = tc.get("input_args", [])
                expected_output = tc.get("expected_output")

                if os.path.exists(result_path):
                    os.remove(result_path)

                with open(input_path, "w", encoding="utf-8") as f:
                    json.dump(
                        {
                            "function_name": function_name,
                            "input_args": input_args,
                        },
                        f,
                    )

                wall_start = time.perf_counter()
                try:
                    proc = subprocess.run(
                        [self.python_executable, harness_path],
                        cwd=temp_dir,
                        capture_output=True,
                        text=True,
                        timeout=time_limit,
                        preexec_fn=preexec_fn,
                    )
                    wall_ms = round((time.perf_counter() - wall_start) * 1000.0, 3)
                except subprocess.TimeoutExpired as exc:
                    wall_ms = round(time_limit * 1000.0, 3)
                    total_exec_ms += wall_ms
                    err_msg = f"Execution exceeded the {time_limit:.2f}s time limit."
                    test_results.append(
                        {
                            "test_index": idx,
                            "test_type": test_type,
                            "passed": False,
                            "verdict": VERDICT_TLE,
                            "execution_time_ms": wall_ms,
                            "input_args": input_args,
                            "expected_output": expected_output,
                            "actual_output": None,
                            "stdout": _truncate_text((exc.stdout or "") if isinstance(exc.stdout, str) else ""),
                            "stderr": _truncate_text((exc.stderr or "") if isinstance(exc.stderr, str) else ""),
                            "error": err_msg,
                        }
                    )
                    if first_failure_verdict is None:
                        first_failure_verdict = VERDICT_TLE
                        first_failure_index = idx
                        first_failure_error = err_msg
                    # Stop running additional tests after a timeout so infinite loops do not stall the queue
                    for rem_idx in range(idx + 1, total_count + 1):
                        rem_tc = test_cases[rem_idx - 1]
                        test_results.append(
                            {
                                "test_index": rem_idx,
                                "test_type": rem_tc.get("test_type", "hidden"),
                                "passed": False,
                                "verdict": VERDICT_TLE,
                                "execution_time_ms": 0.0,
                                "input_args": rem_tc.get("input_args", []),
                                "expected_output": rem_tc.get("expected_output"),
                                "actual_output": None,
                                "stdout": "",
                                "stderr": "",
                                "error": "Skipped after prior Time Limit Exceeded.",
                            }
                        )
                    break

                stdout_text = _truncate_text(proc.stdout)
                stderr_text = _truncate_text(proc.stderr)

                if not os.path.exists(result_path):
                    err_msg = stderr_text.strip() or f"Process exited with code {proc.returncode} without producing output."
                    total_exec_ms += wall_ms
                    test_results.append(
                        {
                            "test_index": idx,
                            "test_type": test_type,
                            "passed": False,
                            "verdict": VERDICT_RUNTIME_ERROR,
                            "execution_time_ms": wall_ms,
                            "input_args": input_args,
                            "expected_output": expected_output,
                            "actual_output": None,
                            "stdout": stdout_text,
                            "stderr": stderr_text,
                            "error": err_msg,
                        }
                    )
                    if first_failure_verdict is None:
                        first_failure_verdict = VERDICT_RUNTIME_ERROR
                        first_failure_index = idx
                        first_failure_error = err_msg
                    continue

                try:
                    with open(result_path, "r", encoding="utf-8") as f:
                        harness_out = json.load(f)
                except Exception as exc:
                    total_exec_ms += wall_ms
                    return {
                        "verdict": VERDICT_INTERNAL_ERROR,
                        "passed_count": passed_count,
                        "total_count": total_count,
                        "execution_time_ms": round(total_exec_ms, 2),
                        "error_message": f"Judge harness output error: {exc}",
                        "summary_message": "Internal Error while reading judge output.",
                        "test_results": test_results,
                    }

                elapsed_ms = float(harness_out.get("elapsed_ms", wall_ms))
                total_exec_ms += elapsed_ms
                status = harness_out.get("status")

                if status == "syntax_error":
                    err_msg = harness_out.get("error", "SyntaxError in submission.")
                    test_results.append(
                        {
                            "test_index": idx,
                            "test_type": test_type,
                            "passed": False,
                            "verdict": VERDICT_SYNTAX_ERROR,
                            "execution_time_ms": elapsed_ms,
                            "input_args": input_args,
                            "expected_output": expected_output,
                            "actual_output": None,
                            "stdout": stdout_text,
                            "stderr": stderr_text,
                            "error": err_msg,
                        }
                    )
                    if first_failure_verdict is None:
                        first_failure_verdict = VERDICT_SYNTAX_ERROR
                        first_failure_index = idx
                        first_failure_error = err_msg
                    continue

                if status == "runtime_error":
                    err_msg = harness_out.get("error", "Runtime error during execution.")
                    test_results.append(
                        {
                            "test_index": idx,
                            "test_type": test_type,
                            "passed": False,
                            "verdict": VERDICT_RUNTIME_ERROR,
                            "execution_time_ms": elapsed_ms,
                            "input_args": input_args,
                            "expected_output": expected_output,
                            "actual_output": None,
                            "stdout": stdout_text,
                            "stderr": stderr_text or harness_out.get("traceback", ""),
                            "error": err_msg,
                        }
                    )
                    if first_failure_verdict is None:
                        first_failure_verdict = VERDICT_RUNTIME_ERROR
                        first_failure_index = idx
                        first_failure_error = err_msg
                    continue

                actual_value = harness_out.get("value")
                matched, mismatch_reason = comparator.compare(actual_value, expected_output)
                if matched:
                    passed_count += 1
                    test_results.append(
                        {
                            "test_index": idx,
                            "test_type": test_type,
                            "passed": True,
                            "verdict": VERDICT_ACCEPTED,
                            "execution_time_ms": elapsed_ms,
                            "input_args": input_args,
                            "expected_output": expected_output,
                            "actual_output": actual_value,
                            "stdout": stdout_text,
                            "stderr": stderr_text,
                            "error": "",
                        }
                    )
                else:
                    test_results.append(
                        {
                            "test_index": idx,
                            "test_type": test_type,
                            "passed": False,
                            "verdict": VERDICT_WRONG_ANSWER,
                            "execution_time_ms": elapsed_ms,
                            "input_args": input_args,
                            "expected_output": expected_output,
                            "actual_output": actual_value,
                            "stdout": stdout_text,
                            "stderr": stderr_text,
                            "error": mismatch_reason,
                        }
                    )
                    if first_failure_verdict is None:
                        first_failure_verdict = VERDICT_WRONG_ANSWER
                        first_failure_index = idx
                        first_failure_error = mismatch_reason

        except Exception as exc:
            return {
                "verdict": VERDICT_INTERNAL_ERROR,
                "passed_count": passed_count,
                "total_count": total_count,
                "execution_time_ms": round(total_exec_ms, 2),
                "error_message": f"Judge internal error: {exc}",
                "summary_message": "Internal Error during evaluation.",
                "test_results": test_results,
            }
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)

        if first_failure_verdict is None:
            final_verdict = VERDICT_ACCEPTED
            summary_message = f"Accepted: All {total_count} test cases passed."
            error_message = ""
        else:
            final_verdict = first_failure_verdict
            summary_message = (
                f"{final_verdict} on test {first_failure_index} of {total_count}."
            )
            error_message = first_failure_error

        return {
            "verdict": final_verdict,
            "passed_count": passed_count,
            "total_count": total_count,
            "execution_time_ms": round(total_exec_ms, 2),
            "error_message": error_message,
            "summary_message": summary_message,
            "test_results": test_results,
        }
