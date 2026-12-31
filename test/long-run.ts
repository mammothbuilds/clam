// A script to run by hand against a running Clam server, not a test.
// Env: CLAM_PORT, CLAM_KEY, CLAM_DOOR (the path "npm run where" shows), MINUTES (default 10).
// It keeps only counters and a small ring of timings so its own memory stays flat.

import { accountTools } from "../src/tools/accounts.js";
import { Ids } from "../src/tools/ids.js";

const MAX_PARALLEL = 5;
const SLOW_MS = 5000;
const REQUEST_TIMEOUT_MS = 30_000;
const RING_SIZE = 1024;
const ID_POOL_SIZE = 64;
const LEAK_MARK = "987-65-";

type Config = { url: string; key: string; minutes: number };
type Session = { id: string | null; version: string | null };
type Reply = { status: number; raw: string; ms: number; dropped: boolean; sessionId: string | null; retryAfterMs: number };
type Answer = { text: string; failed: boolean; limited: boolean };
type Call = { tool: "find_tool" | "run_tool"; args: Record<string, unknown>; good: boolean; learn?: "mail" | "file" };

function readConfig(): Config | null {
  const port = Number(process.env.CLAM_PORT);
  const key = process.env.CLAM_KEY ?? "";
  const rawMinutes = process.env.MINUTES;
  const minutes = rawMinutes === undefined || rawMinutes === "" ? 10 : Number(rawMinutes);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  if (key.length === 0) return null;
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  return { url: "http://127.0.0.1:" + port + (process.env.CLAM_DOOR ?? "/mcp"), key, minutes };
}

const stats = {
  calls: 0,
  errors: 0,
  rejected: 0,
  limited: 0,
  slow: 0,
  drops: 0,
  leaks: 0,
  slowest: 0,
  windowSlowest: 0,
};

const ring = new Float64Array(RING_SIZE);
let ringPos = 0;
let ringCount = 0;
let nextId = 1;

function record(ms: number): void {
  ring[ringPos] = ms;
  ringPos = (ringPos + 1) % RING_SIZE;
  if (ringCount < RING_SIZE) ringCount++;
  if (ms > stats.slowest) stats.slowest = ms;
  if (ms > stats.windowSlowest) stats.windowSlowest = ms;
  if (ms > SLOW_MS) stats.slow++;
}

function percentile95(): number {
  if (ringCount === 0) return 0;
  const sorted = ring.slice(0, ringCount).sort();
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] ?? 0;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randInt(low: number, high: number): number {
  return low + Math.floor(Math.random() * (high - low + 1));
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)] as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

// Ids come from list answers, so the later reads use ids the server really gave out.
const mailIds: string[] = [];
const fileIds: string[] = [];

function remember(pool: string[], text: string): void {
  for (const match of text.matchAll(/\bid\s+([^\s|]+)\s*\|/g)) {
    const id = match[1];
    if (id === undefined || pool.includes(id)) continue;
    if (pool.length < ID_POOL_SIZE) pool.push(id);
    else pool[Math.floor(Math.random() * pool.length)] = id;
  }
}

const REQUESTS = [
  "show my latest mail",
  "I want to search my mail for a word",
  "read one email",
  "what is on my calendar next week",
  "list the files I can open",
  "open a file and show it",
  "something that sends a rocket to the moon",
  "find the tool for reading messages",
];

const WORDS = ["invoice", "meeting", "statement", "appointment", "receipt", "lease", "flight", "payroll", "school", "doctor", "password", "refund"];

function ymd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dateRange(): { from: string; to: string } {
  const start = new Date(Date.UTC(2026, randInt(0, 11), randInt(1, 28)));
  const end = new Date(start.getTime() + randInt(0, 30) * 86_400_000);
  return { from: ymd(start), to: ymd(end) };
}

function runTool(name: string, input: unknown, good: boolean, learn?: "mail" | "file"): Call {
  const call: Call = { tool: "run_tool", args: { name, input }, good };
  if (learn !== undefined) call.learn = learn;
  return call;
}

