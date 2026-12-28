const CONFIGURED_API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

function resolveApiUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (
      host !== 'localhost' &&
      host !== '127.0.0.1' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(CONFIGURED_API_URL)
    ) {
      return CONFIGURED_API_URL.replace(
        /^(https?:\/\/)(localhost|127\.0\.0\.1)/i,
        `$1${host}`
      );
    }
  }
  return CONFIGURED_API_URL;
}

export const API_URL = resolveApiUrl();

// Dual-layer persistent cache (In-Memory + localStorage) — prevents repeated fetches & loading flashes
const CACHE_PREFIX = 'cr_cache_v1::';
const FRESH_TTL_MS = 5 * 60 * 1000; // 5 minutes: serve directly with ZERO network call
const MAX_STALE_MS = 60 * 60 * 1000; // 60 minutes: serve instantly while silently refreshing in background

interface CacheEntry {
  data: any;
  ts: number;
}

const MEM_CACHE = new Map<string, CacheEntry>();
const INFLIGHT = new Map<string, Promise<any>>();

function getStorageKey(token: string | null, path: string): string {
  // Scope strictly by token tail so different user accounts never share cached data
  const scope = token ? token.slice(-16) : 'anon';
  return `${CACHE_PREFIX}${scope}::${path}`;
}

function readCache(key: string): CacheEntry | null {
  const mem = MEM_CACHE.get(key);
  if (mem) return mem;
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry;
    if (parsed && typeof parsed.ts === 'number') {
      MEM_CACHE.set(key, parsed);
      return parsed;
    }
  } catch {
    // ignore storage read error
  }
  return null;
}

function writeCache(key: string, data: any) {
  const entry: CacheEntry = { data, ts: Date.now() };
  MEM_CACHE.set(key, entry);
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Quota full — prune old cache entries once and retry
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith(CACHE_PREFIX)) localStorage.removeItem(k);
      }
      localStorage.setItem(key, JSON.stringify(entry));
    } catch {
      // give up gracefully; memory cache still works
    }
  }
}

export function clearApiCache() {
  MEM_CACHE.clear();
  INFLIGHT.clear();
  if (typeof window === 'undefined') return;
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) localStorage.removeItem(k);
    }
  } catch {
    // ignore
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('nl_token');
}

export function setToken(token: string) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('nl_token', token);
  clearApiCache();
}

export function clearToken() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('nl_token');
  clearApiCache();
}

function emit(name: 'nl:api-start' | 'nl:api-end') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(name));
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function performFetch<T>(
  path: string,
  options: RequestInit,
  token: string | null,
  silent = false
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined)
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (!silent) emit('nl:api-start');
  try {
    const res = await fetch(`${resolveApiUrl()}${path}`, {
      ...options,
      headers
    });

    if (!res.ok) {
      let msg = `Request failed (${res.status})`;
      try {
        const data = await res.json();
        if (data?.message) msg = data.message;
      } catch {
        // ignore parse failure
      }
      throw new ApiError(msg, res.status);
    }

    const contentType = res.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
      ? await res.json()
      : await res.text();

    return payload as T;
  } finally {
    if (!silent) emit('nl:api-end');
  }
}

/**
 * Peek cached data synchronously (for instant hydration with zero spinner flash).
 */
export function getCachedData<T = any>(path: string): T | null {
  const entry = readCache(getStorageKey(getToken(), path));
  if (!entry) return null;
  if (Date.now() - entry.ts > MAX_STALE_MS) return null;
  return entry.data as T;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const isGet = method === 'GET';
  const bypassCache = options.cache === 'no-store';
  const token = getToken();
  const cacheKey = getStorageKey(token, path);

  if (isGet && !bypassCache) {
    const entry = readCache(cacheKey);
    if (entry) {
      const age = Date.now() - entry.ts;
      // Fresh (< 5 min): return cached immediately, NO network request at all!
      if (age < FRESH_TTL_MS) {
        return entry.data as T;
      }
      // Stale (5–60 min): return cached immediately AND silently refresh in background!
      if (age < MAX_STALE_MS) {
        if (!INFLIGHT.has(cacheKey)) {
          const bgPromise = performFetch<T>(path, options, token, true)
            .then((fresh) => {
              writeCache(cacheKey, fresh);
              return fresh;
            })
            .catch(() => undefined)
            .finally(() => {
              INFLIGHT.delete(cacheKey);
            });
          INFLIGHT.set(cacheKey, bgPromise);
        }
        return entry.data as T;
      }
    }

    // Deduplicate concurrent identical GET calls
    const existing = INFLIGHT.get(cacheKey);
    if (existing) {
      return existing as Promise<T>;
    }

    const promise = performFetch<T>(path, options, token, false)
      .then((payload) => {
        if (payload !== undefined && typeof payload === 'object') {
          writeCache(cacheKey, payload);
        }
        return payload;
      })
      .finally(() => {
        INFLIGHT.delete(cacheKey);
      });

    INFLIGHT.set(cacheKey, promise);
    return promise;
  }

  // Non-GET mutation: execute first, then clear cache so fresh data loads next
  const result = await performFetch<T>(path, options, token, false);
  if (!isGet) {
    clearApiCache();
  }
  return result;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount || 0);
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function toInputDate(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
