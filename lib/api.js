// API routes now run on the same Next.js origin as the portal UI.
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "";

export async function apiRequest(
  endpoint,
  { method = "GET", body, token } = {},
) {
  const headers = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.message || `Request failed (${response.status})`,
    );
    error.status = response.status;
    error.code = data.code;
    throw error;
  }

  return data;
}

export const authApi = {
  login: (credentials) =>
    apiRequest("/api/auth/login", { method: "POST", body: credentials }),
  me: (token) => apiRequest("/api/auth/me", { method: "GET", token }),
  logout: (token) => apiRequest("/api/auth/logout", { method: "POST", body: {}, token }),
  verifyEmail: (token) => apiRequest("/api/auth/verify-email", { method: "POST", body: { token } }),
  resendVerification: (email) => apiRequest("/api/auth/resend-verification", { method: "POST", body: { email } }),
};

export const usersApi = {
  list: (token) => apiRequest("/api/users", { method: "GET", token }),
  create: (token, payload) =>
    apiRequest("/api/users", { method: "POST", body: payload, token }),
  update: (token, id, payload) =>
    apiRequest(`/api/users/${id}`, { method: "PUT", body: payload, token }),
  remove: (token, id) =>
    apiRequest(`/api/users/${id}`, { method: "DELETE", token }),
  permissions: (token, id, permissions) => apiRequest(`/api/users/${id}/permissions`, { method: "PUT", body: { permissions }, token }),
};

export const coursesApi = {
  list: (token) => apiRequest("/api/courses", { token }),
  create: (token, payload) => apiRequest("/api/courses", { method: "POST", body: payload, token }),
  update: (token, id, payload) => apiRequest(`/api/courses/${id}`, { method: "PUT", body: payload, token }),
  remove: (token, id) => apiRequest(`/api/courses/${id}`, { method: "DELETE", token }),
  enroll: (token, id) => apiRequest(`/api/courses/${id}/enroll`, { method: "POST", body: {}, token }),
};

export const materialsApi = {
  list: (token, id) => apiRequest(`/api/courses/${id}/materials`, { token }),
  upload: async (token, id, file) => {
    const form = new FormData(); form.append("pdf", file);
    const response = await fetch(`${API_BASE_URL}/api/courses/${id}/materials`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || `Upload failed (${response.status})`);
    return data;
  },
  download: async (token, id, materialId) => {
    const response = await fetch(`${API_BASE_URL}/api/courses/${id}/materials/${materialId}/download`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.message || `Download failed (${response.status})`); }
    return response.blob();
  },
  remove: (token, id, materialId) => apiRequest(`/api/courses/${id}/materials/${materialId}`, { method: "DELETE", body: {}, token }),
};

export const assignmentsApi = {
  list: (token) => apiRequest("/api/assignments", { token }),
  create: (token, payload) => apiRequest("/api/assignments", { method: "POST", body: payload, token }),
  update: (token, id, payload) => apiRequest(`/api/assignments/${id}`, { method: "PUT", body: payload, token }),
  remove: (token, id) => apiRequest(`/api/assignments/${id}`, { method: "DELETE", token }),
  submissions: (token) => apiRequest("/api/assignments/submissions", { token }),
  submit: (token, payload) => apiRequest("/api/assignments/submissions", { method: "POST", body: payload, token }),
  grade: (token, id, payload) => apiRequest(`/api/assignments/submissions/${id}/grade`, { method: "PUT", body: payload, token }),
};

export const announcementsApi = {
  list: (token) => apiRequest("/api/announcements", { token }),
  create: (token, payload) => apiRequest("/api/announcements", { method: "POST", body: payload, token }),
  remove: (token, id) => apiRequest(`/api/announcements/${id}`, { method: "DELETE", token }),
};

export const calendarApi = {
  list: (token, from, to) => apiRequest(`/api/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { token }),
  create: (token, payload) => apiRequest("/api/calendar", { method: "POST", body: payload, token }),
  update: (token, id, payload) => apiRequest(`/api/calendar/${id}`, { method: "PUT", body: payload, token }),
  remove: (token, id) => apiRequest(`/api/calendar/${id}`, { method: "DELETE", token }),
};

export const attendanceApi = {
  list: (token, courseId, date) => {
    const query = new URLSearchParams();
    if (courseId) query.set("courseId", courseId);
    if (date) query.set("date", date);
    return apiRequest(`/api/attendance?${query.toString()}`, { token });
  },
  save: (token, payload) => apiRequest("/api/attendance", { method: "PUT", body: payload, token }),
};

export const platformApi = {
  dashboard: (token) => apiRequest("/api/platform/dashboard", { token }),
  settings: (token) => apiRequest("/api/platform/settings", { token }),
  updateSettings: (token, payload) => apiRequest("/api/platform/settings", { method: "PUT", body: payload, token }),
  audit: (token) => apiRequest("/api/platform/audit", { token }),
};

export const paymentsApi = {
  list: (token) => apiRequest("/api/payments", { token }),
  create: (token, payload) => apiRequest("/api/payments", { method: "POST", body: payload, token }),
  refund: (token, id) => apiRequest(`/api/payments/${id}/refund`, { method: "POST", body: {}, token }),
};

export const leavesApi = {
  list: (token) => apiRequest("/api/leaves", { token }),
  create: (token, payload) => apiRequest("/api/leaves", { method: "POST", body: payload, token }),
  review: (token, id, payload) => apiRequest(`/api/leaves/${id}/review`, { method: "PUT", body: payload, token }),
};

export const broadcastsApi = {
  status: (token) => apiRequest("/api/broadcasts/status", { token }),
  preview: (token, audience) => apiRequest(`/api/broadcasts/preview?audience=${encodeURIComponent(audience)}`, { token }),
  list: (token) => apiRequest("/api/broadcasts", { token }),
  send: (token, payload) => apiRequest("/api/broadcasts", { method: "POST", body: payload, token }),
};

export async function subscribeToLiveUpdates(token, onUpdate, signal) {
  const response = await fetch(`${API_BASE_URL}/api/live/stream`, { headers: { Authorization: `Bearer ${token}` }, signal });
  if (!response.ok || !response.body) throw new Error("Live updates unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (!signal.aborted) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() || "";
    for (const block of blocks) {
      const event = block.split("\n").find((line) => line.startsWith("event: "))?.slice(7);
      const data = block.split("\n").find((line) => line.startsWith("data: "))?.slice(6);
      if (data && event && event !== "connected") onUpdate({ type: event, data: JSON.parse(data) });
    }
  }
}


export const coordinatorApi = {
  issues: (token) => apiRequest("/api/coordinator/issues", { token }),
  createIssue: (token, payload) => apiRequest("/api/issues", { method: "POST", body: payload, token }),
  updateIssue: (token, id, status) => apiRequest(`/api/coordinator/issues/${id}`, { method: "PUT", body: { status }, token }),
  teacherAttendance: (token) => apiRequest("/api/coordinator/teacher-attendance", { token }),
  markTeacherAttendance: (token, payload) => apiRequest("/api/coordinator/teacher-attendance", { method: "POST", body: payload, token }),
  studentAlerts: (token) => apiRequest("/api/coordinator/student-alerts", { token }),
  deviceSessions: (token) => apiRequest("/api/coordinator/device-sessions", { token }),
  revokeDevice: (token, id) => apiRequest(`/api/coordinator/device-sessions/${id}`, { method: "DELETE", token }),
};
