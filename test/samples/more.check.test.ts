import { describe, expect, it } from "vitest";
import { MORE_HARMLESS } from "./more-harmless.js";
import { MORE_SAMPLES } from "./more-private-details.js";

// These checks guard the sample files themselves, not the hider.

const ALL_TEXTS: { id: string; text: string }[] = [...MORE_SAMPLES, ...MORE_HARMLESS];

const SSN_DASHED = /\b\d{3}-\d{2}-\d{4}\b/g;
const SSN_SPACED = /\b\d{3} \d{2} \d{4}\b/g;
const SAFE_SSN = /^987[- ]65[- ]43\d\d$/;
const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g;
const PHONE = /(?:\+\d{1,2}[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/g;
const SAFE_PHONE = /555[ .-]01\d\d$/;

const REQUIRED_KINDS = [
  "bank-letter",
  "tax-form",
  "clinic-note",
  "school-form",
  "rental",
  "travel",
  "hr-mail",
  "chat",
  "voicemail",
  "log",
  "json",
  "yaml",
  "env",
  "csv",
  "md-table",
  "html",
  "signature",
  "forwarded",
  "ocr",
  "typo",
  "foreign-es",
  "foreign-fr",
  "foreign-de",
  "foreign-pt",
];

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const dupes: string[] = [];
  for (const id of ids) {
    if (seen.has(id)) dupes.push(id);
    seen.add(id);
  }
  return dupes;
}

function isSafeEmailDomain(domain: string): boolean {
  const d = domain.toLowerCase();
  return d === "example.com" || d === "example.org" || d.endsWith(".example.com") || d.endsWith(".example.org");
}

describe("more-private-details", () => {
  it("has at least 300 samples", () => {
    expect(MORE_SAMPLES.length).toBeGreaterThanOrEqual(300);
  });

  it("has unique, non-empty ids", () => {
    const ids = MORE_SAMPLES.map((s) => s.id);
    expect(ids.every((id) => id.length > 0)).toBe(true);
    expect(duplicates(ids)).toEqual([]);
  });

  it("has no two samples with the same text", () => {
    expect(duplicates(MORE_SAMPLES.map((s) => s.text))).toEqual([]);
  });

  it("gives every sample a kind, a text and something to hide", () => {
    const bad = MORE_SAMPLES.filter(
      (s) => s.kind.length === 0 || s.text.trim().length === 0 || s.mustHide.length === 0 || s.mustHide.some((m) => m.length === 0),
    ).map((s) => s.id);
    expect(bad).toEqual([]);
  });

  it("has every mustHide entry in its text, character for character", () => {
    const bad = MORE_SAMPLES.filter((s) => s.mustHide.some((m) => !s.text.includes(m))).map((s) => s.id);
    expect(bad).toEqual([]);
  });

  it("covers every kind of text that was asked for", () => {
    const kinds = new Set(MORE_SAMPLES.map((s) => s.kind));
    const missing = REQUIRED_KINDS.filter((k) => !kinds.has(k));
    expect(missing).toEqual([]);
  });

  it("has about 40 samples in other languages, spread over four languages", () => {
    const foreign = MORE_SAMPLES.filter((s) => s.kind.startsWith("foreign-"));
    expect(foreign.length).toBeGreaterThanOrEqual(36);
    expect(foreign.length).toBeLessThanOrEqual(60);
    for (const lang of ["es", "fr", "de", "pt"]) {
      expect(foreign.filter((s) => s.kind === "foreign-" + lang).length).toBeGreaterThanOrEqual(8);
    }
  });

  it("has a good number of label typing mistakes", () => {
    expect(MORE_SAMPLES.filter((s) => s.kind === "typo").length).toBeGreaterThanOrEqual(15);
  });
});

describe("more-harmless", () => {
  it("has at least 200 texts", () => {
    expect(MORE_HARMLESS.length).toBeGreaterThanOrEqual(200);
  });

  it("has unique, non-empty ids that differ from the private ones", () => {
    const ids = MORE_HARMLESS.map((h) => h.id);
    expect(ids.every((id) => id.length > 0)).toBe(true);
    expect(duplicates(ids)).toEqual([]);
    const privateIds = new Set(MORE_SAMPLES.map((s) => s.id));
    expect(ids.filter((id) => privateIds.has(id))).toEqual([]);
  });

  it("has no empty texts", () => {
    expect(MORE_HARMLESS.filter((h) => h.text.trim().length === 0).map((h) => h.id)).toEqual([]);
  });

  it("has no private looking details at all", () => {
    const bad = MORE_HARMLESS.filter(
      (h) =>
        h.text.includes("987-65-") ||
        h.text.match(SSN_DASHED) !== null ||
        h.text.match(SSN_SPACED) !== null ||
        h.text.match(EMAIL) !== null ||
        h.text.match(PHONE) !== null,
    ).map((h) => h.id);
    expect(bad).toEqual([]);
  });
});

describe("all texts", () => {
  it("has no social security number that could be real", () => {
    const bad = ALL_TEXTS.filter((t) => {
      const found = [...(t.text.match(SSN_DASHED) ?? []), ...(t.text.match(SSN_SPACED) ?? [])];
      return found.some((f) => !SAFE_SSN.test(f));
    }).map((t) => t.id);
    expect(bad).toEqual([]);
  });

  it("has emails only at example domains", () => {
    const bad = ALL_TEXTS.filter((t) => [...t.text.matchAll(EMAIL)].some((m) => !isSafeEmailDomain(m[1] ?? ""))).map((t) => t.id);
    expect(bad).toEqual([]);
  });

  it("has phone numbers only in the 555-01xx range", () => {
    const bad = ALL_TEXTS.filter((t) => (t.text.match(PHONE) ?? []).some((p) => !SAFE_PHONE.test(p))).map((t) => t.id);
    expect(bad).toEqual([]);
  });
});
