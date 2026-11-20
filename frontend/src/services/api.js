const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000/api/v1";

export function getAuthToken() {
  return localStorage.getItem("ewaste_token");
}

export function setAuthToken(token) {
  localStorage.setItem("ewaste_token", token);
}

export function removeAuthToken() {
  localStorage.removeItem("ewaste_token");
}

export async function apiRequest(endpoint, method = "GET", data = null) {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json"
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const options = {
    method,
    headers
  };

  if (data && method !== "GET") {
    options.body = JSON.stringify(data);
  }

  const res = await fetch(`${API_BASE}${endpoint}`, options);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || `Request failed with status ${res.status}`);
  }
  return res.json();
}
