import { Platform } from 'react-native';

import { tokenStore } from './tokenStore';

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000');

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public title: string,
    public detail?: string,
    public errors: { field: string; message: string }[] = [],
  ) {
    super(title);
  }
  /** Human sentence for the UI: what happened + what to do. */
  get userMessage(): string {
    if (this.errors.length) return this.errors.map((e) => e.message.replace(/^Value error, /, '')).join('\n');
    return this.detail ? `${this.title}. ${this.detail}` : this.title;
  }
}

let refreshing: Promise<boolean> | null = null;
let onSignedOut: (() => void) | null = null;
export function setSignedOutHandler(fn: () => void) {
  onSignedOut = fn;
}

async function refreshTokens(): Promise<boolean> {
  const rt = await tokenStore.getRefresh();
  if (!rt) return false;
  try {
    const res = await fetch(`${API_URL}/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: rt }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    await tokenStore.save(data.access_token, data.refresh_token);
    return true;
  } catch {
    return false;
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT';

export async function api<T = any>(method: Method, path: string, body?: unknown, opts: { auth?: boolean; retried?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.auth !== false) {
    const at = await tokenStore.getAccess();
    if (at) headers.Authorization = `Bearer ${at}`;
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}/v1${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'network.offline', 'No internet connection', 'Check your connection and try again.');
  }
  if (res.status === 401 && opts.auth !== false && !opts.retried) {
    refreshing ??= refreshTokens().finally(() => (refreshing = null));
    if (await refreshing) return api<T>(method, path, body, { ...opts, retried: true });
    await tokenStore.clear();
    onSignedOut?.();
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!res.ok) {
    throw new ApiError(res.status, data?.code ?? `http.${res.status}`, data?.title ?? 'Something went wrong', data?.detail, data?.errors ?? []);
  }
  return data as T;
}

/** Upload raw audio for a voice draft (dev stand-in for a signed storage URL). */
export async function uploadAudio(uploadPath: string, fileUri: string, mime = 'audio/mp4'): Promise<void> {
  const at = await tokenStore.getAccess();
  const blob = await (await fetch(fileUri)).blob();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${uploadPath}`, { method: 'PUT', headers: { Authorization: `Bearer ${at}`, 'Content-Type': mime }, body: blob });
  } catch {
    throw new ApiError(0, 'network.offline', "Couldn't upload", 'Your recording is safe on this phone. Try again when online.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.code ?? 'upload.failed', data.title ?? "Couldn't upload", data.detail);
  }
}
