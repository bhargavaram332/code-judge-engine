/**
 * Fetch API client for CodeJudge Engine HTTP JSON API.
 */
(function (global) {
  const TOKEN_KEY = "codejudge_session_token";
  const USER_KEY = "codejudge_session_user";

  let memoryToken = sessionStorage.getItem(TOKEN_KEY) || "";
  let memoryUser = null;
  try {
    const rawUser = sessionStorage.getItem(USER_KEY);
    if (rawUser) memoryUser = JSON.parse(rawUser);
  } catch {
    memoryUser = null;
  }

  function setSession(token, user) {
    memoryToken = token || "";
    memoryUser = user || null;
    if (memoryToken) {
      sessionStorage.setItem(TOKEN_KEY, memoryToken);
      sessionStorage.setItem(USER_KEY, JSON.stringify(memoryUser));
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
    }
  }

  function getSession() {
    return { token: memoryToken, user: memoryUser };
  }

  function getApiBase() {
    if (typeof global.CODEJUDGE_API_BASE === "string" && global.CODEJUDGE_API_BASE.trim()) {
      return global.CODEJUDGE_API_BASE.trim().replace(/\/+$/, "");
    }
    const meta = document.querySelector('meta[name="codejudge-api-base"]');
    if (meta && meta.content && meta.content.trim()) {
      return meta.content.trim().replace(/\/+$/, "");
    }
    return "";
  }

  async function request(method, path, body = null) {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const url = `${getApiBase()}${cleanPath}`;
    const headers = { "Content-Type": "application/json" };
    if (memoryToken) {
      headers["Authorization"] = `Bearer ${memoryToken}`;
    }

    const opts = { method, headers };
    if (body !== null && method !== "GET" && method !== "DELETE") {
      opts.body = JSON.stringify(body);
    }

    let resp;
    try {
      resp = await fetch(url, opts);
    } catch (networkErr) {
      const err = new Error(
        `Network error while requesting ${method} ${cleanPath}: ${networkErr.message || "Unable to reach server"}`
      );
      err.status = 0;
      err.method = method;
      err.url = cleanPath;
      throw err;
    }

    const rawText = await resp.text();
    let data = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {};
      }
    }

    if (!resp.ok) {
      const msg = data.error || `${method} ${cleanPath} failed with status ${resp.status}`;
      const err = new Error(msg);
      err.status = resp.status;
      err.method = method;
      err.url = cleanPath;
      err.data = data;
      throw err;
    }
    return data;
  }

  global.CodeJudgeApi = {
    getSession,
    setSession,
    healthCheck: () => request("GET", "/api/health"),
    getRoles: () => request("GET", "/api/auth/roles"),
    selectRole: async (role, userId = null) => {
      const data = await request("POST", "/api/auth/select-role", {
        role,
        user_id: userId,
      });
      setSession(data.token, data.user);
      return data;
    },
    getMe: () => request("GET", "/api/auth/me"),
    logout: async () => {
      try {
        if (memoryToken) await request("POST", "/api/auth/logout", {});
      } finally {
        setSession("", null);
      }
    },
    listProblems: (params = {}) => {
      const qs = new URLSearchParams();
      if (params.search) qs.set("search", params.search);
      if (params.difficulty) qs.set("difficulty", params.difficulty);
      if (params.tag) qs.set("tag", params.tag);
      const query = qs.toString();
      return request("GET", `/api/problems${query ? `?${query}` : ""}`);
    },
    getProblem: (id) => request("GET", `/api/problems/${encodeURIComponent(id)}`),
    createProblem: (payload) => request("POST", "/api/problems", payload),
    updateProblem: (id, payload) =>
      request("PUT", `/api/problems/${encodeURIComponent(id)}`, payload),
    deleteProblem: (id) =>
      request("DELETE", `/api/problems/${encodeURIComponent(id)}`),
    publishProblem: (id) =>
      request("POST", `/api/problems/${encodeURIComponent(id)}/publish`, {}),
    unpublishProblem: (id) =>
      request("POST", `/api/problems/${encodeURIComponent(id)}/unpublish`, {}),
    updateProblemTests: (id, payload) =>
      request("PUT", `/api/problems/${encodeURIComponent(id)}/tests`, payload),
    createSubmission: (problemId, code) =>
      request("POST", "/api/submissions", { problem_id: problemId, code }),
    listSubmissions: (params = {}) => {
      const qs = new URLSearchParams();
      if (params.problem_id) qs.set("problem_id", params.problem_id);
      if (params.verdict) qs.set("verdict", params.verdict);
      if (params.student_id) qs.set("student_id", params.student_id);
      const query = qs.toString();
      return request("GET", `/api/submissions${query ? `?${query}` : ""}`);
    },
    getSubmission: (id) =>
      request("GET", `/api/submissions/${encodeURIComponent(id)}`),
    getSubmissionStatus: (id) =>
      request("GET", `/api/submissions/${encodeURIComponent(id)}/status`),
    getStudentDashboard: () => request("GET", "/api/dashboard/student"),
    getInstructorDashboard: () => request("GET", "/api/dashboard/instructor"),
  };
})(window);
