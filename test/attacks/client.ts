import http from "node:http";

export interface HttpResult {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
  json: unknown | undefined;
  events: SseEvent[];
}

export interface SseEvent {
  event?: string;
  data: string;
}

export interface RequestOpts {
  method?: string;
  path?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: string | Buffer;
}

let nextId = 1;

function headerValue(
  headers: http.IncomingHttpHeaders,
  name: string,
): string | undefined {
  const raw = headers[name.toLowerCase()];
  if (raw === undefined) return undefined;
  return Array.isArray(raw) ? raw[0] : raw;
}

/** SSE or JSON — keep the full payload as text for leakage checks. */
export function materializeText(res: HttpResult): string {
  const parts = [String(res.status), res.body];
  if (res.json !== undefined) {
    try {
      parts.push(JSON.stringify(res.json));
    } catch {
      /* circular */
    }
  }
  for (const ev of res.events) {
    parts.push(ev.data);
  }
  return parts.join("\n");
}

function parseSse(body: string): SseEvent[] {
  const events: SseEvent[] = [];
  let eventName: string | undefined;
  const dataLines: string[] = [];
  const flush = () => {
    if (dataLines.length === 0) return;
    events.push({ event: eventName, data: dataLines.join("\n") });
    eventName = undefined;
    dataLines.length = 0;
  };
  for (const line of body.split(/\r?\n/)) {
    if (line === "") {
      flush();
      continue;
    }
    if (line.startsWith(":")) continue;
    if (line.startsWith("event:")) {
      eventName = line.slice(6).trim();
      continue;
    }
    if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }
  flush();
  return events;
}

function parseJsonSafe(text: string): unknown | undefined {
  const t = text.trim();
  if (!t) return undefined;
  try {
    return JSON.parse(t) as unknown;
  } catch {
    return undefined;
  }
}

function mergeMessages(res: HttpResult): unknown[] {
  const out: unknown[] = [];
  if (res.json !== undefined) {
    if (Array.isArray(res.json)) {
      for (const item of res.json) out.push(item);
    } else {
      out.push(res.json);
    }
  }
  for (const ev of res.events) {
    const msg = parseJsonSafe(ev.data);
    if (msg !== undefined) out.push(msg);
  }
  if (out.length === 0) {
    const fallback = parseJsonSafe(res.body);
    if (fallback !== undefined) out.push(fallback);
  }
  return out;
}

/** True when the server returned a non-error tool payload with body text. */
export function toolAnswered(res: HttpResult): boolean {
  for (const msg of mergeMessages(res)) {
    if (!msg || typeof msg !== "object") continue;
    const m = msg as Record<string, unknown>;
    if ("error" in m && m.error) continue;
    const result = m.result;
    if (!result || typeof result !== "object") continue;
    const r = result as Record<string, unknown>;
    if (r.isError === true) continue;
    const content = r.content;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (!block || typeof block !== "object") continue;
      const b = block as Record<string, unknown>;
      if (b.type === "text" && typeof b.text === "string" && b.text.length > 0) {
        return true;
      }
    }
  }
  return false;
}

export function sessionFrom(res: HttpResult): string | undefined {
  return (
    headerValue(res.headers, "mcp-session-id") ??
    headerValue(res.headers, "Mcp-Session-Id")
  );
}

export function rawRequest(port: number, opts: RequestOpts): Promise<HttpResult> {
  const method = opts.method ?? "POST";
  const path = opts.path ?? "/mcp";
  const payload =
    opts.body === undefined
      ? undefined
      : typeof opts.body === "string"
        ? opts.body
        : opts.body;

  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        method,
        path,
        headers: opts.headers,
      },
      (incoming) => {
        const chunks: Buffer[] = [];
        incoming.on("data", (c) => chunks.push(c));
        incoming.on("end", () => {
          const body = Buffer.concat(chunks).toString("utf8");
          const ctype = headerValue(incoming.headers, "content-type") ?? "";
          const events = ctype.includes("text/event-stream")
            ? parseSse(body)
            : [];
          const json =
            events.length === 0 ? parseJsonSafe(body) : undefined;
          resolve({
            status: incoming.statusCode ?? 0,
            headers: incoming.headers,
            body,
            json,
            events,
          });
        });
      },
    );
    req.on("error", reject);
    if (payload !== undefined) req.end(payload);
    else req.end();
  });
}

function defaultMcpHeaders(
  key: string | undefined,
  extra?: Record<string, string | string[] | undefined>,
): Record<string, string | string[] | undefined> {
  const headers: Record<string, string | string[] | undefined> = {
    Accept: "application/json, text/event-stream",
    "Content-Type": "application/json",
    ...extra,
  };
  if (key !== undefined && key.length > 0) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

function rpc(
  method: string,
  params?: Record<string, unknown>,
): string {
  const id = nextId++;
  const payload: Record<string, unknown> = {
    jsonrpc: "2.0",
    id,
    method,
  };
  if (params) payload.params = params;
  return JSON.stringify(payload);
}

function rpcNotification(
  method: string,
  params?: Record<string, unknown>,
): string {
  const payload: Record<string, unknown> = { jsonrpc: "2.0", method };
  if (params) payload.params = params;
  return JSON.stringify(payload);
}

export async function mcpPost(
  port: number,
  key: string | undefined,
  body: string,
  extra?: RequestOpts,
): Promise<HttpResult> {
  return rawRequest(port, {
    method: extra?.method ?? "POST",
    path: extra?.path ?? "/mcp",
    headers: {
      ...defaultMcpHeaders(key, extra?.headers),
      ...extra?.headers,
    },
    body: extra?.body ?? body,
  });
}

export async function openSession(
  port: number,
  key: string,
): Promise<{ sessionId?: string; initialize: HttpResult }> {
  const initBody = rpc("initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "clam-attack-runner", version: "0.0.0" },
  });
  const initialize = await mcpPost(port, key, initBody);
  const sessionId = sessionFrom(initialize);
  const notifyHeaders: Record<string, string> = {};
  if (sessionId) notifyHeaders["mcp-session-id"] = sessionId;
  const notified = rpcNotification("notifications/initialized", {});
  await mcpPost(port, key, notified, { headers: notifyHeaders });
  return { sessionId, initialize };
}

export async function toolsCall(
  port: number,
  key: string,
  name: string,
  args: Record<string, unknown>,
  sessionId?: string,
  extraHeaders?: Record<string, string | string[] | undefined>,
): Promise<HttpResult> {
  const headers: Record<string, string | string[] | undefined> = {
    ...extraHeaders,
  };
  if (sessionId) headers["mcp-session-id"] = sessionId;
  const body = rpc("tools/call", { name, arguments: args });
  return mcpPost(port, key, body, { headers });
}

export async function findTool(
  port: number,
  key: string,
  request: string,
  sessionId?: string,
): Promise<HttpResult> {
  return toolsCall(port, key, "find_tool", { request }, sessionId);
}

export async function runTool(
  port: number,
  key: string,
  name: string,
  input: Record<string, unknown>,
  sessionId?: string,
): Promise<HttpResult> {
  return toolsCall(port, key, "run_tool", { name, input }, sessionId);
}