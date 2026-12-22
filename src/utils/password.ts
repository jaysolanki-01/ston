/**
 * Password hashing with the browser's WebCrypto (PBKDF2-SHA256, per-user salt).
 *
 * NOTE: this app stores its data in the browser, so this protects against passwords
 * being readable in storage, source code or the UI. It is NOT a substitute for
 * server-side authentication (e.g. Firebase Auth), which is the real fix for
 * multi-user, multi-device security.
 */
const ITERATIONS = 150_000;
const enc = new TextEncoder();

const toB64 = (buf: ArrayBuffer | Uint8Array): string => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
};
const fromB64 = (b64: string): Uint8Array => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations: ITERATIONS, hash: 'SHA-256' },
    key,
    256
  );
  return toB64(bits);
}

export async function hashPassword(password: string): Promise<{ passwordHash: string; passwordSalt: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { passwordHash: await derive(password, salt), passwordSalt: toB64(salt) };
}

export async function verifyPassword(password: string, passwordHash: string, passwordSalt: string): Promise<boolean> {
  const candidate = await derive(password, fromB64(passwordSalt));
  // constant-time-ish comparison
  if (candidate.length !== passwordHash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) diff |= candidate.charCodeAt(i) ^ passwordHash.charCodeAt(i);
  return diff === 0;
}

/** Returns an error message, or null if the password is acceptable. */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Password must include letters and numbers.';
  return null;
}

/** Random temporary password (no look-alike characters), shown once to the admin. */
export function generateTempPassword(length = 12): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let out = '';
  bytes.forEach((b) => (out += chars[b % chars.length]));
  // guarantee at least one letter and one digit
  return /\d/.test(out) && /[A-Za-z]/.test(out) ? out : generateTempPassword(length);
}
