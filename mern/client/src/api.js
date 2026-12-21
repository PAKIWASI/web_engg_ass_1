const API_BASE = import.meta.env.VITE_API_URL || "/api";

export class ApiError extends Error {
  constructor(message, status, errors = null) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    throw new ApiError(
      data.error || `Request failed (${res.status})`,
      res.status,
      data.errors || null
    );
  }

  return data;
}

export const api = {
  me: () => request("/auth/me"),
  login: (payload) =>
    request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  register: (payload) =>
    request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  logout: () => request("/auth/logout", { method: "POST" }),

  getTechnicians: () => request("/users/technicians"),

  getTickets: (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    const qs = params.toString();
    return request(`/tickets${qs ? `?${qs}` : ""}`);
  },
  getAnalytics: () => request("/tickets/analytics"),
  createTicket: (payload) =>
    request("/tickets", { method: "POST", body: JSON.stringify(payload) }),
  updateTicket: (id, payload) =>
    request(`/tickets/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteTicket: (id) => request(`/tickets/${id}`, { method: "DELETE" }),
  assignTicket: (id, technicianId) =>
    request(`/tickets/${id}/assign`, {
      method: "POST",
      body: JSON.stringify({ technicianId })
    }),
  advanceTicket: (id) =>
    request(`/tickets/${id}/advance`, { method: "POST" }),
  addComment: (id, text) =>
    request(`/tickets/${id}/comments`, {
      method: "POST",
      body: JSON.stringify({ text })
    })
};
