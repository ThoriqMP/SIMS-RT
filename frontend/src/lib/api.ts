const TOKEN_KEY = 'simrt_token';
const apiCache = new Map<string, { data: unknown; updatedAt: number }>();

export function getCachedApi<T = any>(path: string): T | undefined {
  return apiCache.get(path)?.data as T | undefined;
}

export function clearApiCache(prefix?: string): void {
  if (!prefix) {
    apiCache.clear();
    return;
  }
  for (const key of apiCache.keys()) {
    if (key.startsWith(prefix)) {
      apiCache.delete(key);
    }
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  const prev = getToken();
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
  if (prev !== token) {
    apiCache.clear();
  }
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  headers.set('X-SIMRT-Client', 'simrt-web-1.1');

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) msg = data.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(msg);
  }

  const data = (await res.json()) as T;
  const method = (options.method || 'GET').toUpperCase();
  if (method === 'GET') {
    apiCache.set(path, { data, updatedAt: Date.now() });
  } else {
    apiCache.clear();
  }
  return data;
}

export function getAuthFileUrl(apiPath: string): string {
  const token = getToken();
  const sep = apiPath.includes('?') ? '&' : '?';
  return `/api${apiPath}${token ? `${sep}token=${encodeURIComponent(token)}` : ''}`;
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(value || 0);
}

export function roleLabel(role: string): string {
  switch (role) {
    case 'KETUA_RT':
      return 'Ketua RT';
    case 'SEKRETARIS':
      return 'Sekretaris RT';
    case 'BENDAHARA':
      return 'Bendahara RT';
    case 'RW':
      return 'Pengurus RW / Kel.';
    default:
      return 'Warga';
  }
}
