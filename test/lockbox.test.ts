// The lockbox rules: every install makes its own keys, there is no key in the
// code, and a key that went in is never shown again.
// Everything runs against practice services on this computer, with made-up keys.

import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Box } from "../src/box/box.js";
import { loadMasterKey, masterKeyFromEnvironment, windowsLock } from "../src/box/master-key.js";
import type { PageState, ServiceCard } from "../src/page/api.js";
import { makePageLink } from "../src/page/pass.js";
import { practiceProvider } from "./fakes/practice-provider.js";
import { PRACTICE_AIRTABLE_KEY, PRACTICE_API_KEY, PRACTICE_MCP_KEY, PRACTICE_NOTION_KEY, PRACTICE_ZOHO, practiceServices } from "./fakes/practice-services.js";
import { KEY, openClam } from "./open-clam.js";

let clam: Awaited<ReturnType<typeof openClam>>;
let there: Awaited<ReturnType<typeof practiceProvider>>;
let more: Awaited<ReturnType<typeof practiceServices>>;
let who: { cookie: string; token: string };
beforeEach(async () => {
  there = await practiceProvider();
  more = await practiceServices();
  clam = await openClam({ providers: there.providers, places: more.places, lists: more.lists, readOnly: true });
  who = await enter();
});
afterEach(() => { clam.close(); there.close(); more.close(); });

