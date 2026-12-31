// unit tests for lib/mask/session-envelope.ts.

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { MaskCategory, MaskSpan } from "../../src/mask/detector.js";
import { createMaskSession } from "../../src/mask/session.js";
import type { MaskSession, ScanFn } from "../../src/mask/session.js";
import {
  isMaskSessionEnvelope,
  maskSessionAad,
  openMaskSession,
  sealMaskSession,
} from "../../src/mask/session-envelope.js";
import { encryptJson } from "../../src/lib/encryption.js";

const TEST_KEY = "a".repeat(64);
const OTHER_KEY = "b".repeat(64);

const FAKE_SSN = "078-05-1120";
const FAKE_CARD = "4111 1111 1111 1111";
const FAKE_DOB = "01/02/1980";
const FAKE_PASSWORD = "Fake-Passw0rd-check-4f9d";
const FAKE_HEALTH = "Her chemo starts Monday";

const FAKE_VALUES = [
  FAKE_SSN,
  "078051120",
  FAKE_CARD,
  "4111111111111111",
  FAKE_DOB,
  "1980",
  FAKE_PASSWORD,
  "Passw0rd",
  FAKE_HEALTH,
  "chemo",
] as const;

const SAMPLE_TEXT = `SSN ${FAKE_SSN}, card ${FAKE_CARD}, DOB ${FAKE_DOB}, password ${FAKE_PASSWORD}. ${FAKE_HEALTH}.`;

function seeded(seed = 0x53a127): (max: number) => number {
  let state = seed;
  return (max) => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) % max;
  };
}

function fakeScan(values: Array<[string, MaskCategory, ("high" | "low")?]>): ScanFn {
  return async (text) => {
    const spans: MaskSpan[] = [];
    for (const [value, category, confidence = "high"] of values) {
      let start = text.indexOf(value);
      while (start !== -1) {
        spans.push({ start, end: start + value.length, category, confidence, rule: "synthetic" });
        start = text.indexOf(value, start + value.length);
      }
    }
    return { ok: true, spans };
  };
}

async function createSeededSession(): Promise<{ session: MaskSession; maskedText: string }> {
  const session = createMaskSession({ random: seeded(0x4f9d10) });
  const result = await session.mask(
    SAMPLE_TEXT,
    fakeScan([
      [FAKE_SSN, "SSN", "high"],
      [FAKE_CARD, "CARD", "high"],
      [FAKE_DOB, "DOB", "high"],
      [FAKE_PASSWORD, "SECRET", "high"],
      [FAKE_HEALTH, "HEALTH", "low"],
    ]),
  );
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("test_mask_failed");
  return { session, maskedText: result.text };
}

function expectNoFakeValues(text: string): void {
  const lower = text.toLowerCase();
  for (const fake of FAKE_VALUES) {
    expect(text).not.toContain(fake);
    expect(lower).not.toContain(fake.toLowerCase());
  }
}

