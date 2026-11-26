# CodeJudge Engine — Demo & QA Verification Checklist

## 1. Web Frontend Verification

- [ ] **Role Selection Screen**: Visit `http://localhost:8000` (or port `3000` in AI Studio preview). Verify both **Instructor** and **Student** cards render cleanly on desktop and mobile widths.
- [ ] **Student Dashboard**: Click **Enter as Student** (Alex Rivera). Verify KPI cards (`Published Problems`, `Solved Problems`, `Attempted Problems`, `Completion Progress`), progress bar, problem progress table, and recent submissions load.
- [ ] **Problem List & Filters**: Open **Problems**. Search by keyword (`Two`), filter by difficulty (`Easy`, `Medium`, `Hard`), filter by status (`Solved`, `Attempted`, `Unsolved`), and filter by tag.
- [ ] **Problem View & Code Editor**: Open **Palindrome Check**. Verify Markdown statement renders, function signature displays, sample tests display, and **hidden tests are NOT shown** in UI or network responses. Test `Tab` / `Shift+Tab` indentation and **Reset Starter Code**.
- [ ] **Live Judging Verdicts**:
  - [ ] Submit valid solution -> polls and displays **Accepted** (`5 / 5` tests passed).
  - [ ] Submit incorrect return value -> displays **Wrong Answer** (`Wrong Answer on test 1 of 5.`).
  - [ ] Submit `return 1 / 0` -> displays **Runtime Error** (`ZeroDivisionError`).
  - [ ] Submit `def is_palindrome(s)` (missing colon) -> displays **Syntax Error**.
  - [ ] Submit `while True: pass` -> terminates at time limit and displays **Time Limit Exceeded**.
- [ ] **My Submissions**: Open **My Submissions** and click **View** on any row to inspect submitted code and permitted test breakdown.
- [ ] **Instructor Flow**: Click **Switch Role** -> **Enter as Instructor**.
  - [ ] **Instructor Dashboard**: Verify stats, problem pass rates, and recent student activity.
  - [ ] **Create Problem**: Open **New Problem**, fill fields, preview Markdown, add sample & hidden tests, test JSON validation, click **Save & Publish**.
  - [ ] **Edit / Unpublish / Delete**: Edit a problem, toggle Publish/Unpublish, and verify the accessible confirmation modal appears before deleting.
  - [ ] **Submission Review**: Open **Submissions**, filter by student/problem/verdict, click **Inspect Code & Tests**, and verify full sample + hidden test inputs/outputs are visible to the instructor.
- [ ] **Responsive Layout**: Verify all pages remain readable and free of horizontal overflow at `375px` phone width and `1440px` desktop width.

## 2. Mobile Companion Verification (Expo Go)

- [ ] Start backend bound to all interfaces: `python3 backend/server.py --host 0.0.0.0 --port 8000`.
- [ ] Launch Expo: `cd mobile && npm install && npx expo start`.
- [ ] Open in **Expo Go** on a phone connected to the same Wi-Fi network.
- [ ] Tap **Server** in the top-right header, enter `http://<YOUR_LAN_IP>:8000`, tap **Test Connection**, and save.
- [ ] **Problem List**: Verify problems load with Difficulty and Solved status badges; test pull-to-refresh.
- [ ] **Problem Detail & Swipe**: Tap a problem, verify Markdown renders cleanly and sample tests appear; swipe left/right (or use Prev/Next) between problems.
- [ ] **Results Viewer & Live Polling**: Submit code on the web portal while viewing **Results** on mobile; verify active submissions show the live polling banner and transition automatically from `Queued`/`Running` to final verdict (`Accepted`, `Wrong Answer`, etc.), then polling stops.