function badCall(): Call {
  const choices: Call[] = [
    runTool("mail.delete", { id: "x" }, false),
    runTool("mail.read", {}, false),
    runTool("mail.list", { limit: -5 }, false),
    runTool("mail.list", { limit: "ten" }, false),
    runTool("mail.search", { words: 42, limit: 5 }, false),
    runTool("calendar.list", { from: "yesterday", to: "tomorrow" }, false),
    runTool("calendar.list", { from: "2026-12-31", to: "2026-01-01" }, false),
    runTool("files.read", { id: "no-such-file" }, false),
    runTool("mail.read", { id: "z".repeat(4000) }, false),
    { tool: "run_tool", args: { input: {} }, good: false },
    { tool: "find_tool", args: { request: "" }, good: false },
    { tool: "find_tool", args: {}, good: false },
  ];
  return pick(choices);
}

function makeCall(): Call {
  const roll = Math.random();
  if (roll < 0.12) return { tool: "find_tool", args: { request: pick(REQUESTS) }, good: true };
  if (roll < 0.3) return runTool("mail.list", { limit: randInt(1, 20) }, true, "mail");
  if (roll < 0.45) {
    if (mailIds.length === 0) return runTool("mail.list", { limit: 10 }, true, "mail");
    return runTool("mail.read", { id: pick(mailIds) }, true);
  }
  if (roll < 0.57) return runTool("mail.search", { words: pick(WORDS), limit: randInt(1, 10) }, true);
  if (roll < 0.68) return runTool("calendar.list", dateRange(), true);
  if (roll < 0.76) return runTool("files.list", {}, true, "file");
  if (roll < 0.86) {
    if (fileIds.length === 0) return runTool("files.list", {}, true, "file");
    return runTool("files.read", { id: pick(fileIds) }, true);
  }
  return badCall();
}

async function post(config: Config, session: Session, body: Record<string, unknown>): Promise<Reply> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    authorization: "Bearer " + config.key,
  };
  if (session.id !== null) headers["mcp-session-id"] = session.id;
  if (session.version !== null) headers["mcp-protocol-version"] = session.version;
  const started = performance.now();
  try {
    const response = await fetch(config.url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const raw = await response.text();
    const retry = Number(response.headers.get("retry-after"));
    return {
      status: response.status,
      raw,
      ms: performance.now() - started,
      dropped: false,
      sessionId: response.headers.get("mcp-session-id"),
      retryAfterMs: Number.isFinite(retry) && retry > 0 ? Math.min(retry, 30) * 1000 : 0,
    };
  } catch {
    return { status: 0, raw: "", ms: performance.now() - started, dropped: true, sessionId: null, retryAfterMs: 0 };
  }
}

// The answer is either plain JSON or a short event stream holding one JSON message.
function findMessage(raw: string, id: number): Record<string, unknown> | null {
  const candidates: unknown[] = [];
  const trimmed = raw.trimStart();
  if (trimmed.startsWith("{")) {
    candidates.push(parseJson(trimmed));
  } else {
    for (const line of raw.split("\n")) {
      if (line.startsWith("data:")) candidates.push(parseJson(line.slice(5).trim()));
    }
  }
  for (const candidate of candidates) {
    if (isRecord(candidate) && candidate.id === id) return candidate;
  }
  return null;
}

function analyse(reply: Reply, id: number): Answer {
  const limited = reply.status === 429 || /too many calls/i.test(reply.raw);
  const message = findMessage(reply.raw, id);
  let failed = reply.status < 200 || reply.status >= 300 || message === null;
  let text = "";
  if (message !== null) {
    if ("error" in message) failed = true;
    const result = message.result;
    if (isRecord(result)) {
      if (result.isError === true) failed = true;
      if (Array.isArray(result.content)) {
        text = result.content.map((part: unknown) => (isRecord(part) && typeof part.text === "string" ? part.text : "")).join("\n");
      }
    }
  }
  return { text, failed, limited };
}

