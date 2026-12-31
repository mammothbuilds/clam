// ─── mask-detector scoring harness (pure functions, no I/O) ────
//
// Measures ANY detector that returns spans against the labelled fake-sensitive
// corpus in ./fixtures/corpus.js.
//
// SCORING RULES (normative):
//   - Detected spans pass through `mapCategory` first when one is given; a span
//     mapped to null is dropped entirely (it counts nowhere). Spans with
//     end <= start, or non-integer bounds, are dropped as degenerate — a
//     zero-width span shares no character with anything.
//   - HIT: an expected span is a hit when a detected span of the SAME category
//     overlaps it (they share at least one character: detStart < expEnd and
//     expStart < detEnd).
//   - COVERED: an expected span is covered when the union of ALL detected spans
//     (any category, after mapping) covers every character of the expected
//     value. Coverage is the leak figure: a value masked under the wrong
//     category still does not leak, a value only half covered does.
//   - recall = hits / expected; coverage = covered / expected. For a category
//     with 0 expected spans, recall and coverage are 1.
//   - CORRECT (for precision): a detected span is correct when it overlaps an
//     expected span of the same category. precision = detectedCorrect /
//     detected; 1 when detected is 0.
//   - falsePositiveSpans = detected spans that overlap NO expected span of any
//     category. A span overlapping an expected span of a different category is
//     neither correct nor a false positive.
//   - negativeCasesFlagged = negative cases (expected: []) where the detector
//     returned at least one (non-dropped) span; their ids land in
//     negativeCaseIdsFlagged.
//   - missedCaseIds = ids of cases holding an expected span of the category
//     that is not a hit; sorted, unique.
//   - recall, coverage and precision are rounded to 4 decimal places.
//
// `byCategory` always has a row for every MASK_EVAL_CATEGORIES entry (a row
// with 0 expected scores recall/coverage 1 by the rule above); categories a
// detector produces that are not corpus categories get extra rows appended.

import {
  MASK_EVAL_CATEGORIES,
  type MaskCorpusCase,
  type MaskEvalCategory,
} from "./fixtures/corpus.js";

export interface DetectedSpan {
  category: string;
  /** Start index in the scanned text. */
  start: number;
  /** End index (exclusive). */
  end: number;
}

/** Any detector that returns character spans can be measured by this harness. */
export type SpanDetector = (text: string) => DetectedSpan[];

export interface CategoryScore {
  category: string;
  expected: number;
  hits: number;
  covered: number;
  detected: number;
  detectedCorrect: number;
  recall: number;
  coverage: number;
  precision: number;
  missedCaseIds: string[];
}

export interface EvalReport {
  cases: number;
  negatives: number;
  byCategory: Record<string, CategoryScore>;
  totals: {
    expected: number;
    hits: number;
    covered: number;
    detected: number;
    detectedCorrect: number;
    falsePositiveSpans: number;
    negativeCasesFlagged: number;
    negativeCaseIdsFlagged: string[];
  };
}

// ─── Expected-span location ─────────────────────────────────────────────────

/**
 * Resolve every expected value of a case to concrete [start, end) bounds.
 * Throws when a value is not found at its (0-based) occurrence — a corpus
 * whose labels do not match its own text cannot be trusted to score anything.
 * The error message carries ids and categories only, never a value.
 */
export function locateExpected(
  c: MaskCorpusCase,
): Array<{ category: MaskEvalCategory; start: number; end: number }> {
  const spans: Array<{ category: MaskEvalCategory; start: number; end: number }> = [];
  for (const e of c.expected) {
    const occurrence = e.occurrence ?? 0;
    let at = -1;
    for (let seen = 0; seen <= occurrence; seen++) {
      const from = at < 0 ? 0 : at + e.value.length;
      at = c.text.indexOf(e.value, from);
      if (at < 0) {
        throw new Error(
          `corpus case ${c.id}: ${e.category} value not found at occurrence ${occurrence}`,
        );
      }
    }
    spans.push({ category: e.category, start: at, end: at + e.value.length });
  }
  return spans;
}

// ─── Scoring ────────────────────────────────────────────────────────────────

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** True when the union of `spans` covers every character of [start, end). */
function coveredByUnion(spans: DetectedSpan[], start: number, end: number): boolean {
  const intervals = spans
    .map((s) => [s.start, s.end] as [number, number])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let cursor = start;
  for (const [s, e] of intervals) {
    if (e <= cursor) continue;
    if (s > cursor) return false;
    cursor = e;
    if (cursor >= end) return true;
  }
  return cursor >= end;
}

const round4 = (x: number): number => Math.round(x * 10000) / 10000;

interface ScoreRow {
  category: string;
  expected: number;
  hits: number;
  covered: number;
  detected: number;
  detectedCorrect: number;
  missedIds: Set<string>;
}

function makeRow(category: string): ScoreRow {
  return {
    category,
    expected: 0,
    hits: 0,
    covered: 0,
    detected: 0,
    detectedCorrect: 0,
    missedIds: new Set<string>(),
  };
}

