# CodeJudge Engine — System Architecture

## Overview

CodeJudge Engine is a lightweight educational online Python coding judge built around a zero-dependency Python 3 standard-library backend, JSON file persistence, a Bootstrap 5 Vanilla JS web portal, and a React Native (Expo Go) mobile companion.

## Layers

1. **HTTP Server (`backend/server.py`)**
   - Uses `http.server.ThreadingHTTPServer` and `BaseHTTPRequestHandler`.
   - Routes `/api/*` requests to `ApiRouter`.
   - Serves the Bootstrap 5 frontend from `web/` for all static routes.
   - Enforces path traversal protection on static files and CORS headers for local web & LAN mobile clients.

2. **HTTP JSON API (`backend/api/router.py`)**
   - Handles JSON request validation, role enforcement, problem CRUD, test case management, submission dispatch, and dashboard statistics.
   - Spawns a background daemon thread for each submission so HTTP `POST /api/submissions` returns immediately while clients poll `/api/submissions/{id}/status`.

3. **Authentication & Authorization (`backend/auth/auth_manager.py`)**
   - Demo role selection (`INSTRUCTOR` or `STUDENT`) issues opaque bearer tokens (`cj_<random>`) persisted in `sessions.json`.
   - Every protected endpoint authenticates the bearer token and enforces role/ownership permissions on the backend.

4. **JSON Storage (`backend/storage/json_store.py`)**
   - Thread-safe atomic persistence using `threading.RLock`, `tempfile.mkstemp`, `os.fsync`, and `os.replace`.
   - Stores `users.json`, `problems.json`, `submissions.json`, and `sessions.json`.
   - Automatically seeds 9 problems, 3 demo users, and 6 sample submissions on first run.

5. **Python Judge Engine (`backend/judge/runner.py`)**
   - Evaluates submitted Python functions inside an isolated temporary directory (`tempfile.mkdtemp(prefix="codejudge_")`).
   - Runs static syntax validation (`compile`), executes each test case in a fresh `subprocess.run` with configurable timeout (`time_limit`) and POSIX `resource.setrlimit` caps where supported, captures stdout/stderr, and cleans up temporary directories in `finally`.

6. **Output Comparator (`backend/comparator/comparator.py`)**
   - Type-safe recursive comparator supporting integers, floats (with configurable tolerance), booleans (strictly separated from integers), `None`, strings, order-preserving or order-insensitive lists, and nested dictionaries.

7. **Web Frontend (`web/`)**
   - HTML5 + CSS3 + Bootstrap 5 + Vanilla JavaScript + Fetch API.
   - Implements all 11 screens across Role Selection, Student Portal, and Instructor Portal.

8. **Mobile Companion (`mobile/`)**
   - React Native + Expo Go compatible read/results companion with configurable LAN server URL, pull-to-refresh, Markdown rendering, horizontal swipe navigation between problems, and 1.5s live polling for active submissions.
