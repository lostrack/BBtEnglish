// 25-Second Session-Anchored Rolling Cryptographic TOTP Code Generator & Verifier (HMAC-SHA256)
// Anchored to session.openedAt so every time QR opens, it starts fresh at step 0 with a full 25s countdown.

export const WINDOW_SECONDS = 25;

export function generateSessionSecret() {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function getTimeStep(nowMs = Date.now(), openedAtMs = 0, windowSec = WINDOW_SECONDS) {
  const baseMs = openedAtMs > 0 ? Math.max(0, nowMs - openedAtMs) : nowMs;
  return Math.floor(baseMs / (windowSec * 1000));
}

export function getSecondsRemaining(nowMs = Date.now(), openedAtMs = 0, windowSec = WINDOW_SECONDS) {
  const msInWindow = windowSec * 1000;
  const baseMs = openedAtMs > 0 ? Math.max(0, nowMs - openedAtMs) : nowMs;
  const elapsed = baseMs % msInWindow;
  const rem = Math.ceil((msInWindow - elapsed) / 1000);
  if (elapsed === 0) return windowSec;
  return Math.max(1, Math.min(windowSec, rem));
}

// Fast deterministic fallback hash if Web Crypto subtle is unavailable
function fallbackHash(str) {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  return Math.abs(h1) % 1000000;
}

export async function computeRollingCode(secret, step) {
  const msg = `${secret}::${step}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey(
        'raw',
        enc.encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(String(step))));
      const offset = sig[sig.length - 1] & 0x0f;
      const bin =
        ((sig[offset] & 0x7f) << 24) |
        ((sig[offset + 1] & 0xff) << 16) |
        ((sig[offset + 2] & 0xff) << 8) |
        (sig[offset + 3] & 0xff);
      return String(bin % 1000000).padStart(6, '0');
    }
  } catch {
    // Fallback below
  }
  return String(fallbackHash(msg)).padStart(6, '0');
}

export async function verifyRollingCode(
  secret,
  candidateCode,
  nowMs = Date.now(),
  openedAtMs = 0,
  windowSec = WINDOW_SECONDS
) {
  const clean = String(candidateCode || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return { valid: false, reason: 'Kod 6 haneli rakam olmalıdır.' };

  const currentStep = getTimeStep(nowMs, openedAtMs, windowSec);
  const currentExpected = await computeRollingCode(secret, currentStep);
  if (clean === currentExpected) return { valid: true };

  // Allow 3.5-second network/typing grace right after a 25s boundary rollover
  const baseMs = openedAtMs > 0 ? Math.max(0, nowMs - openedAtMs) : nowMs;
  const elapsedInWindow = (baseMs % (windowSec * 1000)) / 1000;
  if (currentStep > 0 && elapsedInWindow <= 3.5) {
    const prevExpected = await computeRollingCode(secret, currentStep - 1);
    if (clean === prevExpected) return { valid: true };
  }

  return {
    valid: false,
    reason: 'Kod hatalı veya 25 saniyelik süresi doldu. Tahtadaki güncel kodu girin.',
  };
}

export function buildAttendanceQrUrl(sessionId, code6) {
  const origin =
    typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://lostrack.github.io/BBtEnglish/';
  return `${origin}?att=${encodeURIComponent(sessionId)}&c=${encodeURIComponent(code6)}`;
}
