import type { AuthUser, DashboardOverview, Session, UserDirectory } from '../types/api';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('cv_auth_token');
  return {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem('cv_auth_user');
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function clearAuth(): void {
  localStorage.removeItem('cv_auth_token');
  localStorage.removeItem('cv_auth_user');
}

export async function login(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error('Invalid credentials');
  const json = await res.json();
  localStorage.setItem('cv_auth_token', json.data.token);
  localStorage.setItem('cv_auth_user', JSON.stringify(json.data.user));
  return json.data;
}

export async function fetchUsers(): Promise<UserDirectory> {
  const res = await fetch(`${API_BASE}/users`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to load users');
  const json = await res.json();
  return json.data;
}

export async function fetchDashboardOverview(): Promise<DashboardOverview> {
  const res = await fetch(`${API_BASE}/dashboard/overview`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to load dashboard overview');
  const json = await res.json();
  return json.data;
}

export async function fetchSessions(): Promise<Session[]> {
  const res = await fetch(`${API_BASE}/sessions`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to load sessions');
  const json = await res.json();
  return json.data;
}

export async function createSession(inputType: 'upload' | 'microphone'): Promise<Session> {
  const res = await fetch(`${API_BASE}/sessions`, {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input_type: inputType,
      language: 'en-IN',
      consent_confirmed: true,
      metadata: { source: 'web-dashboard' },
    }),
  });
  if (res.status === 401) throw new Error('Please sign in first to start a session');
  if (!res.ok) throw new Error('Failed to create session');
  const json = await res.json();
  return json.data;
}

export async function uploadSessionAudio(sessionId: string, file: File, sampleRate: 8000 | 16000 = 16000): Promise<void> {
  return uploadSessionAudioWithProgress(sessionId, file, sampleRate);
}

export function uploadSessionAudioWithProgress(
  sessionId: string,
  file: File,
  sampleRate: 8000 | 16000 = 16000,
  onProgress?: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('audio', file);
    form.append('sample_rate', String(sampleRate));
    form.append('language', 'en-IN');

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/sessions/${sessionId}/upload`);
    xhr.setRequestHeader('Accept', 'application/json');
    const token = localStorage.getItem('cv_auth_token');
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status === 401) {
        reject(new Error('Please sign in first to upload audio'));
      } else if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error('Failed to upload WAV audio'));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading WAV audio'));
    xhr.send(form);
  });
}

export async function getStreamToken(sessionId: string): Promise<string> {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}/stream-token`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (res.status === 401) throw new Error('Please sign in first to stream audio');
  if (!res.ok) throw new Error('Failed to obtain stream token');
  const json = await res.json();
  return json.data.token;
}

export async function fetchSessionDetail(sessionId: string): Promise<any> {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to load session detail');
  const json = await res.json();
  return json.data;
}

export async function fetchSessionTimeline(sessionId: string): Promise<any> {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}/timeline`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to load timeline');
  const json = await res.json();
  return json.data;
}

export async function requestHandoff(sessionId: string, notes: string): Promise<void> {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}/handoff`, {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to request handoff');
  }
}

export async function acknowledgeHandoff(sessionId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}/handoff/acknowledge`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to acknowledge handoff');
}

export async function releaseSafetyLatch(sessionId: string, reason: string): Promise<void> {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}/release`, {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Failed to release safety latch');
  }
}

export async function updateRecommendedActionStatus(
  sessionId: string,
  actionId: string,
  status: 'acknowledged' | 'completed'
): Promise<void> {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}/actions/${actionId}/status`, {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error('Failed to update recommended action');
}

export async function fetchAlerts(): Promise<any[]> {
  const res = await fetch(`${API_BASE}/alerts`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to load alerts');
  const json = await res.json();
  return json.data;
}

export async function fetchModels(): Promise<any[]> {
  const res = await fetch(`${API_BASE}/models`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to load models');
  const json = await res.json();
  return json.data;
}

export async function fetchEvaluationSummary(): Promise<any> {
  const res = await fetch(`${API_BASE}/evaluation/summary`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to load evaluation summary');
  const json = await res.json();
  return json.data;
}

export async function fetchSystemStatus(): Promise<any> {
  const res = await fetch(`${API_BASE}/system/status`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error('Failed to load system status');
  const json = await res.json();
  return json.data;
}

export async function processQueuedSessions(): Promise<{ processed_count: number }> {
  const res = await fetch(`${API_BASE}/system/process-queue`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to process queued sessions');
  const json = await res.json();
  return json.data;
}
