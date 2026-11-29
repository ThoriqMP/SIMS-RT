import { Request, Response, NextFunction } from 'express';

const MAX_HEADER_VALUE_LENGTH = 8192;

// Known dangerous / HTTP smuggling / method-override / IP-spoofing headers
const BLOCKED_HEADERS = new Set([
  'x-http-method-override',
  'x-http-method',
  'x-method-override',
  'x-original-url',
  'x-rewrite-url',
  'x-custom-ip-authorization',
  'x-originating-ip',
  'x-remote-ip',
  'x-remote-addr',
  'x-client-ip',
  'x-host',
  'x-forwarded-server',
  'proxy-connection',
]);

// Explicit allowlist of recognized standard HTTP, browser, proxy, and SIM-RT headers
export const ALLOWED_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'content-length',
  'content-type',
  'accept',
  'accept-encoding',
  'accept-language',
  'accept-charset',
  'authorization',
  'user-agent',
  'origin',
  'referer',
  'cache-control',
  'pragma',
  'expires',
  'if-none-match',
  'if-modified-since',
  'if-match',
  'if-unmodified-since',
  'range',
  'cookie',
  'dnt',
  'upgrade-insecure-requests',
  'priority',
  'te',
  'expect',
  'transfer-encoding',
  'x-requested-with',
  // Standard reverse proxy / CDN headers (Vercel, Nginx, Cloudflare)
  'x-forwarded-for',
  'x-forwarded-proto',
  'x-forwarded-host',
  'x-forwarded-port',
  'x-real-ip',
  'forwarded',
  'via',
  'cf-connecting-ip',
  'cf-ray',
  'cf-ipcountry',
  'cf-visitor',
  'true-client-ip',
  'x-matched-path',
  'x-invoke-path',
  'x-invoke-query',
  'x-invoke-output',
  'x-invocation-id',
  'x-middleware-invoke',
  'x-now-trace',
  'x-amzn-trace-id',
  'traceparent',
  'tracestate',
  'baggage',
  // SIM-RT custom application headers
  'x-simrt-client',
  'x-request-id',
]);

function isRecognizedHeader(name: string): boolean {
  const lower = name.toLowerCase();
  if (ALLOWED_REQUEST_HEADERS.has(lower)) return true;
  // Standard browser Fetch Metadata & Client Hints (sec-fetch-*, sec-ch-*, sec-gpc)
  if (lower.startsWith('sec-')) return true;
  // Platform-injected Vercel edge/serverless headers
  if (lower.startsWith('x-vercel-') || lower.startsWith('x-now-') || lower.startsWith('x-invocation-')) {
    return true;
  }
  return false;
}

function hasControlCharsOrCrlf(value: string): boolean {
  return /[\r\n\0]/.test(value);
}

/**
 * Rejects unrecognized, spoofed, or malformed request headers (CRLF/null-byte/oversized)
 * before API route handlers are invoked.
 */
export function validateRequestHeaders(req: Request, res: Response, next: NextFunction): void {
  for (const [rawName, rawValue] of Object.entries(req.headers)) {
    const name = rawName.toLowerCase();

    if (BLOCKED_HEADERS.has(name)) {
      res.status(400).json({
        error: `Request ditolak: header berbahaya tidak diizinkan (${name}).`,
      });
      return;
    }

    if (!isRecognizedHeader(name)) {
      res.status(400).json({
        error: `Request ditolak: request header tidak dikenali (${name}).`,
      });
      return;
    }

    const values = Array.isArray(rawValue) ? rawValue : rawValue !== undefined ? [rawValue] : [];
    for (const val of values) {
      if (val.length > MAX_HEADER_VALUE_LENGTH) {
        res.status(431).json({
          error: `Request ditolak: ukuran header ${name} melebihi batas.`,
        });
        return;
      }
      if (hasControlCharsOrCrlf(val)) {
        res.status(400).json({
          error: `Request ditolak: karakter tidak valid pada header ${name}.`,
        });
        return;
      }
    }
  }

  next();
}

/**
 * Applies defensive HTTP security headers on all responses.
 */
export function securityResponseHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-XSS-Protection', '0');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

/**
 * In-memory sliding-window rate limiter per client IP + route key.
 */
export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  keyPrefix: string;
  message?: string;
}) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${options.keyPrefix}:${ip}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;

    const recent = (hits.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length >= options.max) {
      res.status(429).json({
        error:
          options.message ||
          'Terlalu banyak permintaan dari alamat IP Anda. Silakan tunggu beberapa saat lagi.',
      });
      return;
    }

    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

export function sanitizeText(value: unknown, maxLength = 120): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function normalizeWa(value: unknown): string {
  if (typeof value !== 'string') return '';
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('62')) {
    digits = `0${digits.slice(2)}`;
  }
  return digits;
}
