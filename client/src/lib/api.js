const API_BASE = "https://your-railway-url/api";

export function getToken() {
  return localStorage.getItem("ttm_token");
}

export function setToken(token) {
  if (token) localStorage.setItem("ttm_token", token);
  else localStorage.removeItem("ttm_token");
}

export async function api(path, options = {}) {
  const token = getToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}
