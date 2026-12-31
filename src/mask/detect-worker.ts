// The worker behind budgeted-detect.ts: scans one text and sends back only the
// positions of what it found, never the matched text.
//
// It never logs. Any error, including one inside the detector, is answered with
// `{ ok: false }`, which the caller treats as "could not check this".
//
// The detector is loaded at run time with a .js/.ts fallback, because Node's
// built-in TypeScript support does not turn "./detector.js" into detector.ts.

import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parentPort, workerData, type MessagePort } from "node:worker_threads";
import type { CompiledPattern } from "./extra-patterns.js";

/** A compiled custom pattern as it crosses the thread boundary. */
interface WorkerPattern {
  index: number;
  category: string;
  confidence: string;
  source: string;
  flags: string;
}

/** Resolve detector.ts at runtime: the compiled sibling .js, else the .ts source. */
async function importDetector(): Promise<typeof import("./detector.js")> {
  const compiledPath = fileURLToPath(new URL("./detector.js", import.meta.url));
  const sourcePath = compiledPath.replace(/\.js$/, ".ts");
  const url = existsSync(compiledPath)
    ? pathToFileURL(compiledPath)
    : pathToFileURL(sourcePath);
  return (await import(url.href)) as typeof import("./detector.js");
}

/** Rebuild the compiled patterns from the posted rows; throws on anything malformed. */
function compileWorkerPatterns(patterns: readonly unknown[]): CompiledPattern[] {
  const compiled: CompiledPattern[] = [];
  for (const entry of patterns) {
    const p = entry as Partial<WorkerPattern>;
    if (
      typeof p?.index !== "number" ||
      typeof p?.category !== "string" ||
      (p?.confidence !== "high" && p?.confidence !== "low") ||
      typeof p?.source !== "string" ||
      typeof p?.flags !== "string"
    ) {
      throw new Error("bad_worker_pattern"); // fixed code; caught below, never logged
    }
    compiled.push({
      index: p.index,
      category: p.category as CompiledPattern["category"],
      confidence: p.confidence,
      regex: new RegExp(p.source, p.flags),
    });
  }
  return compiled;
}

async function run(port: MessagePort, text: string, patterns: readonly unknown[]): Promise<void> {
  const detector = await importDetector();
  const custom = compileWorkerPatterns(patterns);
  const spans = detector.detectSensitive(text, { custom });
  // Offsets and enums only — the matched text NEVER crosses back.
  port.postMessage({
    ok: true,
    spans: spans.map((span) => ({
      category: span.category,
      confidence: span.confidence,
      start: span.start,
      end: span.end,
      rule: span.rule,
    })),
  });
}

function main(): void {
  const port = parentPort;
  const data = workerData as { text?: unknown; patterns?: unknown } | undefined;
  if (port === null || port === undefined) return;
  if (typeof data?.text !== "string" || !Array.isArray(data?.patterns)) {
    port.postMessage({ ok: false });
    return;
  }
  run(port, data.text, data.patterns).catch(() => {
    try {
      port.postMessage({ ok: false });
    } catch {
      // The caller's wait bounds this worker either way.
    }
  });
}

main();
