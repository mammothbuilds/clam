import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { describe, expect, it, vi } from "vitest";
import { detectSensitive, MASK_MAX_SCAN_CHARS, type MaskCategory, type MaskSpan } from "../../src/mask/detector.js";
import { createMaskSession, findUnknownPlaceholders, type MaskResult, type ScanFn } from "../../src/mask/session.js";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const emptyScan: ScanFn = async () => ({ ok: true, spans: [] });
const realScan: ScanFn = async t => ({ ok: true, spans: detectSensitive(t) });
const failedScan: ScanFn = async () => ({ ok: false, reason: "too_slow" });
const ssn = "987-65-4320";
const name = "Margaret Whitfield";
const email = "invented.person@example.com";

describe("mask session: format characters", () => {
  it.each([0xfff9, 0xfffa, 0xfffb, 0x13430, 0x1343f])(
    "drops Cf code point %i (decimal) in known SSNs and names in text and JSON", async point => {
      const invisible = String.fromCodePoint(point);
      for (const [learning, value, fragments] of [
        ["SSN 987-65-4320", `SSN 987-65-43${invisible}20`, ["987654320"]],
        ["Patient name: Mary Anne Smith", `Mary${invisible}Anne Smith`, ["Mary", "Anne", "Smith"]],
      ] as const) {
        const session = createMaskSession({ workBudgetMs: 20_000 });
        masked(await session.mask(learning, realScan));
        const output = masked(await session.mask(value, realScan));
        for (const fragment of fragments) {
          expect(/^\d+$/.test(fragment) ? output.replace(/\D/g, "") : output).not.toContain(fragment);
        }
        const json = await session.maskJson({ other: value }, realScan);
        expect(json.ok).toBe(true);
        if (json.ok) {
          const output = JSON.stringify(json.value);
          for (const fragment of fragments) {
            expect(/^\d+$/.test(fragment) ? output.replace(/\D/g, "") : output).not.toContain(fragment);
          }
        }
        if (point === 0xfff9) {
          const start = performance.now();
          const result = await session.mask(invisible.repeat(1_000_000), emptyScan);
          expect(performance.now() - start).toBeLessThan(3_000);
          expect(result.ok || result.reason === "too_large" || result.reason === "too_slow").toBe(true);
        }
      }
    });
});

/** Independent digit leak check: the digits of `value` never survive, whatever separators remain. */
function expectNoDigits(output: unknown, digits: string): void {
  const text = typeof output === "string" ? output : JSON.stringify(output);
  expect(text.replace(/\{\{[A-Z_]+_[a-z2-9]{5}\}\}/g, " ").replace(/\D/g, "")).not.toContain(digits);
}

describe("mask session: id digit runs learned apart from their label", () => {
  it("finds a label-free account number learned with its label (real detector)", async () => {
    const session = createMaskSession();
    expectNoDigits(masked(await session.mask("Account number 12345678901 is overdrawn.", realScan)), "12345678901");
    const output = masked(await session.mask("Please wire to 12345678901 today.", realScan));
    expectNoDigits(output, "5678901");
    expect(session.unmask(output)).toEqual({ text: "Please wire to 12345678901 today.", unknown: [] });
  });

  it("finds a label-free SSN through a soft hyphen (real detector)", async () => {
    const session = createMaskSession();
    expectNoDigits(masked(await session.mask("SSN: 987-65-4320", realScan)), "4320");
    expectNoDigits(masked(await session.mask("Her number 987-65-43­20 is on file", realScan)), "987654320");
  });

  it("learns the run from a maskJson leaf too", async () => {
    const session = createMaskSession();
    const json = await session.maskJson({ note: "Account number 12345678901 is overdrawn." }, realScan);
    expect(json.ok).toBe(true);
    if (json.ok) expectNoDigits(json.value, "5678901");
    expectNoDigits(masked(await session.mask("Please wire to 12345678901 today.", realScan)), "5678901");
  });

  it.each(["SSN", "BANK_ACCOUNT", "BANK_ROUTING", "CARD", "PHONE"] as const)(
    "remembers the trailing run of a labelled %s span in the same category", async category => {
      const session = createMaskSession({ random: seeded(0x4101) });
      const span = "ref no. 4400 1234";
      masked(await session.mask(span, fakeScan([[span, category]])));
      const output = masked(await session.mask("then 4400 1234 again", emptyScan));
      expectNoDigits(output, "44001234");
      expect(output).toMatch(new RegExp(`^then \\{\\{${category}_[a-z2-9]{5}\\}\\} again$`));
    });

  it("learns nothing extra from a run of fewer than 4 digits or another category", async () => {
    const session = createMaskSession();
    masked(await session.mask("acct no 123", fakeScan([["acct no 123", "BANK_ACCOUNT"]])));
    expect(session.size).toBe(1);
    expect(masked(await session.mask("123", emptyScan))).toBe("123");
    masked(await session.mask("mrn 99887766", fakeScan([["mrn 99887766", "MEDICAL_ID"]])));
    expect(session.size).toBe(2);
  });

  it("rolls the run back with its span and keeps it across serialize/restore", async () => {
    const session = createMaskSession({ random: seeded(0x4102) });
    const before = session.serialize();
    expect(await session.maskJson(["Account number 12345678901", "z".repeat(2_001)], fakeScan([
      ["Account number 12345678901", "BANK_ACCOUNT"], ["z".repeat(2_001), "SECRET"],
    ]))).toEqual({ ok: false, reason: "invalid_input" });
    expect(session.serialize()).toBe(before);
    expect(masked(await session.mask("12345678901", emptyScan))).toBe("12345678901");
    masked(await session.mask("Account number 12345678901", fakeScan([["Account number 12345678901", "BANK_ACCOUNT"]])));
    const restored = createMaskSession({ restore: session.serialize() });
    expectNoDigits(masked(await restored.mask("wire 12345678901 now", emptyScan)), "12345678901");
  });
});

describe("mask session: separator-blind ids", () => {
  it.each([
    ["soft hyphen", "SSN 987­65-4320"],
    ["zero width space", "SSN 987-65​4320"],
    ["fullwidth hyphen", "SSN 987－65－4320"],
    ["small hyphen", "SSN 987﹣65﹣4320"],
    ["slashes", "SSN 987/65/4320"],
  ])("finds a known SSN written with a %s (real detector)", async (_case, value) => {
    const session = createMaskSession();
    expectNoDigits(masked(await session.mask("SSN 987-65-4320", realScan)), "4320");
    expectNoDigits(masked(await session.mask(value, realScan)), "987654320");
    const json = await session.maskJson({ other: value }, realScan);
    expect(json.ok).toBe(true);
    if (json.ok) expectNoDigits(json.value, "987654320");
  });

  it("finds a known phone written with a soft hyphen (real detector)", async () => {
    const session = createMaskSession();
    expectNoDigits(masked(await session.mask("call 555-010-0199", realScan)), "0199");
    expectNoDigits(masked(await session.mask("call 555-010­0199", realScan)), "5550100199");
  });

  it.each([
    ["CARD", "4111 1111 1111 1111", "4111-1111­1111-1111", "4111111111111111"],
    ["BANK_ROUTING", "021000021", "021.000.021", "021000021"],
    ["PHONE", "(555) 010-0199", "555 010 0199", "5550100199"],
  ] as const)("matches a known %s separator-blind with no detector help", async (category, learned, variant, digits) => {
    const session = createMaskSession({ random: seeded(0x4103) });
    const token = masked(await session.mask(learned, fakeScan([[learned, category]])));
    const output = masked(await session.mask(`see ${variant} now`, emptyScan));
    expectNoDigits(output, digits);
    expect(output).toBe(`see ${token} now`);
    expect(session.unmask(output)).toEqual({ text: `see ${learned} now`, unknown: [] });
  });

  it("rejects only separator-variant matches inside a longer number; exact spellings still over-mask", async () => {
    const session = createMaskSession({ random: seeded(0x4104) });
    const token = masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])));
    // Separator-free pass: a digit touching the match means another number.
    for (const longer of ["order 1987­65-4320", "order 98765.43201", "order 1987 65 4320"]) {
      expect(masked(await session.mask(longer, emptyScan))).toBe(longer);
    }
    // The exact raw and folded passes still find the known value inside a
    // longer digit run: over-masking, accepted (it never leaks the value).
    for (const longer of ["order 1987-65-43201", "order 1987654320", "order 9876543201"]) {
      const output = masked(await session.mask(longer, emptyScan));
      expect(output).toContain(token);
      expectNoDigits(output, "987654320");
    }
    expect(masked(await session.mask("SSN 987-65-4320 12 dependents", emptyScan))).toBe(`SSN ${token} 12 dependents`);
    expect(masked(await session.mask("SSN 98765­4320, 12 dependents", emptyScan))).toBe(`SSN ${token}, 12 dependents`);
  });

  it.each([
    ["E.164", "(555) 010-0188", "+15550100188"],
    ["country code", "(555) 010-0188", "15550100188"],
    ["tel URI", "(555) 010-0188", "tel:+15550100188"],
    // Trunk prefix in the SAME separator style as the learned spelling (the
    // raw pass); a different style behind a trunk digit is a listed follow-up.
    ["trunk prefix", "555-010-0188", "0555-010-0188"],
  ])("still masks a known phone in its %s spelling (no adjacency filter on exact passes)", async (_case, learned, value) => {
    const session = createMaskSession({ random: seeded(0x4107) });
    masked(await session.mask(`call ${learned}`, fakeScan([[learned, "PHONE"]])));
    for (const scan of [emptyScan, realScan]) {
      expectNoDigits(masked(await session.mask(`dial ${value} now`, scan)), "5550100188");
    }
    const json = await session.maskJson({ to: value }, emptyScan);
    expect(json.ok).toBe(true);
    if (json.ok) expectNoDigits(json.value, "5550100188");
  });

  it("still masks a known phone inside a JSON E.164 leaf and a zero-padded known account", async () => {
    const session = createMaskSession({ random: seeded(0x4108) });
    masked(await session.mask("call (555) 010-0188", fakeScan([["(555) 010-0188", "PHONE"]])));
    for (const scan of [emptyScan, realScan]) {
      const json = await session.maskJson({ to: "+15550100188" }, scan);
      expect(json.ok).toBe(true);
      if (json.ok) expectNoDigits(json.value, "5550100188");
    }
    expectNoDigits(masked(await session.mask("Account number 12345678901 is overdrawn.", realScan)), "12345678901");
    for (const scan of [emptyScan, realScan]) {
      expectNoDigits(masked(await session.mask("wire 012345678901 today", scan)), "12345678901");
    }
  });

  it("keeps the separator index consistent across rollback and restore", async () => {
    const session = createMaskSession({ random: seeded(0x4105) });
    const before = session.serialize();
    expect(await session.maskJson([ssn, "z".repeat(2_001)], fakeScan([[ssn, "SSN"], ["z".repeat(2_001), "SECRET"]])))
      .toEqual({ ok: false, reason: "invalid_input" });
    expect(session.serialize()).toBe(before);
    expect(masked(await session.mask("987­65­4320", emptyScan))).toBe("987­65­4320");
    const token = masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])));
    const restored = createMaskSession({ restore: session.serialize() });
    expect(masked(await restored.mask("987－65－4320", emptyScan))).toBe(token);
  });

  it("bounds a 1,000,000-character run of hyphens and digits", async () => {
    const session = createMaskSession({ random: seeded(0x4106), workBudgetMs: 20_000 });
    masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])));
    const start = performance.now();
    const result = await session.mask("98-7".repeat(250_000), emptyScan);
    expect(performance.now() - start).toBeLessThan(3_000);
    if (!result.ok) expect(["too_large", "too_slow"]).toContain(result.reason);
  });
});