describe("mask session envelope", () => {
  const capturedConsole: string[] = [];
  let spies: Array<ReturnType<typeof vi.spyOn>> = [];
  let savedKey: string | undefined;
  let savedPrevKey: string | undefined;

  beforeAll(() => {
    spies = (["log", "error", "warn", "info"] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        capturedConsole.push(args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" "));
      }),
    );
  });

  afterAll(() => {
    for (const spy of spies) spy.mockRestore();
    expectNoFakeValues(capturedConsole.join("\n"));
  });

  beforeEach(() => {
    savedKey = process.env.ENCRYPTION_KEY;
    savedPrevKey = process.env.ENCRYPTION_KEY_PREVIOUS;
    process.env.ENCRYPTION_KEY = TEST_KEY;
    delete process.env.ENCRYPTION_KEY_PREVIOUS;
  });

  afterEach(() => {
    if (savedKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = savedKey;
    if (savedPrevKey === undefined) delete process.env.ENCRYPTION_KEY_PREVIOUS;
    else process.env.ENCRYPTION_KEY_PREVIOUS = savedPrevKey;
    expectNoFakeValues(capturedConsole.join("\n"));
  });

  it("seals and opens with the same turn id, restoring unmask() while keeping real values out of the envelope JSON", async () => {
    const { session, maskedText } = await createSeededSession();
    expectNoFakeValues(maskedText);

    const turnId = "turn-envelope-1";
    expect(maskSessionAad(turnId)).toBe("mask-session:turn-envelope-1");

    const envelope = sealMaskSession(session, turnId);
    expect(isMaskSessionEnvelope(envelope)).toBe(true);
    expect(envelope.v).toBe(1);
    expect(envelope.id).toBe(session.id);

    const envelopeJson = JSON.stringify(envelope);
    expectNoFakeValues(envelopeJson);
    expect(Buffer.from(envelope.sealed, "base64").toString("utf8")).not.toContain(FAKE_SSN);
    expect(Buffer.from(envelope.sealed, "base64").toString("utf8")).not.toContain(FAKE_PASSWORD);

    const opened = openMaskSession(envelope, turnId);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.session.id).toBe(session.id);
    expect(opened.session.unmask(maskedText)).toEqual({ text: SAMPLE_TEXT, unknown: [] });
  });

  it("returns mask_session_invalid when opened with another turn id", async () => {
    const { session } = await createSeededSession();
    const envelope = sealMaskSession(session, "turn-a");
    expect(openMaskSession(envelope, "turn-b")).toEqual({
      ok: false,
      reason: "mask_session_invalid",
    });
  });

  it("returns mask_session_invalid when a character in sealed is flipped", async () => {
    const { session } = await createSeededSession();
    const envelope = sealMaskSession(session, "turn-tamper");
    const mid = Math.floor(envelope.sealed.length / 2);
    const replacement = envelope.sealed[mid] === "A" ? "B" : "A";
    const tampered = {
      ...envelope,
      sealed: envelope.sealed.slice(0, mid) + replacement + envelope.sealed.slice(mid + 1),
    };
    expect(openMaskSession(tampered, "turn-tamper")).toEqual({
      ok: false,
      reason: "mask_session_invalid",
    });
  });

  it("returns mask_session_invalid when id is changed", async () => {
    const { session } = await createSeededSession();
    const envelope = sealMaskSession(session, "turn-id-mismatch");
    const otherId = (envelope.id[0] === "0" ? "1" : "0") + envelope.id.slice(1);
    expect(openMaskSession({ ...envelope, id: otherId }, "turn-id-mismatch")).toEqual({
      ok: false,
      reason: "mask_session_invalid",
    });
  });

  it("returns mask_session_invalid for wrong shapes and never throws", async () => {
    const { session } = await createSeededSession();
    const valid = sealMaskSession(session, "turn-shapes");
    const badInputs: unknown[] = [
      null,
      undefined,
      {},
      [],
      "not-an-object",
      { v: 2, id: valid.id, sealed: valid.sealed },
      { v: 1, id: valid.id },
      { v: 1, id: valid.id, sealed: "" },
      { v: 1, id: "short", sealed: valid.sealed },
      { v: 1, id: valid.id.toUpperCase(), sealed: valid.sealed },
      { v: 1, id: "g".repeat(32), sealed: valid.sealed },
      { v: 1, id: valid.id, sealed: valid.sealed, extra: true },
      { v: 1, id: valid.id, sealed: "not-valid-ciphertext" },
      { v: 1, id: valid.id, sealed: encryptJson({ not: "a string" }, maskSessionAad("turn-shapes")) },
      { v: 1, id: valid.id, sealed: encryptJson("not-json-session", maskSessionAad("turn-shapes")) },
    ];

    for (const candidate of badInputs) {
      expect(() => openMaskSession(candidate, "turn-shapes")).not.toThrow();
      expect(openMaskSession(candidate, "turn-shapes")).toEqual({
        ok: false,
        reason: "mask_session_invalid",
      });
    }

    expect(openMaskSession(valid, "")).toEqual({
      ok: false,
      reason: "mask_session_invalid",
    });
  });

  it("supports ENCRYPTION_KEY_PREVIOUS rotation and returns mask_session_invalid when no key opens the envelope", async () => {
    const { session, maskedText } = await createSeededSession();
    const envelope = sealMaskSession(session, "turn-rotate");

    process.env.ENCRYPTION_KEY = OTHER_KEY;
    process.env.ENCRYPTION_KEY_PREVIOUS = TEST_KEY;
    const rotated = openMaskSession(envelope, "turn-rotate");
    expect(rotated.ok).toBe(true);
    if (rotated.ok) {
      expect(rotated.session.unmask(maskedText)).toEqual({ text: SAMPLE_TEXT, unknown: [] });
    }

    delete process.env.ENCRYPTION_KEY_PREVIOUS;
    expect(openMaskSession(envelope, "turn-rotate")).toEqual({
      ok: false,
      reason: "mask_session_invalid",
    });

    delete process.env.ENCRYPTION_KEY;
    expect(() => openMaskSession(envelope, "turn-rotate")).not.toThrow();
    expect(openMaskSession(envelope, "turn-rotate")).toEqual({
      ok: false,
      reason: "mask_session_invalid",
    });
  });
});
