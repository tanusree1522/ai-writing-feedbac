// Small wrapper around fetch for talking to the API.
// It adds the login token and turns error responses into thrown Errors
// carrying the server's plain-language message.

const TOKEN_KEY = "wf_token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export async function api(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data;
}

/** Log a behavior event. Never blocks or breaks the page if logging fails. */
export function logEvent(eventType, details) {
  if (!tokenStore.get()) return;
  api("/events", { method: "POST", body: { eventType, details } }).catch(() => {});
}
