export const STORE_OWNER_EMAIL = 'alalkmy777@gmail.com';
const DEFAULT_DEV_SECRET = 'aghwar-oud-cf-session-v1-fallback-key';

export interface CustomerSessionPayload {
  uid: string;
  email: string;
  isAdmin: boolean;
  provider: 'email' | 'google';
  exp: number;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((base64Url.length + 3) % 4);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret || DEFAULT_DEV_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function deriveUidFromEmail(email: string): string {
  const cleaned = normalizeEmail(email).replace(/[^a-z0-9]/g, '_');
  return `cf_${cleaned}`.slice(0, 96);
}

export async function signCustomerSession(
  payload: Omit<CustomerSessionPayload, 'exp'>,
  secret?: string,
  ttlMs = 1000 * 60 * 60 * 24 * 30
): Promise<string> {
  const fullPayload: CustomerSessionPayload = {
    ...payload,
    exp: Date.now() + ttlMs,
  };
  const encodedPayload = toBase64Url(new TextEncoder().encode(JSON.stringify(fullPayload)));
  const key = await importHmacKey(secret || DEFAULT_DEV_SECRET);
  const sigBuffer = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(encodedPayload)
  );
  const encodedSig = toBase64Url(new Uint8Array(sigBuffer));
  return `${encodedPayload}.${encodedSig}`;
}

export async function verifyCustomerSession(
  token: string | null | undefined,
  secret?: string
): Promise<CustomerSessionPayload | null> {
  if (!token || !token.includes('.')) return null;
  const [encodedPayload, encodedSig] = token.split('.');
  if (!encodedPayload || !encodedSig) return null;

  try {
    const key = await importHmacKey(secret || DEFAULT_DEV_SECRET);
    const sigBytes = fromBase64Url(encodedSig);
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      new TextEncoder().encode(encodedPayload)
    );
    if (!ok) return null;

    const payloadJson = new TextDecoder().decode(fromBase64Url(encodedPayload));
    const parsed = JSON.parse(payloadJson) as CustomerSessionPayload;
    if (!parsed.uid || !parsed.email || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('Authorization') || request.headers.get('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim() || null;
  }
  const cookieHeader = request.headers.get('Cookie') || request.headers.get('cookie') || '';
  const match = /(?:^|;\s*)aghwar_session=([^;]+)/.exec(cookieHeader);
  if (match) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }
  return null;
}

let cachedJwks: { keys: Array<JsonWebKey & { kid?: string }>; expiresAt: number } | null = null;

async function fetchFirebasePublicJwks(): Promise<Array<JsonWebKey & { kid?: string }>> {
  if (cachedJwks && cachedJwks.expiresAt > Date.now()) {
    return cachedJwks.keys;
  }
  const res = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { keys?: Array<JsonWebKey & { kid?: string }> };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  cachedJwks = { keys, expiresAt: Date.now() + 1000 * 60 * 60 };
  return keys;
}

export async function verifyFirebaseIdTokenRemotely(
  idToken: string,
  expectedProjectId?: string
): Promise<{ uid: string; email: string; emailVerified: boolean; name?: string } | null> {
  if (!idToken) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  try {
    const headerJson = new TextDecoder().decode(fromBase64Url(parts[0]));
    const payloadJson = new TextDecoder().decode(fromBase64Url(parts[1]));
    const header = JSON.parse(headerJson) as { alg?: string; kid?: string };
    const payload = JSON.parse(payloadJson) as {
      aud?: string;
      iss?: string;
      sub?: string;
      user_id?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      exp?: number;
      iat?: number;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < nowSec) return null;
    if (expectedProjectId) {
      if (payload.aud !== expectedProjectId) return null;
      if (payload.iss !== `https://securetoken.google.com/${expectedProjectId}`) return null;
    }

    const keys = await fetchFirebasePublicJwks();
    const jwk = keys.find((k) => k.kid && k.kid === header.kid);
    if (!jwk || header.alg !== 'RS256') return null;

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signatureBytes = fromBase64Url(parts[2]);
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signatureBytes,
      signingInput
    );
    if (!valid) return null;

    const email = payload.email ? normalizeEmail(payload.email) : '';
    const uid = payload.user_id || payload.sub || '';
    const emailVerified = payload.email_verified === true;
    if (!email || !uid || !emailVerified) return null;

    return {
      uid,
      email,
      emailVerified,
      name: payload.name,
    };
  } catch {
    return null;
  }
}
