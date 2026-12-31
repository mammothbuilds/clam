// Checks the made-up sample set and the scoring rules in eval.ts.

import { describe, it, expect } from "vitest";
import {
  MASK_CORPUS,
  MASK_EVAL_CATEGORIES,
  PUBLISHED_TEST_CARDS,
  type MaskCorpusCase,
} from "./fixtures/corpus.js";
import {
  evaluateDetector,
  locateExpected,
  type EvalReport,
  type SpanDetector,
} from "./eval.js";

function luhnPass(digits: string): boolean {
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

function abaChecksumPass(digits: string): boolean {
  if (digits.length !== 9) return false;
  const d = digits.split("").map((ch) => ch.charCodeAt(0) - 48);
  const sum =
    3 * (d[0]! + d[3]! + d[6]!) + 7 * (d[1]! + d[4]! + d[7]!) + (d[2]! + d[5]! + d[8]!);
  return sum % 10 === 0;
}

describe("corpus integrity", () => {
  it("has at least 100 cases, at least 18 negatives, and unique ids", () => {
    expect(MASK_CORPUS.length).toBeGreaterThanOrEqual(100);
    const negatives = MASK_CORPUS.filter((c) => c.expected.length === 0);
    expect(negatives.length).toBeGreaterThanOrEqual(18);
    const ids = MASK_CORPUS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("locates every expected value at its occurrence", () => {
    for (const c of MASK_CORPUS) {
      const spans = locateExpected(c);
      expect(spans.length).toBe(c.expected.length);
    }
  });

  it("gives every category at least 2 expected spans", () => {
    const counts = new Map<string, number>();
    for (const c of MASK_CORPUS) {
      for (const e of c.expected) {
        counts.set(e.category, (counts.get(e.category) ?? 0) + 1);
      }
    }
    for (const category of MASK_EVAL_CATEGORIES) {
      expect(counts.get(category) ?? 0, category).toBeGreaterThanOrEqual(2);
    }
  });

  it("uses only example.com/.org/.net mailboxes in every text", () => {
    for (const c of MASK_CORPUS) {
      const found = c.text.match(/[\w.+-]+@[\w.-]+/g) ?? [];
      for (const mailbox of found) {
        expect(mailbox, c.id).toMatch(/@example\.(com|org|net)$/);
      }
    }
  });

  it("uses only published test card numbers", () => {
    // Every labelled CARD value must be one of the published test cards...
    for (const c of MASK_CORPUS) {
      for (const e of c.expected) {
        if (e.category !== "CARD") continue;
        const digits = e.value.replace(/\D/g, "");
        expect(PUBLISHED_TEST_CARDS, c.id).toContain(digits);
      }
    }
    // ...and no other Luhn-valid 15/16-digit run may appear in any text.
    for (const c of MASK_CORPUS) {
      const runs = c.text.match(/\d{15,16}/g) ?? [];
      for (const run of runs) {
        if (!luhnPass(run)) continue;
        expect(PUBLISHED_TEST_CARDS, c.id).toContain(run);
      }
    }
  });

  it("uses only ABA-checksum-valid routing numbers starting 0 or 1", () => {
    for (const c of MASK_CORPUS) {
      for (const e of c.expected) {
        if (e.category !== "BANK_ROUTING") continue;
        const digits = e.value.replace(/\D/g, "");
        expect(digits[0] === "0" || digits[0] === "1", c.id).toBe(true);
        expect(abaChecksumPass(digits), c.id).toBe(true);
      }
    }
  });

  it("has no overlapping expected spans within a case", () => {
    for (const c of MASK_CORPUS) {
      const spans = locateExpected(c);
      for (let i = 0; i < spans.length; i++) {
        for (let j = i + 1; j < spans.length; j++) {
          const a = spans[i]!;
          const b = spans[j]!;
          expect(a.start < b.end && b.start < a.end, `${c.id} (${i},${j})`).toBe(false);
        }
      }
    }
  });
});

describe("harness — evaluateDetector unit behavior", () => {
  // "SSN 987-65-4321 on file"   → expected SSN span 4..15 (11 chars)
  // "call (212) 555-0147 please" → expected PHONE span 5..19 (14 chars)
  const miniCorpus: MaskCorpusCase[] = [
    { id: "mini-1", text: "SSN 987-65-4321 on file", expected: [{ category: "SSN", value: "987-65-4321" }] },
    { id: "mini-2", text: "call (212) 555-0147 please", expected: [{ category: "PHONE", value: "(212) 555-0147" }] },
    { id: "mini-neg", text: "plain business text only", expected: [] },
  ];

  it("a perfect detector scores recall/coverage/precision 1 everywhere", () => {
    const perfect: SpanDetector = (text) => {
      if (text === miniCorpus[0]!.text) return [{ category: "SSN", start: 4, end: 15 }];
      if (text === miniCorpus[1]!.text) return [{ category: "PHONE", start: 5, end: 19 }];
      return [];
    };
    const r = evaluateDetector(perfect, miniCorpus);
    expect(r.byCategory.SSN!.recall).toBe(1);
    expect(r.byCategory.SSN!.coverage).toBe(1);
    expect(r.byCategory.SSN!.precision).toBe(1);
    expect(r.byCategory.PHONE!.recall).toBe(1);
    expect(r.byCategory.PHONE!.coverage).toBe(1);
    expect(r.byCategory.PHONE!.precision).toBe(1);
    for (const category of MASK_EVAL_CATEGORIES) {
      expect(r.byCategory[category]!.recall, category).toBe(1);
      expect(r.byCategory[category]!.coverage, category).toBe(1);
      expect(r.byCategory[category]!.precision, category).toBe(1);
    }
    expect(r.cases).toBe(3);
    expect(r.negatives).toBe(1);
    expect(r.totals.falsePositiveSpans).toBe(0);
    expect(r.totals.negativeCasesFlagged).toBe(0);
  });

  it("an empty detector scores 0 recall and 0 coverage, precision 1", () => {
    const r = evaluateDetector(() => [], miniCorpus);
    expect(r.byCategory.SSN!.recall).toBe(0);
    expect(r.byCategory.SSN!.coverage).toBe(0);
    expect(r.byCategory.PHONE!.recall).toBe(0);
    expect(r.byCategory.PHONE!.coverage).toBe(0);
    expect(r.byCategory.SSN!.precision).toBe(1);
    expect(r.totals.detected).toBe(0);
    expect(r.totals.falsePositiveSpans).toBe(0);
    expect(r.totals.negativeCasesFlagged).toBe(0);
  });

  it("a wrong-category span counts as covered but not as a hit", () => {
    const wrongCategory: SpanDetector = (text) =>
      text === miniCorpus[0]!.text ? [{ category: "PHONE", start: 4, end: 15 }] : [];
    const r = evaluateDetector(wrongCategory, miniCorpus);
    expect(r.byCategory.SSN!.hits).toBe(0);
    expect(r.byCategory.SSN!.recall).toBe(0);
    expect(r.byCategory.SSN!.covered).toBe(1); // masked under the wrong label: no leak
    expect(r.byCategory.SSN!.coverage).toBe(1);
    expect(r.byCategory.SSN!.missedCaseIds).toEqual(["mini-1"]);
    expect(r.byCategory.PHONE!.detected).toBe(1);
    expect(r.byCategory.PHONE!.detectedCorrect).toBe(0);
    expect(r.byCategory.PHONE!.precision).toBe(0);
    // It overlaps an expected span of another category: not a false positive.
    expect(r.totals.falsePositiveSpans).toBe(0);
  });

  it("a half span is a hit but not covered", () => {
    const halfSpan: SpanDetector = (text) =>
      text === miniCorpus[0]!.text ? [{ category: "SSN", start: 4, end: 9 }] : [];
    const r = evaluateDetector(halfSpan, miniCorpus);
    expect(r.byCategory.SSN!.hits).toBe(1);
    expect(r.byCategory.SSN!.recall).toBe(1);
    expect(r.byCategory.SSN!.covered).toBe(0); // second half still leaks
    expect(r.byCategory.SSN!.coverage).toBe(0);
    expect(r.byCategory.SSN!.missedCaseIds).toEqual([]);
    expect(r.byCategory.SSN!.precision).toBe(1);
  });

  it("mapCategory returning null drops a span entirely", () => {
    const noisy: SpanDetector = () => [{ category: "SSN", start: 4, end: 14 }];
    const r = evaluateDetector(noisy, miniCorpus, () => null);
    expect(r.totals.detected).toBe(0);
    expect(r.byCategory.SSN!.recall).toBe(0);
    expect(r.byCategory.SSN!.coverage).toBe(0);
    expect(r.byCategory.SSN!.detected).toBe(0);
    expect(r.totals.negativeCasesFlagged).toBe(0);
  });

  it("locateExpected honors occurrence and throws when a value is missing", () => {
    const dup: MaskCorpusCase = {
      id: "mini-dup",
      text: "ping 555-0147 and again 555-0147 done",
      expected: [
        { category: "PHONE", value: "555-0147" },
        { category: "PHONE", value: "555-0147", occurrence: 1 },
      ],
    };
    const spans = locateExpected(dup);
    expect(spans[0]!.start).toBe(5);
    expect(spans[1]!.start).not.toBe(spans[0]!.start);
    expect(dup.text.slice(spans[1]!.start, spans[1]!.end)).toBe("555-0147");
    expect(() =>
      locateExpected({ id: "mini-missing", text: "nothing here", expected: [{ category: "SSN", value: "987-65-4321" }] }),
    ).toThrow();
  });
});