describe("mask session: legacy JSON labels", () => {
  it.each([
    ["passWord", "Hunter2xyz!9", ["Hunter2", "xyz!9"]],
    ["passCode", "Zq81sk22Pq", ["Zq81", "sk22Pq"]],
    ["passPhrase", "Zq81-horse-Pq7", ["Zq81", "horse", "Pq7"]],
    ["PassWord", "Hunter2xyz!9", ["Hunter2", "xyz!9"]],
    ["birthDay", "1980-01-02", ["1980", "01-02"]],
    ["D.O.B.", "1980-01-02", ["1980", "01-02"]],
  ])("masks the legacy value for %s exactly once", async (label, value, fragments) => {
    const session = createMaskSession();
    const input = { [label as string]: value };
    const result = await session.maskJson(input, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectNoLeak(result.value, [value as string, ...fragments as string[]]);
    expect(Object.values(result.value as object)).toHaveLength(1);
    expect(Object.values(result.value as object)[0]).toMatch(/^\{\{[A-Z_]+_[a-z2-9]{5}\}\}$/);
    expect(session.unmaskJson(result.value)).toEqual({ value: input, unknown: [] });
  });

  it("unions overlapping projections from both labels and counts the extra segment", async () => {
    const session = createMaskSession({ workBudgetMs: 20_000 });
    const value = "synthetic-vault-value";
    const scan: ScanFn = async text => {
      const split = text.indexOf(`pass Word: ${value}`) + "pass Word: ".length;
      const legacy = text.indexOf(`passWord: ${value}`) + "passWord: ".length;
      return { ok: true, spans: [
        { start: split, end: split + 16, category: "SECRET", confidence: "high", rule: "synthetic" },
        { start: legacy + 10, end: legacy + value.length, category: "SECRET", confidence: "high", rule: "synthetic" },
      ] };
    };
    const result = await session.maskJson({ passWord: value }, scan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectNoLeak(result.value, [value, "synthetic", "vault", "value"]);
    expect((result.value as { passWord: string }).passWord).toMatch(/^\{\{SECRET_[a-z2-9]{5}\}\}$/);
    expect(session.unmaskJson(result.value)).toEqual({ value: { passWord: value }, unknown: [] });
    const record = vi.fn<ScanFn>(fakeScan([[value, "SECRET"]]));
    const equal = await session.maskJson({ password: value }, record);
    expect(equal.ok).toBe(true);
    if (equal.ok) expectNoLeak(equal.value, [value, "synthetic", "vault", "value"]);
    expect(record.mock.calls[0][0]).toBe(`password\npassword: ${value}`);
    // the legacy label carries a bounded prefix of the value
    // (8,192 characters), so a 500,000-character value under a camelCase key
    // is scanned once, not twice, and no longer refused as too_large.
    const large = "x ".repeat(250_000);
    const oversized = vi.fn<ScanFn>(emptyScan);
    expect(await session.maskJson({ bodyText: large }, oversized)).toEqual({ ok: true, value: { bodyText: large } });
    expect(oversized).toHaveBeenCalledTimes(1);
    expect(oversized.mock.calls[0][0].length).toBeLessThan(large.length + 8_300);
    expect(oversized.mock.calls[0][0]).toContain(`body Text: ${large}`);
    const nested = await session.maskJson({ passWord: [["Hunter2xyz!9"]] }, realScan);
    expect(nested.ok).toBe(true);
    if (nested.ok) {
      expectNoLeak(nested.value, ["Hunter2xyz!9", "Hunter2", "xyz!9"]);
      expect(session.unmaskJson(nested.value).value).toEqual({ passWord: [["Hunter2xyz!9"]] });
    }
    const ordinary = await session.maskJson({ dateOfBirth: "hello" }, realScan);
    expect(ordinary).toEqual({ ok: true, value: { dateOfBirth: "hello" } });
  });
});

describe("mask session: compact known values", () => {
  it.each([
    ["LRM", "\u200e"], ["zero width space", "\u200b"], ["soft hyphen", "\u00ad"],
    ["word joiner", "\u2060"], ["Tags block", "\u{e0041}"],
  ])("masks partially spaced known values across %s in text and JSON", async (_case, invisible) => {
    for (const [learning, value, fragments] of [
      ["Ship it to 123 Synthetic Street, Springfield.", `123 Synthetic${invisible}Street`, ["123", "Synthetic", "Street"]],
      ["Patient name: Mary Anne Smith", `Mary${invisible}Anne Smith`, ["Mary", "Anne", "Smith"]],
    ] as const) {
      const session = createMaskSession();
      masked(await session.mask(learning, realScan));
      const output = masked(await session.mask(value, realScan));
      expectNoLeak(output, [value, ...fragments]);
      expect(output).toMatch(/^\{\{[A-Z_]+_[a-z2-9]{5}\}\}$/);
      const json = await session.maskJson({ other: value }, realScan);
      expect(json.ok).toBe(true);
      if (json.ok) {
        expectNoLeak(json.value, [value, ...fragments]);
        expect((json.value as { other: string }).other).toMatch(/^\{\{[A-Z_]+_[a-z2-9]{5}\}\}$/);
      }
    }
  });

  it("requires an interior drop for compact matches and restores the first learned spelling", async () => {
    const session = createMaskSession();
    const original = "Mary Anne Smith";
    const token = masked(await session.mask(original, fakeScan([[original, "PERSON_NAME"]])));
    const value = "Mary\u200bAnne Smith";
    const output = masked(await session.mask(value, emptyScan));
    expectNoLeak(output, [original, value, "Mary", "Anne", "Smith"]);
    expect(output).toBe(token);
    // Known compact matches restore the entry's first form, including its space.
    expect(session.unmask(output)).toEqual({ text: original, unknown: [] });
    for (const plain of ["MaryAnne Smith", "MaryAnne Smith\u200b", "\u200bMaryAnne Smith"]) {
      expect(masked(await session.mask(plain, emptyScan))).toBe(plain);
    }
    const json = await session.maskJson({ other: value }, emptyScan);
    expect(json.ok).toBe(true);
    if (json.ok) {
      expectNoLeak(json.value, [original, value, "Mary", "Anne", "Smith"]);
      expect(json.value).toEqual({ other: token });
      expect(session.unmaskJson(json.value)).toEqual({ value: { other: original }, unknown: [] });
    }
  });
});

describe("mask session: stripped raw known values", () => {
  it("masks a known dashed SSN across a soft hyphen with the real detector", async () => {
    const session = createMaskSession();
    masked(await session.mask("SSN 987-65-4320", realScan));
    const value = "SSN 987-65-43\u00ad20";
    const output = masked(await session.mask(value, realScan));
    expectNoLeak(output, [ssn, "987", "65-43", "43\u00ad20"]);
    expect(output).toMatch(/^(?:SSN )?\{\{SSN_[a-z2-9]{5}\}\}$/);
    const restored = session.unmask(output);
    expect(["SSN 987-65-4320", value]).toContain(restored.text);
    expect(restored.unknown).toEqual([]);
  });

  it.each([
    ["EMAIL", "jo.synthetic@example.test", "jo.synth\u200betic@example.test", ["jo.synth", "etic@example.test"]],
    ["DOB", "1980-01-02", "1980-01\u2060-02", ["1980", "01\u2060-02"]],
    ["CUSTOM", "synthetic-vault-Q729", "synthetic-\ufeffvault-Q729", ["synthetic", "vault", "Q729"]],
    ["URL", "https://example.test/Case", "https://example.test/C\u200base", ["https", "example.test", "ase"]],
    ["IP_ADDRESS", "192.0.2.42", "192.0.\u200b2.42", ["192.0", "2.42"]],
    ["SECRET", "AbCdEf19!", "AbCd\u200bEf19!", ["AbCd", "Ef19!"]],
    ["HEALTH", "Synthetic diagnosis", "Synthetic dia\u200bgnosis", ["Synthetic", "gnosis"]],
    ["SSN", "987-65-4320", "987-65-43\u00ad20", ["987", "43\u00ad20"]],
    ["PHONE", "555-010-0199", "555-010-01\u200b99", ["555", "010", "01\u200b99"]],
    ["CARD", "4111-1111-1111-1111", "4111-1111-11\u200b11-1111", ["4111", "1111-11"]],
  ] as const)("matches exact known %s across an invisible in text and JSON", async (category, original, value, fragments) => {
    const session = createMaskSession({ random: seeded(0x3917) });
    const token = masked(await session.mask(original, fakeScan([[original, category]])));
    const output = masked(await session.mask(value, emptyScan));
    expectNoLeak(output, [original, value, ...fragments]);
    expect(output).toBe(token);
    expect(session.unmask(output)).toEqual({ text: original, unknown: [] });
    const json = await session.maskJson({ other: value }, emptyScan);
    expect(json.ok).toBe(true);
    if (json.ok) {
      expectNoLeak(json.value, [original, value, ...fragments]);
      expect(json.value).toEqual({ other: token });
      expect(session.unmaskJson(json.value)).toEqual({ value: { other: original }, unknown: [] });
    }
  });

  it("keeps stripped raw matches exact and cannot cross a protected token", async () => {
    const session = createMaskSession({ random: seeded(0x3941) });
    const value = "Mixed Synthetic\tQ729";
    const token = masked(await session.mask(value, fakeScan([[value, "CUSTOM"]])));
    const output = masked(await session.mask("Mixed Syn\ufeffthetic\tQ729", emptyScan));
    expectNoLeak(output, [value, "Mixed", "thetic", "Q729"]);
    expect(output).toBe(token);
    for (const near of ["mixed Synthetic\tQ729", "Mixed Synthetic Q729", "\uff2dixed Synthetic\tQ729"]) {
      for (const outside of ["\u200b" + near, near + "\u200b"]) {
        expect(masked(await session.mask(outside, emptyScan))).toBe(outside);
      }
    }
    const right = masked(await session.mask("}} tail", fakeScan([["}} tail", "CUSTOM"]])));
    const left = masked(await session.mask("head {{", fakeScan([["head {{", "CUSTOM"]])));
    const inside = masked(await session.mask("CUSTOM", fakeScan([["CUSTOM", "CUSTOM"]])));
    const protectedInput = "head \u200b{{\ufeffSSN_abcde}} \u200btail";
    const protectedOutput = masked(await session.mask(protectedInput, emptyScan));
    expect(protectedOutput).toMatch(/^head \u200b\{\{CUSTOM_[a-z2-9]{5}\}\} \u200btail$/);
    expect(protectedOutput).not.toContain(right);
    expect(protectedOutput).not.toContain(left);
    expect(protectedOutput).not.toContain(inside);
    expect(session.unmask(protectedOutput)).toEqual({ text: protectedInput, unknown: [] });
  });

  it("gives stripped raw forms raw priority over equal folded ranges", async () => {
    const session = createMaskSession();
    const upper = "ABCD1234";
    const lower = "abcd1234";
    const folded = masked(await session.mask(upper, fakeScan([[upper, "BANK_ACCOUNT"]])));
    const raw = masked(await session.mask(lower, fakeScan([[lower, "SECRET"]])));
    const output = masked(await session.mask("ab\u200bcd1234", emptyScan));
    expectNoLeak(output, [upper, lower, "cd1234", "ab\u200bcd"]);
    expect(output).toBe(raw);
    expect(output).not.toBe(folded);
    expect(session.unmask(output)).toEqual({ text: lower, unknown: [] });
  });

  it("bounds 500,000 invisible-separated raw matches within three seconds without leaking aa", async () => {
    const session = createMaskSession({ random: seeded(0x3942), workBudgetMs: 20_000 });
    masked(await session.mask("aa", fakeScan([["aa", "CUSTOM"]])));
    const start = performance.now();
    const result = await session.mask("a\u200b".repeat(500_000), emptyScan);
    expect(performance.now() - start).toBeLessThan(3_000);
    if (result.ok) {
      expect(result.text.includes("aa")).toBe(false);
      expect(result.text.includes("a\u200ba")).toBe(false);
      expect(result.text.replace(/\u200b/g, "").includes("aa")).toBe(false);
    } else {
      expect(["too_large", "too_slow"]).toContain(result.reason);
      expect(Object.keys(result).sort()).toEqual(["ok", "reason"]);
    }
  });
});

function fakeScan(values: [string, MaskCategory, ("high" | "low")?][]): ScanFn {
  return async text => {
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
function masked(result: MaskResult): string {
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("test_mask_failed");
  return result.text;
}
function expectNoLeak(output: unknown, values: string[]): void {
  const serialized = JSON.stringify(output);
  const folded = serialized.toLowerCase().replace(/\s+/g, " ");
  for (const value of values) {
    for (const spelling of new Set([value, value.toLowerCase(), value.replace(/\s+/g, " ").trim(),
      value.toLowerCase().replace(/\s+/g, " ").trim()])) {
      expect(serialized).not.toContain(spelling);
      expect(folded).not.toContain(spelling.toLowerCase());
      expect(serialized).not.toContain(JSON.stringify(spelling).slice(1, -1));
    }
  }
}
function tag(token: string): string { return /_([a-z0-9]{5})\}\}$/.exec(token)![1]; }
function seeded(seed = 0x53a127): (max: number) => number {
  let state = seed;
  return max => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) % max;
  };
}
function base32(bytes: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let buffer = 0;
  let result = "";
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) { bits -= 5; result += alphabet[(buffer >>> bits) & 31]; }
  }
  if (bits) result += alphabet[(buffer << (5 - bits)) & 31];
  return result.toLowerCase();
}
function forms(category: string, valueTag: string): string[] {
  const body = `${category}_${valueTag}`;
  return [
    `{{${body}}}`, `{${body}}`, `{{ ${category.toLowerCase()}_${valueTag} }}`, `[${body}]`,
    `{ ${category} _ ${valueTag} }`,
    `%7B%7B${body}%7D%7D`, `%7b%7b${body}%7d%7d`,
    `&#123;&#123;${body}&#125;&#125;`, `&#x7B;&#x7B;${body}&#x7D;&#x7D;`,
    `&#x7b;&#x7b;${body}&#x7d;&#x7d;`,
  ];
}
function freezeDeep(value: unknown): void {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freezeDeep(child);
    Object.freeze(value);
  }
}
function fullRestore(): string {
  const entries = Array.from({ length: 5_000 }, (_, i) => {
    let n = i;
    let randomTag = "";
    for (let j = 0; j < 5; j++) { randomTag += ALPHABET[n % 31]; n = Math.floor(n / 31); }
    const value = `SYNTHETIC-VALUE-${String(i).padStart(5, "0")}`;
    // CUSTOM canonicals are exact: the form IS the canonical key.
    return { category: "CUSTOM", tag: randomTag, canonical: value, forms: [value], literal: false };
  });
  return JSON.stringify({ version: 2, id: "0123456789abcdef0123456789abcdef", entries });
}

