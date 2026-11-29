const TOKEN_KEY = 'simrt_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});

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

  return res.json() as Promise<T>;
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
