/**
 * CodeJudge Engine Web Application Controller
 * Implements all 11 screens in pure Vanilla JS + Bootstrap 5 + Fetch API.
 */
(function (global) {
  const api = global.CodeJudgeApi;
  const ui = global.CodeJudgeUI;
  const { escapeHtml, renderMarkdown } = global.CodeJudgeMarkdown;

  const state = {
    view: "role-select",
    user: null,
    rolesList: [],
    selectedStudentId: "stud_1",
    // Student state
    studentDashboard: null,
    problems: [],
    problemFilters: { search: "", difficulty: "", status: "", tag: "" },
    activeProblem: null,
    editorCode: "",
    activeSubmission: null,
    pollingTimer: null,
    studentSubmissions: [],
    // Instructor state
    instructorDashboard: null,
    instructorProblems: [],
    instructorSubmissions: [],
    instructorSubFilters: { student_id: "", problem_id: "", verdict: "" },
    editingProblemId: null,
    editorDraft: null,
    pendingDeleteProblem: null,
  };

  function stopPolling() {
    if (state.pollingTimer) {
      clearInterval(state.pollingTimer);
      state.pollingTimer = null;
    }
  }

  function setNav() {
    const primaryNav = document.getElementById("primaryNav");
    const mobileNavBar = document.getElementById("mobileNavBar");
    const mobileNavLinks = document.getElementById("mobileNavLinks");
    const navActionArea = document.getElementById("navActionArea");

    if (!state.user) {
      primaryNav.innerHTML = "";
      mobileNavLinks.innerHTML = "";
      mobileNavBar.classList.add("d-none");
      navActionArea.innerHTML = `<span class="text-secondary small d-none d-sm-inline">Demo Portal</span>`;
      return;
    }

    const links =
      state.user.role === "INSTRUCTOR"
        ? [
            { id: "instructor-dashboard", label: "Dashboard" },
            { id: "instructor-problems", label: "Problems" },
            { id: "instructor-editor", label: "New Problem" },
            { id: "instructor-submissions", label: "Submissions" },
          ]
        : [
            { id: "student-dashboard", label: "Dashboard" },
            { id: "student-problems", label: "Problems" },
            { id: "student-submissions", label: "My Submissions" },
          ];

    primaryNav.innerHTML = links
      .map(
        (l) =>
          `<button type="button" class="cj-nav-link ${
            state.view === l.id ? "active" : ""
          }" data-nav="${l.id}">${escapeHtml(l.label)}</button>`
      )
      .join("");

    mobileNavBar.classList.remove("d-none");
    mobileNavLinks.innerHTML = links
      .map(
        (l) =>
          `<button type="button" class="btn btn-sm ${
            state.view === l.id ? "btn-cj-primary" : "btn-outline-secondary"
          }" data-nav="${l.id}">${escapeHtml(l.label)}</button>`
      )
      .join("");

    navActionArea.innerHTML = `
      <span class="small text-secondary d-none d-lg-inline text-truncate" style="max-width: 200px;">
        ${escapeHtml(state.user.name)} (${state.user.role === "INSTRUCTOR" ? "Instructor" : "Student"})
      </span>
      <button type="button" class="btn btn-outline-secondary btn-sm btn-touch" id="switchRoleBtn">
        Switch Role
      </button>
    `;

    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-nav");
        if (target === "instructor-editor") {
          openProblemEditor(null);
        } else {
          navigate(target);
        }
      });
    });

    const switchBtn = document.getElementById("switchRoleBtn");
    if (switchBtn) {
      switchBtn.addEventListener("click", async () => {
        stopPolling();
        await api.logout();
        state.user = null;
        navigate("role-select");
      });
    }
  }

  async function navigate(view) {
    stopPolling();
    state.view = view;
    setNav();
    const root = document.getElementById("appRoot");

    try {
      switch (view) {
        case "role-select":
          await renderRoleSelect(root);
          break;
        case "student-dashboard":
          await renderStudentDashboard(root);
          break;
        case "student-problems":
          await renderStudentProblemList(root);
          break;
        case "problem-workspace":
          renderProblemWorkspace(root);
          break;
        case "student-submissions":
          await renderStudentSubmissions(root);
          break;
        case "instructor-dashboard":
          await renderInstructorDashboard(root);
          break;
        case "instructor-problems":
          await renderInstructorProblems(root);
          break;
        case "instructor-editor":
          renderInstructorEditor(root);
          break;
        case "instructor-submissions":
          await renderInstructorSubmissions(root);
          break;
        default:
          await renderRoleSelect(root);
      }
    } catch (err) {
      if (err && err.status === 401) {
        api.setSession("", null);
        state.user = null;
        setNav();
        await renderRoleSelect(root);
        ui.showToast("Session expired. Please choose a demo role.", "warning");
      } else {
        const endpointLabel = err && err.url ? `${err.method || "GET"} ${err.url}` : "";
        const statusLabel = err && err.status ? `HTTP ${err.status}` : "";
        const detailLine = [endpointLabel, statusLabel].filter(Boolean).join(" · ");
        root.innerHTML = `
          <div class="cj-panel p-4 text-center mx-auto" style="max-width: 560px;">
            <h1 class="h5 text-danger fw-bold mb-2">Unable to load view</h1>
            <p class="text-secondary mb-2">${escapeHtml(err.message || "Unexpected error")}</p>
            ${
              detailLine
                ? `<p class="small font-mono text-secondary mb-3">${escapeHtml(detailLine)}</p>`
                : ""
            }
            <div id="apiHealthCheckResult" class="small mb-3 d-none"></div>
            <div class="d-flex justify-content-center gap-2 flex-wrap">
              <button type="button" class="btn btn-cj-primary btn-touch" id="retryNavBtn">Retry</button>
              <button type="button" class="btn btn-outline-secondary btn-touch" id="checkHealthBtn">Check API Status</button>
            </div>
          </div>
        `;

        const retryBtn = document.getElementById("retryNavBtn");
        retryBtn?.addEventListener("click", async () => {
          retryBtn.disabled = true;
          retryBtn.innerHTML =
            '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Retrying...';
          if (!state.user && view === "role-select") {
            await restoreSessionOrRoleSelect();
          } else {
            await navigate(view);
          }
        });

        const healthBtn = document.getElementById("checkHealthBtn");
        const healthOut = document.getElementById("apiHealthCheckResult");
        healthBtn?.addEventListener("click", async () => {
          healthBtn.disabled = true;
          try {
            const res = await api.healthCheck();
            if (healthOut) {
              healthOut.className = "small text-success fw-semibold mb-3";
              healthOut.textContent = `Backend reachable: ${res.service || "CodeJudge Engine"} (${res.status})`;
              healthOut.classList.remove("d-none");
            }
          } catch (hErr) {
            if (healthOut) {
              healthOut.className = "small text-danger font-mono mb-3";
              healthOut.textContent = hErr.message || "Health check failed";
              healthOut.classList.remove("d-none");
            }
          } finally {
            healthBtn.disabled = false;
          }
        });
      }
    }
  }

  // =========================================================================
  // SCREEN 1: ROLE SELECTION
  // =========================================================================
  async function renderRoleSelect(root) {
    root.innerHTML = `<div class="text-center py-5 text-secondary">Loading demo roles...</div>`;
    const data = await api.getRoles();
    state.rolesList = data.users || [];
    const students = state.rolesList.filter((u) => u.role === "STUDENT");
    const instructor = state.rolesList.find((u) => u.role === "INSTRUCTOR");

    root.innerHTML = `
      <section class="py-3 py-md-4">
        <div class="row justify-content-center mb-4">
          <div class="col-lg-10">
            <h1 class="h2 fw-bold mb-2">Select a Role to Begin</h1>
            <p class="text-secondary mb-0" style="max-width: 66ch;">
              CodeJudge Engine runs real Python function grading with hidden test protection and live status updates.
              Choose an instructor or student account below to explore the full workflow.
            </p>
          </div>
        </div>

        <div class="row justify-content-center g-4 mb-4">
          <div class="col-lg-5">
            <div class="cj-role-card">
              <div>
                <p class="text-uppercase fw-bold small text-primary mb-1" style="letter-spacing: 0.04em;">Course Staff</p>
                <h2 class="h4 fw-bold mb-2">Instructor</h2>
                <p class="text-secondary small mb-3">
                  Create and edit Markdown problem statements, configure sample and hidden test cases, publish assignments,
                  and review student code with detailed per-test execution results.
                </p>
                <div class="cj-panel-muted p-3 mb-4 small">
                  <div class="fw-semibold">${escapeHtml(instructor ? instructor.name : "Prof. Maya Lin")}</div>
                  <div class="text-secondary">${escapeHtml(instructor ? instructor.email : "maya.lin@codejudge.edu")} · ${escapeHtml(instructor ? instructor.section : "CS-101")}</div>
                </div>
              </div>
              <button type="button" class="btn btn-cj-primary w-100 btn-touch" id="enterInstructorBtn">
                Enter as Instructor
              </button>
            </div>
          </div>

          <div class="col-lg-5">
            <div class="cj-role-card">
              <div>
                <p class="text-uppercase fw-bold small text-success mb-1" style="letter-spacing: 0.04em;">Learner Portal</p>
                <h2 class="h4 fw-bold mb-2">Student</h2>
                <p class="text-secondary small mb-3">
                  Browse published problems, write and submit Python solutions, view live judge verdicts against hidden tests,
                  and track your personal submission history and completion progress.
                </p>
                <div class="mb-4">
                  <label for="demoStudentSelect" class="form-label small fw-semibold">Demo Student Account</label>
                  <select id="demoStudentSelect" class="form-select">
                    ${students
                      .map(
                        (s) =>
                          `<option value="${escapeHtml(s.id)}" ${
                            s.id === state.selectedStudentId ? "selected" : ""
                          }>${escapeHtml(s.name)} (${escapeHtml(s.section)})</option>`
                      )
                      .join("")}
                  </select>
                </div>
              </div>
              <button type="button" class="btn btn-dark w-100 btn-touch fw-semibold" id="enterStudentBtn">
                Enter as Student
              </button>
            </div>
          </div>
        </div>

        <div class="row justify-content-center">
          <div class="col-lg-10">
            <div class="cj-panel p-4">
              <h2 class="h6 fw-bold mb-2">Demo Instructions</h2>
              <div class="row g-3 small text-secondary">
                <div class="col-md-4">
                  <strong class="text-dark d-block mb-1">1. Try Student Workflow</strong>
                  Enter as Alex Rivera, open a problem like <em>Two Sum</em> or <em>Palindrome Check</em>, edit Python code, and submit to watch live grading.
                </div>
                <div class="col-md-4">
                  <strong class="text-dark d-block mb-1">2. Verify Hidden Test Privacy</strong>
                  Students see sample tests and pass/fail summaries only. Hidden test inputs and expected outputs are stripped by the Python API.
                </div>
                <div class="col-md-4">
                  <strong class="text-dark d-block mb-1">3. Try Instructor Management</strong>
                  Switch role to Instructor to add new problems, edit hidden tests, publish/unpublish tasks, and inspect full student test traces.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    document.getElementById("demoStudentSelect")?.addEventListener("change", (e) => {
      state.selectedStudentId = e.target.value;
    });

    document.getElementById("enterInstructorBtn")?.addEventListener("click", async () => {
      try {
        const res = await api.selectRole("INSTRUCTOR", instructor ? instructor.id : "inst_1");
        state.user = res.user;
        ui.showToast(`Signed in as ${res.user.name}`, "success");
        navigate("instructor-dashboard");
      } catch (err) {
        ui.showToast(err.message, "danger");
      }
    });

    document.getElementById("enterStudentBtn")?.addEventListener("click", async () => {
      try {
        const chosenId = document.getElementById("demoStudentSelect")?.value || "stud_1";
        state.selectedStudentId = chosenId;
        const res = await api.selectRole("STUDENT", chosenId);
        state.user = res.user;
        ui.showToast(`Signed in as ${res.user.name}`, "success");
        navigate("student-dashboard");
      } catch (err) {
        ui.showToast(err.message, "danger");
      }
    });
  }

  // =========================================================================
  // SCREEN 2: STUDENT DASHBOARD
  // =========================================================================
  async function renderStudentDashboard(root) {
    root.innerHTML = `<div class="text-center py-5 text-secondary">Loading dashboard...</div>`;
    const data = await api.getStudentDashboard();
    state.studentDashboard = data;
    const { stats, recent_submissions, problem_progress } = data;

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h1 class="h3 fw-bold mb-1">Welcome back, ${escapeHtml(state.user.name)}</h1>
          <div class="cj-meta-row">
            <span>${escapeHtml(state.user.section || "Student")}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHtml(state.user.email)}</span>
          </div>
        </div>
        <button type="button" class="btn btn-cj-primary" id="dashBrowseProblemsBtn">
          Browse All Problems
        </button>
      </div>

      <div class="row g-3 mb-4">
        <div class="col-6 col-lg-3">
          <div class="cj-stat-card">
            <div class="cj-stat-label">Published Problems</div>
            <div class="cj-stat-value">${stats.total_problems}</div>
          </div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="cj-stat-card">
            <div class="cj-stat-label">Solved Problems</div>
            <div class="cj-stat-value text-success">${stats.solved_problems}</div>
          </div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="cj-stat-card">
            <div class="cj-stat-label">Attempted Problems</div>
            <div class="cj-stat-value">${stats.attempted_problems}</div>
          </div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="cj-stat-card">
            <div class="cj-stat-label">Completion Progress</div>
            <div class="cj-stat-value">${stats.progress_percent}%</div>
          </div>
        </div>
      </div>

      <div class="cj-panel p-3 mb-4">
        <div class="d-flex justify-content-between align-items-center small fw-semibold mb-2">
          <span>Course Problem Completion</span>
          <span class="tabular-nums">${stats.solved_problems} / ${stats.total_problems} solved (${stats.progress_percent}%)</span>
        </div>
        <div class="progress" style="height: 10px;" role="progressbar" aria-valuenow="${stats.progress_percent}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-bar bg-success" style="width: ${stats.progress_percent}%"></div>
        </div>
      </div>

      <div class="row g-4">
        <div class="col-lg-7">
          <div class="cj-panel p-3 h-100">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <h2 class="h6 fw-bold mb-0">Problem Progress</h2>
              <button type="button" class="btn btn-link btn-sm text-decoration-none p-0" id="viewAllProbsLink">View all</button>
            </div>
            <div class="table-responsive">
              <table class="table table-hover cj-table mb-0">
                <thead>
                  <tr>
                    <th scope="col">Problem</th>
                    <th scope="col">Difficulty</th>
                    <th scope="col">Status</th>
                    <th scope="col" class="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    problem_progress.length === 0
                      ? `<tr><td colspan="4" class="text-center text-secondary py-4">No published problems yet.</td></tr>`
                      : problem_progress
                          .map(
                            (p) => `
                        <tr>
                          <td class="fw-semibold">${escapeHtml(p.title)}</td>
                          <td>${ui.renderDifficulty(p.difficulty)}</td>
                          <td>${ui.renderVerdictBadge(p.status)}</td>
                          <td class="text-end">
                            <button type="button" class="btn btn-outline-primary btn-sm" data-open-problem="${escapeHtml(p.id)}">
                              Open
                            </button>
                          </td>
                        </tr>`
                          )
                          .join("")
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="col-lg-5">
          <div class="cj-panel p-3 h-100">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <h2 class="h6 fw-bold mb-0">Recent Submissions</h2>
              <button type="button" class="btn btn-link btn-sm text-decoration-none p-0" id="viewAllSubsLink">History</button>
            </div>
            ${
              recent_submissions.length === 0
                ? `<div class="text-center text-secondary py-4 small">No submissions yet. Open a problem to get started.</div>`
                : `<div class="list-group list-group-flush">
                    ${recent_submissions
                      .map(
                        (s) => `
                      <button type="button" class="list-group-item list-group-item-action px-1 py-2 d-flex justify-content-between align-items-center gap-2" data-inspect-sub="${escapeHtml(s.id)}">
                        <div class="text-start">
                          <div class="fw-semibold small">${escapeHtml(s.problem_title || s.problem_id)}</div>
                          <div class="text-secondary tabular-nums" style="font-size: 0.78rem;">
                            ${ui.formatTimestamp(s.submitted_at)} · ${s.passed_count}/${s.total_count} tests
                          </div>
                        </div>
                        ${ui.renderVerdictBadge(s.verdict)}
                      </button>`
                      )
                      .join("")}
                  </div>`
            }
          </div>
        </div>
      </div>
    `;

    document.getElementById("dashBrowseProblemsBtn")?.addEventListener("click", () => navigate("student-problems"));
    document.getElementById("viewAllProbsLink")?.addEventListener("click", () => navigate("student-problems"));
    document.getElementById("viewAllSubsLink")?.addEventListener("click", () => navigate("student-submissions"));

    root.querySelectorAll("[data-open-problem]").forEach((btn) => {
      btn.addEventListener("click", () => openProblemWorkspace(btn.getAttribute("data-open-problem")));
    });
    root.querySelectorAll("[data-inspect-sub]").forEach((btn) => {
      btn.addEventListener("click", () => openSubmissionModal(btn.getAttribute("data-inspect-sub")));
    });
  }

  // =========================================================================
  // SCREEN 3: PROBLEM LIST
  // =========================================================================
  async function renderStudentProblemList(root) {
    root.innerHTML = `<div class="text-center py-5 text-secondary">Loading problems...</div>`;
    const data = await api.listProblems();
    state.problems = data.problems || [];

    const allTags = Array.from(
      new Set(state.problems.flatMap((p) => p.tags || []))
    ).sort();

    function applyFilterAndDraw() {
      const { search, difficulty, status, tag } = state.problemFilters;
      const q = search.trim().toLowerCase();
      const filtered = state.problems.filter((p) => {
        if (
          q &&
          !p.title.toLowerCase().includes(q) &&
          !p.description.toLowerCase().includes(q) &&
          !(p.tags || []).some((t) => t.toLowerCase().includes(q))
        ) {
          return false;
        }
        if (difficulty && p.difficulty !== difficulty) return false;
        if (status && p.solved_status !== status) return false;
        if (tag && !(p.tags || []).includes(tag)) return false;
        return true;
      });

      const tbody = document.getElementById("problemListTableBody");
      const countEl = document.getElementById("problemCountLabel");
      if (countEl) {
        countEl.textContent = `${filtered.length} of ${state.problems.length} problems`;
      }
      if (!tbody) return;

      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center text-secondary py-4">No problems match your filters.</td></tr>`;
        return;
      }

      tbody.innerHTML = filtered
        .map(
          (p) => `
          <tr>
            <td>
              <div class="fw-semibold">${escapeHtml(p.title)}</div>
              <div class="cj-meta-row mt-1">
                <span>${escapeHtml((p.tags || []).join(" · ") || "General")}</span>
              </div>
            </td>
            <td>${ui.renderDifficulty(p.difficulty)}</td>
            <td class="tabular-nums small text-secondary">${(p.sample_tests || []).length} sample · ${p.hidden_test_count} hidden</td>
            <td>${ui.renderVerdictBadge(p.solved_status || "Unsolved")}</td>
            <td class="text-end">
              <button type="button" class="btn btn-cj-primary btn-sm" data-open-problem="${escapeHtml(p.id)}">
                Open Problem
              </button>
            </td>
          </tr>`
        )
        .join("");

      tbody.querySelectorAll("[data-open-problem]").forEach((btn) => {
        btn.addEventListener("click", () => openProblemWorkspace(btn.getAttribute("data-open-problem")));
      });
    }

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h3 fw-bold mb-1">Programming Problems</h1>
          <p class="text-secondary small mb-0" id="problemCountLabel"></p>
        </div>
      </div>

      <div class="cj-panel p-3 mb-3">
        <div class="row g-2 align-items-end">
          <div class="col-md-4">
            <label for="probSearchInput" class="form-label small fw-semibold mb-1">Search</label>
            <input id="probSearchInput" type="search" class="form-control" placeholder="Search title, topic, or tag..." value="${escapeHtml(state.problemFilters.search)}" />
          </div>
          <div class="col-6 col-md-3">
            <label for="probDiffFilter" class="form-label small fw-semibold mb-1">Difficulty</label>
            <select id="probDiffFilter" class="form-select">
              <option value="">All Difficulties</option>
              <option value="Easy" ${state.problemFilters.difficulty === "Easy" ? "selected" : ""}>Easy</option>
              <option value="Medium" ${state.problemFilters.difficulty === "Medium" ? "selected" : ""}>Medium</option>
              <option value="Hard" ${state.problemFilters.difficulty === "Hard" ? "selected" : ""}>Hard</option>
            </select>
          </div>
          <div class="col-6 col-md-3">
            <label for="probStatusFilter" class="form-label small fw-semibold mb-1">Solved Status</label>
            <select id="probStatusFilter" class="form-select">
              <option value="">All Statuses</option>
              <option value="Solved" ${state.problemFilters.status === "Solved" ? "selected" : ""}>Solved</option>
              <option value="Attempted" ${state.problemFilters.status === "Attempted" ? "selected" : ""}>Attempted</option>
              <option value="Unsolved" ${state.problemFilters.status === "Unsolved" ? "selected" : ""}>Unsolved</option>
            </select>
          </div>
          <div class="col-md-2">
            <label for="probTagFilter" class="form-label small fw-semibold mb-1">Tag</label>
            <select id="probTagFilter" class="form-select">
              <option value="">All Tags</option>
              ${allTags
                .map(
                  (t) =>
                    `<option value="${escapeHtml(t)}" ${
                      state.problemFilters.tag === t ? "selected" : ""
                    }>${escapeHtml(t)}</option>`
                )
                .join("")}
            </select>
          </div>
        </div>
      </div>

      <div class="cj-panel overflow-hidden">
        <div class="table-responsive">
          <table class="table table-hover cj-table mb-0">
            <thead>
              <tr>
                <th scope="col">Problem</th>
                <th scope="col">Difficulty</th>
                <th scope="col">Test Suite</th>
                <th scope="col">Status</th>
                <th scope="col" class="text-end">Action</th>
              </tr>
            </thead>
            <tbody id="problemListTableBody"></tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById("probSearchInput")?.addEventListener("input", (e) => {
      state.problemFilters.search = e.target.value;
      applyFilterAndDraw();
    });
    document.getElementById("probDiffFilter")?.addEventListener("change", (e) => {
      state.problemFilters.difficulty = e.target.value;
      applyFilterAndDraw();
    });
    document.getElementById("probStatusFilter")?.addEventListener("change", (e) => {
      state.problemFilters.status = e.target.value;
      applyFilterAndDraw();
    });
    document.getElementById("probTagFilter")?.addEventListener("change", (e) => {
      state.problemFilters.tag = e.target.value;
      applyFilterAndDraw();
    });

    applyFilterAndDraw();
  }

  // =========================================================================
  // SCREENS 4, 5, 6: PROBLEM VIEW + CODE EDITOR + RESULT PANEL
  // =========================================================================
  async function openProblemWorkspace(problemId) {
    try {
      const data = await api.getProblem(problemId);
      state.activeProblem = data.problem;
      state.editorCode = data.problem.starter_code || `def ${data.problem.function_name}():\n    pass\n`;
      state.activeSubmission = null;
      navigate("problem-workspace");
    } catch (err) {
      ui.showToast(err.message, "danger");
    }
  }

  function renderResultPanelHtml(sub) {
    if (!sub) {
      return `
        <div class="cj-panel p-3 text-secondary small">
          Submit your Python solution above to run it against sample and hidden test cases.
        </div>
      `;
    }

    const isPending = ["Pending", "Queued", "Running"].includes(sub.verdict);
    const sampleRows = (sub.test_results || []).map((tr) => {
      const badge = ui.renderVerdictBadge(tr.passed ? "Accepted" : tr.verdict || "Failed");
      if (tr.test_type === "sample") {
        return `
          <div class="border rounded p-2 mb-2 bg-light-subtle">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <span class="fw-semibold small tabular-nums">Sample Test #${tr.test_index}</span>
              <div class="d-flex align-items-center gap-2">
                <span class="text-secondary small tabular-nums">${tr.execution_time_ms} ms</span>
                ${badge}
              </div>
            </div>
            <div class="row g-2 small font-mono mt-1">
              <div class="col-md-4"><span class="text-secondary d-block font-sans">Input Args</span><code>${escapeHtml(ui.formatJsonValue(tr.input_args))}</code></div>
              <div class="col-md-4"><span class="text-secondary d-block font-sans">Expected</span><code>${escapeHtml(ui.formatJsonValue(tr.expected_output))}</code></div>
              <div class="col-md-4"><span class="text-secondary d-block font-sans">Actual</span><code>${escapeHtml(tr.error ? tr.error : ui.formatJsonValue(tr.actual_output))}</code></div>
            </div>
          </div>
        `;
      }
      return `
        <div class="border rounded px-2 py-2 mb-2 d-flex justify-content-between align-items-center">
          <span class="fw-semibold small tabular-nums">Hidden Test #${tr.test_index}</span>
          <div class="d-flex align-items-center gap-2">
            <span class="text-secondary small tabular-nums">${tr.execution_time_ms} ms</span>
            ${badge}
          </div>
        </div>
      `;
    });

    return `
      <div class="cj-panel p-3" aria-live="polite">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <div class="d-flex align-items-center gap-2">
            ${ui.renderVerdictBadge(sub.verdict)}
            <span class="fw-semibold small">${escapeHtml(sub.summary_message || "")}</span>
          </div>
          <span class="text-secondary small font-mono tabular-nums">${escapeHtml(sub.id)}</span>
        </div>

        <div class="cj-meta-row mb-3 tabular-nums">
          <span>Passed: <strong>${sub.passed_count} / ${sub.total_count}</strong></span>
          <span aria-hidden="true">·</span>
          <span>Time: <strong>${sub.execution_time_ms} ms</strong></span>
          <span aria-hidden="true">·</span>
          <span>Submitted: ${ui.formatTimestamp(sub.submitted_at)}</span>
        </div>

        ${
          isPending
            ? `<div class="small text-primary mb-2">Executing Python tests and checking verdicts...</div>`
            : ""
        }

        ${
          sub.error_message
            ? `<div class="alert alert-danger py-2 px-3 small font-mono mb-3" role="alert">${escapeHtml(sub.error_message)}</div>`
            : ""
        }

        ${
          sampleRows.length > 0
            ? `<div><h3 class="h6 fw-bold mb-2">Test Case Breakdown</h3>${sampleRows.join("")}</div>`
            : ""
        }
      </div>
    `;
  }

  function startSubmissionPolling(submissionId) {
    stopPolling();
    state.pollingTimer = setInterval(async () => {
      try {
        const statusData = await api.getSubmissionStatus(submissionId);
        state.activeSubmission = statusData;
        const container = document.getElementById("resultPanelContainer");
        if (container) {
          container.innerHTML = renderResultPanelHtml(statusData);
        }
        if (statusData.is_final) {
          stopPolling();
          const submitBtn = document.getElementById("submitSolutionBtn");
          if (submitBtn) submitBtn.disabled = false;
          ui.showToast(
            `${statusData.verdict}: ${statusData.passed_count}/${statusData.total_count} tests passed`,
            statusData.verdict === "Accepted" ? "success" : "warning"
          );
        }
      } catch {
        stopPolling();
      }
    }, 1200);
  }

  function renderProblemWorkspace(root) {
    const p = state.activeProblem;
    if (!p) {
      navigate(state.user?.role === "INSTRUCTOR" ? "instructor-problems" : "student-problems");
      return;
    }

    const backTarget =
      state.user?.role === "INSTRUCTOR" ? "instructor-problems" : "student-problems";

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <button type="button" class="btn btn-outline-secondary btn-sm" id="backFromProblemBtn">
          &larr; Back to Problems
        </button>
        <div class="cj-meta-row">
          ${ui.renderDifficulty(p.difficulty)}
          <span aria-hidden="true">·</span>
          <span>Time Limit: <strong class="tabular-nums">${p.time_limit}s</strong></span>
          <span aria-hidden="true">·</span>
          <span>${escapeHtml((p.tags || []).join(" / ") || "Python 3")}</span>
        </div>
      </div>

      <div class="row g-4 align-items-start">
        <!-- Left: Problem Statement & Sample Tests -->
        <div class="col-lg-6">
          <div class="cj-panel p-4">
            <h1 class="h3 fw-bold mb-2">${escapeHtml(p.title)}</h1>
            <p class="text-secondary mb-3">${escapeHtml(p.description)}</p>

            <div class="mb-3">
              <div class="small fw-semibold text-secondary mb-1">Required Function Signature</div>
              <pre class="cj-code-box">${escapeHtml(p.function_signature || `def ${p.function_name}():`)}</pre>
            </div>

            <hr class="my-3" />

            <div class="cj-markdown mb-4">
              ${renderMarkdown(p.markdown_statement)}
            </div>

            <div class="row g-3 mb-4 small">
              <div class="col-md-6">
                <div class="cj-panel-muted p-3 h-100">
                  <div class="fw-bold mb-1">Input</div>
                  <div class="text-secondary">${escapeHtml(p.input_description || "See sample tests.")}</div>
                </div>
              </div>
              <div class="col-md-6">
                <div class="cj-panel-muted p-3 h-100">
                  <div class="fw-bold mb-1">Output</div>
                  <div class="text-secondary">${escapeHtml(p.output_description || "Return expected value.")}</div>
                </div>
              </div>
            </div>

            <div class="mb-4">
              <h2 class="h6 fw-bold mb-2">Constraints</h2>
              <p class="small text-secondary font-mono mb-0">${escapeHtml(p.constraints || "Standard constraints")}</p>
            </div>

            <div>
              <h2 class="h6 fw-bold mb-2">Sample Test Cases</h2>
              ${
                (p.sample_tests || []).length === 0
                  ? `<p class="text-secondary small mb-0">No sample tests provided.</p>`
                  : (p.sample_tests || [])
                      .map(
                        (tc, idx) => `
                    <div class="cj-panel-muted p-3 mb-2">
                      <div class="fw-semibold small mb-2">Sample ${idx + 1}${tc.description ? ` — ${escapeHtml(tc.description)}` : ""}</div>
                      <div class="row g-2 small">
                        <div class="col-sm-6">
                          <span class="text-secondary d-block mb-1">Arguments</span>
                          <pre class="cj-code-box bg-white">${escapeHtml(ui.formatJsonValue(tc.input_args))}</pre>
                        </div>
                        <div class="col-sm-6">
                          <span class="text-secondary d-block mb-1">Expected Output</span>
                          <pre class="cj-code-box bg-white">${escapeHtml(ui.formatJsonValue(tc.expected_output))}</pre>
                        </div>
                      </div>
                    </div>`
                      )
                      .join("")
              }
              <p class="small text-secondary mt-2 mb-0 tabular-nums">
                Plus ${p.hidden_test_count ?? (p.hidden_tests || []).length} hidden evaluation test(s).
              </p>
            </div>
          </div>
        </div>

        <!-- Right: Code Editor & Live Result Panel -->
        <div class="col-lg-6">
          <div class="cj-panel p-3 mb-3">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <label for="pythonCodeEditor" class="fw-bold small mb-0">Python 3 Solution Editor</label>
              <button type="button" class="btn btn-outline-secondary btn-sm" id="resetCodeBtn">
                Reset Starter Code
              </button>
            </div>

            <div class="cj-editor-shell mb-3">
              <div class="cj-editor-gutter" id="editorLineGutter" aria-hidden="true">1</div>
              <textarea
                id="pythonCodeEditor"
                class="cj-editor-textarea"
                spellcheck="false"
                autocapitalize="off"
                autocomplete="off"
                aria-label="Python solution code editor"
              >${escapeHtml(state.editorCode)}</textarea>
            </div>

            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span class="small text-secondary">Tip: Use Tab / Shift+Tab for 4-space indentation.</span>
              <button type="button" class="btn btn-cj-primary btn-touch" id="submitSolutionBtn">
                Submit Solution
              </button>
            </div>
          </div>

          <div id="resultPanelContainer">
            ${renderResultPanelHtml(state.activeSubmission)}
          </div>
        </div>
      </div>
    `;

    const editorEl = document.getElementById("pythonCodeEditor");
    const gutterEl = document.getElementById("editorLineGutter");
    const refreshGutter = ui.attachCodeEditorBehavior(editorEl, gutterEl);

    editorEl?.addEventListener("input", () => {
      state.editorCode = editorEl.value;
    });

    document.getElementById("backFromProblemBtn")?.addEventListener("click", () => {
      navigate(backTarget);
    });

    document.getElementById("resetCodeBtn")?.addEventListener("click", () => {
      state.editorCode = p.starter_code || `def ${p.function_name}():\n    pass\n`;
      if (editorEl) {
        editorEl.value = state.editorCode;
        if (refreshGutter) refreshGutter();
      }
      ui.showToast("Code reset to starter template.", "info");
    });

    document.getElementById("submitSolutionBtn")?.addEventListener("click", async () => {
      const code = editorEl ? editorEl.value : state.editorCode;
      if (!code.trim()) {
        ui.showToast("Please write Python code before submitting.", "warning");
        return;
      }

      const submitBtn = document.getElementById("submitSolutionBtn");
      if (submitBtn) submitBtn.disabled = true;

      try {
        const res = await api.createSubmission(p.id, code);
        state.activeSubmission = res.submission;
        const container = document.getElementById("resultPanelContainer");
        if (container) {
          container.innerHTML = renderResultPanelHtml(state.activeSubmission);
        }
        startSubmissionPolling(res.submission.id);
      } catch (err) {
        if (submitBtn) submitBtn.disabled = false;
        ui.showToast(err.message, "danger");
      }
    });
  }

  // =========================================================================
  // SCREEN 7: MY SUBMISSIONS
  // =========================================================================
  async function renderStudentSubmissions(root) {
    root.innerHTML = `<div class="text-center py-5 text-secondary">Loading your submissions...</div>`;
    const data = await api.listSubmissions();
    state.studentSubmissions = data.submissions || [];

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h3 fw-bold mb-1">My Submissions</h1>
          <p class="text-secondary small mb-0 tabular-nums">${state.studentSubmissions.length} total submission(s)</p>
        </div>
        <button type="button" class="btn btn-outline-secondary btn-sm" id="refreshMySubsBtn">Refresh</button>
      </div>

      <div class="cj-panel overflow-hidden">
        <div class="table-responsive">
          <table class="table table-hover cj-table mb-0">
            <thead>
              <tr>
                <th scope="col">Problem</th>
                <th scope="col">Date</th>
                <th scope="col">Verdict</th>
                <th scope="col">Tests Passed</th>
                <th scope="col">Time</th>
                <th scope="col" class="text-end">Details</th>
              </tr>
            </thead>
            <tbody>
              ${
                state.studentSubmissions.length === 0
                  ? `<tr><td colspan="6" class="text-center text-secondary py-4">You have not submitted any solutions yet.</td></tr>`
                  : state.studentSubmissions
                      .map(
                        (s) => `
                    <tr>
                      <td class="fw-semibold">${escapeHtml(s.problem_title || s.problem_id)}</td>
                      <td class="small text-secondary tabular-nums">${ui.formatTimestamp(s.submitted_at)}</td>
                      <td>${ui.renderVerdictBadge(s.verdict)}</td>
                      <td class="tabular-nums">${s.passed_count} / ${s.total_count}</td>
                      <td class="tabular-nums small text-secondary">${s.execution_time_ms} ms</td>
                      <td class="text-end">
                        <button type="button" class="btn btn-outline-primary btn-sm" data-inspect-sub="${escapeHtml(s.id)}">
                          View
                        </button>
                      </td>
                    </tr>`
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById("refreshMySubsBtn")?.addEventListener("click", () => navigate("student-submissions"));
    root.querySelectorAll("[data-inspect-sub]").forEach((btn) => {
      btn.addEventListener("click", () => openSubmissionModal(btn.getAttribute("data-inspect-sub")));
    });
  }

  // =========================================================================
  // SCREEN 8: INSTRUCTOR DASHBOARD
  // =========================================================================
  async function renderInstructorDashboard(root) {
    root.innerHTML = `<div class="text-center py-5 text-secondary">Loading instructor dashboard...</div>`;
    const data = await api.getInstructorDashboard();
    state.instructorDashboard = data;
    const { stats, recent_activity, problem_stats } = data;

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h1 class="h3 fw-bold mb-1">Instructor Dashboard</h1>
          <p class="text-secondary small mb-0">Course overview, problem pass rates, and recent student submissions.</p>
        </div>
        <div class="d-flex gap-2">
          <button type="button" class="btn btn-outline-secondary" id="instManageProbsBtn">Manage Problems</button>
          <button type="button" class="btn btn-cj-primary" id="instCreateProbBtn">Create Problem</button>
        </div>
      </div>

      <div class="row g-3 mb-4">
        <div class="col-6 col-lg-3">
          <div class="cj-stat-card">
            <div class="cj-stat-label">Total Problems</div>
            <div class="cj-stat-value">${stats.total_problems}</div>
            <div class="small text-secondary mt-1 tabular-nums">${stats.published_problems} published</div>
          </div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="cj-stat-card">
            <div class="cj-stat-label">Demo Students</div>
            <div class="cj-stat-value">${stats.total_students}</div>
            <div class="small text-secondary mt-1">Active accounts</div>
          </div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="cj-stat-card">
            <div class="cj-stat-label">Total Submissions</div>
            <div class="cj-stat-value">${stats.total_submissions}</div>
            <div class="small text-secondary mt-1">All runs</div>
          </div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="cj-stat-card">
            <div class="cj-stat-label">Accepted Submissions</div>
            <div class="cj-stat-value text-success">${stats.accepted_submissions}</div>
            <div class="small text-secondary mt-1 tabular-nums">${stats.acceptance_rate}% acceptance</div>
          </div>
        </div>
      </div>

      <div class="row g-4">
        <div class="col-lg-7">
          <div class="cj-panel p-3 h-100">
            <h2 class="h6 fw-bold mb-3">Problem Statistics</h2>
            <div class="table-responsive">
              <table class="table table-hover cj-table mb-0">
                <thead>
                  <tr>
                    <th scope="col">Problem</th>
                    <th scope="col">Difficulty</th>
                    <th scope="col">Tests (S/H)</th>
                    <th scope="col">Submissions</th>
                    <th scope="col">Pass Rate</th>
                  </tr>
                </thead>
                <tbody>
                  ${problem_stats
                    .map(
                      (ps) => `
                    <tr>
                      <td class="fw-semibold">
                        ${escapeHtml(ps.title)}
                        ${ps.published ? "" : '<span class="small text-secondary ms-1">(Draft)</span>'}
                      </td>
                      <td>${ui.renderDifficulty(ps.difficulty)}</td>
                      <td class="tabular-nums small">${ps.sample_test_count} / ${ps.hidden_test_count}</td>
                      <td class="tabular-nums">${ps.accepted_submissions} / ${ps.total_submissions}</td>
                      <td class="tabular-nums">${ps.pass_rate}%</td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="col-lg-5">
          <div class="cj-panel p-3 h-100">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <h2 class="h6 fw-bold mb-0">Recent Activity</h2>
              <button type="button" class="btn btn-link btn-sm text-decoration-none p-0" id="instAllSubsLink">View all</button>
            </div>
            <div class="list-group list-group-flush">
              ${
                recent_activity.length === 0
                  ? `<div class="text-center text-secondary py-4 small">No activity recorded yet.</div>`
                  : recent_activity
                      .map(
                        (s) => `
                    <button type="button" class="list-group-item list-group-item-action px-1 py-2 d-flex justify-content-between align-items-center gap-2" data-inspect-sub="${escapeHtml(s.id)}">
                      <div class="text-start">
                        <div class="fw-semibold small">${escapeHtml(s.student_name)} · ${escapeHtml(s.problem_title || s.problem_id)}</div>
                        <div class="text-secondary tabular-nums" style="font-size: 0.78rem;">
                          ${ui.formatTimestamp(s.submitted_at)} · ${s.passed_count}/${s.total_count} tests
                        </div>
                      </div>
                      ${ui.renderVerdictBadge(s.verdict)}
                    </button>`
                      )
                      .join("")
              }
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById("instManageProbsBtn")?.addEventListener("click", () => navigate("instructor-problems"));
    document.getElementById("instCreateProbBtn")?.addEventListener("click", () => openProblemEditor(null));
    document.getElementById("instAllSubsLink")?.addEventListener("click", () => navigate("instructor-submissions"));
    root.querySelectorAll("[data-inspect-sub]").forEach((btn) => {
      btn.addEventListener("click", () => openSubmissionModal(btn.getAttribute("data-inspect-sub")));
    });
  }

  // =========================================================================
  // SCREEN 9: INSTRUCTOR PROBLEM MANAGEMENT
  // =========================================================================
  async function renderInstructorProblems(root) {
    root.innerHTML = `<div class="text-center py-5 text-secondary">Loading problems...</div>`;
    const data = await api.listProblems();
    state.instructorProblems = data.problems || [];

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h3 fw-bold mb-1">Problem Management</h1>
          <p class="text-secondary small mb-0 tabular-nums">${state.instructorProblems.length} total problem(s)</p>
        </div>
        <button type="button" class="btn btn-cj-primary" id="newProblemBtn">Create New Problem</button>
      </div>

      <div class="cj-panel overflow-hidden">
        <div class="table-responsive">
          <table class="table table-hover cj-table mb-0">
            <thead>
              <tr>
                <th scope="col">Title & Function</th>
                <th scope="col">Difficulty</th>
                <th scope="col">Tests (Sample / Hidden)</th>
                <th scope="col">Status</th>
                <th scope="col" class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                state.instructorProblems.length === 0
                  ? `<tr><td colspan="5" class="text-center text-secondary py-4">No problems created yet.</td></tr>`
                  : state.instructorProblems
                      .map(
                        (p) => `
                    <tr>
                      <td>
                        <div class="fw-semibold">${escapeHtml(p.title)}</div>
                        <div class="small text-secondary font-mono">${escapeHtml(p.function_name)}() · ${p.time_limit}s</div>
                      </td>
                      <td>${ui.renderDifficulty(p.difficulty)}</td>
                      <td class="tabular-nums small">${(p.sample_tests || []).length} sample / ${(p.hidden_tests || []).length} hidden</td>
                      <td>
                        ${
                          p.published
                            ? ui.renderVerdictBadge("Accepted").replace("Accepted", "Published")
                            : ui.renderVerdictBadge("Draft")
                        }
                      </td>
                      <td class="text-end">
                        <div class="btn-group btn-group-sm" role="group" aria-label="Problem actions for ${escapeHtml(p.title)}">
                          <button type="button" class="btn btn-outline-secondary" data-view-prob="${escapeHtml(p.id)}">View</button>
                          <button type="button" class="btn btn-outline-primary" data-edit-prob="${escapeHtml(p.id)}">Edit</button>
                          <button type="button" class="btn btn-outline-secondary" data-toggle-pub="${escapeHtml(p.id)}" data-pub="${p.published ? "1" : "0"}">
                            ${p.published ? "Unpublish" : "Publish"}
                          </button>
                          <button type="button" class="btn btn-outline-danger" data-delete-prob="${escapeHtml(p.id)}" data-prob-title="${escapeHtml(p.title)}">Delete</button>
                        </div>
                      </td>
                    </tr>`
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById("newProblemBtn")?.addEventListener("click", () => openProblemEditor(null));

    root.querySelectorAll("[data-view-prob]").forEach((btn) => {
      btn.addEventListener("click", () => openProblemWorkspace(btn.getAttribute("data-view-prob")));
    });

    root.querySelectorAll("[data-edit-prob]").forEach((btn) => {
      btn.addEventListener("click", () => openProblemEditor(btn.getAttribute("data-edit-prob")));
    });

    root.querySelectorAll("[data-toggle-pub]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pid = btn.getAttribute("data-toggle-pub");
        const isPub = btn.getAttribute("data-pub") === "1";
        try {
          if (isPub) {
            await api.unpublishProblem(pid);
            ui.showToast("Problem unpublished.", "info");
          } else {
            await api.publishProblem(pid);
            ui.showToast("Problem published to students.", "success");
          }
          navigate("instructor-problems");
        } catch (err) {
          ui.showToast(err.message, "danger");
        }
      });
    });

    root.querySelectorAll("[data-delete-prob]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-delete-prob");
        const title = btn.getAttribute("data-prob-title");
        state.pendingDeleteProblem = pid;
        document.getElementById("confirmDeleteModalBody").textContent =
          `Are you sure you want to permanently delete "${title}" and its test cases? This action cannot be undone.`;
        const modalEl = document.getElementById("confirmDeleteModal");
        const modal = global.bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
      });
    });
  }

  // =========================================================================
  // SCREEN 10: PROBLEM CREATION / EDITOR (WITH SAMPLE & HIDDEN TEST BUILDERS)
  // =========================================================================
  async function openProblemEditor(problemId) {
    state.editingProblemId = problemId;
    if (problemId) {
      try {
        const data = await api.getProblem(problemId);
        const p = data.problem;
        state.editorDraft = {
          title: p.title || "",
          description: p.description || "",
          markdown_statement: p.markdown_statement || "",
          difficulty: p.difficulty || "Easy",
          tagsText: (p.tags || []).join(", "),
          function_name: p.function_name || "",
          function_signature: p.function_signature || "",
          starter_code: p.starter_code || "",
          constraints: p.constraints || "",
          input_description: p.input_description || "",
          output_description: p.output_description || "",
          time_limit: p.time_limit ?? 2.0,
          float_tolerance: p.float_tolerance ?? 1e-6,
          order_insensitive: Boolean(p.order_insensitive),
          published: Boolean(p.published),
          sample_tests: (p.sample_tests || []).map((tc) => ({
            input_args_text: JSON.stringify(tc.input_args),
            expected_output_text: JSON.stringify(tc.expected_output),
            description: tc.description || "",
          })),
          hidden_tests: (p.hidden_tests || []).map((tc) => ({
            input_args_text: JSON.stringify(tc.input_args),
            expected_output_text: JSON.stringify(tc.expected_output),
            description: tc.description || "",
          })),
        };
      } catch (err) {
        ui.showToast(err.message, "danger");
        return;
      }
    } else {
      state.editorDraft = {
        title: "",
        description: "",
        markdown_statement: "Write a Python function that solves the problem.\n\n### Example\n- Input: `...`\n- Output: `...`",
        difficulty: "Easy",
        tagsText: "Arrays, Python",
        function_name: "solve",
        function_signature: "def solve(nums):",
        starter_code: "def solve(nums):\n    # Write your solution here\n    pass\n",
        constraints: "1 <= len(nums) <= 10^4",
        input_description: "nums (list[int]): input list",
        output_description: "int: computed answer",
        time_limit: 2.0,
        float_tolerance: 1e-6,
        order_insensitive: false,
        published: false,
        sample_tests: [
          { input_args_text: "[[1, 2, 3]]", expected_output_text: "6", description: "Sample case 1" },
        ],
        hidden_tests: [
          { input_args_text: "[[]]", expected_output_text: "0", description: "Empty list boundary" },
        ],
      };
    }
    navigate("instructor-editor");
  }

  function renderTestRows(list, kind) {
    if (list.length === 0) {
      return `<div class="text-secondary small py-2">No ${kind} tests added yet.</div>`;
    }
    return list
      .map(
        (tc, idx) => `
      <div class="cj-panel-muted p-3 mb-2" data-tc-row="${kind}-${idx}">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="fw-semibold small">${kind === "sample" ? "Sample" : "Hidden"} Test #${idx + 1}</span>
          <button type="button" class="btn btn-outline-danger btn-sm" data-remove-tc="${kind}:${idx}">Remove</button>
        </div>
        <div class="row g-2">
          <div class="col-md-5">
            <label for="${kind}_args_${idx}" class="form-label small mb-1">Input Arguments (JSON Array)</label>
            <input id="${kind}_args_${idx}" type="text" class="form-control form-control-sm font-mono" value="${escapeHtml(tc.input_args_text)}" data-tc-field="${kind}:${idx}:input_args_text" placeholder='e.g. [[2, 7, 11], 9]' />
          </div>
          <div class="col-md-4">
            <label for="${kind}_exp_${idx}" class="form-label small mb-1">Expected Output (JSON)</label>
            <input id="${kind}_exp_${idx}" type="text" class="form-control form-control-sm font-mono" value="${escapeHtml(tc.expected_output_text)}" data-tc-field="${kind}:${idx}:expected_output_text" placeholder='e.g. [0, 1]' />
          </div>
          <div class="col-md-3">
            <label for="${kind}_desc_${idx}" class="form-label small mb-1">Description (Optional)</label>
            <input id="${kind}_desc_${idx}" type="text" class="form-control form-control-sm" value="${escapeHtml(tc.description)}" data-tc-field="${kind}:${idx}:description" placeholder="Edge case note" />
          </div>
        </div>
      </div>
    `
      )
      .join("");
  }

  function renderInstructorEditor(root) {
    const d = state.editorDraft;
    const isEdit = Boolean(state.editingProblemId);

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h3 fw-bold mb-1">${isEdit ? "Edit Problem" : "Create New Problem"}</h1>
          <p class="text-secondary small mb-0">Define Markdown statement, Python function contract, and sample + hidden test cases.</p>
        </div>
        <button type="button" class="btn btn-outline-secondary btn-sm" id="cancelEditorBtn">&larr; Back to Problems</button>
      </div>

      <div id="editorValidationAlert" class="alert alert-danger d-none" role="alert"></div>

      <form id="problemEditorForm" novalidate>
        <div class="cj-panel p-4 mb-4">
          <h2 class="h6 fw-bold mb-3">Problem Metadata & Statement</h2>
          <div class="row g-3">
            <div class="col-md-6">
              <label for="probTitle" class="form-label fw-semibold small">Title *</label>
              <input id="probTitle" type="text" class="form-control" required value="${escapeHtml(d.title)}" />
            </div>
            <div class="col-md-3">
              <label for="probDifficulty" class="form-label fw-semibold small">Difficulty *</label>
              <select id="probDifficulty" class="form-select">
                <option value="Easy" ${d.difficulty === "Easy" ? "selected" : ""}>Easy</option>
                <option value="Medium" ${d.difficulty === "Medium" ? "selected" : ""}>Medium</option>
                <option value="Hard" ${d.difficulty === "Hard" ? "selected" : ""}>Hard</option>
              </select>
            </div>
            <div class="col-md-3">
              <label for="probTags" class="form-label fw-semibold small">Tags (comma-separated)</label>
              <input id="probTags" type="text" class="form-control" value="${escapeHtml(d.tagsText)}" />
            </div>

            <div class="col-12">
              <label for="probDescription" class="form-label fw-semibold small">Short Summary *</label>
              <input id="probDescription" type="text" class="form-control" required value="${escapeHtml(d.description)}" />
            </div>

            <div class="col-12">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <label for="probMarkdown" class="form-label fw-semibold small mb-0">Markdown Problem Statement *</label>
                <div class="btn-group btn-group-sm" role="group" aria-label="Markdown mode">
                  <button type="button" class="btn btn-secondary" id="mdWriteTab">Write</button>
                  <button type="button" class="btn btn-outline-secondary" id="mdPreviewTab">Preview</button>
                </div>
              </div>
              <textarea id="probMarkdown" class="form-control font-mono" rows="6">${escapeHtml(d.markdown_statement)}</textarea>
              <div id="probMarkdownPreview" class="cj-panel-muted p-3 cj-markdown d-none"></div>
            </div>
          </div>
        </div>

        <div class="cj-panel p-4 mb-4">
          <h2 class="h6 fw-bold mb-3">Python Function Contract & Constraints</h2>
          <div class="row g-3">
            <div class="col-md-4">
              <label for="probFuncName" class="form-label fw-semibold small">Function Name *</label>
              <input id="probFuncName" type="text" class="form-control font-mono" required value="${escapeHtml(d.function_name)}" />
            </div>
            <div class="col-md-8">
              <label for="probFuncSig" class="form-label fw-semibold small">Function Signature</label>
              <input id="probFuncSig" type="text" class="form-control font-mono" value="${escapeHtml(d.function_signature)}" />
            </div>
            <div class="col-12">
              <label for="probStarterCode" class="form-label fw-semibold small">Starter Code</label>
              <textarea id="probStarterCode" class="form-control font-mono" rows="4">${escapeHtml(d.starter_code)}</textarea>
            </div>
            <div class="col-md-4">
              <label for="probConstraints" class="form-label fw-semibold small">Constraints</label>
              <input id="probConstraints" type="text" class="form-control" value="${escapeHtml(d.constraints)}" />
            </div>
            <div class="col-md-4">
              <label for="probInputDesc" class="form-label fw-semibold small">Input Description</label>
              <input id="probInputDesc" type="text" class="form-control" value="${escapeHtml(d.input_description)}" />
            </div>
            <div class="col-md-4">
              <label for="probOutputDesc" class="form-label fw-semibold small">Output Description</label>
              <input id="probOutputDesc" type="text" class="form-control" value="${escapeHtml(d.output_description)}" />
            </div>
            <div class="col-md-4">
              <label for="probTimeLimit" class="form-label fw-semibold small">Execution Time Limit (seconds)</label>
              <input id="probTimeLimit" type="number" step="0.1" min="0.1" max="30" class="form-control tabular-nums" value="${d.time_limit}" />
            </div>
            <div class="col-md-4">
              <label for="probFloatTol" class="form-label fw-semibold small">Float Tolerance</label>
              <input id="probFloatTol" type="number" step="any" min="0" max="1" class="form-control tabular-nums" value="${d.float_tolerance}" />
            </div>
            <div class="col-md-4 d-flex align-items-end gap-4 pb-2">
              <div class="form-check">
                <input id="probOrderInsensitive" type="checkbox" class="form-check-input" ${d.order_insensitive ? "checked" : ""} />
                <label for="probOrderInsensitive" class="form-check-label small">Order-insensitive lists</label>
              </div>
              <div class="form-check">
                <input id="probPublished" type="checkbox" class="form-check-input" ${d.published ? "checked" : ""} />
                <label for="probPublished" class="form-check-label small">Published</label>
              </div>
            </div>
          </div>
        </div>

        <div class="cj-panel p-4 mb-4">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <div>
              <h2 class="h6 fw-bold mb-0">Sample Test Cases (Visible to Students)</h2>
              <div class="small text-secondary">Enter Input Arguments as a JSON array (e.g. <code>[[2, 7], 9]</code>) and Expected Output as JSON.</div>
            </div>
            <button type="button" class="btn btn-outline-primary btn-sm" id="addSampleTestBtn">+ Add Sample Test</button>
          </div>
          <div id="sampleTestsList">${renderTestRows(d.sample_tests, "sample")}</div>
        </div>

        <div class="cj-panel p-4 mb-4">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <div>
              <h2 class="h6 fw-bold mb-0">Hidden Test Cases (Instructor Only — Used for Grading)</h2>
              <div class="small text-secondary">Never returned to student APIs or web/mobile views.</div>
            </div>
            <button type="button" class="btn btn-outline-primary btn-sm" id="addHiddenTestBtn">+ Add Hidden Test</button>
          </div>
          <div id="hiddenTestsList">${renderTestRows(d.hidden_tests, "hidden")}</div>
        </div>

        <div class="d-flex flex-wrap justify-content-end gap-2">
          <button type="button" class="btn btn-outline-secondary btn-touch" id="saveDraftBtn">Save</button>
          <button type="submit" class="btn btn-cj-primary btn-touch" id="saveAndPublishBtn">Save &amp; Publish</button>
        </div>
      </form>
    `;

    function syncFormFieldsToDraft() {
      d.title = document.getElementById("probTitle")?.value || "";
      d.difficulty = document.getElementById("probDifficulty")?.value || "Easy";
      d.tagsText = document.getElementById("probTags")?.value || "";
      d.description = document.getElementById("probDescription")?.value || "";
      d.markdown_statement = document.getElementById("probMarkdown")?.value || "";
      d.function_name = document.getElementById("probFuncName")?.value || "";
      d.function_signature = document.getElementById("probFuncSig")?.value || "";
      d.starter_code = document.getElementById("probStarterCode")?.value || "";
      d.constraints = document.getElementById("probConstraints")?.value || "";
      d.input_description = document.getElementById("probInputDesc")?.value || "";
      d.output_description = document.getElementById("probOutputDesc")?.value || "";
      d.time_limit = parseFloat(document.getElementById("probTimeLimit")?.value || "2.0");
      d.float_tolerance = parseFloat(document.getElementById("probFloatTol")?.value || "1e-6");
      d.order_insensitive = Boolean(document.getElementById("probOrderInsensitive")?.checked);
      d.published = Boolean(document.getElementById("probPublished")?.checked);
    }

    function wireTestRowEvents() {
      root.querySelectorAll("[data-tc-field]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const [kind, idxStr, field] = inp.getAttribute("data-tc-field").split(":");
          const arr = kind === "sample" ? d.sample_tests : d.hidden_tests;
          arr[Number(idxStr)][field] = inp.value;
        });
      });

      root.querySelectorAll("[data-remove-tc]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const [kind, idxStr] = btn.getAttribute("data-remove-tc").split(":");
          const arr = kind === "sample" ? d.sample_tests : d.hidden_tests;
          arr.splice(Number(idxStr), 1);
          const listEl = document.getElementById(kind === "sample" ? "sampleTestsList" : "hiddenTestsList");
          if (listEl) {
            listEl.innerHTML = renderTestRows(arr, kind);
            wireTestRowEvents();
          }
        });
      });
    }

    wireTestRowEvents();

    document.getElementById("cancelEditorBtn")?.addEventListener("click", () => navigate("instructor-problems"));

    document.getElementById("mdWriteTab")?.addEventListener("click", () => {
      document.getElementById("probMarkdown")?.classList.remove("d-none");
      document.getElementById("probMarkdownPreview")?.classList.add("d-none");
      document.getElementById("mdWriteTab")?.classList.replace("btn-outline-secondary", "btn-secondary");
      document.getElementById("mdPreviewTab")?.classList.replace("btn-secondary", "btn-outline-secondary");
    });

    document.getElementById("mdPreviewTab")?.addEventListener("click", () => {
      const mdText = document.getElementById("probMarkdown")?.value || "";
      const previewEl = document.getElementById("probMarkdownPreview");
      if (previewEl) {
        previewEl.innerHTML = renderMarkdown(mdText);
        previewEl.classList.remove("d-none");
      }
      document.getElementById("probMarkdown")?.classList.add("d-none");
      document.getElementById("mdPreviewTab")?.classList.replace("btn-outline-secondary", "btn-secondary");
      document.getElementById("mdWriteTab")?.classList.replace("btn-secondary", "btn-outline-secondary");
    });

    document.getElementById("addSampleTestBtn")?.addEventListener("click", () => {
      d.sample_tests.push({ input_args_text: "[]", expected_output_text: "null", description: "" });
      document.getElementById("sampleTestsList").innerHTML = renderTestRows(d.sample_tests, "sample");
      wireTestRowEvents();
    });

    document.getElementById("addHiddenTestBtn")?.addEventListener("click", () => {
      d.hidden_tests.push({ input_args_text: "[]", expected_output_text: "null", description: "" });
      document.getElementById("hiddenTestsList").innerHTML = renderTestRows(d.hidden_tests, "hidden");
      wireTestRowEvents();
    });

    async function saveProblem(forcePublish) {
      syncFormFieldsToDraft();
      const alertBox = document.getElementById("editorValidationAlert");
      alertBox?.classList.add("d-none");

      const errors = [];
      if (!d.title.trim()) errors.push("Title is required.");
      if (!d.description.trim()) errors.push("Short summary is required.");
      if (!d.markdown_statement.trim()) errors.push("Markdown statement is required.");
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(d.function_name.trim())) {
        errors.push("Function name must be a valid Python identifier.");
      }

      function parseTests(list, label) {
        const parsed = [];
        list.forEach((tc, idx) => {
          let args;
          let exp;
          try {
            args = JSON.parse(tc.input_args_text);
            if (!Array.isArray(args)) {
              errors.push(`${label} Test #${idx + 1}: Input Arguments must be a JSON array.`);
              return;
            }
          } catch (e) {
            errors.push(`${label} Test #${idx + 1}: Invalid JSON in Input Arguments (${e.message}).`);
            return;
          }
          try {
            exp = JSON.parse(tc.expected_output_text);
          } catch (e) {
            errors.push(`${label} Test #${idx + 1}: Invalid JSON in Expected Output (${e.message}).`);
            return;
          }
          parsed.push({
            input_args: args,
            expected_output: exp,
            description: tc.description || "",
            test_type: label.toLowerCase(),
          });
        });
        return parsed;
      }

      const sample_tests = parseTests(d.sample_tests, "Sample");
      const hidden_tests = parseTests(d.hidden_tests, "Hidden");

      if (sample_tests.length + hidden_tests.length === 0) {
        errors.push("Add at least one sample or hidden test case.");
      }

      if (errors.length > 0) {
        if (alertBox) {
          alertBox.innerHTML = errors.map((e) => `<div>${escapeHtml(e)}</div>`).join("");
          alertBox.classList.remove("d-none");
          alertBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        return;
      }

      const payload = {
        title: d.title.trim(),
        description: d.description.trim(),
        markdown_statement: d.markdown_statement,
        difficulty: d.difficulty,
        tags: d.tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        function_name: d.function_name.trim(),
        function_signature: d.function_signature.trim() || `def ${d.function_name.trim()}():`,
        starter_code: d.starter_code,
        constraints: d.constraints,
        input_description: d.input_description,
        output_description: d.output_description,
        time_limit: Number.isFinite(d.time_limit) ? d.time_limit : 2.0,
        float_tolerance: Number.isFinite(d.float_tolerance) ? d.float_tolerance : 1e-6,
        order_insensitive: d.order_insensitive,
        published: forcePublish !== null ? forcePublish : d.published,
        sample_tests,
        hidden_tests,
      };

      try {
        if (isEdit) {
          await api.updateProblem(state.editingProblemId, payload);
          ui.showToast("Problem updated successfully.", "success");
        } else {
          await api.createProblem(payload);
          ui.showToast("Problem created successfully.", "success");
        }
        navigate("instructor-problems");
      } catch (err) {
        if (alertBox) {
          alertBox.textContent = err.message;
          alertBox.classList.remove("d-none");
        }
      }
    }

    document.getElementById("saveDraftBtn")?.addEventListener("click", () => saveProblem(null));
    document.getElementById("problemEditorForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      saveProblem(true);
    });
  }

  // =========================================================================
  // SCREEN 11: INSTRUCTOR SUBMISSIONS REVIEW
  // =========================================================================
  async function renderInstructorSubmissions(root) {
    root.innerHTML = `<div class="text-center py-5 text-secondary">Loading submissions...</div>`;
    const [subsData, probsData, rolesData] = await Promise.all([
      api.listSubmissions(),
      api.listProblems(),
      api.getRoles(),
    ]);
    state.instructorSubmissions = subsData.submissions || [];
    const problems = probsData.problems || [];
    const students = (rolesData.users || []).filter((u) => u.role === "STUDENT");

    function renderRows() {
      const { student_id, problem_id, verdict } = state.instructorSubFilters;
      const filtered = state.instructorSubmissions.filter((s) => {
        if (student_id && s.student_id !== student_id) return false;
        if (problem_id && s.problem_id !== problem_id) return false;
        if (verdict && s.verdict !== verdict) return false;
        return true;
      });

      const tbody = document.getElementById("instSubmissionsBody");
      const countEl = document.getElementById("instSubCount");
      if (countEl) countEl.textContent = `${filtered.length} submission(s)`;
      if (!tbody) return;

      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center text-secondary py-4">No matching submissions found.</td></tr>`;
        return;
      }

      tbody.innerHTML = filtered
        .map(
          (s) => `
          <tr>
            <td class="fw-semibold">${escapeHtml(s.student_name || s.student_id)}</td>
            <td>${escapeHtml(s.problem_title || s.problem_id)}</td>
            <td class="small text-secondary tabular-nums">${ui.formatTimestamp(s.submitted_at)}</td>
            <td>${ui.renderVerdictBadge(s.verdict)}</td>
            <td class="tabular-nums">${s.passed_count} / ${s.total_count}</td>
            <td class="tabular-nums small text-secondary">${s.execution_time_ms} ms</td>
            <td class="text-end">
              <button type="button" class="btn btn-outline-primary btn-sm" data-inspect-sub="${escapeHtml(s.id)}">
                Inspect Code &amp; Tests
              </button>
            </td>
          </tr>`
        )
        .join("");

      tbody.querySelectorAll("[data-inspect-sub]").forEach((btn) => {
        btn.addEventListener("click", () => openSubmissionModal(btn.getAttribute("data-inspect-sub")));
      });
    }

    root.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 class="h3 fw-bold mb-1">Student Submissions Review</h1>
          <p class="text-secondary small mb-0 tabular-nums" id="instSubCount"></p>
        </div>
        <button type="button" class="btn btn-outline-secondary btn-sm" id="refreshInstSubsBtn">Refresh</button>
      </div>

      <div class="cj-panel p-3 mb-3">
        <div class="row g-2">
          <div class="col-md-4">
            <label for="filterStudent" class="form-label small fw-semibold mb-1">Student</label>
            <select id="filterStudent" class="form-select">
              <option value="">All Students</option>
              ${students
                .map(
                  (u) =>
                    `<option value="${escapeHtml(u.id)}" ${
                      state.instructorSubFilters.student_id === u.id ? "selected" : ""
                    }>${escapeHtml(u.name)}</option>`
                )
                .join("")}
            </select>
          </div>
          <div class="col-md-4">
            <label for="filterProblem" class="form-label small fw-semibold mb-1">Problem</label>
            <select id="filterProblem" class="form-select">
              <option value="">All Problems</option>
              ${problems
                .map(
                  (p) =>
                    `<option value="${escapeHtml(p.id)}" ${
                      state.instructorSubFilters.problem_id === p.id ? "selected" : ""
                    }>${escapeHtml(p.title)}</option>`
                )
                .join("")}
            </select>
          </div>
          <div class="col-md-4">
            <label for="filterVerdict" class="form-label small fw-semibold mb-1">Verdict</label>
            <select id="filterVerdict" class="form-select">
              <option value="">All Verdicts</option>
              ${[
                "Accepted",
                "Wrong Answer",
                "Runtime Error",
                "Syntax Error",
                "Time Limit Exceeded",
                "Running",
                "Queued",
              ]
                .map(
                  (v) =>
                    `<option value="${v}" ${
                      state.instructorSubFilters.verdict === v ? "selected" : ""
                    }>${v}</option>`
                )
                .join("")}
            </select>
          </div>
        </div>
      </div>

      <div class="cj-panel overflow-hidden">
        <div class="table-responsive">
          <table class="table table-hover cj-table mb-0">
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Problem</th>
                <th scope="col">Submitted</th>
                <th scope="col">Verdict</th>
                <th scope="col">Tests</th>
                <th scope="col">Time</th>
                <th scope="col" class="text-end">Review</th>
              </tr>
            </thead>
            <tbody id="instSubmissionsBody"></tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById("filterStudent")?.addEventListener("change", (e) => {
      state.instructorSubFilters.student_id = e.target.value;
      renderRows();
    });
    document.getElementById("filterProblem")?.addEventListener("change", (e) => {
      state.instructorSubFilters.problem_id = e.target.value;
      renderRows();
    });
    document.getElementById("filterVerdict")?.addEventListener("change", (e) => {
      state.instructorSubFilters.verdict = e.target.value;
      renderRows();
    });
    document.getElementById("refreshInstSubsBtn")?.addEventListener("click", () => navigate("instructor-submissions"));

    renderRows();
  }

  // =========================================================================
  // SUBMISSION DETAIL MODAL (STUDENT-SAFE OR FULL INSTRUCTOR VIEW)
  // =========================================================================
  async function openSubmissionModal(submissionId) {
    const bodyEl = document.getElementById("submissionDetailModalBody");
    const titleEl = document.getElementById("submissionDetailModalLabel");
    if (!bodyEl || !titleEl) return;

    bodyEl.innerHTML = `<div class="text-center py-4 text-secondary">Loading submission details...</div>`;
    const modal = global.bootstrap.Modal.getOrCreateInstance(
      document.getElementById("submissionDetailModal")
    );
    modal.show();

    try {
      const data = await api.getSubmission(submissionId);
      const s = data.submission;
      const isInstructor = state.user?.role === "INSTRUCTOR";
      titleEl.textContent = `${s.problem_title || s.problem_id} — ${s.id}`;

      const testsHtml = (s.test_results || []).map((tr) => {
        const badge = ui.renderVerdictBadge(tr.passed ? "Accepted" : tr.verdict || "Failed");
        const canSeeDetails = isInstructor || tr.test_type === "sample";
        return `
          <div class="border rounded p-3 mb-2">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <span class="fw-semibold small tabular-nums">
                ${tr.test_type === "sample" ? "Sample" : "Hidden"} Test #${tr.test_index}
              </span>
              <div class="d-flex align-items-center gap-2">
                <span class="small text-secondary tabular-nums">${tr.execution_time_ms} ms</span>
                ${badge}
              </div>
            </div>
            ${
              canSeeDetails
                ? `<div class="row g-2 small font-mono mt-2">
                    <div class="col-md-4"><span class="text-secondary d-block font-sans">Arguments</span><pre class="cj-code-box">${escapeHtml(ui.formatJsonValue(tr.input_args))}</pre></div>
                    <div class="col-md-4"><span class="text-secondary d-block font-sans">Expected</span><pre class="cj-code-box">${escapeHtml(ui.formatJsonValue(tr.expected_output))}</pre></div>
                    <div class="col-md-4"><span class="text-secondary d-block font-sans">Actual / Error</span><pre class="cj-code-box">${escapeHtml(tr.error ? tr.error : ui.formatJsonValue(tr.actual_output))}</pre></div>
                  </div>`
                : `<div class="small text-secondary mt-1">Hidden test inputs and expected values are protected.</div>`
            }
          </div>
        `;
      });

      bodyEl.innerHTML = `
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div class="d-flex align-items-center gap-2">
            ${ui.renderVerdictBadge(s.verdict)}
            <span class="fw-semibold">${escapeHtml(s.summary_message || "")}</span>
          </div>
          <div class="cj-meta-row tabular-nums">
            <span>Student: ${escapeHtml(s.student_name || s.student_id)}</span>
            <span aria-hidden="true">·</span>
            <span>Passed: ${s.passed_count}/${s.total_count}</span>
            <span aria-hidden="true">·</span>
            <span>${s.execution_time_ms} ms</span>
          </div>
        </div>

        ${
          s.error_message
            ? `<div class="alert alert-danger py-2 px-3 small font-mono mb-3">${escapeHtml(s.error_message)}</div>`
            : ""
        }

        <h3 class="h6 fw-bold mb-2">Submitted Python Code</h3>
        <pre class="cj-dark-code-box mb-4">${escapeHtml(s.code)}</pre>

        <h3 class="h6 fw-bold mb-2">Test Case Results</h3>
        ${testsHtml.length > 0 ? testsHtml.join("") : '<p class="text-secondary small mb-0">No per-test execution records for this submission.</p>'}
      `;
    } catch (err) {
      bodyEl.innerHTML = `<div class="alert alert-danger mb-0">${escapeHtml(err.message)}</div>`;
    }
  }

  // =========================================================================
  // BOOTSTRAP INITIALIZATION
  // =========================================================================
  async function restoreSessionOrRoleSelect() {
    const session = api.getSession();
    if (session.token) {
      try {
        const me = await api.getMe();
        state.user = me.user;
        await navigate(
          me.user.role === "INSTRUCTOR" ? "instructor-dashboard" : "student-dashboard"
        );
        return;
      } catch (err) {
        if (err && err.status === 401) {
          api.setSession("", null);
        } else {
          api.setSession("", null);
        }
      }
    }
    await navigate("role-select");
  }

  let initialized = false;
  async function init() {
    if (!initialized) {
      initialized = true;
      document.getElementById("brandHomeLink")?.addEventListener("click", (e) => {
        e.preventDefault();
        if (!state.user) {
          navigate("role-select");
        } else if (state.user.role === "INSTRUCTOR") {
          navigate("instructor-dashboard");
        } else {
          navigate("student-dashboard");
        }
      });

      document.getElementById("confirmDeleteBtn")?.addEventListener("click", async () => {
        const pid = state.pendingDeleteProblem;
        if (!pid) return;
        try {
          await api.deleteProblem(pid);
          state.pendingDeleteProblem = null;
          const modalEl = document.getElementById("confirmDeleteModal");
          global.bootstrap.Modal.getInstance(modalEl)?.hide();
          ui.showToast("Problem deleted.", "success");
          navigate("instructor-problems");
        } catch (err) {
          ui.showToast(err.message, "danger");
        }
      });
    }

    await restoreSessionOrRoleSelect();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