describe("mask session: security review regressions", () => {
  it.each([
    ["member_id", "XJ12345", "POLICY_ID"],
    ["dateOfBirth", "1980-01-02", "DOB"],
    ["medicalRecordNumber", "A1234567", "MEDICAL_ID"],
    ["policyNumber", "P1234567", "POLICY_ID"],
    ["date_of_birth", "1980-01-02", "DOB"],
    ["member_id", 12345678, "POLICY_ID"],
    ["member-id", "XJ12345", "POLICY_ID"],
    ["date.of.birth", "1980-01-02", "DOB"],
    ["medicalRecordNUMBER", "A1234567", "MEDICAL_ID"],
  ])("masks values under split JSON labels: %s (%s)", async (label, value, category) => {
    const session = createMaskSession();
    const result = await session.maskJson({ [label]: value }, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectNoLeak(result.value, [String(value)]);
    expect(Object.keys(result.value as object)).toEqual([label]);
    expect(Object.values(result.value as object)[0]).toMatch(new RegExp(`^\\{\\{${category}_[a-z2-9]{5}\\}\\}$`));
  });

  it("splits only the scan label and preserves non-sensitive camelCase keys and values", async () => {
    const scan = vi.fn(realScan);
    const input = { dateOfBirth: "hello" };
    expect(await createMaskSession().maskJson(input, scan)).toEqual({ ok: true, value: input });
    expect(scan).toHaveBeenCalledExactlyOnceWith("dateOfBirth\ndate Of Birth: hello\ndateOfBirth: hello");
  });

  it.each([
    ["LRM", "\u200e"], ["CGJ", "\u034f"], ["RLM", "\u200f"],
    ["soft hyphen", "\u00ad"], ["variation selector", "\ufe0f"],
    ["word joiner", "\u2060"], ["Tags block", "\u{e0041}"],
  ])("masks known names across default-ignorable %s in text and JSON", async (_case, invisible) => {
    const session = createMaskSession();
    const token = masked(await session.mask(name, realScan));
    expect(token).toMatch(/^\{\{PERSON_NAME_[a-z2-9]{5}\}\}$/);
    expectNoLeak(token, [name, "Whitfield", "Whit", "field"]);
    for (const value of [`Margaret${invisible}Whitfield`, `Margaret${invisible} Whitfield`,
      `Margaret Whit${invisible}field`, `Mar${invisible}garet Whitfield`]) {
      for (const scan of [emptyScan, realScan]) {
        const output = masked(await session.mask(`before ${value} after`, scan));
        expectNoLeak(output, [value, name, "Whitfield", "Whit", "field"]);
        expect(output).toBe(`before ${token} after`);
        const json = await session.maskJson({ other: `before ${value} after` }, scan);
        expect(json.ok).toBe(true);
        if (!json.ok) continue;
        expectNoLeak(json.value, [value, name, "Whitfield", "Whit", "field"]);
        expect(json.value).toEqual({ other: `before ${token} after` });
      }
    }
  });

  it.each(["PERSON_NAME", "ADDRESS"] as const)(
    "drops default-ignorables from stored forms and %s canonical keys", async category => {
      const session = createMaskSession();
      const original = category === "PERSON_NAME" ? name : "123 Synthetic Street";
      const variant = [...original].join("\u{e0041}\u034f\ufe0f");
      const token = masked(await session.mask(variant, fakeScan([[variant, category]])));
      expectNoLeak(token, [variant, original, "Whitfield", "Whit", "field"]);
      expect(masked(await session.mask(original, emptyScan))).toBe(token);
      expect(masked(await session.mask(original, fakeScan([[original, category]])))).toBe(token);
      expect(session.size).toBe(1);
      expect(JSON.parse(session.serialize()).entries[0].canonical).toBe(original.toLowerCase());
      const restored = createMaskSession({ restore: session.serialize() });
      const output = masked(await restored.mask(original, emptyScan));
      expectNoLeak(output, [original, "Whitfield", "Whit", "field"]);
      expect(output).toBe(token);
      expect(restored.unmask(output).text).toBe(variant);
    },
  );

  it("bounds unmask expansion before building output and leaves unknown checks unaffected", async () => {
    const session = createMaskSession();
    const secret = "a".repeat(2_000);
    const token = masked(await session.mask(`password: ${secret}`, realScan)).slice(10);
    expect(token).toHaveLength(16);
    expectNoLeak(token, [secret]);
    expect(session.unmask(token.repeat(2_000)).text).toHaveLength(4 * MASK_MAX_SCAN_CHARS);
    expect(() => session.unmask(token.repeat(2_001))).toThrowError("mask_session_invalid_input");
    const hostile = token.repeat(62_500);
    expect(hostile).toHaveLength(MASK_MAX_SCAN_CHARS);
    expect(() => session.unmask(hostile)).toThrowError("mask_session_invalid_input");
    expect(session.findUnknownPlaceholders(hostile)).toEqual([]);
    const unchanged = masked(await session.mask(secret, emptyScan));
    expectNoLeak(unchanged, [secret]);
    expect(session.unmask(unchanged).text).toBe(secret);
  });

  it("bounds unmaskJson expansion cumulatively over keys, leaves and kept text", async () => {
    const session = createMaskSession();
    const secret = "a".repeat(2_000);
    const token = masked(await session.mask(`password: ${secret}`, realScan)).slice(10);
    expectNoLeak(token, [secret]);
    const halves = [token.repeat(1_000), token.repeat(1_000)];
    expect((session.unmaskJson(halves).value as string[]).map(text => text.length)).toEqual([2_000_000, 2_000_000]);
    expect(() => session.unmaskJson([...halves, "x"])).toThrowError("mask_session_invalid_input");
    const keyed = { [token]: token.repeat(1_999) };
    expect(Object.keys(session.unmaskJson(keyed).value as object)).toEqual([secret]);
    expect(() => session.unmaskJson({ [token]: token.repeat(1_999) + "x" })).toThrowError("mask_session_invalid_input");
    expect(() => session.unmaskJson([token.repeat(1_999), "x".repeat(2_001)]))
      .toThrowError("mask_session_invalid_input");
    expect(() => session.unmaskJson([token.repeat(62_500)])).toThrowError("mask_session_invalid_input");
  });

  it.each([
    ["enclosed end digit", "A1234561", "A123456⑫"],
    ["enclosed start digit", "2A123456", "⑫A123456"],
    ["decomposed accent", "A1234561", "A1234561\u0301"],
    ["fullwidth digits and enclosed end", "A1234561", "A１２３４５６⑫"],
  ])("interns the original range when a normalized match cuts a unit: %s", async (_case, known, value) => {
    for (const json of [false, true]) {
      const session = createMaskSession();
      const prior = masked(await session.mask(`mrn: ${known}`, realScan)).slice(5);
      if (json) {
        const result = await session.maskJson([value], realScan);
        expect(result.ok).toBe(true);
        if (!result.ok) continue;
        expectNoLeak(result.value, [value, known]);
        expect((result.value as string[])[0]).not.toBe(prior);
        expect(session.unmaskJson(result.value)).toEqual({ value: [value], unknown: [] });
      } else {
        const output = masked(await session.mask(value, realScan));
        expectNoLeak(output, [value, known]);
        expect(output).not.toBe(prior);
        expect(session.unmask(output)).toEqual({ text: value, unknown: [] });
        const restored = createMaskSession({ restore: session.serialize() });
        expect(restored.unmask(output).text).toBe(value);
      }
    }
  });

  it("reuses a known entry when a fullwidth digit run covers complete normalization units", async () => {
    const session = createMaskSession();
    const original = "A1234561";
    const prior = masked(await session.mask(`mrn: ${original}`, realScan)).slice(5);
    const value = "A１２３４５６１";
    const output = masked(await session.mask(value, realScan));
    expectNoLeak(output, [original, value]);
    expect(output).toBe(prior);
    expect(session.unmask(output).text).toBe(original);
  });

  it.each([false, true])("prefers raw exact matches over folded matches (secret first: %s)", async secretFirst => {
    const session = createMaskSession();
    const medical = "ABCD1234";
    const secret = "abcd1234";
    const inputs = secretFirst ? [`password: ${secret}`, `mrn: ${medical}`]
      : [`mrn: ${medical}`, `password: ${secret}`];
    const learned = new Map<string, string>();
    for (const input of inputs) {
      const prefix = input.slice(0, input.indexOf(":") + 2);
      learned.set(input.slice(prefix.length), masked(await session.mask(input, realScan)).slice(prefix.length));
    }
    for (const scan of [realScan, emptyScan]) {
      for (const value of [secret, medical]) {
        const output = masked(await session.mask(value, scan));
        expectNoLeak(output, [secret, medical]);
        expect(output).toBe(learned.get(value));
        expect(session.unmask(output)).toEqual({ text: value, unknown: [] });
      }
    }
  });

  it("prefers the verbatim first form among equal raw matches, then insertion order", async () => {
    const session = createMaskSession();
    const medical = masked(await session.mask("mrn: ABCD1234", realScan)).slice(5);
    await session.mask("mrn: abcd1234", realScan); // An alternate form of the older entry.
    const secret = masked(await session.mask("password: abcd1234", realScan)).slice(10);
    const output = masked(await session.mask("abcd1234", realScan));
    expectNoLeak(output, ["abcd1234", "ABCD1234"]);
    expect(output).toBe(secret);
    expect(session.unmask(output).text).toBe("abcd1234");
    await session.mask("password: ABCD1234", realScan);
    const tie = masked(await session.mask("ABCD1234", realScan));
    expectNoLeak(tie, ["ABCD1234"]);
    expect(tie).toBe(medical);
  });

  it("learns projected PEM pieces before matching earlier JSON segments", async () => {
    const session = createMaskSession();
    const line = "QUJDREVGR0hJSktMTU5PUA==";
    const input = [line, "-----BEGIN PRIVATE KEY-----", line, "-----END PRIVATE KEY-----"];
    const result = await session.maskJson(input, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectNoLeak(result.value, input);
    expect((result.value as string[])[0]).toBe((result.value as string[])[2]);
    expect(session.unmaskJson(result.value)).toEqual({ value: input, unknown: [] });
  });

  it("learns late detector values before masking every earlier text and JSON occurrence", async () => {
    const value = "A1234567";
    const session = createMaskSession();
    const input = `${value} / mrn: ${value}`;
    const output = masked(await session.mask(input, realScan));
    expectNoLeak(output, [value]);
    expect(session.unmask(output).text).toBe(input);
    const fresh = createMaskSession();
    const json = { other: value, mrn: value };
    const result = await fresh.maskJson(json, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectNoLeak(result.value, [value]);
    const out = result.value as typeof json;
    expect(out.other).toBe(out.mrn);
    expect(fresh.unmaskJson(out).value).toEqual(json);
  });

  it("keeps verbatim secrets masked before combining marks in text and JSON", async () => {
    const session = createMaskSession();
    const first = masked(await session.mask("password: cafe", realScan));
    expectNoLeak(first, ["cafe"]);
    for (const value of ["cafe\u0301", "cafe\u200b\u0301"]) {
      const output = masked(await session.mask(value, realScan));
      expectNoLeak(output, ["cafe", "café"]);
      expect(session.unmask(output).text).toBe(value);
      const json = await session.maskJson({ other: value }, realScan);
      expect(json.ok).toBe(true);
      if (!json.ok) continue;
      expectNoLeak(json.value, ["cafe", "café"]);
      expect(session.unmaskJson(json.value).value).toEqual({ other: value });
    }
    const restored = createMaskSession({ restore: session.serialize() });
    expectNoLeak(masked(await restored.mask("cafe\u0301", realScan)), ["cafe", "café"]);
  });

  it.each([
    ["SECRET", "AbCdEf12!", "abcdef12!", "password: "],
    ["EMAIL", "Synthetic@EXAMPLE.COM", "synthetic@example.com", ""],
    ["URL", "https://example.test/Case", "https://example.test/case", ""],
  ])("keeps case-different %s entries exact on subsequent bare matches", async (category, left, right, prefix) => {
    const session = createMaskSession();
    const first = masked(await session.mask(prefix + left, realScan)).slice(prefix.length);
    const second = masked(await session.mask(prefix + right, realScan)).slice(prefix.length);
    expectNoLeak([first, second], [left, right]);
    expect(first).toMatch(new RegExp(`^\\{\\{${category}_`));
    expect(second).not.toBe(first);
    // Empty scans isolate the known-value pass; realScan also exercises merging.
    for (const scan of [emptyScan, realScan]) {
      for (const [value, token] of [[left, first], [right, second]]) {
        const output = masked(await session.mask(value, scan));
        expectNoLeak(output, [left, right]);
        expect(output).toBe(token);
        expect(session.unmask(output).text).toBe(value);
      }
    }
    const restored = createMaskSession({ restore: session.serialize() });
    const output = masked(await restored.mask(right, emptyScan));
    expectNoLeak(output, [left, right]);
    expect(restored.unmask(output).text).toBe(right);
  });

  it.each([
    ["mrn", "A1234567"], ["password", "hunter2xyz9"], ["dob", "01/02/1980"],
  ])("keeps trailing %s context and hides the long JSON key", async (keyword, value) => {
    for (const length of [201, 5_000]) {
      const label = `${"x".repeat(length - keyword.length - 1)} ${keyword}`;
      const session = createMaskSession();
      const input = { [label]: value };
      const result = await session.maskJson(input, realScan);
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expectNoLeak(result.value, [value]);
      expectNoLeak(Object.keys(result.value as object), [label]);
      expect(Object.values(result.value as object)[0]).toMatch(/^\{\{[A-Z_]+_[a-z2-9]{5}\}\}$/);
      expect(session.unmaskJson(result.value).value).toEqual(input);
    }
  });

  it.each([
    ["mrn", "A1234567"], ["password", "hunter2xyz9"], ["dob", "01/02/1980"],
  ])("detects values under whitespace-padded leading %s labels", async (keyword, value) => {
    for (const length of [201, 5_000]) {
      const label = keyword + " ".repeat(length - keyword.length);
      if (length === 201) {
        expect(detectSensitive(`${label}: ${value}`).some(span =>
          `${label}: ${value}`.slice(span.start, span.end) === value)).toBe(true);
      }
      const session = createMaskSession();
      const input = { [label]: value };
      const result = await session.maskJson(input, realScan);
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expectNoLeak(result.value, [value]);
      expectNoLeak(Object.keys(result.value as object), [label]);
      expect(Object.values(result.value as object)[0]).toMatch(/^\{\{[A-Z_]+_[a-z2-9]{5}\}\}$/);
      expect(session.unmaskJson(result.value).value).toEqual(input);
    }
  });

  it("keeps bounded label gaps detectable after truncating non-whitespace padding", async () => {
    const label = "mrn" + "=".repeat(198);
    const value = "A1234567";
    const full = `${label}: ${value}`;
    expect(detectSensitive(full).some(span => full.slice(span.start, span.end) === value)).toBe(true);
    const session = createMaskSession();
    const input = { [label]: value };
    const result = await session.maskJson(input, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectNoLeak(result.value, [value]);
    expect(session.unmaskJson(result.value).value).toEqual(input);
  });

  it("documents the omitted-middle limitation of bounded JSON labels", async () => {
    // Only the first 80 and last 115 characters survive in the value's label.
    // A keyword exclusively in the omitted middle may leave the value unmasked.
    const label = `${"x".repeat(2_500)} mrn ${"x".repeat(2_500)}`;
    const input = { [label]: "A1234567" };
    const session = createMaskSession();
    const result = await session.maskJson(input, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Object.values(result.value as object)).toEqual([input[label]]);
    expectNoLeak(Object.keys(result.value as object), [label]);
    expect(session.unmaskJson(result.value).value).toEqual(input);
  });

  it("learns sensitive text from the omitted middle of a long key before hiding that key", async () => {
    const value = "A1234567";
    const label = `${"x".repeat(250)} mrn: ${value} ${"x".repeat(250)}`;
    const input = { other: value, [label]: "ordinary" };
    const session = createMaskSession();
    const result = await session.maskJson(input, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectNoLeak(result.value, [value]);
    expectNoLeak(Object.keys(result.value as object), [label]);
    expect(session.unmaskJson(result.value).value).toEqual(input);
  });

  it.each([Number("4111111111111111110"), 1e21, 123456789012345680000, Number("-9007199254740993"), 1e-7])(
    "masks an unsafe or exponential number whole as CUSTOM (%s)", async value => {
      const session = createMaskSession();
      const result = await session.maskJson({ card: value, decimal: 12.5, safe: 7 }, realScan);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const out = result.value as { card: unknown; decimal: number; safe: number };
      expectNoLeak(out, [String(value)]);
      expect(out.card).toMatch(/^\{\{CUSTOM_[a-z2-9]{5}\}\}$/);
      expect(out.decimal).toBe(12.5);
      expect(out.safe).toBe(7);
      // a number masked whole fills back as that number.
      expect(session.unmaskJson(out).value).toEqual({ card: value, decimal: 12.5, safe: 7 });
    });
});

describe("mask session: random, category-scoped, one-turn mapping", () => {
  it("shares canonical SSNs and returns the first spelling, keeping IBAN letters", async () => {
    const session = createMaskSession();
    const first = masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])));
    const alternate = "987 65 4320";
    expect(masked(await session.mask(alternate, fakeScan([[alternate, "SSN"]])))).toBe(first);
    expect(session.unmask(first)).toEqual({ text: ssn, unknown: [] });
    expect(masked(await session.mask(alternate, emptyScan))).toBe(first);
    const ibans = ["GB82 WEST 1234 5698 7654 32", "GB82 TEST 1234 5698 7654 32"];
    const left = masked(await session.mask(ibans[0], fakeScan([[ibans[0], "BANK_ACCOUNT"]])));
    const right = masked(await session.mask(ibans[1], fakeScan([[ibans[1], "BANK_ACCOUNT"]])));
    expect(left).not.toBe(right);
    // The SSN, the two IBANs, and the IBANs' shared trailing digit run.
    expect(session.size).toBe(4);
  });

  it("uses independently random placeholders in 20 sessions", async () => {
    const placeholders: string[] = [];
    for (let i = 0; i < 20; i++) placeholders.push(masked(await createMaskSession().mask(ssn, fakeScan([[ssn, "SSN"]]))));
    expect(new Set(placeholders).size).toBe(20);
  });

  it("draws every character independently with a value-independent bound; no hash, counter or length encoding", async () => {
    const random = vi.fn(seeded());
    const session = createMaskSession({ random });
    const tags: string[] = [];
    for (let i = 0; i < 50; i++) {
      const value = `synthetic-${String(i).padStart(4, "0")}@example.com`;
      const randomTag = tag(masked(await session.mask(value, fakeScan([[value, "EMAIL"]]))));
      tags.push(randomTag);
      const encodings: string[] = [String(i).padStart(5, "0"), i.toString(31).padStart(5, "a"),
        String(value.length).padStart(5, "0"), value.length.toString(31).padStart(5, "a"), base32(Buffer.from(value))];
      for (const algorithm of ["sha256", "sha1", "md5"]) {
        const digest = createHash(algorithm).update(value).digest();
        encodings.push(digest.toString("hex"), base32(digest));
      }
      for (const encoding of encodings) {
        for (let j = 0; j <= encoding.length - 5; j++) expect(randomTag).not.toBe(encoding.slice(j, j + 5));
      }
    }
    expect(random).toHaveBeenCalledTimes(250);
    expect(random.mock.calls.every(([max]) => max === 31)).toBe(true);
    expect(tags).not.toEqual([...tags].sort());
    expect(tags).not.toEqual([...tags].sort().reverse());
  });

  it("scans the shielded text before any swap, then merges known forms", async () => {
    const session = createMaskSession();
    const nameToken = masked(await session.mask(name, fakeScan([[name, "PERSON_NAME", "low"]])));
    const ssnToken = masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])));
    const scan = vi.fn(emptyScan);
    const input = `margaret / ${name} / X${name}Y / MARGARETWHITFIELD / 987654320`;
    // The scan sees the ORIGINAL text (that is the fix for defect 3: a swap
    // first destroyed the detector's context). "MARGARETWHITFIELD" is NOT a
    // known-match spelling of the name — PERSON_NAME folds case and spacing,
    // not separators — and the bare digits stay the SSN entry's canonical key.
    const expected = `margaret / ${nameToken} / X${nameToken}Y / MARGARETWHITFIELD / ${ssnToken}`;
    expect(masked(await session.mask(input, scan))).toBe(expected);
    expect(scan).toHaveBeenCalledExactlyOnceWith(input);
    expect(masked(await session.mask("Margaret", emptyScan))).toBe("Margaret");
  });

  it("chooses the longest literal at a position without rescanning replacements", async () => {
    const session = createMaskSession();
    const long = masked(await session.mask("SYNTHETIC-ALPHABET", fakeScan([["SYNTHETIC-ALPHABET", "CUSTOM"]])));
    const short = masked(await session.mask("SYNTHETIC", fakeScan([["SYNTHETIC", "CUSTOM"]])));
    expect(masked(await session.mask("SYNTHETIC-ALPHABET/SYNTHETIC", emptyScan))).toBe(`${long}/${short}`);
  });

  it("gives identical values in different categories independent mappings", async () => {
    const session = createMaskSession();
    const first = masked(await session.mask("INVENTED-7", fakeScan([["INVENTED-7", "GOV_ID"]])));
    // The detector's category still wins when a known match has identical offsets.
    const second = masked(await session.mask("INVENTED-7", fakeScan([["INVENTED-7", "POLICY_ID"]])));
    expect(first).toMatch(/^\{\{GOV_ID_/);
    expect(second).toMatch(/^\{\{POLICY_ID_/);
    expect(session.size).toBe(2);
  });

  it("preserves letters during canonicalization, including Unicode upper-case expansion", async () => {
    const session = createMaskSession();
    const value = "ß".repeat(2_000);
    // GOV_ID canonicalizes by whitespace-stripping + upper-case, where "ß"
    // expands to "SS": the folded spelling reaches the same entry. (CUSTOM is
    // exact per the per-category canonical rules, so it no longer merges.)
    const token = masked(await session.mask(value, fakeScan([[value, "GOV_ID"]])));
    expect(masked(await session.mask("SS".repeat(2_000), emptyScan))).toBe(token);
    expect(createMaskSession({ restore: session.serialize() }).unmask(token).text).toBe(value);
  });
});

describe("mask session: overlapping known values", () => {
  it("reuses a covering known placeholder across normalized spellings with contained matches", async () => {
    const session = createMaskSession();
    await session.mask("beta", fakeScan([["beta", "PERSON_NAME"]]));
    const long = "alpha beta";
    const token = masked(await session.mask(long, fakeScan([[long, "PERSON_NAME"]])));
    expect(masked(await session.mask("ALPHA BETA", emptyScan))).toBe(token);
    expectNoLeak(token, [long, "beta"]);
    expect(session.size).toBe(2);
    expect(session.unmask(token).text).toBe(long);
  });

  it("masks the union of overlapping known values and restores it exactly", async () => {
    const session = createMaskSession({ random: seeded(0x33) });
    const left = masked(await session.mask(name, fakeScan([[name, "PERSON_NAME", "low"]])));
    await session.mask("Whitfield Jones", fakeScan([["Whitfield Jones", "PERSON_NAME", "low"]]));
    // "Margaret Whitfield" ends inside "Whitfield Jones": the greedy skip alone
    // would leak the tail " Jones" to the model.
    const input = `Dear ${name} Jones,`;
    const output = masked(await session.mask(input, emptyScan));
    expectNoLeak(output, [name, "Whitfield Jones", "Jones"]);
    expect(output).toMatch(/^Dear \{\{PERSON_NAME_[a-z2-9]{5}\}\},$/);
    expect(output).not.toBe(`Dear ${left},`);
    expect(session.size).toBe(3);
    expect(session.unmask(output)).toEqual({ text: input, unknown: [] });
    expect(masked(await session.mask(input, emptyScan))).toBe(output);
  });

  it("masks a chain of three overlapping known values as one placeholder", async () => {
    const session = createMaskSession({ random: seeded(0x44) });
    for (const value of ["abcd", "cdef", "defg"]) await session.mask(value, fakeScan([[value, "PERSON_NAME"]]));
    const input = "x abcdefg y";
    const output = masked(await session.mask(input, emptyScan));
    expectNoLeak(output, ["abcd", "cdef", "defg"]);
    expect(output).toMatch(/^x \{\{PERSON_NAME_[a-z2-9]{5}\}\} y$/);
    expect(session.unmask(output)).toEqual({ text: input, unknown: [] });
  });

  it("masks a self-overlapping value without leaking a tail", async () => {
    const session = createMaskSession({ random: seeded(0x55) });
    const token = masked(await session.mask("aaa", fakeScan([["aaa", "CUSTOM"]])));
    for (const text of ["aaaa", "aaaaa"]) {
      const output = masked(await session.mask(`[${text}]`, emptyScan));
      expectNoLeak(output, [text]);
      // The overlap chain covers the whole run: one placeholder, no trailing "a"
      // in the clear. The union's canonical ("AAAA"/"AAAAA") is fresh, so it
      // restores exactly rather than falling back to the first spelling.
      expect(output).toMatch(/^\[\{\{CUSTOM_[a-z2-9]{5}\}\}\]$/);
      expect(output).not.toBe(`[${token}]`);
      expect(session.unmask(output)).toEqual({ text: `[${text}]`, unknown: [] });
    }
  });

  it("never extends a union across a protected token", async () => {
    const session = createMaskSession({ random: seeded(0x66) });
    await session.mask("pre", fakeScan([["pre", "PERSON_NAME"]]));
    await session.mask("rest", fakeScan([["rest", "PERSON_NAME"]]));
    const input = "prest{{SSN_abcde}}tail";
    const output = masked(await session.mask(input, emptyScan));
    // "pre" and "rest" overlap into "prest", which stops at the shielded token.
    expect(output).toMatch(/^\{\{PERSON_NAME_[a-z2-9]{5}\}\}\{\{CUSTOM_[a-z2-9]{5}\}\}tail$/);
    expect(session.unmask(output)).toEqual({ text: input, unknown: [] });
  });

  it("refuses the whole mask when a union would exceed the value cap", async () => {
    const session = createMaskSession({ random: seeded(0x11) });
    const left = "ab".repeat(1_000);
    const right = "ba".repeat(1_000);
    await session.mask(left, fakeScan([[left, "CUSTOM"]]));
    await session.mask(right, fakeScan([[right, "CUSTOM"]]));
    // "ab"*1001 holds left at [0,2000) and right at [1,2001): a 2,001-char union.
    expect(await session.mask("ab".repeat(1_001), emptyScan)).toEqual({ ok: false, reason: "invalid_input" });
    expect(session.size).toBe(2);
  });

  it("refuses the whole mask when a union would cross the stored-form budget", async () => {
    const session = createMaskSession({ random: seeded(0x22) });
    const whole: ScanFn = async text => ({ ok: true, spans: [
      { start: 0, end: text.length, category: "CUSTOM", confidence: "high", rule: "synthetic" }] });
    // 248 fillers + the two overlap values = exactly 500,000 counted characters;
    // the union would need 2,002 more.
    const fillers = Array.from({ length: 248 }, (_, i) => `${String(i).padStart(4, "0")}f`.padEnd(1_000, "f"));
    for (const filler of fillers) await session.mask(filler, whole);
    const left = "ab".repeat(500);
    const right = "ba".repeat(500);
    await session.mask(left, whole);
    await session.mask(right, whole);
    expect(await session.mask("ab".repeat(500) + "a", emptyScan)).toEqual({ ok: false, reason: "session_full" });
  });
});

describe("mask session: pasted, damaged and escaped placeholders", () => {
  it("shields all pasted token forms as separate opaque CUSTOM values", async () => {
    const session = createMaskSession();
    const input = "{{SSN_abcde}} and {SSN_abcde} and [SSN_abcde]";
    const output = masked(await session.mask(input, emptyScan));
    expect(output).toMatch(/^\{\{CUSTOM_[a-z2-9]{5}\}\} and \{\{CUSTOM_[a-z2-9]{5}\}\} and \{\{CUSTOM_[a-z2-9]{5}\}\}$/);
    expect(session.size).toBe(3);
    expect(session.unmask(output)).toEqual({ text: input, unknown: [] });
    expect(session.unmask("{{SSN_abcde}}").text).toBe("{{SSN_abcde}}");
    expect(session.findUnknownPlaceholders("{{SSN_abcde}}")).toHaveLength(1);
  });

  it("preserves literal case, spacing, mail merge and escaped spellings exactly", async () => {
    const session = createMaskSession();
    // "{{first_name}}" is the mail-merge shape: placeholder-shaped (name_tag), so
    // it is shielded. A field with no tag part ("{{recipient}}") is ordinary text.
    const input = [...forms("SSN", "abcde"), "{{first_name}}", "{{ SSN_abcde }}", "{{ssn_abcde}}"].join(" / ");
    const output = masked(await session.mask(input, emptyScan));
    expect(session.unmask(output)).toEqual({ text: input, unknown: [] });
    expect(createMaskSession({ restore: session.serialize() }).unmask(output).text).toBe(input);
  });

  it("never treats a pasted token of this session as permission to fill its real value", async () => {
    const session = createMaskSession();
    const original = masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])));
    const wrapped = masked(await session.mask(original, emptyScan));
    expect(wrapped).toMatch(/^\{\{CUSTOM_/);
    expect(session.unmask(wrapped)).toEqual({ text: original, unknown: [] });
  });

  it("fills all permitted near misses only with an exact category AND tag", async () => {
    const session = createMaskSession();
    const token = masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])));
    for (const candidate of forms("SSN", tag(token))) {
      expect(session.unmask(candidate)).toEqual({ text: ssn, unknown: [] });
      expect(session.findUnknownPlaceholders(candidate)).toEqual([]);
    }
    for (const candidate of [...forms("SSN", "zzzzz" === tag(token) ? "yyyyy" : "zzzzz"),
      ...forms("EMAIL", tag(token)), ...forms("UNKNOWN_CATEGORY", tag(token)), ...forms("SSN", "0o1li")]) {
      expect(session.unmask(candidate)).toEqual({ text: candidate, unknown: [{
        category: candidate.toUpperCase().includes("UNKNOWN") ? "UNKNOWN_CATEGORY" : candidate.toUpperCase().includes("EMAIL") ? "EMAIL" : "SSN",
        index: 0, length: candidate.length,
      }] });
    }
  });

  it("fills a near miss whose tag differs only in case, with or without spaces", async () => {
    const session = createMaskSession();
    const token = masked(await session.mask(name, fakeScan([[name, "PERSON_NAME", "low"]])));
    const valueTag = tag(token);
    const mixedCase = valueTag.split("").map((ch, i) => (i % 2 ? ch.toUpperCase() : ch)).join("");
    const wrongTag = "zzzzz" === valueTag ? "yyyyy" : "zzzzz";
    for (const candidate of [`{{PERSON_NAME_${valueTag.toUpperCase()}}}`, `{{person_name_${mixedCase}}}`,
      `{ PERSON_NAME _ ${valueTag.toUpperCase()} }`, `[PERSON_NAME_${mixedCase}]`]) {
      expect(session.unmask(candidate)).toEqual({ text: name, unknown: [] });
      expect(session.findUnknownPlaceholders(candidate)).toEqual([]);
    }
    // Case does not loosen the rule itself: the category must still match and the
    // lower-cased tag must still be THIS session's tag.
    for (const candidate of [`{{EMAIL_${valueTag.toUpperCase()}}}`, `{{PERSON_NAME_${wrongTag.toUpperCase()}}}`]) {
      expect(session.unmask(candidate)).toEqual({ text: candidate, unknown: [{
        category: candidate.includes("EMAIL") ? "EMAIL" : "PERSON_NAME", index: 0, length: candidate.length,
      }] });
    }
  });

  it("reports original input offsets and lengths, with no tag or value fields", () => {
    const session = createMaskSession();
    const escaped = "%7B%7BUNKNOWN_CATEGORY_abcde%7D%7D";
    const plain = "{SSN_abcde}";
    const input = `prefix ${escaped} ${plain}`;
    const expected = [
      { category: "UNKNOWN_CATEGORY", index: 7, length: escaped.length },
      { category: "SSN", index: 8 + escaped.length, length: plain.length },
    ];
    expect(session.findUnknownPlaceholders(input)).toEqual(expected);
    expect(findUnknownPlaceholders(input, session)).toEqual(expected);
    expect(findUnknownPlaceholders(session, input)).toEqual(expected);
    expect(session.unmask(input)).toEqual({ text: input, unknown: expected });
    expect(() => session.findUnknownPlaceholders(null as unknown as string)).not.toThrow();
    expect(session.findUnknownPlaceholders(null as unknown as string)).toHaveLength(1);
  });
});

