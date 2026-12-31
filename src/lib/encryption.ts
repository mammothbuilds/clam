// AES-256-GCM encryption for everything Clam stores.
//
// Every encrypted value is tied to a context string (for example
// "mask-session:<turn id>"). A value copied to another place will not open
// there, and a value changed by one bit will not open at all.
//
// ENCRYPTION_KEY is the current key. ENCRYPTION_KEY_PREVIOUS may hold the one
// before it, so old values still open while a key is being replaced.

import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const KEY_RE = /^[0-9a-fA-F]{64}$/;

function readKey(name: string): Buffer | null {
  const hex = process.env[name];
  if (!hex) return null;
  if (!KEY_RE.test(hex)) throw new Error(`${name} must be 64 hex characters (32 bytes).`);
  return Buffer.from(hex, "hex");
}

function currentKey(): Buffer {
  const key = readKey("ENCRYPTION_KEY");
  if (!key) throw new Error("ENCRYPTION_KEY is not set. It must be 64 hex characters (32 bytes).");
  return key;
}

/** Fails at startup instead of on the first request. */
export function assertEncryptionKey(): void {
  currentKey();
  readKey("ENCRYPTION_KEY_PREVIOUS");
}

/** Seals with a given key. Returns base64(iv + tag + encrypted text). */
export function sealWith(key: Buffer, plaintext: string, context: string): string {
  if (!context) throw new Error("A context is required.");
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  cipher.setAAD(Buffer.from(context, "utf8"));
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/** Opens a value from sealWith(). Throws on a wrong key, a wrong context or any change. */
export function openWith(key: Buffer, sealedBase64: string, context: string): string {
  const sealed = Buffer.from(sealedBase64, "base64");
  if (sealed.length < IV_LENGTH + AUTH_TAG_LENGTH) throw new Error("Could not decrypt.");
  return open(sealed, key, context);
}

function open(sealed: Buffer, key: Buffer, context: string): string {
  const decipher = crypto.createDecipheriv(ALGORITHM, key, sealed.subarray(0, IV_LENGTH), {
    authTagLength: AUTH_TAG_LENGTH,
  });
  decipher.setAAD(Buffer.from(context, "utf8"));
  decipher.setAuthTag(sealed.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH));
  const body = sealed.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}

/** Seals with the current key from the environment. */
export function encrypt(plaintext: string, context: string): string {
  return sealWith(currentKey(), plaintext, context);
}

/** Opens a value from encrypt(). The context must be the same one. */
export function decrypt(sealedBase64: string, context: string): string {
  for (const key of [currentKey(), readKey("ENCRYPTION_KEY_PREVIOUS")]) {
    if (!key) continue;
    try {
      return openWith(key, sealedBase64, context);
    } catch {
      // Wrong key or changed data: try the next key, then give up.
    }
  }
  throw new Error("Could not decrypt.");
}

export function encryptJson(data: unknown, context: string): string {
  return encrypt(JSON.stringify(data), context);
}

export function decryptJson<T = unknown>(sealedBase64: string, context: string): T {
  return JSON.parse(decrypt(sealedBase64, context)) as T;
}
