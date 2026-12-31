// Office files come from strangers, and a tiny one can be made to take hours to
// read. So each is read on its own thread, with a limit on time and memory.

import { Worker } from "node:worker_threads";
import { ReadError, SENTENCES } from "./xml.ts";

export const MAX_OFFICE_BYTES = 5 * 1024 * 1024;
const WAIT_MS = 5_000;
const MAX_AT_ONCE = 2;
const TOO_SLOW = "This file took too long to read, so it was not read.";
const BUSY = "Clam is busy reading other files. Try again in a moment.";
const OURS = new Set<string>(Object.values(SENTENCES));

let reading = 0;

/** The text of a Word, Excel or PowerPoint file, or null when it is none of them. Throws only ReadError. */
export async function readOfficeSafely(bytes: Buffer, waitMs = WAIT_MS): Promise<string | null> {
  if (bytes.length > MAX_OFFICE_BYTES) throw new ReadError(SENTENCES.zipSize);
  if (reading >= MAX_AT_ONCE) throw new ReadError(BUSY);
  reading++;
  try {
    return await readInWorker(bytes, waitMs);
  } finally {
    reading--;
  }
}

function readInWorker(bytes: Buffer, waitMs: number): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./read-worker.ts", import.meta.url), {
      workerData: new Uint8Array(bytes),
      env: {},
      resourceLimits: { maxOldGenerationSizeMb: 256 },
    });
    const stop = (): void => {
      clearTimeout(timer);
      void worker.terminate().catch(() => undefined);
    };
    const refuse = (sentence: string): void => {
      stop();
      reject(new ReadError(sentence));
    };
    const timer = setTimeout(() => refuse(TOO_SLOW), waitMs);
    worker.on("message", (answer: { text?: unknown; refused?: unknown }) => {
      if (answer.text !== null && typeof answer.text !== "string") {
        refuse(typeof answer.refused === "string" && OURS.has(answer.refused) ? answer.refused : SENTENCES.unreadable);
        return;
      }
      stop();
      resolve(answer.text);
    });
    worker.on("error", () => refuse(SENTENCES.unreadable));
    worker.on("exit", () => refuse(SENTENCES.unreadable));
  });
}
