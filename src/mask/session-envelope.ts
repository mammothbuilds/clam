// Encrypts a mask session for storage. A session holds every real value it has
// hidden, so it is never logged, never put in an error message, and never
// stored unencrypted. The encryption is tied to one turn id, so a sealed
// session copied onto another turn will not open.

import { decryptJson, encryptJson } from "../lib/encryption.js";
import { createMaskSession } from "./session.js";
import type { MaskSession } from "./session.js";

export interface MaskSessionEnvelope {
  v: 1;
  id: string;
  sealed: string;
}

const SESSION_ID_RE = /^[0-9a-f]{32}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function maskSessionAad(turnId: string): string {
  return "mask-session:" + turnId;
}

export function isMaskSessionEnvelope(value: unknown): value is MaskSessionEnvelope {
  if (!isPlainObject(value)) return false;
  const keys = Object.keys(value);
  if (keys.length !== 3) return false;
  return (
    Object.hasOwn(value, "v") &&
    Object.hasOwn(value, "id") &&
    Object.hasOwn(value, "sealed") &&
    value.v === 1 &&
    typeof value.id === "string" &&
    SESSION_ID_RE.test(value.id) &&
    typeof value.sealed === "string" &&
    value.sealed.length > 0
  );
}

export function sealMaskSession(session: MaskSession, turnId: string): MaskSessionEnvelope {
  return {
    v: 1,
    id: session.id,
    sealed: encryptJson(session.serialize(), maskSessionAad(turnId)),
  };
}

export function openMaskSession(
  envelope: unknown,
  turnId: string,
): { ok: true; session: MaskSession } | { ok: false; reason: "mask_session_invalid" } {
  if (!isMaskSessionEnvelope(envelope) || typeof turnId !== "string" || turnId.length === 0) {
    return { ok: false, reason: "mask_session_invalid" };
  }
  try {
    const value = decryptJson<string>(envelope.sealed, maskSessionAad(turnId));
    if (typeof value !== "string") {
      return { ok: false, reason: "mask_session_invalid" };
    }
    const session = createMaskSession({ restore: value, expectedId: envelope.id });
    return { ok: true, session };
  } catch {
    return { ok: false, reason: "mask_session_invalid" };
  }
}
