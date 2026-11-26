# CodeJudge Engine

CodeJudge Engine is a lightweight online Python coding judge system for instructors and students, featuring a Python 3 standard-library HTTP backend, subprocess-based Python judge engine, atomic JSON storage, a responsive Bootstrap 5 web application, and a React Native (Expo Go) mobile companion.

## Problem Statement

Teaching introductory and intermediate Python courses requires rapid, reproducible grading of function-based programming exercises without heavy cloud infrastructure or complex database servers. CodeJudge Engine provides an easy-to-run local/classroom judge where instructors author problems with Markdown and hidden tests, students submit Python solutions and inspect verdicts in real time, and students can review problems and live results on mobile via Expo Go.

## Features

- **Role-Based Access Control (Backend-Enforced)**:
  - Demo role selection for **Instructor** (`Prof. Maya Lin`) and **Students** (`Alex Rivera`, `Priya Nair`).
  - Students cannot create, edit, publish, delete problems, access hidden tests, or read another student's submissions.
- **Instructor Portal**:
  - Dashboard with problem statistics, acceptance rates, and recent student activity.
  - Problem Creation & Editing with live Markdown preview, function signature, starter code, time limits, float tolerance, and interactive Sample + Hidden JSON test case builders.
  - Publish/Unpublish workflow and confirmation-gated deletion.
  - Full submission review with student code inspection and complete sample + hidden per-test outputs.
- **Student Portal**:
  - Dashboard with completion progress bar, solved/attempted counts, and recent submissions.
  - Searchable, filterable problem list (by difficulty, solved status, and tag).
  - Split Problem View + line-numbered Python Code Editor (`Tab`/`Shift+Tab` 4-space indentation, Enter auto-indent, Reset Starter Code) + Live Polling Result Panel.
  - Personal submission history (`My Submissions`) with hidden test inputs strictly redacted.
- **Python Judge Engine & Output Comparator**:
  - Evaluates submitted Python functions in isolated temporary directories via `subprocess`.
  - Verdicts: `Pending`, `Queued`, `Running`, `Accepted`, `Wrong Answer`, `Runtime Error`, `Syntax Error`, `Time Limit Exceeded`, `Internal Error`.
  - Type-safe recursive `OutputComparator` supporting ints, floats with tolerance, booleans (distinct from ints), `None`, strings, lists (ordered or unordered), and nested dictionaries.
- **Mobile Companion (React Native + Expo Go)**:
  - Browse published problems with status badges and pull-to-refresh.
  - Read Markdown problem statements and permitted sample tests with horizontal swipe navigation across problems.
  - View submission results with pass/fail badges, per-test indicators, configurable LAN server address, and 1.5-second live polling while active.

## Technologies Used

- **Backend**: Python 3 standard library (`http.server`, `subprocess`, `json`, `tempfile`, `argparse`, `time`, `threading`, `unittest`, `resource`, `secrets`)
- **Storage**: Atomic JSON file persistence (`backend/data/`)
- **Web Frontend**: HTML5, CSS3, Vanilla JavaScript, Bootstrap 5, Fetch API
- **Mobile Companion**: React Native, Expo (`~52.0`), Expo Go, `react-native-markdown-display`, `@react-native-async-storage/async-storage`

## Architecture & Folder Structure

```text
CodeJudge-Engine/
├── backend/
│   ├── server.py               # ThreadingHTTPServer serving /api/* and web/
│   ├── api/router.py           # REST JSON endpoints & async judge dispatch
│   ├── auth/auth_manager.py    # Demo token auth & role authorization checks
│   ├── comparator/comparator.py# Type-aware comparator + float tolerance
│   ├── judge/runner.py         # Subprocess judge harness, timeouts, cleanup
│   ├── models/schemas.py       # Verdicts, roles, payload validation
│   ├── storage/
│   │   ├── json_store.py       # Thread-safe atomic JSON file storage
│   │   └── seed.py             # 9 initial problems, 3 demo users, 6 submissions
│   ├── utils/helpers.py        # IDs, timestamps, student hidden-test redaction
│   ├── data/                   # Persisted JSON files (users, problems, submissions)
│   └── tests/                  # unittest suite (comparator, judge, API auth)
├── web/
│   ├── index.html              # Bootstrap 5 entry shell & modals
│   ├── css/styles.css          # Accessible slate theme & code editor styling
│   ├── js/
│   │   ├── markdown.js         # XSS-safe Markdown renderer
│   │   ├── api.js              # Fetch API client
│   │   ├── ui.js               # Badges, toasts, Python editor helpers
│   │   └── app.js              # All 11 web screens
│   ├── pages/README.md
│   └── assets/logo.svg
├── mobile/
│   ├── App.js                  # Tabs, header, LAN server modal, polling wiring
│   ├── app.json
│   ├── package.json
│   ├── components/             # StatusBadge, ServerConfigModal
│   ├── hooks/                  # useSubmissionPolling (1.5s active polling)
│   ├── screens/                # ProblemListScreen, ProblemDetailScreen, ResultsViewerScreen
│   └── services/api.js         # Configurable LAN Fetch client
├── docs/
│   ├── architecture.md
│   ├── api.md
│   ├── judge-contract.md
│   ├── security-limitations.md
│   ├── demo-checklist.md
│   └── test-evidence.md
├── scripts/
│   ├── seed_data.py
│   ├── start.sh
│   └── run_tests.sh
├── requirements.txt
├── LICENSE
└── README.md
```

