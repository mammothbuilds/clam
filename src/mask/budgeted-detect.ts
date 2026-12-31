// Runs the detector on a worker thread, inside a time budget.
//
// A slow or stuck scan must never freeze the server, so every scan runs on its
// own thread (detect-worker.ts). The caller waits at most its budget (500 ms by
// default), then the worker is stopped and the answer is "too_slow".
//
// Two more limits answer before a thread starts:
//   - text longer than MASK_MAX_SCAN_CHARS -> "too_large"
//   - too many scans at once               -> "busy"
//
// RULE FOR CALLERS: every `ok: false` means "could not check this", so the text
// must not go out. The worker sends back positions only, never the text itself,
// and nothing here is ever logged.

import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Worker } from "node:worker_threads";
import type { CompiledPattern } from "./extra-patterns.js";
import { MASK_MAX_SCAN_CHARS, type MaskConfidence, type MaskSpan } from "./detector.js";

/** How long a caller waits for one scan (ms). */
export const DETECT_BUDGET_MS = 500;

/** At most this many scans at once. The next one is refused with "busy". */
const MAX_IN_FLIGHT = 4;

export type BudgetedDetectResult =
  | { ok: true; spans: MaskSpan[] }
  | { ok: false; reason: "too_slow" | "too_large" | "busy" };

export interface BudgetedDetectOptions {
  /** How long to wait for the worker before terminate()ing it. */
  waitMs?: number;
  /**
   * Test seam replacing the worker (production callers pass nothing and get
   * exactly the real worker with the production bounds, so the seam cannot
   * weaken the budget or the caps).
   */
  run?: (
    text: string,
    items: readonly CompiledPattern[],
  ) => Promise<BudgetedDetectResult>;
}

/** How many detection runs this module currently has in flight. */
let inFlight = 0;

let cachedWorkerUrl: URL | null = null;

/** The compiled detect-worker.js when there is one, else the .ts source, which Node runs directly. */
function detectWorkerUrl(): URL {
  if (cachedWorkerUrl) return cachedWorkerUrl;
  const compiledPath = fileURLToPath(new URL("./detect-worker.js", import.meta.url));
  const url = existsSync(compiledPath)
    ? pathToFileURL(compiledPath)
    : pathToFileURL(compiledPath.replace(/\.js$/, ".ts"));
  cachedWorkerUrl = url;
  return url;
}

/** An injected bound is honoured only when it is a positive finite number. */
function pickWaitMs(override: unknown): number {
  return typeof override === "number" && Number.isFinite(override) && override > 0
    ? override
    : DETECT_BUDGET_MS;
}

/**
 * Read the worker's reply; anything malformed reads as a timeout (null).
 * Exported for the tests — this is the validator of the worker's answer, and
 * a span that is not a sane offset pair INSIDE the text (integers, start >= 0,
 * end >= start, end <= textLength) is a malformed reply, never a span.
 */
export function readSpans(message: unknown, textLength: number): MaskSpan[] | null {
  if (typeof message !== "object" || message === null) return null;
  const reply = message as { ok?: unknown; spans?: unknown };
  if (reply.ok !== true || !Array.isArray(reply.spans)) return null;
  const spans: MaskSpan[] = [];
  for (const entry of reply.spans) {
    if (typeof entry !== "object" || entry === null) return null;
    const span = entry as Record<string, unknown>;
    if (
      typeof span.category !== "string" ||
      (span.confidence !== "high" && span.confidence !== "low") ||
      typeof span.start !== "number" ||
      !Number.isInteger(span.start) ||
      span.start < 0 ||
      typeof span.end !== "number" ||
      !Number.isInteger(span.end) ||
      span.end < span.start ||
      span.end > textLength ||
      typeof span.rule !== "string"
    ) {
      return null;
    }
    spans.push({
      category: span.category as MaskSpan["category"],
      confidence: span.confidence as MaskConfidence,
      start: span.start,
      end: span.end,
      rule: span.rule,
    });
  }
  return spans;
}

/**
 * Run the scan in a worker, waiting at most `waitMs`. A worker that cannot
 * start, crashes, answers nonsense or runs over time all resolve "too_slow".
 */
function runInWorker(
  text: string,
  items: readonly CompiledPattern[],
  waitMs: number,
): Promise<BudgetedDetectResult> {
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(detectWorkerUrl(), {
        workerData: {
          text,
          patterns: items.map((entry) => ({
            index: entry.index,
            category: entry.category,
            confidence: entry.confidence,
            source: entry.regex.source,
            flags: entry.regex.flags,
          })),
        },
      });
    } catch {
      resolve({ ok: false, reason: "too_slow" }); // could not start: fail closed
      return;
    }
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (spans: MaskSpan[] | null): void => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      void worker.terminate().catch(() => undefined);
      resolve(spans === null ? { ok: false, reason: "too_slow" } : { ok: true, spans });
    };
    worker.on("message", (message: unknown) => {
      finish(readSpans(message, text.length));
    });
    worker.on("error", () => {
      finish(null);
    });
    worker.on("exit", () => {
      finish(null);
    });
    timer = setTimeout(() => {
      finish(null);
    }, waitMs);
  });
}

/**
 * Scan `text` with the built-in rules plus `items`. Never throws, never logs.
 * Every `ok: false` must be treated as "could not check this".
 */
export async function runDetectorBudgeted(
  text: string,
  items: readonly CompiledPattern[],
  opts?: BudgetedDetectOptions,
): Promise<BudgetedDetectResult> {
  if (text.length > MASK_MAX_SCAN_CHARS) {
    // Too big to scan inside any honest budget: refuse without spawning
    // (the route's own smaller cap usually answers first).
    return { ok: false, reason: "too_large" };
  }
  if (inFlight >= MAX_IN_FLIGHT) {
    return { ok: false, reason: "busy" };
  }
  inFlight++;
  try {
    const waitMs = pickWaitMs(opts?.waitMs);
    const run =
      opts?.run ??
      ((t: string, i: readonly CompiledPattern[]) => runInWorker(t, i, waitMs));
    return await run(text, items);
  } catch {
    return { ok: false, reason: "too_slow" }; // any surprise fails closed
  } finally {
    inFlight--;
  }
}
