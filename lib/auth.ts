// Session signing uses Web Crypto (globalThis.crypto.subtle) rather than
// node:crypto so the same code works in both the Node.js API routes and the
// Edge-runtime middleware that guards every page.

export const SESSION_COOKIE_NAME = "mp_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

function getPasscode(): string {
  const passcode = process.env.APP_PASSCODE;
  if (!passcode) throw new Error("APP_PASSCODE is not set");
  return passcode;
}

async function getKey(): Promise<CryptoKey> {
  const keyData = new TextEncoder().encode(getPasscode());
  return crypto.subtle.importKey("raw", keyData, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array {
  const matches = hex.match(/.{1,2}/g) ?? [];
  return Uint8Array.from(matches.map((byte) => parseInt(byte, 16)));
}

export async function createSessionToken(): Promise<string> {
  const key = await getKey();
  const payload = String(Date.now() + SESSION_TTL_MS); // expiry timestamp
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return `${payload}.${toHex(signature)}`;
}

export async function verifySessionToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  const [payload, signatureHex] = token.split(".");
  if (!payload || !signatureHex) return false;

  const expiry = Number(payload);
  if (!Number.isFinite(expiry) || Date.now() > expiry) return false;

  try {
    const key = await getKey();
    return await crypto.subtle.verify(
      "HMAC",
      key,
      fromHex(signatureHex) as BufferSource,
      new TextEncoder().encode(payload)
    );
  } catch {
    return false;
  }
}

// Single-user local app with a short shared passcode — a simple fixed-time
// comparison (rather than a full node:crypto timingSafeEqual, unavailable in
// the Edge runtime) is sufficient here.
export function checkPasscode(candidate: string): boolean {
  let passcode: string;
  try {
    passcode = getPasscode();
  } catch {
    return false;
  }
  if (candidate.length !== passcode.length) return false;
  let mismatch = 0;
  for (let i = 0; i < candidate.length; i++) {
    mismatch |= candidate.charCodeAt(i) ^ passcode.charCodeAt(i);
  }
  return mismatch === 0;
}
