# Judge Execution Contract & Output Comparator

## 1. Function Submission Contract

Students submit Python 3 module source code containing the problem's target function (for example, `def two_sum(nums, target):`).

Test cases specify:
- `input_args`: JSON array of positional arguments passed as `fn(*input_args)`.
- `expected_output`: Any JSON-serializable value (`int`, `float`, `str`, `bool`, `None`, `list`, `dict`).
- `test_type`: `"sample"` or `"hidden"`.

## 2. Execution Lifecycle

1. **Syntax Validation**: `compile(code, "<submission>", "exec")` runs first. Invalid syntax immediately produces `Syntax Error` with the line number and message.
2. **Temporary Directory**: `tempfile.mkdtemp(prefix="codejudge_")` creates an isolated working directory containing `submission.py`, `harness.py`, and `test_input.json`.
3. **Subprocess Invocation**: Each test case executes in a fresh `python3 harness.py` subprocess with:
   - `timeout=problem.time_limit`
   - POSIX `resource.setrlimit` caps (`RLIMIT_CPU`, `RLIMIT_AS`, `RLIMIT_FSIZE`) when supported
   - Truncated stdout/stderr capture (`MAX_OUTPUT_CHARS = 4096`)
4. **Result Extraction**: `harness.py` writes structured JSON to `test_result.json` so student `print()` calls go to `stdout` without corrupting return-value parsing.
5. **Cleanup**: `shutil.rmtree(temp_dir, ignore_errors=True)` always runs in `finally`.

## 3. Verdicts

| Verdict | Meaning |
| --- | --- |
| `Pending` | Initial record created before queueing |
| `Queued` | Accepted into background worker thread |
| `Running` | Judge actively running test cases |
| `Accepted` | All sample and hidden test cases passed |
| `Wrong Answer` | Function executed without crashing, but returned value did not match expected output |
| `Runtime Error` | Missing function, uncaught exception, or non-JSON-serializable return value |
| `Syntax Error` | Invalid Python syntax |
| `Time Limit Exceeded` | Subprocess exceeded `problem.time_limit` seconds and was terminated |
| `Internal Error` | Unexpected judge harness or configuration error |

## 4. Output Comparator Behavior

Implemented in `backend/comparator/comparator.py`:
- **Booleans vs Integers**: `True` and `1` are **not** equal; `False` and `0` are **not** equal.
- **`None`**: Matches only `None`.
- **Integers**: Exact equality when both values are `int`.
- **Floats (and `int` vs `float`)**: Compared using `math.isclose(actual, expected, rel_tol=tol, abs_tol=tol)` where `tol = problem.float_tolerance` (default `1e-6`).
- **Lists / Tuples**: Compared recursively element-by-element preserving order by default. If `problem.order_insensitive` is `true`, lists are matched regardless of element order.
- **Dictionaries**: Key sets must match exactly; values are compared recursively.