type Headers = Record<string, string>;
function send(method: string, path: string, headers: Headers = {}, body?: string) {
  return new Promise<{ status: number; headers: Record<string, any>; text: string }>((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port: clam.port, method, path, headers: { host: `clam.localhost:${clam.port}`, ...headers } }, (res) => {
      let text = "";
      res.on("data", (d) => (text += d));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, text }));
    });
    req.on("error", reject);
    req.end(body);
  });
}
const pathOf = (link: string) => { const u = new URL(link); return u.pathname + u.search; };
const go = (address: string) => send("GET", pathOf(address), { host: new URL(address).host });
async function enter() {
  const res = await send("GET", pathOf(makePageLink(clam.pageKey, clam.port)));
  const cookie = String(res.headers["set-cookie"]?.[0]).split(";")[0]!;
  const page = await send("GET", "/", { cookie });
  return { cookie, token: /name="clam-page" content="([^"]*)"/.exec(page.text)![1]! };
}
const post = async (path: string, body: unknown) => {
  const res = await send("POST", path, { cookie: who.cookie, "x-clam-page": who.token, origin: `http://clam.localhost:${clam.port}`, "content-type": "application/json" }, JSON.stringify(body));
  return { status: res.status, body: JSON.parse(res.text), text: res.text };
};
const stateText = async () => (await send("GET", "/api/state", { cookie: who.cookie })).text;
const state = async () => JSON.parse(await stateText()) as PageState;
const card = async (id: string) => (await state()).services.find((c) => c.id === id) as ServiceCard;
const ask = async (name: string, input: unknown = {}) => {
  const res = await send("POST", "/mcp", { host: `127.0.0.1:${clam.port}`, authorization: `Bearer ${KEY}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
    JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "run_tool", arguments: { name, input } } }));
  return res.text;
};
/** Everything Clam wrote down, as one text, to look for things that must not be in it. */
const everything = async () => (await stateText()) + JSON.stringify(clam.log.recent());


describe("two fresh installs side by side", () => {
  let folders: string[] = [];
  afterEach(() => { for (const f of folders) rmSync(f, { recursive: true, force: true }); folders = []; });
  const install = () => {
    const folder = mkdtempSync(join(tmpdir(), "clam-install-"));
    folders.push(folder);
    // The real thing: on Windows the key is locked by Windows itself.
    const master = loadMasterKey(join(folder, "master.key"), false, process.platform === "win32" ? windowsLock : { lock: (b) => Buffer.from(b.map((x) => x ^ 90)), unlock: (b) => Buffer.from(b.map((x) => x ^ 90)) });
    const box = new Box(join(folder, "clam.db"), master.key);
    return { folder, master, box };
  };

  it("never get the same lockbox key, and one cannot open the other's box", () => {
    const a = install();
    const b = install();
    expect([a.master.fresh, b.master.fresh, a.box.fresh, b.box.fresh]).toEqual([true, true, true, true]);
    expect(a.master.key.equals(b.master.key)).toBe(false);
    // The key is not in its own file as it is, and the two files differ.
    const fileA = readFileSync(join(a.folder, "master.key"));
    const fileB = readFileSync(join(b.folder, "master.key"));
    expect(fileA.includes(a.master.key)).toBe(false);
    expect(fileA.equals(fileB)).toBe(false);
    // The same secret under the same name looks different in each box.
    a.box.put("svc:airtable", { key: PRACTICE_AIRTABLE_KEY });
    b.box.put("svc:airtable", { key: PRACTICE_AIRTABLE_KEY });
    expect(a.box.nameInFile("svc:airtable")).not.toBe(b.box.nameInFile("svc:airtable"));
    const rows = (box: Box) => JSON.stringify(box.db.prepare("SELECT * FROM things").all()) + JSON.stringify(box.db.prepare("SELECT * FROM customers").all());
    expect(rows(a.box)).not.toBe(rows(b.box));
    expect(rows(a.box)).not.toContain(PRACTICE_AIRTABLE_KEY);
    expect(rows(a.box)).not.toContain("airtable");
    a.box.close();
    b.box.close();
    // B's key does not open A's box.
    expect(() => new Box(join(a.folder, "clam.db"), b.master.key)).toThrow();
    for (const f of readdirSync(a.folder)) expect(readFileSync(join(a.folder, f)).includes(Buffer.from(PRACTICE_AIRTABLE_KEY))).toBe(false);
  }, 60_000);

  it("will not start with a missing, short or made-up lockbox key", () => {
    const a = install();
    a.box.close();
    expect(() => loadMasterKey(join(a.folder, "gone.key"), true)).toThrow(/missing/);
    for (const bad of [undefined, "", "0", "clam", "x".repeat(64)]) {
      if (bad === undefined) delete process.env.CLAM_MASTER_KEY;
      else process.env.CLAM_MASTER_KEY = bad;
      expect(() => masterKeyFromEnvironment()).toThrow(/64 hex/);
    }
    expect(() => new Box(":memory:", randomBytes(16))).toThrow(/32 bytes/);
  }, 60_000);
});

describe("the code holds no key", () => {
  it("has nothing that looks like a ready-made key in src or scripts", () => {
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const at = join(dir, name);
        if (statSync(at).isDirectory()) walk(at);
        else if (/\.(ts|js|ps1|json|html|css)$/.test(name)) {
          const text = readFileSync(at, "utf8");
          // 32 bytes or more written out as hex or base64, or a key assigned as text.
          for (const m of text.matchAll(/\b[0-9a-f]{64,}\b|\b[A-Za-z0-9+/_-]{43,}={0,2}(?![A-Za-z0-9+/_-])/g)) {
            if (/^[a-z]+(?:[A-Z][a-z]+)+$|^[A-Za-z_/-]+$/.test(m[0])) continue; // a long name or path, not a key
            found.push(`${at}: ${m[0].slice(0, 12)}...`);
          }
        }
      }
    };
    walk("src");
    walk("scripts");
    expect(found).toEqual([]);
  });
});

describe("a key that went in is never shown again", () => {
  it("is in no page answer, AI answer, log line, error or console line", async () => {
    const printed: string[] = [];
    const spies = (["log", "error", "warn", "info"] as const).map((k) => vi.spyOn(console, k).mockImplementation((...a: unknown[]) => { printed.push(a.map(String).join(" ")); }));
    const seen: string[] = [];
    const keep = async <T extends { text: string }>(p: Promise<T>) => { const r = await p; seen.push(r.text); return r; };
    try {
      await keep(post("/api/services/key", { service: "airtable", key: PRACTICE_AIRTABLE_KEY }));
      await keep(post("/api/services/key", { service: "notion", key: PRACTICE_NOTION_KEY }));
      await keep(post("/api/services/setup", { service: "zoho", clientId: PRACTICE_ZOHO.clientId, secret: PRACTICE_ZOHO.secret }));
      await keep(post("/api/experimental", { on: true }));
      more.set.mcpKey = PRACTICE_MCP_KEY;
      await keep(post("/api/experimental/add", { kind: "mcp", name: "Notes", address: `${more.at}/mcp`, key: PRACTICE_MCP_KEY }));
      await keep(post("/api/experimental/add", { kind: "api", name: "Weather", address: `${more.at}/spec.json` }));
      await keep(post("/api/experimental/key", { id: "api", key: PRACTICE_API_KEY }));
      // The same again, and wrong ones: what Clam says back must not repeat a key either.
      await keep(post("/api/services/key", { service: "airtable", key: PRACTICE_AIRTABLE_KEY }));
      await keep(post("/api/services/key", { service: "airtable", key: "patWRONGWRONGWRONG.0000000000000000" }));
      await keep(post("/api/experimental/add", { kind: "api", name: "Weather", address: `${more.at}/spec.json`, key: PRACTICE_API_KEY }));
      await keep(post("/api/experimental/add", { kind: "api", name: "Other", address: `${more.at}/nothing.json`, key: PRACTICE_API_KEY }));
      seen.push(await stateText());
      // Everything an AI can ask for.
      seen.push((await send("POST", "/mcp", { host: `127.0.0.1:${clam.port}`, authorization: `Bearer ${KEY}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }))).text);
      for (const [tool, input] of [
        ["airtable.bases", {}], ["notion.search", { words: "a" }], ["connect_service", { service: "airtable" }], ["connect_service", { service: PRACTICE_AIRTABLE_KEY }],
        ["outside.services", {}], ["outside.tools", { service: "api" }], ["outside.tools", { service: "other" }],
        ["outside.run", { service: "api", tool: "getCity", input: { id: 7 } }], ["outside.run", { service: "other", tool: "read_note", input: { id: 1 } }],
        ["outside.run", { service: "api", tool: "nope" }], ["outside.run", { service: "zzz", tool: "x" }],
      ] as const) seen.push(await ask(tool, input));
      // The keys did reach their own services, so the checks above are not empty.
      expect(more.seen.some((s) => s.path.startsWith("/weather-api/"))).toBe(true);
      const all = seen.join("\n") + JSON.stringify(clam.log.recent(500)) + printed.join("\n");
      for (const secret of [PRACTICE_AIRTABLE_KEY, PRACTICE_NOTION_KEY, PRACTICE_ZOHO.secret, PRACTICE_MCP_KEY, PRACTICE_API_KEY, "patWRONGWRONGWRONG", KEY]) {
        expect(all.includes(secret), `shown again: ${secret.slice(0, 6)}...`).toBe(false);
      }
      // What the page does show: connected, and a way to remove.
      const cards = (await state()).services;
      expect(cards.find((c) => c.id === "airtable")!.connections[0]!.state).toBe("connected");
    } finally {
      for (const s of spies) s.mockRestore();
    }
  }, 60_000);

  it("has no page address that hands a stored value back", async () => {
    await post("/api/services/key", { service: "airtable", key: PRACTICE_AIRTABLE_KEY });
    for (const path of ["/api/services/key", "/api/services", "/api/box", "/api/keys", "/api/connections", "/api/experimental", "/api/state?all=1"]) {
      const res = await send("GET", path, { cookie: who.cookie });
      expect(res.text).not.toContain(PRACTICE_AIRTABLE_KEY);
    }
  });
});
