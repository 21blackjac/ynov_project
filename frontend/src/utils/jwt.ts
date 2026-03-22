/**
 * Decode JWT payload (no signature verification — UI / expiry timing only).
 */
export function parseJwtPayload(token: string): {
  exp?: number;
  is_admin?: boolean;
  id?: number;
  email?: string;
} | null {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + (4 - (base64.length % 4)) % 4, '=');
    const json = atob(padded);
    return JSON.parse(json) as {
      exp?: number;
      is_admin?: boolean;
      id?: number;
      email?: string;
    };
  } catch {
    return null;
  }
}

/** Milliseconds since epoch when the JWT expires, or null if unknown */
export function getJwtExpiresAtMs(token: string): number | null {
  const p = parseJwtPayload(token);
  return typeof p?.exp === 'number' ? p.exp * 1000 : null;
}
