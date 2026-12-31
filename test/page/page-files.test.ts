import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { z } from "zod";
import { createMockServer, type MockServer } from "./mock-server.js";
import type { PageState } from "../../src/page/api.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(here, "../../src/page/public");

const pageStateSchema = z.object({
  stopped: z.boolean(),
  logIntact: z.boolean(),
  connections: z.array(
    z.object({
      id: z.string(),
      provider: z.enum(["google", "microsoft"]),
      label: z.string(),
      state: z.enum(["connected", "sign_in_again", "not_set_up", "ready_to_connect"]),
      can: z.array(z.string()),
    }),
  ),
  waiting: z.array(
    z.object({
      id: z.string(),
      at: z.string(),
      who: z.string(),
      what: z.string(),
      details: z.array(z.object({ label: z.string(), value: z.string(), text: z.boolean().optional() })),
      expiresAt: z.string(),
    }),
  ),
  alerts: z.array(
    z.object({
      id: z.string(),
      at: z.string(),
      who: z.string(),
      what: z.string(),
      locked: z.boolean(),
    }),
  ),
  activity: z.array(
    z.object({
      id: z.number(),
      at: z.string(),
      who: z.string(),
      tool: z.string(),
      result: z.enum(["done", "refused", "failed", "waiting"]),
      why: z.string().optional(),
      hidden: z.number().optional(),
    }),
  ),
  settings: z.object({
    perMinute: z.number(),
    perDay: z.number(),
    askBeforeEverySend: z.boolean(),
    askBeforeEvents: z.boolean(),
  }),
});

function read(name: string) {
  return fs.readFileSync(path.join(publicDir, name), "utf8");
}

function idsInHtml(html: string): Set<string> {
  const ids = new Set<string>();
  const re = /\bid=["']([^"']+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    ids.add(m[1]!);
  }
  return ids;
}

describe("page static files", () => {
  const html = read("index.html");
  const js = read("clam.js");

  it("index.html has no inline script, style, or outside addresses", () => {
    expect(html).toMatch(/<script src="\/clam\.js"><\/script>/);
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/i);
    expect(html).not.toMatch(/<style[\s>]/i);
    expect(html).not.toMatch(/\bstyle=/i);
    expect(html).not.toMatch(/https?:\/\//i);
    expect(html).toContain('href="/clam.css"');
    expect(html).toContain('src="/clam.js"');
    expect(html).toContain('content="__PAGE_TOKEN__"');
  });

  it("clam.js avoids unsafe DOM APIs", () => {
    expect(js).not.toMatch(/\binnerHTML\b/);
    expect(js).not.toMatch(/\bouterHTML\b/);
    expect(js).not.toMatch(/\binsertAdjacentHTML\b/);
    expect(js).not.toMatch(/\bdocument\.write\b/);
    expect(js).not.toMatch(/\beval\s*\(/);
  });

  it("every getElementById in clam.js exists in index.html", () => {
    const htmlIds = idsInHtml(html);
    const re = /getElementById\(\s*["']([^"']+)["']\s*\)/g;
    const wanted: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(js))) {
      wanted.push(m[1]!);
    }
    expect(wanted.length).toBeGreaterThan(0);
    for (const id of wanted) {
      expect(htmlIds.has(id), `missing #${id}`).toBe(true);
    }
  });
});

describe("mock server API", () => {
  let mock: MockServer;
  const token = "mock-page-token-7a2b";

  beforeAll(async () => {
    mock = createMockServer(0);
    await new Promise<void>((resolve) => mock.server.listen(0, "127.0.0.1", resolve));
    const addr = mock.server.address();
    if (!addr || typeof addr === "string") {
      throw new Error("no port");
    }
    mock.port = addr.port;
    mock.baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await mock.close();
  });

  async function api(
    method: string,
    path: string,
    body?: unknown,
    useToken = true,
  ) {
    const res = await fetch(`${mock.baseUrl}${path}`, {
      method,
      headers: {
        ...(useToken ? { "x-clam-page": token } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, data };
  }

  it("serves static files and applies page token", async () => {
    const root = await fetch(`${mock.baseUrl}/?case=busy`);
    expect(root.status).toBe(200);
    const text = await root.text();
    expect(text).toContain(token);
    expect(text).not.toContain("__PAGE_TOKEN__");

    const css = await fetch(`${mock.baseUrl}/clam.css`);
    expect(css.status).toBe(200);
    const script = await fetch(`${mock.baseUrl}/clam.js`);
    expect(script.status).toBe(200);
  });

  it("GET /api/state matches PageState", async () => {
    await fetch(`${mock.baseUrl}/?case=busy`);
    const { status, data } = await api("GET", "/api/state");
    expect(status).toBe(200);
    pageStateSchema.parse(data);
  });

  it("POST routes return PageState or connect url", async () => {
    await fetch(`${mock.baseUrl}/?case=waiting`);

    let r = await api("POST", "/api/stop", {});
    expect(r.status).toBe(200);
    expect((r.data as PageState).stopped).toBe(true);

    r = await api("POST", "/api/start", {});
    expect(r.status).toBe(200);
    expect((r.data as PageState).stopped).toBe(false);

    r = await api("POST", "/api/approvals", { id: "wait-55", yes: true });
    expect(r.status).toBe(200);
    expect((r.data as PageState).waiting).toHaveLength(0);

    r = await api("POST", "/api/settings", {
      perMinute: 40,
      perDay: 800,
      askBeforeEverySend: true,
      askBeforeEvents: false,
    });
    expect(r.status).toBe(200);
    expect((r.data as PageState).settings.perMinute).toBe(40);

    await fetch(`${mock.baseUrl}/?case=locked`);
    r = await api("POST", "/api/unlock", { id: "trap-100" });
    expect(r.status).toBe(200);
    expect((r.data as PageState).alerts).toHaveLength(0);

    r = await api("POST", "/api/connections/setup", {
      provider: "google",
      file: '{"client":"mock"}',
    });
    expect(r.status).toBe(200);
    pageStateSchema.parse(r.data);

    r = await api("POST", "/api/connections/setup", {
      provider: "microsoft",
      clientId: "11111111-2222-3333-4444-555555555555",
    });
    expect(r.status).toBe(200);
    pageStateSchema.parse(r.data);

    r = await api("POST", "/api/connections/connect", { provider: "google" });
    expect(r.status).toBe(200);
    expect(r.data).toEqual(
      expect.objectContaining({ url: expect.stringMatching(/^https?:\/\//) }),
    );

    await fetch(`${mock.baseUrl}/?case=busy`);
    const state = (await api("GET", "/api/state")).data as PageState;
    const connId = state.connections[0]!.id;
    r = await api("POST", "/api/connections/disconnect", { id: connId });
    expect(r.status).toBe(200);
    pageStateSchema.parse(r.data);
  });

  it("signedout case returns 401 on API", async () => {
    await fetch(`${mock.baseUrl}/?case=signedout`);
    const { status } = await api("GET", "/api/state");
    expect(status).toBe(401);
  });
});