describe("mask session: only placeholder-shaped runs are tokens", () => {
  it("leaves ordinary bracketed text alone: not shielded, not unknown, never a scan blocker", async () => {
    const session = createMaskSession();
    const ordinary = ["[1]", '{"a":1}', "[Draft] subject", "{x}", "a [b] c {d} e",
      'tool args: [1] and {"a":1}', "array[]", "{{}}", "{}", "[]", "{_}", "{{SSN_}}", "{{_abcde}}",
      "{{recipient}}"];
    for (const text of ordinary) {
      expect(masked(await session.mask(text, emptyScan))).toBe(text);
      expect(session.findUnknownPlaceholders(text)).toEqual([]);
      expect(session.unmask(text)).toEqual({ text, unknown: [] });
    }
    expect(session.size).toBe(0);
  });

  it("masks a detected value inside a bracket run and keeps the brackets and JSON visible", async () => {
    const bracketed = `[${name}]`;
    const bracketSession = createMaskSession();
    const bracketOut = masked(await bracketSession.mask(bracketed, fakeScan([[name, "PERSON_NAME", "low"]])));
    expect(bracketOut).toMatch(/^\[\{\{PERSON_NAME_[a-z2-9]{5}\}\}\]$/);
    expect(bracketSession.unmask(bracketOut)).toEqual({ text: bracketed, unknown: [] });

    const json = `{"name":"${name}","id":5}`;
    const jsonSession = createMaskSession();
    const jsonOut = masked(await jsonSession.mask(json, fakeScan([[name, "PERSON_NAME", "low"]])));
    expect(jsonOut).toMatch(/^\{"name":"\{\{PERSON_NAME_[a-z2-9]{5}\}\}","id":5\}$/);
    expect(jsonSession.unmask(jsonOut)).toEqual({ text: json, unknown: [] });
  });

  it("still shields every placeholder-shaped spelling, mail merge included, as CUSTOM", async () => {
    const session = createMaskSession();
    const spellings = ["{{SSN_abcde}}", "{SSN_abcde}", "[SSN_abcde]", "{{ ssn_abcde }}",
      "%7B%7BSSN_abcde%7D%7D", "&#123;&#123;SSN_abcde&#125;&#125;", "&#x7B;&#x7B;SSN_abcde&#x7D;&#x7D;",
      "{{first_name}}"];
    const outputs: string[] = [];
    for (const spelling of spellings) {
      const output = masked(await session.mask(spelling, emptyScan));
      expect(output).toMatch(/^\{\{CUSTOM_[a-z2-9]{5}\}\}$/);
      outputs.push(output);
    }
    const restored = createMaskSession({ restore: session.serialize() });
    spellings.forEach((spelling, i) => {
      expect(session.unmask(outputs[i]!)).toEqual({ text: spelling, unknown: [] });
      expect(restored.unmask(outputs[i]!).text).toBe(spelling);
    });
  });
});

