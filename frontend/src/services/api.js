const API_URL = import.meta.env?.VITE_API_URL || "http://localhost:5000/api";
const TOKEN_KEY = "kabadi_auth_token";
const SESSION_KEY = "kabadi_collector_session";
const BUYER_SESSION_KEY = "kabadi_buyer_session";

export const saveAuthToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearAuthToken = () => localStorage.removeItem(TOKEN_KEY);

const storedCollector = () => {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); }
  catch { return null; }
};

const isDemoCollector = () => {
  const user = storedCollector();
  return Boolean(user?.demo || user?.phone === "9999888877" || user?.name === "Demo Collector");
};

const clearExpiredSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(BUYER_SESSION_KEY);
  window.dispatchEvent(new CustomEvent("kabadi:auth-expired"));
};

const refreshDemoSession = async () => {
  if (!isDemoCollector()) return false;
  const response = await fetch(`${API_URL}/demo/login`, { method: "POST" });
  if (!response.ok) return false;
  const payload = await response.json();
  if (!payload.token || !payload.user) return false;
  const session = { ...payload.user, role: "collector", isLoggedIn: true, demo: true };
  localStorage.setItem(TOKEN_KEY, payload.token);
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  window.dispatchEvent(new CustomEvent("kabadi:auth-refreshed", { detail: session }));
  return true;
};

export const api = async (path, { method = "GET", body, headers = {}, auth = false, retryAuth = true } = {}) => {
  const token = localStorage.getItem(TOKEN_KEY);
  const isForm = body instanceof FormData;
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(isForm ? {} : body ? { "Content-Type": "application/json" } : {}),
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers
    },
    body: isForm ? body : body ? JSON.stringify(body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 401 && auth && retryAuth) {
    if (await refreshDemoSession().catch(() => false)) return api(path, { method, body, headers, auth, retryAuth: false });
    clearExpiredSession();
  }
  if (!response.ok) {
    const error = new Error(payload.message || "The server could not complete this request");
    error.status = response.status;
    error.code = payload.code;
    throw error;
  }
  return payload;
};
