# CodeJudge Engine — HTTP JSON API Reference

Base URL (local): `http://localhost:8000` (or `http://<LAN_IP>:8000` for mobile devices)

All protected endpoints require header:
`Authorization: Bearer <token>`

---

## 1. Health & Authentication

### `GET /api/health`
- **Auth**: Public
- **Response (`200`)**: `{ "status": "ok", "service": "CodeJudge Engine", "timestamp": "..." }`

### `GET /api/auth/roles`
- **Auth**: Public
- **Response (`200`)**: `{ "users": [ { "id", "name", "email", "role", "section" } ] }`

### `POST /api/auth/select-role`
- **Auth**: Public
- **Body**: `{ "role": "INSTRUCTOR" | "STUDENT", "user_id": "optional_user_id" }`
- **Response (`200`)**: `{ "token": "cj_...", "user": { ... } }`
- **Errors**: `400` invalid role, `404` unknown user

### `GET /api/auth/me` (alias: `GET /api/auth/role`)
- **Auth**: Bearer token
- **Response (`200`)**: `{ "user": { ... }, "role": "INSTRUCTOR" | "STUDENT" }`

### `POST /api/auth/logout`
- **Auth**: Bearer token
- **Response (`200`)**: `{ "logged_out": true }`

---

## 2. Problems

### `GET /api/problems`
- **Auth**: Bearer token
- **Query Params**: `search`, `difficulty` (`Easy|Medium|Hard`), `tag`
- **Behavior**:
  - **Instructor**: Returns all problems (including drafts) with `sample_tests` and `hidden_tests`.
  - **Student**: Returns only `published: true` problems; `hidden_tests` is stripped and replaced with `hidden_test_count` and `solved_status` (`Solved|Attempted|Unsolved`).

### `GET /api/problems/{problem_id}`
- **Auth**: Bearer token
- **Response (`200`)**: `{ "problem": { ... } }` (`hidden_tests` stripped for students; returns `404` if unpublished for students).

### `POST /api/problems`
- **Auth**: **Instructor only** (`403` for Students)
- **Body**: Problem fields (`title`, `description`, `markdown_statement`, `difficulty`, `function_name`, optional `tags`, `function_signature`, `starter_code`, `constraints`, `input_description`, `output_description`, `time_limit`, `float_tolerance`, `order_insensitive`, `published`, `sample_tests`, `hidden_tests`).
- **Response (`201`)**: `{ "problem": { ... } }`

### `PUT /api/problems/{problem_id}`
- **Auth**: **Instructor only** (`403` for Students)
- **Body**: Partial or full problem fields.
- **Response (`200`)**: `{ "problem": { ... } }`

### `DELETE /api/problems/{problem_id}`
- **Auth**: **Instructor only** (`403` for Students)
- **Response (`200`)**: `{ "deleted": true, "id": "..." }`

### `POST /api/problems/{problem_id}/publish` & `POST /api/problems/{problem_id}/unpublish`
- **Auth**: **Instructor only**
- **Response (`200`)**: `{ "problem": { ... } }`

---

## 3. Test Cases

### `GET /api/problems/{problem_id}/tests`
- **Auth**: Bearer token
- **Query Params**: `type=sample|hidden`
- **Behavior**:
  - **Instructor**: Returns `{ "sample_tests": [...], "hidden_tests": [...] }`.
  - **Student**: Returns `403` if `type=hidden`; otherwise returns only `{ "sample_tests": [...], "hidden_test_count": N }`.

### `PUT /api/problems/{problem_id}/tests`
- **Auth**: **Instructor only**
- **Body**: `{ "sample_tests": [...], "hidden_tests": [...] }`
- **Response (`200`)**: `{ "problem": {...}, "sample_tests": [...], "hidden_tests": [...] }`

---

## 4. Submissions

### `POST /api/submissions`
- **Auth**: Bearer token
- **Body**: `{ "problem_id": "prob_two_sum", "code": "def two_sum(nums, target): ..." }`
- **Response (`201`)**: `{ "submission": { ... } }` (immediately queued and evaluated asynchronously).

### `GET /api/submissions`
- **Auth**: Bearer token
- **Query Params**: `problem_id`, `verdict`, `student_id` (Instructor only)
- **Behavior**:
  - **Instructor**: Returns all matching submissions with full test details.
  - **Student**: Returns ONLY the authenticated student's own submissions, sanitized (hidden test inputs/expected outputs stripped).

### `GET /api/submissions/{submission_id}` (alias: `GET /api/submissions/{submission_id}/results`)
- **Auth**: Bearer token
- **Behavior**: Returns `403` if a student requests another student's submission. Hidden test inputs/outputs are stripped for students.

### `GET /api/submissions/{submission_id}/status`
- **Auth**: Bearer token
- **Response (`200`)**: Lightweight status payload with `id`, `verdict`, `is_final`, `passed_count`, `total_count`, `execution_time_ms`, `error_message`, `summary_message`, `submitted_at`, and sanitized/full `test_results`.

---

## 5. Dashboards

### `GET /api/dashboard/student`
- **Auth**: Bearer token
- **Response (`200`)**: `{ "stats": { total_problems, solved_problems, attempted_problems, total_submissions, progress_percent }, "recent_submissions": [...], "problem_progress": [...] }`

### `GET /api/dashboard/instructor`
- **Auth**: **Instructor only** (`403` for Students)
- **Response (`200`)**: `{ "stats": { total_problems, published_problems, total_students, total_submissions, accepted_submissions, acceptance_rate }, "recent_activity": [...], "problem_stats": [...] }`