describe("mask session: fail closed", () => {
  it("returns only a fixed failure for a refusal, throw, rejection or malformed scan", async () => {
    const session = createMaskSession();
    const scans = [failedScan, async () => { throw new Error("synthetic private detail"); },
      async () => null, async () => ({ ok: true }), async () => ({ ok: true, spans: [null] })];
    for (const scan of scans) expect(await session.mask(ssn, scan as ScanFn)).toEqual({ ok: false, reason: "scan_failed" });
    const token = masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])));
    expect(await session.mask(ssn, failedScan)).toEqual({ ok: false, reason: "scan_failed" });
    expect(session.unmask(token).text).toBe(ssn);
  });

  it("validates every span before accepting any replacements", async () => {
    const span: MaskSpan = { start: 0, end: 3, category: "SSN", confidence: "high", rule: "synthetic" };
    const invalid = [
      [{ ...span, start: 4, end: 2 }], [{ ...span, start: -1 }], [{ ...span, end: 100 }],
      [{ ...span, start: 0.5 }], [{ ...span, end: NaN }], [{ ...span, end: 0 }],
      [{ ...span, category: "UNKNOWN" }], [span, { ...span, start: 2, end: 5 }],
      [{ ...span, confidence: "maybe" }], [{ ...span, rule: 7 }],
    ];
    for (const spans of invalid) {
      const session = createMaskSession();
      expect(await session.mask(ssn, (async () => ({ ok: true, spans })) as ScanFn)).toEqual({ ok: false, reason: "scan_failed" });
      expect(session.size).toBe(0);
    }
  });

  it("refuses spans overlapping a protected placeholder, even by one character", async () => {
    const session = createMaskSession();
    // The pasted placeholder-shaped token is shielded into "{{CUSTOM_xxxxx}}"
    // BEFORE the scan, so a span touching it is refused. (The old repro relied
    // on a pre-scan swap of a known value; scanning now happens on the shielded
    // original, so the overlap must come from an actual protected token.)
    const input = "{{SSN_abcde}} tail";
    expect(await session.mask(input, async text => ({ ok: true, spans: [
      { start: 1, end: text.length, category: "CUSTOM", confidence: "low", rule: "synthetic" },
    ] }))).toEqual({ ok: false, reason: "scan_failed" });
    expect(session.size).toBe(0);
  });

  it("accepts adjacent/unsorted spans and masks both confidence levels", async () => {
    const session = createMaskSession({ random: seeded(7) });
    const output = masked(await session.mask("abcdef", async () => ({ ok: true, spans: [
      { start: 3, end: 6, category: "CUSTOM", confidence: "low", rule: "synthetic" },
      { start: 0, end: 3, category: "CUSTOM", confidence: "high", rule: "synthetic" },
    ] })));
    expectNoLeak(output, ["abc", "def"]);
    expect(session.unmask(output).text).toBe("abcdef");
    expect(session.size).toBe(2);
  });

  it("validates the exact snapshot of a span, even if a callback returns changing accessors", async () => {
    let reads = 0;
    const span = { get start() { return reads++ === 0 ? 0 : 100; }, end: 3,
      category: "CUSTOM" as const, confidence: "high" as const, rule: "synthetic" };
    const session = createMaskSession();
    const output = masked(await session.mask("abc", async () => ({ ok: true, spans: [span] })));
    expect(session.unmask(output).text).toBe("abc");
    expect(reads).toBe(1);
  });

  it("refuses excessive text, invalid types and values longer than 2,000 without returning text", async () => {
    const session = createMaskSession();
    const scan = vi.fn(emptyScan);
    expect(await session.mask("a".repeat(MASK_MAX_SCAN_CHARS + 1), scan)).toEqual({ ok: false, reason: "too_large" });
    for (const value of [null, undefined, 4, {}, []]) {
      expect(await session.mask(value as string, scan)).toEqual({ ok: false, reason: "invalid_input" });
    }
    expect(scan).not.toHaveBeenCalled();
    const value = "z".repeat(2_001);
    expect(await session.mask(value, fakeScan([[value, "SECRET"]]))).toEqual({ ok: false, reason: "invalid_input" });
    // Placeholder-shaped and over the value cap: the pasted-token shield itself refuses.
    expect(await session.mask(`{{SSN_${value}}}`, emptyScan)).toEqual({ ok: false, reason: "invalid_input" });
  });

  it("allows 5,000 distinct entries, then refuses the 5,001st while retaining known values", async () => {
    const session = createMaskSession({ random: seeded(), workBudgetMs: 20_000 });
    const values = Array.from({ length: 5_000 }, (_, i) => `synthetic${String(i).padStart(5, "0")}@example.com`);
    const text = values.join("\n");
    const spans = values.map((value, i) => ({ start: i * (value.length + 1), end: i * (value.length + 1) + value.length,
      category: "EMAIL" as const, confidence: "high" as const, rule: "synthetic" }));
    const output = masked(await session.mask(text, async () => ({ ok: true, spans })));
    expect(session.size).toBe(5_000);
    expect(session.unmask(output).text).toBe(text);
    expect(await session.mask(email, fakeScan([[email, "EMAIL"]]))).toEqual({ ok: false, reason: "session_full" });
    expect(masked(await session.mask(values[0], emptyScan))).toBe(output.split("\n")[0]);
  });

  it("refuses the entry that would push stored form characters past 500,000", async () => {
    const session = createMaskSession({ random: seeded() });
    const whole: ScanFn = async text => ({ ok: true, spans: [
      { start: 0, end: text.length, category: "CUSTOM", confidence: "high", rule: "synthetic" }] });
    // The budget counts each entry's form AND canonical key, so one value costs
    // 2,000 characters: 250 entries = exactly 500,000, the 251st would cross it.
    const values = Array.from({ length: 251 }, (_, i) => `${String(i).padStart(4, "0")}v`.padEnd(1_000, "v"));
    const outputs: string[] = [];
    for (let i = 0; i < 250; i++) outputs.push(masked(await session.mask(values[i]!, whole)));
    expect(session.size).toBe(250);
    expect(await session.mask(values[250]!, whole)).toEqual({ ok: false, reason: "session_full" });
    expect(masked(await session.mask(values[0]!, emptyScan))).toBe(outputs[0]);
  });

  it("refuses fill paths over the scan cap instead of scanning them", () => {
    const session = createMaskSession();
    const giant = "x".repeat(MASK_MAX_SCAN_CHARS + 1);
    expect(() => session.unmask(giant)).toThrowError("mask_session_invalid_input");
    expect(() => session.unmaskJson({ a: giant })).toThrowError("mask_session_invalid_input");
    expect(() => session.unmaskJson([giant])).toThrowError("mask_session_invalid_input");
    expect(session.findUnknownPlaceholders(giant)).toEqual([{ category: "", index: 0, length: giant.length }]);
    expect(findUnknownPlaceholders(giant, session)).toEqual([{ category: "", index: 0, length: giant.length }]);
    // Exactly at the cap the fill paths still work.
    const atCap = "x".repeat(MASK_MAX_SCAN_CHARS);
    expect(session.unmask(atCap)).toEqual({ text: atCap, unknown: [] });
    expect(session.findUnknownPlaceholders(atCap)).toEqual([]);
  });

  it("refuses when replacing known values grows the output past the scan cap", async () => {
    const session = createMaskSession({ random: seeded(0x77), workBudgetMs: 20_000 });
    await session.mask("a", fakeScan([["a", "SECRET"]]));
    const scan = vi.fn(emptyScan);
    // The scan sees the input. The interval cap now refuses this case before
    // replacement objects or the oversized output can be built.
    expect(await session.mask("a".repeat(MASK_MAX_SCAN_CHARS), scan)).toEqual({ ok: false, reason: "too_large" });
    expect(scan).toHaveBeenCalledExactlyOnceWith("a".repeat(MASK_MAX_SCAN_CHARS));
  });

  it("rolls back every session mutation of a failed call, byte for byte", async () => {
    // Design §7 replaces the old "pasted literals stay interned by a failed
    // call" behaviour: a failed call leaves the session EXACTLY as it was —
    // entries, forms, byKey/byTag, the form-character counter and the automaton
    // levels — so serialize() is byte-identical and a rolled-back form never
    // produces a match afterwards.
    type Session = ReturnType<typeof createMaskSession>;
    const pasted = "{{SSN_abcde}} and {{EMAIL_zzzzz}}";
    // Each case builds its own session (some need a special clock), performs
    // any successful setup, snapshots serialize(), runs the failing call and
    // returns the snapshot: the session afterwards must be byte-identical to
    // its own state before the failure.
    const cases: [string, () => Session, (session: Session) => Promise<string>][] = [
      ["scan_failed", () => createMaskSession({ random: seeded(0x88), workBudgetMs: 5_000 }), async session => {
        const before = session.serialize();
        expect(await session.mask(pasted, failedScan)).toEqual({ ok: false, reason: "scan_failed" });
        return before;
      }],
      ["throwing scan", () => createMaskSession({ random: seeded(0x88), workBudgetMs: 5_000 }), async session => {
        const before = session.serialize();
        expect(await session.mask(pasted, async () => { throw new Error("synthetic detail"); }))
          .toEqual({ ok: false, reason: "scan_failed" });
        return before;
      }],
      ["too_large (input)", () => createMaskSession({ random: seeded(0x88), workBudgetMs: 5_000 }), async session => {
        const before = session.serialize();
        expect(await session.mask("x".repeat(MASK_MAX_SCAN_CHARS + 1), emptyScan)).toEqual({ ok: false, reason: "too_large" });
        return before;
      }],
      ["too_large (output)", () => createMaskSession({ random: seeded(0x88), workBudgetMs: 20_000 }), async session => {
        await session.mask("b", fakeScan([["b", "SECRET"]]));
        const before = session.serialize();
        expect(await session.mask("b".repeat(MASK_MAX_SCAN_CHARS), emptyScan)).toEqual({ ok: false, reason: "too_large" });
        return before;
      }],
      ["invalid_input (value cap)", () => createMaskSession({ random: seeded(0x88), workBudgetMs: 5_000 }), async session => {
        const before = session.serialize();
        const tooLong = "c".repeat(2_001);
        expect(await session.mask(`x${tooLong}`, fakeScan([[tooLong, "SECRET"]]))).toEqual({ ok: false, reason: "invalid_input" });
        return before;
      }],
      ["scan_failed (bad span)", () => createMaskSession({ random: seeded(0x88), workBudgetMs: 5_000 }), async session => {
        const before = session.serialize();
        expect(await session.mask(pasted, async () => ({ ok: true, spans: [
          { start: 0, end: 10 ** 9, category: "SSN", confidence: "high", rule: "synthetic" }] })))
          .toEqual({ ok: false, reason: "scan_failed" });
        return before;
      }],
      ["json scan_failed", () => createMaskSession({ random: seeded(0x88), workBudgetMs: 5_000 }), async session => {
        const before = session.serialize();
        expect(await session.maskJson({ a: pasted, b: [ssn] }, failedScan)).toEqual({ ok: false, reason: "scan_failed" });
        return before;
      }],
      ["json throwing scan", () => createMaskSession(), async session => {
        const before = session.serialize();
        expect(await session.maskJson({ a: pasted }, async () => { throw new Error("synthetic detail"); }))
          .toEqual({ ok: false, reason: "scan_failed" });
        return before;
      }],
      ["invalid JSON", () => createMaskSession(), async session => {
        const before = session.serialize();
        expect(await session.maskJson({ a: undefined }, emptyScan)).toEqual({ ok: false, reason: "invalid_input" });
        return before;
      }],
      ["json key collision", () => createMaskSession(), async session => {
        const before = session.serialize();
        expect(await session.maskJson({ [name]: 1, [name.toLowerCase()]: 2 }, fakeScan([
          [name, "PERSON_NAME"], [name.toLowerCase(), "PERSON_NAME"],
        ]))).toEqual({ ok: false, reason: "invalid_input" });
        return before;
      }],
      ["too_slow", () => {
        let clock = 0;
        return createMaskSession({ random: seeded(0x88), now: () => (clock += 10_000) });
      }, async session => {
        const before = session.serialize();
        expect(await session.mask(pasted, emptyScan)).toEqual({ ok: false, reason: "too_slow" });
        return before;
      }],
    ];
    for (const [, make, drive] of cases) {
      const session = make();
      const before = await drive(session);
      expect(session.size).toBe(JSON.parse(before).entries.length);
      expect(session.serialize()).toBe(before);
    }
    {
      const session = createMaskSession({ random: seeded(0x88), workBudgetMs: 5_000 });
      const before = session.serialize();
      expect(await session.mask(pasted, failedScan)).toEqual({ ok: false, reason: "scan_failed" });
      expect(session.serialize()).toBe(before);
      const output = masked(await session.mask(pasted, emptyScan));
      expect(session.unmask(output)).toEqual({ text: pasted, unknown: [] });
    }
    // The first leaf reaches the form ceiling; the second refuses. The first
    // leaf's entry and index must roll back along with the refused call.
    const whole: ScanFn = async text => ({ ok: true, spans: [
      { start: 0, end: text.length, category: "CUSTOM", confidence: "high", rule: "synthetic" }] });
    const values = Array.from({ length: 251 }, (_, i) => `${String(i).padStart(4, "0")}v`.padEnd(1_000, "v"));
    const full = createMaskSession({ random: seeded(0x88), workBudgetMs: 5_000 });
    for (let i = 0; i < 249; i++) await full.mask(values[i]!, whole);
    const before = full.serialize();
    expect(await full.maskJson([values[249]!, values[250]!], fakeScan([
      [values[249]!, "CUSTOM"], [values[250]!, "CUSTOM"],
    ]))).toEqual({ ok: false, reason: "session_full" });
    expect(full.size).toBe(249);
    expect(full.serialize()).toBe(before);
    expect(masked(await full.mask(values[249]!, emptyScan))).toBe(values[249]);
  }, 30_000);

  it("rolls back added forms and new index levels after a later JSON leaf fails", async () => {
    for (const singleIndex of [false, true]) {
      const session = createMaskSession({ singleIndex });
      const token = masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])));
      const before = session.serialize();
      const alternate = "987/65/4320";
      const novel = "synthetic-new-value";
      const long = "z".repeat(2_001);
      expect(await session.maskJson([alternate, novel, long], fakeScan([
        [alternate, "SSN"], [novel, "SECRET"], [long, "SECRET"],
      ]))).toEqual({ ok: false, reason: "invalid_input" });
      expect(session.size).toBe(1);
      expect(session.serialize()).toBe(before);
      // The rolled-back alternate FORM is gone (serialize is unchanged); the
      // known SSN itself is still found separator-blind, under its own token.
      expect(masked(await session.mask(alternate + " / " + novel, emptyScan))).toBe(token + " / " + novel);
      expect(session.unmask(token)).toEqual({ text: ssn, unknown: [] });
      expect(session.serialize()).toBe(before);
    }
  });

  it("rolls back an entry when its automaton construction exceeds the work budget", async () => {
    let time = 0;
    let expire = true;
    const draw = seeded(0xcafe);
    const session = createMaskSession({ now: () => time, workBudgetMs: 500, random: max => {
      if (expire) time = 600;
      return draw(max);
    } });
    const before = session.serialize();
    const value = "synthetic-index-build";
    expect(await session.mask(value, fakeScan([[value, "SECRET"]]))).toEqual({ ok: false, reason: "too_slow" });
    expect(session.size).toBe(0);
    expect(session.serialize()).toBe(before);
    expire = false;
    expect(masked(await session.mask(value, emptyScan))).toBe(value);
    const token = masked(await session.mask(value, fakeScan([[value, "SECRET"]])));
    expect(session.unmask(token).text).toBe(value);
  });

  it("rejects overlapping calls while a scan is pending without disturbing its transaction", async () => {
    const session = createMaskSession();
    const scan: ScanFn = async () => {
      expect(await session.mask("synthetic", emptyScan)).toEqual({ ok: false, reason: "invalid_input" });
      expect(await session.maskJson(["synthetic"], emptyScan)).toEqual({ ok: false, reason: "invalid_input" });
      return { ok: false, reason: "too_slow" };
    };
    const before = session.serialize();
    expect(await session.mask("{{SSN_abcde}}", scan)).toEqual({ ok: false, reason: "scan_failed" });
    expect(session.serialize()).toBe(before);
    expect(session.size).toBe(0);
  });

  it("retries tag collisions at most 100 times and refuses invalid random draws", async () => {
    const random = vi.fn(() => 0);
    const session = createMaskSession({ random });
    await session.mask(ssn, fakeScan([[ssn, "SSN"]]));
    expect(await session.mask(email, fakeScan([[email, "EMAIL"]]))).toEqual({ ok: false, reason: "session_full" });
    expect(random).toHaveBeenCalledTimes(505);
    for (const draw of [-1, 31, 0.5, NaN, Infinity]) {
      expect(await createMaskSession({ random: () => draw }).mask(ssn, fakeScan([[ssn, "SSN"]])))
        .toEqual({ ok: false, reason: "session_full" });
    }
    expect(await createMaskSession({ random: () => { throw new Error("synthetic"); } }).mask(ssn, fakeScan([[ssn, "SSN"]])))
      .toEqual({ ok: false, reason: "session_full" });
  });
});

