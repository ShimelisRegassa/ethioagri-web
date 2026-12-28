export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export function resolveAssetUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('/api/v1')) {
    return `${API_BASE.replace(/\/api\/v1$/, '')}${url}`;
  }
  return url;
}

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: Array<{ field?: string; issue?: string }>,
  ) {
    super(message);
  }
}

let accessTokenMemory: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessTokenOnce(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      if (refreshRes.ok) {
        const refreshJson = await refreshRes.json();
        if (refreshJson?.data?.accessToken) {
          setAccessToken(refreshJson.data.accessToken);
          return refreshJson.data.accessToken as string;
        }
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export function setAccessToken(token: string | null) {
  accessTokenMemory = token;
  if (typeof window !== 'undefined') {
    if (token) sessionStorage.setItem('ethioagri_token', token);
    else sessionStorage.removeItem('ethioagri_token');
  }
}

export function getAccessToken(): string | null {
  if (accessTokenMemory) return accessTokenMemory;
  if (typeof window !== 'undefined') {
    accessTokenMemory = sessionStorage.getItem('ethioagri_token');
  }
  return accessTokenMemory;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true,
): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiClientError('NETWORK_ERROR', 'Network error', 0);
  }

  if (res.status === 401 && retryOn401 && !path.startsWith('/auth/')) {
    const newToken = await refreshAccessTokenOnce();
    if (newToken) {
      return apiRequest<T>(path, options, false);
    }
  }

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const code = json?.error?.code || 'INTERNAL_ERROR';
    const message = json?.error?.message || json?.message || 'Request failed';
    const details = Array.isArray(json?.error?.details) ? json.error.details : undefined;
    throw new ApiClientError(code, message, res.status, details);
  }

  return json.data as T;
}

export async function apiStream<T>(
  path: string,
  body: unknown,
  onDelta: (chunk: string) => void,
  retryOn401 = true,
): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      credentials: 'include',
    });
  } catch {
    throw new ApiClientError('NETWORK_ERROR', 'Network error', 0);
  }

  if (res.status === 401 && retryOn401 && !path.startsWith('/auth/')) {
    const newToken = await refreshAccessTokenOnce();
    if (newToken) {
      return apiStream<T>(path, body, onDelta, false);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('text/event-stream')) {
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) return json.data as T;
    const code = json?.error?.code || 'INTERNAL_ERROR';
    const message = json?.error?.message || json?.message || 'Request failed';
    throw new ApiClientError(code, message, res.status);
  }

  if (!res.body) {
    throw new ApiClientError('INTERNAL_ERROR', 'Empty stream response', 500);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalData: T | null = null;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop() ?? '';

    for (const evt of events) {
      const dataLine = evt
        .split(/\r?\n/)
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trim())
        .join('');
      if (!dataLine) continue;
      let parsed: { type?: string; text?: string; data?: T; error?: { code?: string; message?: string; status?: number } } | null = null;
      try {
        parsed = JSON.parse(dataLine);
      } catch {
        continue;
      }
      if (!parsed) continue;
      if (parsed.type === 'delta' && typeof parsed.text === 'string') {
        onDelta(parsed.text);
      } else if (parsed.type === 'done' && parsed.data !== undefined) {
        finalData = parsed.data;
      } else if (parsed.type === 'error') {
        throw new ApiClientError(
          parsed.error?.code || 'AI_UPSTREAM_ERROR',
          parsed.error?.message || 'AI request failed',
          parsed.error?.status || 500,
        );
      }
    }
  }

  if (finalData === null) {
    throw new ApiClientError('AI_UPSTREAM_ERROR', 'Stream ended unexpectedly', 502);
  }
  return finalData;
}

export interface UploadedAttachment {
  id: string;
  stored_name: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  purpose: string;
  url: string;
}

export type UploadPurposeType =
  | 'VERIFICATION_DOC'
  | 'DELIVERY_EVIDENCE'
  | 'LISTING_PHOTO'
  | 'CV_DOCUMENT'
  | 'CONSULTATION_ATTACHMENT'
  | 'PAYMENT_RECEIPT'
  | 'INPUT_IMAGE'
  | 'PROFILE_AVATAR'
  | 'CAROUSEL_IMAGE'
  | 'AD_BANNER'
  | 'APPLICATION_DOC'
  | 'QA_ATTACHMENT'
  | 'COMPLAINT_EVIDENCE'
  | 'CONTENT_IMAGE'
  | 'MACHINERY_IMAGE'
  | 'VEHICLE_IMAGE'
  | 'WAREHOUSE_IMAGE'
  | 'AI_DIAGNOSIS_IMAGE';

export async function apiUpload(
  file: File,
  purpose: UploadPurposeType,
  retryOn401 = true,
): Promise<UploadedAttachment> {
  const token = getAccessToken();
  const formData = new FormData();
  formData.append('purpose', purpose);
  formData.append('file', file);

  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/uploads`, {
      method: 'POST',
      headers,
      body: formData,
      credentials: 'include',
    });
  } catch {
    throw new ApiClientError('NETWORK_ERROR', 'Network error', 0);
  }

  if (res.status === 401 && retryOn401) {
    const newToken = await refreshAccessTokenOnce();
    if (newToken) {
      return apiUpload(file, purpose, false);
    }
  }

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const code = json?.error?.code || 'INTERNAL_ERROR';
    const message = json?.error?.message || json?.message || 'Upload failed';
    throw new ApiClientError(code, message, res.status);
  }
  return json.data as UploadedAttachment;
}

export async function apiPublicApplicationUpload(
  file: File,
  purpose: 'APPLICATION_DOC' | 'CV_DOCUMENT' = 'APPLICATION_DOC',
): Promise<UploadedAttachment> {
  const formData = new FormData();
  formData.append('purpose', purpose);
  formData.append('file', file);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/uploads/public-application`, {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new ApiClientError('NETWORK_ERROR', 'Network error', 0);
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const code = json?.error?.code || 'INTERNAL_ERROR';
    const message = json?.error?.message || json?.message || 'Upload failed';
    throw new ApiClientError(code, message, res.status);
  }
  return json.data as UploadedAttachment;
}

export function notifyNotificationsChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('eap:notifications-changed'));
  }
}

export async function fetchAuthorizedAssetBlob(
  url: string,
): Promise<{ blobUrl: string; mimeType: string; filename: string } | null> {
  const resolved = resolveAssetUrl(url);
  if (!resolved) return null;
  const token = getAccessToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(resolved, {
    headers,
    credentials: 'include',
  });
  if (!res.ok) return null;
  const blob = await res.blob();
  const mimeType = res.headers.get('content-type') || blob.type || '';
  const disp = res.headers.get('content-disposition') || '';
  const match = disp.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || url.split('/').pop() || 'attachment';
  return { blobUrl: URL.createObjectURL(blob), mimeType, filename };
}
