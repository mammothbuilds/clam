// The thread behind safe-read.ts: turns one office file into text.
// It never logs, and an error sends back one of our own fixed sentences only.

import { parentPort, workerData } from "node:worker_threads";
import { readOffice } from "./index.ts";
import { ReadError } from "./xml.ts";

try {
  parentPort?.postMessage({ text: readOffice(Buffer.from(workerData as Uint8Array)) });
} catch (error) {
  parentPort?.postMessage({ refused: error instanceof ReadError ? error.message : "" });
}