describe("mask session: JSON", () => {
  it("round trips strings AND keys in frozen nested objects and arrays", async () => {
    const session = createMaskSession();
    const input = { [name]: [{ [email]: ssn, flag: true, count: 7, empty: null }, "{{SSN_abcde}}"], untouched: false };
    freezeDeep(input);
    const scan = fakeScan([[name, "PERSON_NAME"], [email, "EMAIL"], [ssn, "SSN"]]);
    const result = await session.maskJson(input, scan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(JSON.stringify(result.value)).not.toContain(name);
    expect(JSON.stringify(result.value)).not.toContain(email);
    expect(JSON.stringify(result.value)).not.toContain(ssn);
    expect(session.unmaskJson(result.value)).toEqual({ value: input, unknown: [] });
    expect(input[name][0]).toEqual({ [email]: ssn, flag: true, count: 7, empty: null });
    for (const value of [7, false, null, [], {}]) {
      expect(await session.maskJson(value, emptyScan)).toEqual({ ok: true, value });
      expect(session.unmaskJson(value)).toEqual({ value, unknown: [] });
    }
  });

  it("propagates failures in keys and values without returning a partial object", async () => {
    const session = createMaskSession();
    expect(await session.maskJson({ [ssn]: "safe" }, failedScan)).toEqual({ ok: false, reason: "scan_failed" });
    expect(await session.maskJson([ssn], failedScan)).toEqual({ ok: false, reason: "scan_failed" });
    expect(await session.maskJson(["x".repeat(MASK_MAX_SCAN_CHARS + 1)], emptyScan)).toEqual({ ok: false, reason: "too_large" });
  });

  it("rejects invalid JSON, cycles, accessors, sparse arrays and class instances", async () => {
    class Synthetic { value = "fake"; }
    const cycle: { child?: unknown } = {};
    cycle.child = cycle;
    const getter = vi.fn(() => ssn);
    const accessor = Object.defineProperty({}, "value", { enumerable: true, get: getter });
    const invalid = [cycle, undefined, () => 1, Symbol("synthetic"), 1n, new Synthetic(), new Date(0),
      new Map(), new Set(), NaN, Infinity, { child: undefined }, [undefined], [() => 1], { child: 1n },
      accessor, { [Symbol("synthetic")]: "fake" }, new Array(2), Object.assign([], { extra: "fake" })];
    const scan = vi.fn(emptyScan);
    const session = createMaskSession();
    for (const value of invalid) {
      expect(await session.maskJson(value, scan)).toEqual({ ok: false, reason: "invalid_input" });
      expect(() => session.unmaskJson(value)).toThrowError("mask_session_invalid_input");
    }
    expect(scan).not.toHaveBeenCalled();
    expect(getter).not.toHaveBeenCalled();
  });

  it("enforces depth 64 and 100,000 nodes on both directions", async () => {
    // This test is about the depth and node LIMITS, not speed. Walking the
    // 99,999-node array takes about 120 ms on an idle PC, a quarter of the
    // default 500 ms work budget, and a loaded CI runner went over it
    // ("too_slow" at the atLimit check). 5 s is about 40x the idle time: room
    // for CI load, while a real blow-up (work growing with the square of the
    // node count) still runs far past it and fails here as too_slow. The
    // 500 ms budget itself is tested in "meters only its own work".
    const session = createMaskSession({ workBudgetMs: 5_000 });
    let nested: unknown = null;
    for (let i = 0; i < 64; i++) nested = [nested];
    expect(await session.maskJson(nested, emptyScan)).toEqual({ ok: true, value: nested });
    expect(await session.maskJson([nested], emptyScan)).toEqual({ ok: false, reason: "invalid_input" });
    expect(() => session.unmaskJson([nested])).toThrowError("mask_session_invalid_input");
    const atLimit = new Array(99_999).fill(null);
    expect((await session.maskJson(atLimit, emptyScan)).ok).toBe(true);
    const tooMany = new Array(100_000).fill(null);
    expect(await session.maskJson(tooMany, emptyScan)).toEqual({ ok: false, reason: "invalid_input" });
    expect(() => session.unmaskJson(tooMany)).toThrowError("mask_session_invalid_input");
  });

  it("copies shared references and dangerous object keys without prototype mutation", async () => {
    const session = createMaskSession();
    const shared = { child: ssn };
    const input: Record<string, unknown> = JSON.parse('{"__proto__":"synthetic","constructor":false}');
    input.a = shared;
    input.b = shared;
    const result = await session.maskJson(input, fakeScan([[ssn, "SSN"]]));
    expect(result.ok).toBe(true);
    if (result.ok) expect(session.unmaskJson(result.value).value).toEqual(input);
  });

  it("refuses structural key collisions caused by canonical fill-back", async () => {
    const session = createMaskSession();
    const input = { [ssn]: 1, "987 65 4320": 2 };
    expect(await session.maskJson(input, fakeScan([[ssn, "SSN"], ["987 65 4320", "SSN"]])))
      .toEqual({ ok: false, reason: "invalid_input" });
  });

  it("collects unknown tokens from keys and nested values", () => {
    const session = createMaskSession();
    const token = "{{UNKNOWN_abcde}}";
    expect(session.unmaskJson({ [token]: [token] })).toEqual({
      value: { [token]: [token] }, unknown: Array.from({ length: 2 }, () => ({ category: "UNKNOWN", index: 0, length: token.length })),
    });
  });
});

describe("mask session: strict serialization", () => {
  it("restores the exact placeholder set, seen forms and first spelling, then creates fresh tags", async () => {
    const original = createMaskSession();
    const first = masked(await original.mask(ssn, fakeScan([[ssn, "SSN"]])));
    const alternate = "987 65 4320";
    await original.mask(alternate, fakeScan([[alternate, "SSN"]]));
    const pasted = masked(await original.mask("{{SSN_abcde}}", emptyScan));
    const serialized = original.serialize();
    const restored = createMaskSession({ restore: serialized });
    expect(restored.serialize()).toBe(serialized);
    expect(restored.size).toBe(2);
    expect(restored.unmask(`${first}/${pasted}`)).toEqual(original.unmask(`${first}/${pasted}`));
    for (const value of [ssn, alternate, "987654320"]) expect(masked(await restored.mask(value, emptyScan))).toBe(first);
    const fresh = masked(await restored.mask(email, fakeScan([[email, "EMAIL"]])));
    expect(tag(fresh)).not.toBe(tag(first));
    expect(tag(fresh)).not.toBe(tag(pasted));
    expect(Object.keys(JSON.parse(serialized))).toEqual(["version", "id", "entries"]);
    expect(serialized).not.toMatch(/"[^"\n]*(?:hash|digest|sha|md5)[^"\n]*"\s*:/i);
  });

  it("keeps retrying past a restored tag collision", async () => {
    const original = createMaskSession({ random: () => 0 });
    const oldToken = masked(await original.mask(ssn, fakeScan([[ssn, "SSN"]])));
    let draws = 0;
    const random = vi.fn(() => draws++ < 5 ? 0 : 1);
    const restored = createMaskSession({ restore: original.serialize(), random });
    const fresh = masked(await restored.mask(email, fakeScan([[email, "EMAIL"]])));
    expect(tag(oldToken)).toBe("aaaaa");
    expect(tag(fresh)).toBe("bbbbb");
    expect(random).toHaveBeenCalledTimes(10);
  });

  it("rejects malformed, oversized, inconsistent or extra fields with one content-free error", async () => {
    const session = createMaskSession();
    await session.mask(ssn, fakeScan([[ssn, "SSN"]]));
    const source = JSON.parse(session.serialize());
    const mutate = (change: (data: typeof source) => void): string => {
      const copy = JSON.parse(JSON.stringify(source));
      change(copy);
      return JSON.stringify(copy);
    };
    const invalid: unknown[] = ["not JSON with synthetic private detail", "null", "[]", "{}", 7,
      '{"version":2,"version":2,"id":"0123456789abcdef0123456789abcdef","entries":[]}',
      mutate(data => { data.version = 1; }), mutate(data => { data.version = 4; }),
      // A version 2 mapping must not carry the version 3 fields, and version 3 needs them.
      mutate(data => { data.version = 2; }),
      mutate(data => { delete data.entries[0].alt; }),
      mutate(data => { data.entries[0].numeric = "false"; }),
      // The SSN's first form is "987-65-4320": not a number spelling.
      mutate(data => { data.entries[0].numeric = true; }),
      mutate(data => { data.entries[0].alt = [[1, 0, "bbbbb"]]; }),
      mutate(data => { data.entries[0].alt = [[0, 0, "bbbbb"]]; }),
      mutate(data => { data.entries[0].alt = [[0, 1, "bbbbb"]]; }),
      mutate(data => { data.entries[0].alt = [[0, 2, "bbbbb"]]; }),
      mutate(data => { data.entries[0].alt = [[0, 0, data.entries[0].tag]]; }),
      mutate(data => { data.entries[0].alt = [[0, 0, "0aaaa"]]; }),
      mutate(data => { data.entries[0].alt = [[0, 0]]; }),
      mutate(data => { data.entries[0].alt = "none"; }),
      mutate(data => { delete data.id; }), mutate(data => { data.id = "not hex"; }),
      mutate(data => { data.id = data.id.toUpperCase(); }),
      mutate(data => { data.id = "0123456789abcdef0123456789abcde"; }),
      mutate(data => { data.extra = ssn; }),
      mutate(data => { data.entries.push({ ...data.entries[0] }); }),
      mutate(data => { data.entries[0].category = "UNKNOWN"; }),
      mutate(data => { data.entries[0].forms = [7]; }),
      mutate(data => { data.entries[0].forms = []; }),
      mutate(data => { data.entries[0].forms.push(data.entries[0].forms[0]); }),
      mutate(data => { data.entries[0].canonical = "inconsistent"; }),
      mutate(data => { data.entries[0].canonical = 7; }),
      mutate(data => { data.entries[0].literal = "false"; }),
      mutate(data => { data.entries[0].extra = true; }),
      mutate(data => { data.entries[0].forms = ["x".repeat(2_001)]; }),
      // A literal entry must be exactly one placeholder-shaped token: an
      // unshaped bracket run ("[1]") or two tokens in one form are rejected.
      mutate(data => { data.entries[0].category = "CUSTOM"; data.entries[0].literal = true;
        data.entries[0].canonical = "[1]"; data.entries[0].forms = ["[1]"]; }),
      mutate(data => { data.entries[0].category = "CUSTOM"; data.entries[0].literal = true;
        data.entries[0].canonical = "{{SSN_abcde}}{{SSN_fghij}}"; data.entries[0].forms = ["{{SSN_abcde}}{{SSN_fghij}}"]; }),
      mutate(data => { data.entries = new Array(5_001).fill(data.entries[0]); }),
      ...["0aaaa", "oaaaa", "1aaaa", "laaaa", "iaaaa", "aaaa", "aaaaaa", "AAAAA"].map(bad => mutate(data => { data.entries[0].tag = bad; })),
    ];
    for (const restore of invalid) {
      let error: unknown;
      try { createMaskSession({ restore: restore as string }); } catch (caught) { error = caught; }
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toBe("mask_session_invalid");
    }
  });

  it("rejects a restore that reuses a tag or a category+canonical key", async () => {
    const original = createMaskSession();
    await original.mask(ssn, fakeScan([[ssn, "SSN"]]));
    await original.mask(email, fakeScan([[email, "EMAIL"]]));
    const source = JSON.parse(original.serialize());
    const mutate = (change: (data: typeof source) => void): string => {
      const copy = JSON.parse(JSON.stringify(source));
      change(copy);
      return JSON.stringify(copy);
    };
    // Same tag under a different canonical: byTag must stay unique...
    const sameTag = mutate(data => { data.entries[1].tag = data.entries[0].tag; });
    // ...and the same category+canonical under different tags: byKey must stay unique.
    const sameKey = mutate(data => {
      data.entries[1].category = data.entries[0].category;
      data.entries[1].canonical = data.entries[0].canonical;
    });
    for (const restore of [sameTag, sameKey]) {
      expect(() => createMaskSession({ restore })).toThrowError("mask_session_invalid");
    }
  });

  it("bounds original stored forms even when normalization removes most characters", () => {
    const entries = Array.from({ length: 251 }, (_, i) => {
      const value = String(i).padStart(4, "0") + "\u0000".repeat(996);
      const valueTag = ALPHABET[i % 31] + ALPHABET[Math.floor(i / 31)] + "aaa";
      return { category: "CUSTOM", tag: valueTag, canonical: value, forms: [value], literal: false };
    });
    const restore = JSON.stringify({ version: 2, id: "0123456789abcdef0123456789abcdef", entries });
    expect(restore.length).toBeLessThan(8_000_000);
    expect(() => createMaskSession({ restore })).toThrowError("mask_session_invalid");
  });

  it("round trips canonical names expanded by NFKC beyond three times their input length", async () => {
    // Not a speed test: a busy computer must not make it fail (as in "meters only its own work").
    const workBudgetMs = 10_000;
    const session = createMaskSession({ workBudgetMs });
    const value = String.fromCodePoint(0xfdfa).repeat(400);
    const token = masked(await session.mask(value, fakeScan([[value, "PERSON_NAME"]])));
    const restored = createMaskSession({ restore: session.serialize(), expectedId: session.id, workBudgetMs });
    expect(restored.serialize()).toBe(session.serialize());
    expect(restored.unmask(token)).toEqual({ text: value, unknown: [] });
    expect(masked(await restored.mask(value.normalize("NFKC"), emptyScan))).toBe(token);
  });

  it("enforces the serialized-length bound before parsing", () => {
    const parse = vi.spyOn(JSON, "parse");
    try {
      expect(() => createMaskSession({ restore: " ".repeat(9_000_000) })).toThrowError("mask_session_invalid");
      expect(parse).not.toHaveBeenCalled();
    } finally { parse.mockRestore(); }
  });

  it("rejects a restore over 500,000 stored form characters or 8,000,000 serialized characters", () => {
    const built = (count: number): string => JSON.stringify({ version: 2, id: "0123456789abcdef0123456789abcdef",
      entries: Array.from({ length: count }, (_, i) => {
        let n = i;
        let randomTag = "";
        for (let j = 0; j < 5; j++) { randomTag += ALPHABET[n % 31]; n = Math.floor(n / 31); }
        const value = `${String(i).padStart(4, "0")}v`.padEnd(1_000, "v");
        return { category: "CUSTOM", tag: randomTag, canonical: value, forms: [value], literal: false };
      }) });
    expect(createMaskSession({ restore: built(250) }).size).toBe(250); // 250 x (1,000 form + 1,000 canonical) = 500,000
    expect(() => createMaskSession({ restore: built(251) })).toThrowError("mask_session_invalid");
    expect(() => createMaskSession({ restore: " ".repeat(8_000_001) })).toThrowError("mask_session_invalid");
  });
});

describe("mask session: linear work and purity", () => {
  it("accepts dropped points without counting them toward the 32 retained mark limit", async () => {
    const session = createMaskSession();
    for (const input of ["a" + "\u200c".repeat(40), "a" + "\u200c\u0301".repeat(32) + "\u200c".repeat(40)]) {
      expect(await session.mask(input, emptyScan)).toEqual({ ok: true, text: input });
      expect(await session.maskJson({ other: input }, emptyScan)).toEqual({ ok: true, value: { other: input } });
    }
    expect(await session.mask("a" + "\u200c\u0301".repeat(33), emptyScan))
      .toEqual({ ok: false, reason: "invalid_input" });
  });

  it("processes a million default-ignorable points within the work budget with bounded native groups", async () => {
    const session = createMaskSession();
    const nativeNormalize = String.prototype.normalize;
    let largestGroup = 0;
    const normalize = vi.spyOn(String.prototype, "normalize").mockImplementation(function (this: string, form) {
      largestGroup = Math.max(largestGroup, this.length);
      if (this.length > 33) throw new Error("unbounded_native_group");
      return nativeNormalize.call(this, form);
    });
    try {
      for (const input of ["\u200e".repeat(1_000_000), "a" + "\u200b".repeat(999_999)]) {
        const start = performance.now();
        expect(await session.mask(input, emptyScan)).toEqual({ ok: true, text: input });
        expect(performance.now() - start).toBeLessThan(1_500);
      }
      expect(largestGroup).toBe(1);
      const metered = createMaskSession({ workBudgetMs: 2, now: (() => { let time = 0; return () => time++; })() });
      expect(await metered.mask("a" + "\u200e".repeat(999_999), emptyScan))
        .toEqual({ ok: false, reason: "too_slow" });
    } finally { normalize.mockRestore(); }
  });

  it("refuses over 32 retained combining marks before native normalization within 200 ms", async () => {
    const session = createMaskSession({ workBudgetMs: 20_000 });
    const before = session.serialize();
    const nativeNormalize = String.prototype.normalize;
    let largestGroup = 0;
    const normalize = vi.spyOn(String.prototype, "normalize").mockImplementation(function (this: string, form) {
      largestGroup = Math.max(largestGroup, this.length);
      return nativeNormalize.call(this, form);
    });
    try {
      for (const input of ["a" + "\u0315\u0300".repeat(100_000), "\u0315".repeat(MASK_MAX_SCAN_CHARS)]) {
        const start = performance.now();
        expect(await session.mask(input, emptyScan)).toEqual({ ok: false, reason: "invalid_input" });
        expect(performance.now() - start).toBeLessThan(200);
        expect(session.serialize()).toBe(before);
      }
      expect(largestGroup).toBe(0);
      const allowed = "a" + "\u0301".repeat(32);
      expect(await session.mask(allowed, emptyScan)).toEqual({ ok: true, text: allowed });
      expect(largestGroup).toBe(33);
      // A failure after the pasted-token shield mutated the session rolls back.
      expect(await session.mask("{{SSN_abcde}} a" + "\u0301".repeat(33), emptyScan))
        .toEqual({ ok: false, reason: "invalid_input" });
      expect(session.serialize()).toBe(before);
      expect(await session.maskJson({ safe: "{{SSN_abcde}}", bad: "a" + "\u0301".repeat(33) }, emptyScan))
        .toEqual({ ok: false, reason: "invalid_input" });
      const longKey = "x".repeat(1_980) + "a" + "\u0301".repeat(40) + "x".repeat(2_000);
      expect(await session.maskJson({ [longKey]: "ordinary" }, emptyScan))
        .toEqual({ ok: false, reason: "invalid_input" });
      expect(session.serialize()).toBe(before);
      expect(largestGroup).toBeLessThanOrEqual(66);
    } finally { normalize.mockRestore(); }
  });

  it("refuses giant shaped token bodies without unbounded native parsing or folding", async () => {
    const session = createMaskSession({ workBudgetMs: 20_000 });
    const input = "{{" + "a_".repeat(499_997) + "a}}";
    const start = performance.now();
    expect(await session.mask(input, emptyScan)).toEqual({ ok: false, reason: "invalid_input" });
    expect(performance.now() - start).toBeLessThan(200);
    expect(session.size).toBe(0);
  });

  it("refuses a million FDFA characters at the normalized-length cap within 2 seconds", async () => {
    // Blind-review measurements before these bounds: U+FDFA peaked near
    // 420 MiB RSS; a million known "a" matches allocated about 323 MB.
    // RSS is deliberately not asserted: it depends on the runtime and GC.
    const session = createMaskSession({ workBudgetMs: 20_000 });
    const before = session.serialize();
    const input = "\ufdfa".repeat(MASK_MAX_SCAN_CHARS);
    const start = performance.now();
    expect(await session.mask(input, emptyScan)).toEqual({ ok: false, reason: "too_large" });
    expect(performance.now() - start).toBeLessThan(2_000);
    expect(session.serialize()).toBe(before);
    expect(await session.maskJson({ safe: "{{SSN_abcde}}", bad: "\ufdfa".repeat(60_000) }, emptyScan))
      .toEqual({ ok: false, reason: "too_large" });
    expect(session.serialize()).toBe(before);
  });

  it("refuses a million known a matches at the interval cap within 2 seconds", async () => {
    const session = createMaskSession({ workBudgetMs: 20_000 });
    masked(await session.mask("a", fakeScan([["a", "SECRET"]])));
    const before = session.serialize();
    const input = "a".repeat(MASK_MAX_SCAN_CHARS);
    const start = performance.now();
    expect(await session.mask(input, emptyScan)).toEqual({ ok: false, reason: "too_large" });
    expect(performance.now() - start).toBeLessThan(2_000);
    expect(session.serialize()).toBe(before);
    // The count is shared by every JSON segment, rather than reset per leaf.
    expect(await session.maskJson(["a".repeat(50_001), "a".repeat(50_000)], emptyScan))
      .toEqual({ ok: false, reason: "too_large" });
    expect(await session.maskJson({ staged: "{{SSN_abcde}}", bad: "a".repeat(100_001) }, emptyScan))
      .toEqual({ ok: false, reason: "too_large" });
    expect(session.serialize()).toBe(before);
  });

  it("caps detector intervals before reading span objects", async () => {
    const session = createMaskSession();
    let reads = 0;
    const span = { get start() { reads++; return 0; }, end: 1,
      category: "CUSTOM" as const, confidence: "high" as const, rule: "synthetic" };
    const scan: ScanFn = async () => ({ ok: true, spans: Array(100_001).fill(span) });
    expect(await session.mask("x", scan)).toEqual({ ok: false, reason: "too_large" });
    expect(reads).toBe(0);
    expect(session.size).toBe(0);
  });

  it("enforces the output ceiling before joining replacements below the interval cap", async () => {
    const session = createMaskSession({ workBudgetMs: 20_000 });
    masked(await session.mask("a", fakeScan([["a", "SECRET"]])));
    const before = session.serialize();
    const nativeJoin = Array.prototype.join;
    let oversizedJoin = false;
    const join = vi.spyOn(Array.prototype, "join").mockImplementation(function (this: unknown[], separator?: string) {
      if (this.every(part => typeof part === "string")) {
        const length = (this as string[]).reduce((sum, part) => sum + part.length, 0)
          + Math.max(0, this.length - 1) * (separator ?? ",").length;
        if (length > MASK_MAX_SCAN_CHARS) oversizedJoin = true;
      }
      return nativeJoin.call(this, separator);
    });
    try {
      expect(await session.mask("a ".repeat(60_000), emptyScan)).toEqual({ ok: false, reason: "too_large" });
      expect(await session.maskJson(["a ".repeat(30_000), "a ".repeat(30_000)], emptyScan))
        .toEqual({ ok: false, reason: "too_large" });
      expect(oversizedJoin).toBe(false);
    } finally { join.mockRestore(); }
    expect(session.serialize()).toBe(before);
  });

  const hostile = ["{", "{{SSN_", "%7B", "&#123;", "abcdefghjkmnpqrstuvwxyz23456789"];
  for (const shape of hostile) {
    // Idle, each scan takes 0–50 ms (%7B is the slowest, its escapes decoded
    // first) and grows linearly. The ceiling is 5 s, like the swap test below,
    // so a loaded CI runner cannot fail it: an opener scanning past other
    // openers is quadratic here, about 36 s (&#123;) to 20 minutes ({) at
    // this size.
    it(`scans a million characters of hostile shape ${shape} within 5 seconds`, () => {
      const input = shape.repeat(Math.ceil(1_000_000 / shape.length)).slice(0, 1_000_000);
      const session = createMaskSession();
      let start = performance.now();
      expect(session.unmask(input)).toEqual({ text: input, unknown: [] });
      expect(performance.now() - start).toBeLessThan(5_000);
      start = performance.now();
      expect(session.findUnknownPlaceholders(input)).toEqual([]);
      expect(performance.now() - start).toBeLessThan(5_000);
    });

    // Idle, this takes 0.13 s (plain shapes) to 0.24 s (%7B and &#123;, whose
    // escapes, 333,334 and 166,667, are decoded first) and grows linearly.
    // A loaded CI runner took 1.7 s (pc-1, batch 10), so the ceiling is 5 s:
    // the blow-up it guards against (an opener scanning past other openers)
    // is quadratic here and runs far past that.
    it(`swaps 5,000 known forms against a million characters of ${shape} within 5 seconds`, async () => {
      const session = createMaskSession({ restore: fullRestore(), workBudgetMs: 20_000 });
      const input = shape.repeat(Math.ceil(1_000_000 / shape.length)).slice(0, 1_000_000);
      const start = performance.now();
      expect(await session.mask(input, emptyScan)).toEqual({ ok: true, text: input });
      expect(performance.now() - start).toBeLessThan(5_000);
    });
  }

  it("replaces actual known forms in a million-character input within 1.5 seconds", async () => {
    const session = createMaskSession({ restore: fullRestore(), workBudgetMs: 20_000 });
    const known = "SYNTHETIC-VALUE-04999";
    const input = "x".repeat(500_000) + known + "x".repeat(500_000 - known.length);
    const start = performance.now();
    const output = masked(await session.mask(input, emptyScan));
    expect(output).not.toContain("SYNTHETIC-VALUE-04999");
    expect(session.unmask(output).text).toBe(input);
    expect(performance.now() - start).toBeLessThan(1_500);
  });

  it("masks 2,000 distinct values one string at a time through maskJson within 3 seconds", async () => {
    const session = createMaskSession({ random: seeded(), workBudgetMs: 20_000 });
    // maskJson calls scan once for the whole document. The old fixture
    // returned one oversized value instead of the 2,000 individual values.
    const scan = vi.fn(realScan);
    const values = Array.from({ length: 2_000 }, (_, i) => `perf${String(i).padStart(5, "0")}@example.com`);
    const start = performance.now();
    const result = await session.maskJson(values, scan);
    expect(performance.now() - start).toBeLessThan(3_000);
    expect(result.ok).toBe(true);
    expect(scan).toHaveBeenCalledTimes(1);
    if (!result.ok) return;
    expect(session.size).toBe(2_000);
    expect(session.unmaskJson(result.value)).toEqual({ value: values, unknown: [] });
  });

  it("keeps the incremental levels linear with thousands of protected tokens (adversarial shape)", async () => {
    // Call 1: a 1,000,000-character text of 4,000 distinct placeholder-shaped
    // tokens, interned as literal CUSTOM entries — 4,000 levels created and
    // merged logarithmically as they go.
    const blocks: string[] = [];
    // Token and replacement are both 16 chars, so the shielded text stays at the cap.
    for (let i = 0; i < 4_000; i++) blocks.push(`{{TOKEN_${String(i).padStart(6, "0")}}}`, "x".repeat(233), " ");
    const hostile = blocks.join("");
    expect(hostile.length).toBe(MASK_MAX_SCAN_CHARS);
    const make = () => createMaskSession({ random: seeded(0x5ca1), workBudgetMs: 20_000 });
    const session = make();
    const start = performance.now();
    const shielded = masked(await session.mask(hostile, emptyScan));
    const shieldMs = performance.now() - start;
    expect(session.size).toBe(4_000);
    expect(session.unmask(shielded)).toEqual({ text: hostile, unknown: [] });
    // Call 2: 32 more detected values churn the levels between masks.
    const whole: ScanFn = async text => ({ ok: true, spans: [
      { start: 0, end: text.length, category: "CUSTOM", confidence: "high", rule: "synthetic" }] });
    for (let i = 0; i < 32; i++) await session.mask(`v${String(i).padStart(2, "0")}`, whole);
    // Call 3: the same text again — every token is already a known literal.
    const again = performance.now();
    const result = await session.mask(hostile, emptyScan);
    const againMs = performance.now() - again;
    expect(shieldMs).toBeLessThan(3_000);
    expect(againMs).toBeLessThan(2_000);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.text).toBe(shielded);
    // Same answer from a session restored from serialize() (every form loaded
    // up front, levels rebuilt during restore) and from a fresh same-seed
    // session running the identical call: the levels path is deterministic.
    // (A singleIndex reference is NOT usable here: rebuilding one automaton
    // from all forms on each of 4,000 interns is quadratic by construction —
    // the differential test covers levels-vs-singleIndex on random data.)
    const restored = createMaskSession({ restore: session.serialize(), random: seeded(0x77cc), workBudgetMs: 20_000 });
    const restoredOut = await restored.mask(hostile, emptyScan);
    expect(restoredOut.ok).toBe(true);
    if (restoredOut.ok) expect(restoredOut.text).toBe(shielded);
    const twin = make();
    const twinOut = await twin.mask(hostile, emptyScan);
    expect(twinOut.ok).toBe(true);
    if (twinOut.ok) expect(twinOut.text).toBe(shielded);
  }, 30_000);

  it("equals a single whole-rebuild automaton on random texts and values (differential)", async () => {
    const alphabet = "abcxyzABC019 -";
    const roots = ["ab", "xyz0", "c-", "9A", "bcx"];
    const categories = ["CUSTOM", "EMAIL", "PHONE", "ADDRESS"] as const;
    const whole = (category: MaskCategory): ScanFn => async text => ({ ok: true, spans: [
      { start: 0, end: text.length, category, confidence: "high", rule: "synthetic" }] });
    let overlaps = 0;
    for (let iteration = 0; iteration < 200; iteration++) {
      // seeded() takes the exclusive bound: every draw below passes one. (Calling
      // it bare yields NaN and silently empties the value set — the comparison
      // would pass vacuously.)
      const rand = seeded(0x9e3779 + iteration);
      const pick = <T,>(items: readonly T[]): T => items[rand(items.length)]!;
      const char = (): string => alphabet[rand(alphabet.length)]!;
      // 3-30 values sharing roots, prefixes AND suffixes (so known forms overlap
      // in the texts and the merge must mask their union); some canonical-equal.
      const values = new Set<string>();
      const target = 3 + rand(28);
      while (values.size < target) {
        const root = pick(roots);
        let value: string;
        if (rand(2) === 0) {
          value = root;
          for (let i = 0, extra = rand(6); i < extra; i++) value += char();
        } else {
          value = "";
          for (let i = 0, extra = rand(6); i < extra; i++) value += char();
          value += root;
        }
        if (value.trim().length > 0) values.add(value);
      }
      const plan = [...values].map(value => ({ value, category: pick(categories) }));
      // Two sessions fed the IDENTICAL form stream: incremental levels (default)
      // versus singleIndex, which rebuilds ONE automaton from all forms every
      // time. Same seed, so the same tags and the same placeholders.
      const levelsSession = createMaskSession({ random: seeded(0x1234 + iteration) });
      const singleSession = createMaskSession({ random: seeded(0x1234 + iteration), singleIndex: true });
      for (const step of plan) await levelsSession.mask(step.value, whole(step.category));
      for (const step of plan) await singleSession.mask(step.value, whole(step.category));
      let text = "";
      const length = 1 + rand(120);
      while (text.length < length) {
        const roll = rand(10);
        if (roll < 3 && plan.length > 0) text += pick(plan).value;
        else if (roll < 4) text += pick(["[1]", "{q}", "[[x]]", "{}"]);
        else text += char();
      }
      text = text.slice(0, 140);
      const left = await levelsSession.mask(text, emptyScan);
      const right = await singleSession.mask(text, emptyScan);
      expect(left).toEqual(right);
      // Honest comparison: the texts must actually produce known-value matches
      // (the values share roots, so overlapping matches occur by construction).
      if (left.ok) overlaps += (left.text.match(/\{\{[A-Z_]+_[a-z2-9]{5}\}\}/g) ?? []).length;
    }
    expect(overlaps).toBeGreaterThanOrEqual(50);
  }, 60_000);

  it("never swaps a pending form inside or across a protected token", async () => {
    const session = createMaskSession({ random: seeded(0xc0ffee) });
    const whole = (category: MaskCategory): ScanFn => async text => ({ ok: true, spans: [
      { start: 0, end: text.length, category, confidence: "high", rule: "synthetic" }] });
    // Three pending forms; each also occurs in open text. (These masks are ordered
    // so no earlier form matches inside a later value: "}" would rewrite "}} z".)
    const rightStraddle = masked(await session.mask("}} z", whole("URL")));
    const leftStraddle = masked(await session.mask("y {{", whole("PHONE")));
    const close = masked(await session.mask("}", whole("ADDRESS")));
    expect(leftStraddle).toMatch(/^\{\{PHONE_/);
    expect(rightStraddle).toMatch(/^\{\{URL_/);
    const input = "x}y {{SSN_abcde}} z}z";
    const output = masked(await session.mask(input, emptyScan));
    const custom = /\{\{CUSTOM_[a-z2-9]{5}\}\}/.exec(output)![0];
    expect(output).toBe(`x${close}y ${custom} z${close}z`);
    expect(session.unmask(output)).toEqual({ text: input, unknown: [] });
  });

  it("handles million-character token bodies, whitespace and malformed categories in linear time", () => {
    // Every input must stay placeholder-shaped (name_tag with both halves
    // non-empty); an unshaped bracket run is ordinary text and reports nothing.
    const inputs = ["{{SSN_" + "a".repeat(999_992) + "}}", "{" + "a_".repeat(499_998) + "a}",
      "{{" + " ".repeat(999_987) + "SSN_abcde}}"];
    const session = createMaskSession();
    for (const input of inputs) {
      const start = performance.now();
      const result = session.unmask(input);
      expect(result.text).toBe(input);
      expect(result.unknown).toHaveLength(1);
      expect(result.unknown[0]).toMatchObject({ index: 0, length: input.length });
      expect(performance.now() - start).toBeLessThan(1_500);
    }
  });

  it("masks NUMBER leaves (ssn/phone/card digits) through the one-scan document", async () => {
    const realScan: ScanFn = async text => ({ ok: true, spans: detectSensitive(text) });
    const session = createMaskSession();
    const input = { ssn: 123456789, phone: 5551234567, card: 4111111111111111, safe: 7 };
    const result = await session.maskJson(input, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const out = result.value as Record<string, unknown>;
    expect(String(out.safe)).toBe("7");
    expect(typeof out.safe).toBe("number");
    for (const key of ["ssn", "phone", "card"]) {
      expect(typeof out[key]).toBe("string");
      expect(out[key]).toMatch(/^\{\{[A-Z_]+_[a-z2-9]{5}\}\}$/);
    }
    expect(JSON.stringify(out)).not.toContain("123456789");
    expect(JSON.stringify(out)).not.toContain("5551234567");
    expect(JSON.stringify(out)).not.toContain("4111111111111111");
    // a masked number leaf restores as the number it was.
    const back = session.unmaskJson(out);
    expect(back.unknown).toEqual([]);
    expect(back.value).toEqual(input);
  });

  it("scans keys and label-prefixed values so the detector's label rules fire in JSON", async () => {
    const realScan: ScanFn = async text => ({ ok: true, spans: detectSensitive(text) });
    const session = createMaskSession();
    const input = { mrn: "A1234567", dob: "01/02/1980", password: "hunter2xyz", "member id": "XJ12345" };
    const result = await session.maskJson(input, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const out = result.value as Record<string, unknown>;
    for (const original of Object.values(input)) {
      expect(JSON.stringify(out)).not.toContain(original);
    }
    for (const value of Object.values(out)) expect(value).toMatch(/^\{\{[A-Z_]+_[a-z2-9]{5}\}\}$/);
    expect(session.unmaskJson(out).value).toEqual(input);
    // A sensitive KEY is its own segment and is itself masked…
    const keyed = await session.maskJson({ "jo.smith@example.test": 1 }, realScan);
    expect(keyed.ok).toBe(true);
    if (keyed.ok) {
      const [maskedKey] = Object.keys(keyed.value as object);
      expect(maskedKey).toMatch(/^\{\{[A-Z_]+_[a-z2-9]{5}\}\}$/);
      expect(session.unmaskJson(keyed.value).value).toEqual({ "jo.smith@example.test": 1 });
    }
    // …and an array element inherits the enclosing property name as its label.
    const array = await session.maskJson({ contact: ["555-123-4567"] }, realScan);
    expect(array.ok).toBe(true);
    if (array.ok) {
      const first = (array.value as { contact: unknown[] }).contact[0];
      expect(first).toMatch(/^\{\{[A-Z_]+_[a-z2-9]{5}\}\}$/);
      expect(session.unmaskJson(array.value).value).toEqual({ contact: ["555-123-4567"] });
    }
  });

  it("scans one shielded JSON document, with bounded labels and original leaves", async () => {
    const session = createMaskSession();
    const key = "{{SSN_abcde}}";
    const longLabel = `${"x".repeat(4_996)} mrn`;
    const scan = vi.fn<ScanFn>(async text => {
      expect(text).not.toContain(key);
      expect(text).toContain("mrn: A1234567");
      expect(text).toContain("phone: 5550100199");
      expect(text).toContain("contact: synthetic");
      expect(text).toContain("multi line: leaf");
      expect(text).toContain("multi\nline"); // The key itself keeps its original spelling.
      const spans = detectSensitive(text);
      expect(spans.some(span => text.slice(span.start, span.end) === "A7654321")).toBe(true);
      return { ok: true, spans };
    });
    const input = { [key]: "ordinary", mrn: "A1234567", phone: 5550100199,
      contact: ["synthetic"], "multi\nline": "leaf", [longLabel]: "A7654321", safe: false, nil: null };
    const result = await session.maskJson(input, scan);
    expect(result.ok).toBe(true);
    expect(scan).toHaveBeenCalledTimes(1);
    if (result.ok) {
      expectNoLeak(result.value, ["A1234567", "A7654321", String(input.phone)]);
      // a detected numeric leaf restores as the number it was.
      expect(session.unmaskJson(result.value)).toEqual({ value: input, unknown: [] });
    }
  });

  it("maps a detector span crossing JSON segments to every intersecting key and value", async () => {
    const session = createMaskSession();
    const input = { earlier: "synthetic one", sensitiveKeyOne: "synthetic one", sensitiveKeyTwo: "synthetic two", sensitiveKeyThree: "" };
    const scan: ScanFn = async text => ({ ok: true, spans: [
      { start: text.indexOf("sensitiveKeyOne"), end: text.length, category: "CUSTOM", confidence: "high", rule: "synthetic" },
    ] });
    const result = await session.maskJson(input, scan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(JSON.stringify(result.value)).not.toContain("synthetic");
    expectNoLeak(Object.keys(result.value as object), Object.keys(input).filter(key => key !== "earlier"));
    expectNoLeak(result.value, ["synthetic one", "synthetic two"]);
    expect(session.unmaskJson(result.value)).toEqual({ value: input, unknown: [] });
  });

  it("scans BEFORE swapping so detector context survives a known prefix (the Jones leak)", async () => {
    const realScan: ScanFn = async text => ({ ok: true, spans: detectSensitive(text) });
    const session = createMaskSession();
    const token = masked(await session.mask(name, fakeScan([[name, "PERSON_NAME", "low"]])));
    const input = `${name} Jones was admitted.`;
    const output = masked(await session.mask(input, realScan));
    expectNoLeak(output, [name, "Jones"]);
    // The name run "Margaret Whitfield Jones" is detected as one span, the known
    // "Margaret Whitfield" merges into the same interval, and "Jones" — the tail
    // the old swap-first order leaked in the clear — is inside the placeholder.
    expect(output).not.toContain("Jones");
    expect(output).not.toContain(name);
    expect(output).toMatch(/^\{\{PERSON_NAME_[a-z2-9]{5}\}\} was admitted\.$/);
    expect(output).not.toBe(`${token} Jones was admitted.`);
    expect(session.unmask(output)).toEqual({ text: input, unknown: [] });
  });

  it("keeps separator-blind categories merged and exact categories distinct (per-category canonical)", async () => {
    const session = createMaskSession({ random: seeded(0xca4a) });
    const distinct = async (pairs: [string, string, MaskCategory][]): Promise<void> => {
      for (const [left, right, cat] of pairs) {
        const leftToken = masked(await session.mask(left, fakeScan([[left, cat]])));
        const rightToken = masked(await session.mask(right, fakeScan([[right, cat]])));
        expect(rightToken).not.toBe(leftToken);
        expect(session.unmask(leftToken).text).toBe(left);
        expect(session.unmask(rightToken).text).toBe(right);
      }
    };
    await distinct([
      ["jo.smith@example.test", "josmith@example.test", "EMAIL"],
      ["https://example.test/a-b", "https://example.test/ab", "URL"],
      ["1/11/1980", "11/1/1980", "DOB"],
      ["10.11.1.1", "10.1.11.1", "IP_ADDRESS"],
      ["10.11.1.1", "101.1.1.1", "IP_ADDRESS"],
      ["Synthetic@EXAMPLE.COM", "synthetic@example.com", "EMAIL"],
      ["Synthetic-Secret", "synthetic-secret", "SECRET"],
      ["Synthetic Diagnosis", "synthetic diagnosis", "HEALTH"],
      ["Synthetic Literal", "synthetic literal", "CUSTOM"],
      ["https://example.test/Case", "https://example.test/case", "URL"],
    ]);
    // True merges survive: SSN spellings and name case/spacing fold to one entry.
    const first = masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])));
    for (const spelling of ["987 65 4320", "987654320", "987\t65\n4320"]) {
      expect(masked(await session.mask(spelling, fakeScan([[spelling, "SSN"]])))).toBe(first);
    }
    const nameFirst = masked(await session.mask(name, fakeScan([[name, "PERSON_NAME", "low"]])));
    for (const spelling of ["Margaret  Whitfield", "margaret whitfield"]) {
      expect(masked(await session.mask(spelling, fakeScan([[spelling, "PERSON_NAME", "low"]])))).toBe(nameFirst);
    }
    expect(session.unmask(nameFirst).text).toBe(name);
    for (const cat of ["CARD", "BANK_ROUTING", "PHONE"] as const) {
      const left = "555-010-0199";
      const right = "(555) 010.0199";
      const token = masked(await session.mask(left, fakeScan([[left, cat]])));
      expect(masked(await session.mask(right, fakeScan([[right, cat]])))).toBe(token);
    }
    for (const cat of ["BANK_ACCOUNT", "GOV_ID", "MEDICAL_ID", "POLICY_ID"] as const) {
      const left = "SY N-42";
      const right = "syn-42";
      const token = masked(await session.mask(left, fakeScan([[left, cat]])));
      expect(masked(await session.mask(right, fakeScan([[right, cat]])))).toBe(token);
      await distinct([[left, "SYN42", cat]]);
    }
    const address = "123 Synthetic  Street";
    const addressToken = masked(await session.mask(address, fakeScan([[address, "ADDRESS"]])));
    expect(masked(await session.mask("123 synthetic street", fakeScan([["123 synthetic street", "ADDRESS"]])))).toBe(addressToken);
  });

  it("matches known values across case, width, spacing and zero-width differences (normalized view)", async () => {
    const session = createMaskSession({ random: seeded(0x407a) });
    const token = masked(await session.mask(name, fakeScan([[name, "PERSON_NAME", "low"]])));
    const nbsp = String.fromCodePoint(0x00a0);
    const zwsp = String.fromCodePoint(0x200b);
    const fullwidthM = String.fromCodePoint(0xff2d);
    const variants = ["MARGARET WHITFIELD", "Margaret  Whitfield", "Margaret\nWhitfield",
      `Margaret${nbsp}Whitfield`, `Margaret${zwsp} Whitfield`, `${fullwidthM}argaret Whitfield`,
      `Mar\u0001garet Whitfield`, `Margaret\u0000 Whitfield`];
    for (const variant of variants) {
      expect(masked(await session.mask(variant, emptyScan))).toBe(token);
      expect(masked(await session.mask(`x ${variant} y`, emptyScan))).toBe(`x ${token} y`);
      expect(session.unmask(token).text).toBe(name);
    }
    // Precomposed and decomposed accents agree (NFKC per code-point group).
    const eAcute = String.fromCodePoint(0x00e9);
    const combiningAcute = String.fromCodePoint(0x0301);
    const precomposed = `Ren${eAcute} Whitfield`;
    const accented = masked(await session.mask(precomposed, fakeScan([[precomposed, "PERSON_NAME", "low"]])));
    expect(masked(await session.mask(`Rene${combiningAcute} Whitfield`, emptyScan))).toBe(accented);
    expect(masked(await session.mask(`Rene${zwsp}${combiningAcute} Whitfield`, emptyScan))).toBe(accented);
    expect(masked(await session.mask(`REN${eAcute.toUpperCase()} WHITFIELD`, emptyScan))).toBe(accented);
  });

  it("binds restores to the session id (version 3)", async () => {
    const session = createMaskSession();
    await session.mask(ssn, fakeScan([[ssn, "SSN"]]));
    expect(session.id).toMatch(/^[0-9a-f]{32}$/);
    const serialized = session.serialize();
    const parsed = JSON.parse(serialized) as { version: number; id: string };
    // version 3 adds each entry's number flag and spelling tags.
    expect(parsed.version).toBe(3);
    expect(parsed.id).toBe(session.id);
    const restored = createMaskSession({ restore: serialized, expectedId: session.id });
    expect(restored.id).toBe(session.id);
    expect(restored.serialize()).toBe(serialized);
    expect(() => createMaskSession({ restore: serialized, expectedId: "0".repeat(32) })).toThrowError("mask_session_invalid");
  });

  it("reports damaged spellings of this session's own tags, and only those", async () => {
    const session = createMaskSession();
    const token = masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])));
    const valueTag = tag(token);
    const damaged = [`SSN_${valueTag}`, `{{SSN-${valueTag}}}`, `<SSN_${valueTag}>`,
      `%257B%257BSSN_${valueTag}%257D%25D`, `%257B%257BSSN_${valueTag}%257D%257D`,
      `ssn_${valueTag.toUpperCase()}`, `<ssn_${valueTag.toUpperCase()}>`];
    for (const spelling of damaged) {
      expect(session.unmask(spelling)).toEqual({ text: spelling, unknown: [] });
      const at = `x ${spelling} y`;
      expect(session.findUnknownPlaceholders(at)).toEqual([{ category: "SSN", index: 2, length: spelling.length }]);
    }
    // Negatives: another tag, another category, an ordinary word — plain text.
    for (const ordinary of [`SSN_value`, `EMAIL_${valueTag}`, `x{{SSN-${valueTag}}}y`]) {
      if (ordinary === `x{{SSN-${valueTag}}}y`) {
        expect(session.findUnknownPlaceholders(ordinary)).toEqual([{ category: "SSN", index: 1, length: ordinary.length - 2 }]);
      } else {
        expect(session.findUnknownPlaceholders(ordinary)).toEqual([]);
      }
    }
    // Linear time: a megabyte of "SSN_" runs and tag-like words.
    const hostile = ("SSN_ repeated and abcde fgghi " + "token ".repeat(8)).repeat(24_000).slice(0, 1_000_000);
    const start = performance.now();
    expect(session.findUnknownPlaceholders(hostile)).toEqual([]);
    expect(performance.now() - start).toBeLessThan(1_500);
    // Thousands of owned tokens beside damaged forms must not rescan the whole
    // token list for every candidate. Each damaged spelling has original offsets.
    const unit = `${token} <SSN_${valueTag}> `;
    const many = unit.repeat(4_000);
    const manyStart = performance.now();
    const unknown = session.findUnknownPlaceholders(many);
    expect(performance.now() - manyStart).toBeLessThan(1_500);
    expect(unknown).toHaveLength(4_000);
    expect(unknown[3_999]).toEqual({ category: "SSN", index: 3_999 * unit.length + token.length + 1, length: valueTag.length + 6 });
  });

  it("meters only its own work: too_slow fails closed, a calm clock and an awaited scan do not", async () => {
    let clock = 0;
    const session = createMaskSession({ random: seeded(0x3d2b), now: () => clock, workBudgetMs: 500 });
    expect(masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])))).toMatch(/^\{\{SSN_/);
    // A clock that only jumps while the scan is awaited never counts against the
    // budget: lap() before the await, resume() after.
    const slowScan: ScanFn = async text => { clock += 10_000; return { ok: true, spans: detectSensitive(text) }; };
    expect(masked(await session.mask(email, slowScan))).toMatch(/^\{\{EMAIL_/);
    // Exceeding the budget on the session's OWN work refuses with no text.
    const step = (): number => (clock += 600);
    const over = createMaskSession({ random: seeded(0x3d2b), now: step, workBudgetMs: 500 });
    expect(await over.mask(ssn, fakeScan([[ssn, "SSN"]]))).toEqual({ ok: false, reason: "too_slow" });
    expect(over.size).toBe(0);
  });

  it("plants long password values and masks megabyte texts of the same shape (perf)", async () => {
    const whole: ScanFn = async text => ({ ok: true, spans: [
      { start: 0, end: text.length, category: "SECRET", confidence: "high", rule: "synthetic" }] });
    // "password: " + digits + "a" run = 2,000 chars exactly; distinct per index.
    const longValue = (i: number): string => `password: ${String(i).padStart(4, "0")}${"a".repeat(1_986)}`;
    // The 500-value round uses 490-char values: the form-character budget is
    // 500,000 and every value stores its form AND canonical key, so 500 x 2,000
    // would be refused by the session's own ceiling before any timing matters.
    const midValue = (i: number): string => `password: ${String(i).padStart(4, "0")}${"a".repeat(476)}`;
    for (const [count, value] of [[50, longValue], [500, midValue]] as const) {
      const session = createMaskSession({ random: seeded(0x5eed + count), workBudgetMs: 20_000 });
      for (let i = 0; i < count; i++) await session.mask(value(i), whole);
      const block = `${value(0)}\n`;
      const repeated = block.repeat(Math.floor(MASK_MAX_SCAN_CHARS / block.length));
      const plain = "a".repeat(MASK_MAX_SCAN_CHARS);
      const mixed = `${block}${"a".repeat(500)}\n`.repeat(Math.floor(MASK_MAX_SCAN_CHARS / (block.length + 501)));
      const planted = Array.from({ length: count }, (_, i) => value(i)).join("\n");
      const allValues = planted + "x".repeat(MASK_MAX_SCAN_CHARS - planted.length);
      for (const hostile of [repeated, plain, mixed, allValues]) {
        const start = performance.now();
        const result = await session.mask(hostile, emptyScan);
        const ms = performance.now() - start;
        expect(ms).toBeLessThan(3_000);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.text).not.toContain("password");
        expect(session.unmask(result.text).text).toBe(hostile);
      }
    }
  }, 120_000);

  it("masks an array of 4,900 distinct short values through one maskJson call (perf)", async () => {
    const session = createMaskSession({ random: seeded(0x4e900), workBudgetMs: 20_000 });
    const values = Array.from({ length: 4_900 }, (_, i) => `perf${String(i).padStart(5, "0")}@example.com`);
    const lineScan: ScanFn = async text => {
      const spans: MaskSpan[] = [];
      let at = 0;
      for (const line of text.split("\n")) {
        if (line) spans.push({ start: at, end: at + line.length, category: "EMAIL", confidence: "high", rule: "synthetic" });
        at += line.length + 1;
      }
      return { ok: true, spans };
    };
    const start = performance.now();
    const result = await session.maskJson(values, lineScan);
    const ms = performance.now() - start;
    expect(ms).toBeLessThan(3_000);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(session.size).toBe(4_900);
    expect(session.unmaskJson(result.value)).toEqual({ value: values, unknown: [] });
  }, 120_000);

  it("has only the permitted imports, with the budgeted detector strictly type-only", () => {
    const source = readFileSync(new URL("../../src/mask/session.ts", import.meta.url), "utf8");
    const imports = [...source.matchAll(/import\s+(type\s+)?[\s\S]*?from\s+["']([^"']+)["']/g)];
    expect(imports.map(match => match[2]).sort()).toEqual(["./budgeted-detect.js", "./detector.js", "node:crypto", "node:perf_hooks"]);
    expect(imports.find(match => match[2] === "./budgeted-detect.js")?.[1]).toBe("type ");
    expect(source).not.toMatch(/\b(?:console|process|fetch|require)\s*[.(\[]|\bimport\s*\(/);
  });

  it("produces no console output during any success or failure path", async () => {
    const methods = Object.getOwnPropertyNames(console).filter(k => typeof console[k as keyof Console] === "function");
    const spies = methods.map(method => vi.spyOn(console, method as "log").mockImplementation(() => undefined));
    let calls = 0;
    try {
      const session = createMaskSession();
      const output = masked(await session.mask(ssn, fakeScan([[ssn, "SSN"]])));
      session.unmask(output);
      await session.mask(ssn, failedScan);
      await session.maskJson({ synthetic: email }, fakeScan([[email, "EMAIL"]]));
      session.unmaskJson({ synthetic: output });
      session.findUnknownPlaceholders("{{SSN_abcde}}");
      const restored = createMaskSession({ restore: session.serialize() });
      restored.unmask(output);
      try { createMaskSession({ restore: "synthetic invalid input" }); } catch { /* fixed error expected */ }
      calls = spies.reduce((n, spy) => n + spy.mock.calls.length, 0);
    } finally { for (const spy of spies) spy.mockRestore(); }
    expect(calls).toBe(0);
  });
});
