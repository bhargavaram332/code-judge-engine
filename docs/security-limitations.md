# Security Limitations & Classroom Deployment Guidelines

## Important Security Notice

**CodeJudge Engine is designed strictly for trusted classroom and local demonstration use on an instructor's machine or private classroom LAN.**

**This judge is NOT a secure sandbox.**

## Why Subprocess Execution Is Not a Security Sandbox

- Submitted student Python code executes via `subprocess.run([sys.executable, ...])` on the host operating system.
- While the judge applies execution timeouts, stdout/stderr truncation, temporary working directories, and best-effort POSIX `resource.setrlimit` caps, **Python code running in a standard OS subprocess can still access local files, environment variables, system commands, and network sockets** unless wrapped in operating-system container/VM isolation (e.g., Docker with `--network=none`, gVisor, Firecracker, or seccomp-bpf jails).
- Import restrictions or AST blacklists inside Python do not constitute a secure sandbox and are intentionally **not** claimed as security boundaries here.

## Operational Rules

1. **Do NOT expose CodeJudge Engine to the public internet.**
2. Run the backend only on `localhost` or a trusted local classroom Wi-Fi network.
3. Review student submissions or run inside a disposable container/VM when evaluating untrusted code.

## Hidden Test Protection

- Hidden test inputs, expected outputs, actual outputs on hidden tests, and raw tracebacks containing hidden values are stripped by `backend/utils/helpers.py` (`sanitize_problem_for_student` and `sanitize_submission_for_student`) before leaving student-facing API endpoints.
- Role authorization (`INSTRUCTOR` vs `STUDENT`) is enforced on the Python backend for every protected route.
