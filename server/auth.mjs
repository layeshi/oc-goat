import crypto from 'node:crypto';

export const SESSION_COOKIE_NAME = 'perigee_sid';
export const SESSION_TTL_SEC = 14 * 24 * 60 * 60;

const USERNAME_RE = /^[a-zA-Z0-9._-]+$/;
const RANDOM_PW_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

/**
 * Validate a login username (3-32 chars of letters, digits, dot, underscore, hyphen).
 */
export function validateUsername(raw) {
  if (typeof raw !== 'string') {
    return { ok: false, error: '账号格式无效' };
  }
  const username = raw.trim();
  if (username.length < 3 || username.length > 32) {
    return { ok: false, error: '账号长度需在 3 至 32 个字符之间' };
  }
  if (!USERNAME_RE.test(username)) {
    return { ok: false, error: '账号仅支持字母、数字、点、下划线和连字符' };
  }
  return { ok: true, value: username };
}

/**
 * Validate a plain-text password (6-128 chars).
 */
export function validatePassword(raw) {
  if (typeof raw !== 'string') {
    return { ok: false, error: '密码格式无效' };
  }
  if (raw.length < 6 || raw.length > 128) {
    return { ok: false, error: '密码长度需在 6 至 128 个字符之间' };
  }
  return { ok: true, value: raw };
}

/**
 * Hash a password using scrypt with a 16-byte random salt.
 */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const N = 16384;
  const r = 8;
  const p = 1;
  const keyLen = 64;
  const derived = crypto.scryptSync(password, salt, keyLen, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

/**
 * Verify a password against a stored scrypt hash using timing-safe comparison.
 */
export function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4];
  const expectedHex = parts[5];
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p)) {
    return false;
  }
  try {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(expectedHex, 'hex');
    if (salt.length === 0 || expected.length === 0) return false;
    const derived = crypto.scryptSync(password, salt, expected.length, { N, r, p });
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Generate a readable random temporary password without ambiguous characters.
 */
export function generateRandomPassword(length = 10) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += RANDOM_PW_CHARS[bytes[i] % RANDOM_PW_CHARS.length];
  }
  return out;
}

/**
 * Generate a cryptographically random session token (base64url).
 */
export function generateSessionToken() {
  return crypto.randomBytes(32).toString('base64url');
}

/**
 * Hash a session token with SHA-256 hex for SQLite storage.
 */
export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

/**
 * Parse Cookie header into a plain key-value map.
 */
export function parseCookies(req) {
  const header = req?.headers?.cookie;
  const out = Object.create(null);
  if (!header || typeof header !== 'string') return out;
  const pairs = header.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

/**
 * Build Set-Cookie header string for a valid session token.
 */
export function buildSessionCookie(token, maxAgeSec = SESSION_TTL_SEC) {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`;
}

/**
 * Build Set-Cookie header string that immediately clears the session cookie.
 */
export function buildClearSessionCookie() {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

/**
 * Extract client IP from request socket / proxy headers.
 */
export function getClientIp(req) {
  const addr = req?.socket?.remoteAddress || '127.0.0.1';
  return String(addr).replace(/^::ffff:/, '');
}

/**
 * In-memory login brute-force rate limiter keyed by IP+username and IP.
 */
export function createLoginRateLimiter({
  windowMs = 5 * 60 * 1000,
  maxAttempts = 8,
  ipMaxAttempts = 24,
  lockMs = 5 * 60 * 1000,
  nowFn = () => Date.now(),
} = {}) {
  const buckets = new Map();

  function getOrPrune(key, now) {
    const entry = buckets.get(key);
    if (!entry) return null;
    if (entry.lockedUntil && entry.lockedUntil <= now) {
      entry.lockedUntil = 0;
      entry.count = 0;
      entry.windowStart = now;
    } else if (!entry.lockedUntil && now - entry.windowStart > windowMs) {
      buckets.delete(key);
      return null;
    }
    return entry;
  }

  function keysFor(ip, username) {
    const normIp = String(ip || 'unknown');
    const normUser = String(username || '').trim().toLowerCase();
    return {
      userKey: `u:${normIp}:${normUser}`,
      ipKey: `ip:${normIp}`,
    };
  }

  function check(ip, username) {
    const now = nowFn();
    const { userKey, ipKey } = keysFor(ip, username);
    for (const key of [userKey, ipKey]) {
      const entry = getOrPrune(key, now);
      if (entry && entry.lockedUntil > now) {
        return {
          allowed: false,
          retryAfterSec: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
        };
      }
    }
    return { allowed: true, retryAfterSec: 0 };
  }

  function bump(key, limit, now) {
    let entry = getOrPrune(key, now);
    if (!entry) {
      entry = { count: 0, windowStart: now, lockedUntil: 0 };
      buckets.set(key, entry);
    }
    entry.count += 1;
    if (entry.count >= limit) {
      entry.lockedUntil = now + lockMs;
    }
  }

  function recordFailure(ip, username) {
    const now = nowFn();
    const { userKey, ipKey } = keysFor(ip, username);
    bump(userKey, maxAttempts, now);
    bump(ipKey, ipMaxAttempts, now);
  }

  function recordSuccess(ip, username) {
    const { userKey } = keysFor(ip, username);
    buckets.delete(userKey);
  }

  function reset() {
    buckets.clear();
  }

  return { check, recordFailure, recordSuccess, reset };
}
