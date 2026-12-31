// Every value here is made up.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { BudgetedDetectResult } from "../../src/mask/budgeted-detect.js";
import type { CompiledPattern } from "../../src/mask/extra-patterns.js";

const { runDetectorBudgeted, readSpans, DETECT_BUDGET_MS } = await import(
  "../../src/mask/budgeted-detect.js"
);
const { detectSensitive, MASK_MAX_SCAN_CHARS } = await import("../../src/mask/detector.js");

// ─── Fixtures (all invented) ─────────────────────────────────────────────────

function literalItem(): CompiledPattern {
  return { index: 0, category: "CUSTOM", confidence: "high", regex: /blue lantern 77/giu };
}

/** A pattern built to hang the regex engine. */
function evilItem(pattern: string): CompiledPattern {
  return { index: 0, category: "CUSTOM", confidence: "high", regex: new RegExp(pattern, "giu") };
}

/** An item with no pattern in it at all. */
function brokenItem(): CompiledPattern {
  return { index: 0, category: "CUSTOM", confidence: "high" } as unknown as CompiledPattern;
}

let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  errorSpy.mockRestore();
});

// ─── runDetectorBudgeted ─────────────────────────────────────────────────────

describe("runDetectorBudgeted", () => {
  it("the default budget is the documented 500 ms", () => {
    expect(DETECT_BUDGET_MS).toBe(500);
  });

  it("EMPTY items also run through the worker path: the seam is called", async () => {
    // The old shortcut ran the built-in scan inline; the built-in rules
    // themselves were the slow thing, so now NOTHING runs on the main thread.
    const spans = detectSensitive("SSN 987-65-4321");
    const seen: Array<{ text: string; items: number }> = [];
    const result = await runDetectorBudgeted("some text", [], {
      run: async (text, items) => {
        seen.push({ text, items: items.length });
        return { ok: true, spans };
      },
    });
    expect(result).toEqual({ ok: true, spans });
    expect(seen).toEqual([{ text: "some text", items: 0 }]);
  });

  it("empty items through the REAL worker return exactly the built-in spans", async () => {
    const text = "SSN 987-65-4321 card 4111 1111 1111 1111";
    const result = await runDetectorBudgeted(text, [], { waitMs: 5000 });
    expect(result).toEqual({ ok: true, spans: detectSensitive(text) });
  });

  it("returns spans for a normal item through the REAL worker, and the reply carries no text", async () => {
    const text = "please review Blue Lantern 77 today";
    const result = await runDetectorBudgeted(text, [literalItem()], { waitMs: 5000 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const span = result.spans.find((s) => s.rule === "custom:0");
    expect(span).toBeDefined();
    expect(text.slice(span!.start, span!.end)).toBe("Blue Lantern 77");
    // The reply is offsets and enums only: neither the matched value nor any
    // other part of the input is in it.
    const json = JSON.stringify(result);
    expect(json).not.toContain("Blue Lantern 77");
    expect(json).not.toContain("review");
    expect(json).not.toContain("today");
  });

  it("an evil item inserted directly over 50 KB of B answers too_slow within about the budget, without blocking the main thread", async () => {
    // ~2^98 paths on a text of B with no x. The worker is cut off
    // by the budget and the main thread keeps ticking the whole time.
    const items = [evilItem("B?".repeat(98) + "x")];
    const text = "B".repeat(50_000);
    let ticks = 0;
    const ticker = setInterval(() => {
      ticks += 1;
    }, 50);
    const started = Date.now();
    const result = await runDetectorBudgeted(text, items, { waitMs: 1200 });
    clearInterval(ticker);
    const elapsed = Date.now() - started;
    expect(result).toEqual({ ok: false, reason: "too_slow" });
    // About the budget — the wait really elapsed (the worker really ran and
    // really hung), and it was terminated, not left to run forever.
    expect(elapsed).toBeGreaterThanOrEqual(1000);
    expect(elapsed).toBeLessThan(4000);
    // While the worker was stuck, the main thread was not: the interval kept
    // firing (~24 ticks expected in 1200 ms; 8 leaves room for a loaded runner).
    expect(ticks).toBeGreaterThanOrEqual(8);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("a text over MASK_MAX_SCAN_CHARS answers too_large WITHOUT spawning a worker", async () => {
    const run = vi.fn(async (): Promise<BudgetedDetectResult> => ({ ok: true, spans: [] }));
    const huge = "a".repeat(MASK_MAX_SCAN_CHARS + 1);
    const result = await runDetectorBudgeted(huge, [literalItem()], { run });
    expect(result).toEqual({ ok: false, reason: "too_large" });
    expect(run).not.toHaveBeenCalled(); // refused before any thread was paid for
    // The boundary itself is allowed: exactly the cap is a normal scan.
    const atCap = await runDetectorBudgeted("a".repeat(MASK_MAX_SCAN_CHARS), [literalItem()], {
      run: async () => ({ ok: true, spans: [] }),
    });
    expect(atCap).toEqual({ ok: true, spans: [] });
  });

  it("the 5th concurrent scan is refused busy immediately; a slot frees when one settles", async () => {
    const release: Array<() => void> = [];
    const held = vi.fn(
      () =>
        new Promise<BudgetedDetectResult>((resolve) => {
          release.push(() => resolve({ ok: true, spans: [] }));
        }),
    );
    const firstFour = [0, 1, 2, 3].map(() => runDetectorBudgeted("t", [literalItem()], { run: held }));
    expect(held).toHaveBeenCalledTimes(4);
    const fifth = await runDetectorBudgeted("t", [literalItem()], { run: held });
    expect(fifth).toEqual({ ok: false, reason: "busy" });
    expect(held).toHaveBeenCalledTimes(4); // refused without a spawn
    // Once the four settle, the slot pool is whole again.
    for (const r of release) r();
    expect(await Promise.all(firstFour)).toEqual([
      { ok: true, spans: [] },
      { ok: true, spans: [] },
      { ok: true, spans: [] },
      { ok: true, spans: [] },
    ]);
    const after = await runDetectorBudgeted("t", [literalItem()], {
      run: async () => ({ ok: true, spans: [] }),
    });
    expect(after).toEqual({ ok: true, spans: [] });
  });

  it("an item with no pattern fails closed as too_slow", async () => {
    const result = await runDetectorBudgeted("some text", [brokenItem()], { waitMs: 5000 });
    expect(result).toEqual({ ok: false, reason: "too_slow" });
  });

  it("the run seam replaces the worker and its result is passed through", async () => {
    const spans = detectSensitive("SSN 987-65-4321");
    const seen: Array<{ text: string; items: number }> = [];
    const result = await runDetectorBudgeted("some text", [literalItem()], {
      run: async (text, items) => {
        seen.push({ text, items: items.length });
        return { ok: true, spans };
      },
    });
    expect(result).toEqual({ ok: true, spans });
    expect(seen).toEqual([{ text: "some text", items: 1 }]);
  });

  it("a seam that throws fails closed as too_slow", async () => {
    const result = await runDetectorBudgeted("text", [literalItem()], {
      run: async () => {
        throw new Error("boom");
      },
    });
    expect(result).toEqual({ ok: false, reason: "too_slow" });
  });
});

describe("readSpans (the worker reply validator)", () => {
  it("keeps a sane span and refuses any offset that is not inside the text", () => {
    const good = { ok: true, spans: [{ category: "CUSTOM", confidence: "high", start: 0, end: 5, rule: "custom:0" }] };
    expect(readSpans(good, 5)).toEqual([
      { category: "CUSTOM", confidence: "high", start: 0, end: 5, rule: "custom:0" },
    ]);
    for (const bad of [{ start: 0.5, end: 5 }, { start: -1, end: 5 }, { start: 3, end: 2 }, { start: 0, end: 6 }]) {
      const reply = { ok: true, spans: [{ category: "CUSTOM", confidence: "high", rule: "custom:0", ...bad }] };
      expect(readSpans(reply, 5)).toBeNull();
    }
  });

  it("a worker reply of ok:false (the detector threw inside) reads as a failed scan", async () => {
    // detect-worker.ts catches the detector's now-PROPAGATING internal error
    // and posts { ok: false }; the caller reads that as
    // null spans → too_slow. Fail closed, never a partial answer.
    expect(readSpans({ ok: false }, 5)).toBeNull();
    expect(readSpans({ ok: false, spans: [] }, 5)).toBeNull();
    const result = await runDetectorBudgeted("text", [], {
      waitMs: 5000,
      run: async () => ({ ok: false, reason: "too_slow" }),
    });
    expect(result).toEqual({ ok: false, reason: "too_slow" });
  });
});