export function evaluateDetector(
  detector: SpanDetector,
  cases: readonly MaskCorpusCase[],
  mapCategory?: (raw: string) => string | null,
): EvalReport {
  const rows = new Map<string, ScoreRow>();
  const row = (category: string): ScoreRow => {
    const existing = rows.get(category);
    if (existing) return existing;
    const created = makeRow(category);
    rows.set(category, created);
    return created;
  };
  // Canonical category order first, so the report reads in corpus order.
  for (const category of MASK_EVAL_CATEGORIES) row(category);

  const totals = {
    expected: 0,
    hits: 0,
    covered: 0,
    detected: 0,
    detectedCorrect: 0,
    falsePositiveSpans: 0,
    negativeCasesFlagged: 0,
    negativeCaseIdsFlagged: new Set<string>(),
  };
  let caseCount = 0;
  let negatives = 0;

  for (const c of cases) {
    caseCount += 1;
    const isNegative = c.expected.length === 0;
    if (isNegative) negatives += 1;

    const expSpans = locateExpected(c);

    // Map (and drop) the detector's spans before any counting.
    const mapped: DetectedSpan[] = [];
    for (const s of detector(c.text) ?? []) {
      if (
        !s ||
        typeof s.category !== "string" ||
        !Number.isSafeInteger(s.start) ||
        !Number.isSafeInteger(s.end) ||
        s.end <= s.start
      ) {
        continue;
      }
      const category = mapCategory ? mapCategory(s.category) : s.category;
      if (category === null || category === undefined) continue;
      mapped.push({ category, start: s.start, end: s.end });
    }

    for (const e of expSpans) {
      const r = row(e.category);
      r.expected += 1;
      totals.expected += 1;
      const hit = mapped.some((m) => m.category === e.category && overlaps(m.start, m.end, e.start, e.end));
      if (hit) {
        r.hits += 1;
        totals.hits += 1;
      } else {
        r.missedIds.add(c.id);
      }
      if (coveredByUnion(mapped, e.start, e.end)) {
        r.covered += 1;
        totals.covered += 1;
      }
    }

    for (const m of mapped) {
      const r = row(m.category);
      r.detected += 1;
      totals.detected += 1;
      const correct = expSpans.some((e) => e.category === m.category && overlaps(m.start, m.end, e.start, e.end));
      if (correct) {
        r.detectedCorrect += 1;
        totals.detectedCorrect += 1;
      } else if (!expSpans.some((e) => overlaps(m.start, m.end, e.start, e.end))) {
        totals.falsePositiveSpans += 1;
      }
    }

    if (isNegative && mapped.length > 0) {
      totals.negativeCasesFlagged += 1;
      totals.negativeCaseIdsFlagged.add(c.id);
    }
  }

  const byCategory: Record<string, CategoryScore> = {};
  for (const r of rows.values()) {
    byCategory[r.category] = {
      category: r.category,
      expected: r.expected,
      hits: r.hits,
      covered: r.covered,
      detected: r.detected,
      detectedCorrect: r.detectedCorrect,
      recall: r.expected > 0 ? round4(r.hits / r.expected) : 1,
      coverage: r.expected > 0 ? round4(r.covered / r.expected) : 1,
      precision: r.detected > 0 ? round4(r.detectedCorrect / r.detected) : 1,
      missedCaseIds: [...r.missedIds].sort(),
    };
  }

  return {
    cases: caseCount,
    negatives,
    byCategory,
    totals: {
      ...totals,
      negativeCaseIdsFlagged: [...totals.negativeCaseIdsFlagged].sort(),
    },
  };
}

/** A detector that returns the union of the spans of every given detector (for a pattern pass plus a second pass). */
export function unionDetector(...detectors: SpanDetector[]): SpanDetector {
  return (text) => {
    const out: DetectedSpan[] = [];
    const seen = new Set<string>();
    for (const detector of detectors) {
      for (const span of detector(text) ?? []) {
        const key = `${span.category}\u0000${span.start}\u0000${span.end}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(span);
      }
    }
    return out.sort((a, b) => a.start - b.start || a.end - b.end);
  };
}

// ─── Reporting ──────────────────────────────────────────────────────────────

const pct = (v: number): string => `${(v * 100).toFixed(1)}%`;

/**
 * Plain-text table: category, expected, hits, recall %, coverage %,
 * precision %, then totals. Category names and numbers ONLY — never a case
 * text, never a value from the corpus.
 */
export function formatReport(report: EvalReport): string {
  const nameW = 14;
  const numW = 9;
  const pctW = 10;
  const header = [
    "category".padEnd(nameW),
    "expected".padStart(numW),
    "hits".padStart(numW),
    "recall %".padStart(pctW),
    "coverage %".padStart(pctW),
    "precision %".padStart(pctW),
  ].join(" ");
  const lines: string[] = [header, "-".repeat(header.length)];
  for (const category of Object.keys(report.byCategory)) {
    const s = report.byCategory[category];
    if (!s) continue;
    lines.push(
      [
        category.padEnd(nameW),
        String(s.expected).padStart(numW),
        String(s.hits).padStart(numW),
        pct(s.recall).padStart(pctW),
        pct(s.coverage).padStart(pctW),
        pct(s.precision).padStart(pctW),
      ].join(" "),
    );
  }
  const t = report.totals;
  lines.push("");
  lines.push(
    `totals: expected=${t.expected} hits=${t.hits} covered=${t.covered} detected=${t.detected} detectedCorrect=${t.detectedCorrect} falsePositiveSpans=${t.falsePositiveSpans} negativeCasesFlagged=${t.negativeCasesFlagged}`,
  );
  lines.push(`cases=${report.cases} negatives=${report.negatives}`);
  return lines.join("\n");
}
