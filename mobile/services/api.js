import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const SERVER_URL_KEY = "codejudge_mobile_server_url";
const STUDENT_ID_KEY = "codejudge_mobile_student_id";

// Default LAN placeholder; Android emulator uses 10.0.2.2, physical devices configure LAN IP in Settings
const DEFAULT_SERVER_URL =
  Platform.OS === "android" ? "http://10.0.2.2:8000" : "http://192.168.1.100:8000";

let cachedToken = "";
let cachedServerUrl = DEFAULT_SERVER_URL;
let cachedStudentId = "stud_1";

export async function loadMobileConfig() {
  try {
    const [savedUrl, savedStudent] = await Promise.all([
      AsyncStorage.getItem(SERVER_URL_KEY),
      AsyncStorage.getItem(STUDENT_ID_KEY),
    ]);
    if (savedUrl) cachedServerUrl = savedUrl.replace(/\/+$/, "");
    if (savedStudent) cachedStudentId = savedStudent;
  } catch {
    // Keep defaults if storage unavailable
  }
  return { serverUrl: cachedServerUrl, studentId: cachedStudentId };
}

export async function saveServerUrl(url) {
  const clean = String(url || "").trim().replace(/\/+$/, "");
  cachedServerUrl = clean || DEFAULT_SERVER_URL;
  cachedToken = "";
  await AsyncStorage.setItem(SERVER_URL_KEY, cachedServerUrl);
  return cachedServerUrl;
}

export async function saveStudentId(studentId) {
  cachedStudentId = studentId || "stud_1";
  cachedToken = "";
  await AsyncStorage.setItem(STUDENT_ID_KEY, cachedStudentId);
  return cachedStudentId;
}

export function getCurrentConfig() {
  return { serverUrl: cachedServerUrl, studentId: cachedStudentId };
}

async function rawFetch(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch(`${cachedServerUrl}${path}`, {
      ...options,
      signal: controller.signal,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const err = new Error(data.error || `HTTP ${resp.status}`);
      err.status = resp.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function testServerConnection(urlToTest) {
  const clean = String(urlToTest || cachedServerUrl).trim().replace(/\/+$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(`${clean}/api/health`, { signal: controller.signal });
    const data = await resp.json();
    if (!resp.ok || data.status !== "ok") {
      throw new Error("Server did not return healthy status.");
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function ensureStudentSession() {
  if (cachedToken) return cachedToken;
  const res = await rawFetch("/api/auth/select-role", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role: "STUDENT", user_id: cachedStudentId }),
  });
  cachedToken = res.token;
  return cachedToken;
}

async function authFetch(path, options = {}) {
  const token = await ensureStudentSession();
  try {
    return await rawFetch(path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    if (err.status === 401) {
      cachedToken = "";
      const freshToken = await ensureStudentSession();
      return await rawFetch(path, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${freshToken}`,
          ...(options.headers || {}),
        },
      });
    }
    throw err;
  }
}

export async function fetchPublishedProblems() {
  const data = await authFetch("/api/problems");
  return data.problems || [];
}

export async function fetchStudentSubmissions() {
  const data = await authFetch("/api/submissions");
  return data.submissions || [];
}

export async function fetchSubmissionStatus(submissionId) {
  return await authFetch(`/api/submissions/${encodeURIComponent(submissionId)}/status`);
}