## Setup & Running Locally

### 1. Backend & Web Application

Python 3.10+ is required. No external `pip` packages are needed.

```bash
python3 backend/server.py --host 0.0.0.0 --port 8000
```

Then open in your browser:

- `http://localhost:8000`

*(Or run `./scripts/start.sh`. In AI Studio preview, `npm run dev` launches `python3 backend/server.py --port 3000 --host 0.0.0.0`.)*

To reset the sample dataset to its initial state at any time:

```bash
python3 scripts/seed_data.py --reset
```

### 2. Mobile Companion (Expo Go)

1. Install mobile dependencies:
   ```bash
   cd mobile
   npm install
   ```
2. Start Expo:
   ```bash
   npx expo start
   ```
3. Ensure the Python backend is running with `--host 0.0.0.0 --port 8000` and your phone is on the **same Wi-Fi network** as your development computer.
4. Find your computer's LAN IP address (e.g., `ipconfig` on Windows, `ipconfig getifaddr en0` on macOS, or `hostname -I` on Linux).
5. Scan the QR code with **Expo Go**, tap **Server** in the top-right header of the app, enter `http://<YOUR_LAN_IP>:8000`, tap **Test Connection**, and save.

## Sample Accounts & Initial Data

- **Instructor**: `Prof. Maya Lin` (`inst_1`)
- **Students**: `Alex Rivera` (`stud_1`), `Priya Nair` (`stud_2`)
- **Sample Problems (9)**:
  1. Two Sum (`Easy`)
  2. Reverse String (`Easy`)
  3. Palindrome Check (`Easy`)
  4. Factorial (`Easy`)
  5. Maximum Number in List (`Easy`)
  6. Fibonacci Number (`Medium`)
  7. Valid Parentheses (`Medium`)
  8. Binary Search (`Medium`)
  9. Dataset Summary Statistics (`Hard`, float tolerance + nested dict output)
- **Sample Submissions**: Pre-seeded examples demonstrating `Accepted`, `Wrong Answer`, `Runtime Error`, `Syntax Error`, and `Time Limit Exceeded`.

## Running Tests

```bash
python3 -m unittest discover -s backend/tests -p "test_*.py" -v
```

See `docs/test-evidence.md` for full test suite output and `docs/demo-checklist.md` for manual/UI verification steps.

## Documentation Index

- [Architecture](docs/architecture.md)
- [HTTP JSON API Reference](docs/api.md)
- [Judge Execution Contract & Comparator](docs/judge-contract.md)
- [Security Limitations](docs/security-limitations.md)
- [Demo & QA Checklist](docs/demo-checklist.md)
- [Test Evidence](docs/test-evidence.md)

## Security Limitations

**IMPORTANT**: CodeJudge Engine is built for **trusted classroom code on a local machine or private classroom LAN**. Running student Python submissions via `subprocess` is **not** a hardened security sandbox. Student code can access local files, OS processes, or network resources unless isolated inside a container/VM. **Do not expose this server to the public internet.** See `docs/security-limitations.md`.

## Troubleshooting

- **Mobile app cannot connect**: Confirm your computer and phone are on the same Wi-Fi network, the backend was started with `--host 0.0.0.0`, and port `8000` is allowed by your OS firewall.
- **Submission stuck in Pending/Queued**: Check server terminal logs for Python executable errors; ensure `python3` is on `PATH`.
- **Reset demo state**: Run `python3 scripts/seed_data.py --reset`.

## GitHub Setup

```bash
git init
git add .
git commit -m "Initial CodeJudge Engine implementation"
```
