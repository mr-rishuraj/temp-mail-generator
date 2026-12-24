const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return data;
}

export function createInbox() {
  return request('/api/inboxes', { method: 'POST' });
}

export function fetchInboxEmails(id, token) {
  return request(`/api/inboxes/${encodeURIComponent(id)}/emails`, {
    headers: { 'x-inbox-token': token },
  });
}

export function extendInbox(id, token) {
  return request(`/api/inboxes/${encodeURIComponent(id)}/extend`, {
    method: 'POST',
    headers: { 'x-inbox-token': token },
  });
}

export function deleteInbox(id, token) {
  return request(`/api/inboxes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'x-inbox-token': token },
  });
}

export function deleteEmail(inboxId, emailId, token) {
  return request(
    `/api/inboxes/${encodeURIComponent(inboxId)}/emails/${encodeURIComponent(emailId)}`,
    {
      method: 'DELETE',
      headers: { 'x-inbox-token': token },
    }
  );
}

export function sendTestEmail(id, token) {
  return request(`/api/inboxes/${encodeURIComponent(id)}/test-email`, {
    method: 'POST',
    headers: { 'x-inbox-token': token },
  });
}