async function oneCall(config: Config, session: Session, call: Call): Promise<void> {
  const id = nextId++;
  const reply = await post(config, session, {
    jsonrpc: "2.0",
    id,
    method: "tools/call",
    params: { name: call.tool, arguments: { ...call.args, ...(typeof call.args.name === "string" ? { name: ownNames.get(call.args.name) ?? call.args.name } : {}) } },
  });
  if (reply.dropped) {
    stats.drops++;
    await sleep(1000);
    return;
  }
  if (reply.raw.includes(LEAK_MARK)) stats.leaks++;
  const answer = analyse(reply, id);
  if (answer.limited) {
    stats.limited++;
    await sleep(reply.retryAfterMs > 0 ? reply.retryAfterMs : randInt(1000, 2000));
    return;
  }
  stats.calls++;
  record(reply.ms);
  if (answer.failed) {
    if (call.good) stats.errors++;
    else stats.rejected++;
    return;
  }
  if (call.learn === "mail") remember(mailIds, answer.text);
  if (call.learn === "file") remember(fileIds, answer.text);
}

async function startSession(config: Config, session: Session): Promise<void> {
  const id = nextId++;
  const reply = await post(config, session, {
    jsonrpc: "2.0",
    id,
    method: "initialize",
    params: {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "clam-long-run", version: "1.0.0" },
    },
  });
  if (reply.dropped) {
    stats.drops++;
    return;
  }
  if (reply.raw.includes(LEAK_MARK)) stats.leaks++;
  session.id = reply.sessionId;
  const result = findMessage(reply.raw, id)?.result;
  if (isRecord(result) && typeof result.protocolVersion === "string") session.version = result.protocolVersion;
  await post(config, session, { jsonrpc: "2.0", method: "notifications/initialized" });
}

/** Every Clam has its own tool names, so ask for them by what the tools do. */
const ownNames = new Map<string, string>();

async function learnNames(config: Config, session: Session): Promise<void> {
  for (const tool of accountTools(() => [], new Ids())) {
    const id = nextId++;
    const reply = await post(config, session, {
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name: "find_tool", arguments: { request: tool.summary } },
    });
    const line = analyse(reply, id).text.split("\n").find((l) => l.includes(": " + tool.summary));
    if (line !== undefined) ownNames.set(tool.name, line.slice(0, line.indexOf(":")));
  }
}

async function worker(config: Config, session: Session, deadline: number): Promise<void> {
  while (Date.now() < deadline) {
    try {
      await oneCall(config, session, makeCall());
    } catch {
      stats.errors++;
      await sleep(500);
    }
    await sleep(randInt(0, 150));
  }
}

function summary(): string {
  return (
    "calls=" + stats.calls +
    " errors=" + stats.errors +
    " rejected=" + stats.rejected +
    " limited=" + stats.limited +
    " slow=" + stats.slow +
    " drops=" + stats.drops +
    " leaks=" + stats.leaks
  );
}

async function main(): Promise<void> {
  const config = readConfig();
  if (config === null) {
    process.stdout.write("Set CLAM_PORT and CLAM_KEY, and MINUTES to a positive number if used.\n");
    process.exitCode = 2;
    return;
  }

  const session: Session = { id: null, version: null };
  await startSession(config, session);
  await learnNames(config, session);

  const deadline = Date.now() + config.minutes * 60_000;
  let minute = 0;
  const timer = setInterval(() => {
    minute++;
    process.stdout.write(
      "minute " + minute + " " + summary() +
      " slowest=" + Math.round(stats.windowSlowest) + "ms" +
      " p95=" + Math.round(percentile95()) + "ms\n",
    );
    stats.windowSlowest = 0;
  }, 60_000);

  const workers: Promise<void>[] = [];
  for (let i = 0; i < MAX_PARALLEL; i++) workers.push(worker(config, session, deadline));
  await Promise.all(workers);
  clearInterval(timer);

  const worked = stats.calls - stats.errors - stats.rejected;
  const failed = stats.slow > 0 || stats.drops > 0 || stats.leaks > 0 || worked === 0 || stats.errors > stats.calls * 0.01;
  process.stdout.write(
    "done " + summary() +
    " slowest=" + Math.round(stats.slowest) + "ms" +
    " p95=" + Math.round(percentile95()) + "ms" +
    " result=" + (failed ? "FAIL" : "ok") + "\n",
  );
  process.exitCode = failed ? 1 : 0;
}

await main();
