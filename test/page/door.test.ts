import { request } from "node:http";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PageState } from "../../src/page/api.js";
import { makePageLink, PagePasses } from "../../src/page/pass.js";
import { KEY, openClam } from "../open-clam.js";

let clam: Awaited<ReturnType<typeof openClam>>;
beforeEach(async () => { clam = await openClam(); });
afterEach(() => clam.close());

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
async function enter(): Promise<{ cookie: string; token: string }> {
  const res = await send("GET", pathOf(makePageLink(clam.pageKey, clam.port)));
  const cookie = String(res.headers["set-cookie"]?.[0]).split(";")[0]!;
  const page = await send("GET", "/", { cookie });
  return { cookie, token: /name="clam-page" content="([^"]*)"/.exec(page.text)![1]! };
}
const post = (path: string, who: { cookie: string; token: string }, body: unknown = {}, extra: Headers = {}) =>
  send("POST", path, {
    cookie: who.cookie, "x-clam-page": who.token, origin: `http://clam.localhost:${clam.port}`, "content-type": "application/json", ...extra,
  }, typeof body === "string" ? body : JSON.stringify(body));
const mcp = (name: string, args: unknown) =>
  send("POST", "/mcp", { host: `127.0.0.1:${clam.port}`, authorization: `Bearer ${KEY}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
    JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }));

describe("getting in", () => {
  it("works once, with a cookie scripts cannot read", async () => {
    const link = pathOf(makePageLink(clam.pageKey, clam.port));
    const first = await send("GET", link);
    expect(first.status).toBe(303);
    expect(first.headers["set-cookie"][0]).toMatch(/HttpOnly; SameSite=Strict/);
    expect((await send("GET", link)).headers["set-cookie"]).toBeUndefined();
  });
  it.each([
    ["no pass", () => "/open"],
    ["a made-up pass", () => `/open?pass=${Date.now() + 5000}.${"a".repeat(22)}.${"b".repeat(43)}`],
    ["the AI's key", () => `/open?pass=${KEY}`],
    ["a pass signed with another key", () => pathOf(makePageLink(Buffer.alloc(32, 1), clam.port))],
    ["an old pass", () => pathOf(makePageLink(clam.pageKey, clam.port, Date.now() - 61_000))],
    ["a pass from the future", () => pathOf(makePageLink(clam.pageKey, clam.port, Date.now() + 60_000))],
    ["a pass with a later time written in", () => pathOf(makePageLink(clam.pageKey, clam.port)).replace(/pass=\d/, "pass=2")],
  ])("refuses %s", async (_, path) => {
    expect((await send("GET", path())).headers["set-cookie"]).toBeUndefined();
  });
  it("ends after twelve hours", () => {
    let now = Date.now();
    const passes = new PagePasses(clam.pageKey, () => now);
    const cookie = `clam_page=${passes.enter(new URL(makePageLink(clam.pageKey, 1, now)).searchParams.get("pass")!)}`;
    expect(passes.check(cookie)).not.toBeNull();
    now += 12 * 3_600_000 + 1;
    expect(passes.check(cookie)).toBeNull();
  });
});

describe("the page", () => {
  it("shows nothing without a way in", async () => {
    expect((await send("GET", "/")).text).toContain('name="clam-page" content=""');
    for (const h of [{}, { cookie: "clam_page=" + "a".repeat(43) }, { authorization: `Bearer ${KEY}` }]) {
      expect((await send("GET", "/api/state", h as Headers)).status).toBe(401);
    }
  });
  it("sends the strict headers on every answer", async () => {
    for (const path of ["/", "/clam.js", "/clam.css", "/api/state", "/nothing"]) {
      const { headers } = await send("GET", path);
      expect(headers["content-security-policy"]).toContain("default-src 'none'");
      expect(headers["cache-control"]).toBe("no-store");
      expect(headers["x-frame-options"]).toBe("DENY");
    }
  });
  it.each(["/../package.json", "/public/index.html", "/%2e%2e/door.ts", "/clam.js/..%2f..", "/mcp"])("has nothing at %s", async (path) => {
    expect((await send("GET", path)).status).toBe(404);
  });
  it("is not reachable by its other names", async () => {
    const me = await enter();
    for (const host of [`127.0.0.1:${clam.port}`, `localhost:${clam.port}`, "clam.localhost", `clam.localhost.evil.example:${clam.port}`]) {
      expect((await send("GET", "/api/state", { host, cookie: me.cookie })).status).not.toBe(200);
    }
  });
});

describe("changing things", () => {
  it("stops every AI at once and starts them again", async () => {
    const me = await enter();
    expect((await mcp("run_tool", { name: "mail.list" })).text).toContain("cake is ready");
    const state = JSON.parse((await post("/api/stop", me)).text) as PageState;
    expect(state.stopped).toBe(true);
    for (const [name, args] of [["run_tool", { name: "mail.list" }], ["find_tool", { request: "mail" }]] as const) {
      const { text } = await mcp(name, args);
      expect(text).toContain("The person has stopped Clam");
      expect(text).not.toContain("cake is ready");
    }
    await post("/api/start", me);
    expect((await mcp("run_tool", { name: "mail.list" })).text).toContain("cake is ready");
  });
  it("holds back an answer when stop is pressed while the tool is busy", async () => {
    clam.close();
    const { z } = await import("zod");
    let finish = () => {};
    const busy = new Promise<void>((r) => (finish = r));
    let started = () => {};
    const running = new Promise<void>((r) => (started = r));
    clam = await openClam({ tools: [{ name: "slow", summary: "Slow", input: z.strictObject({}), run: async () => { started(); await busy; return "the answer"; } }] });
    const call = mcp("run_tool", { name: "slow" });
    await running;
    clam.control.stop();
    finish();
    expect((await call).text).not.toContain("the answer");
  });
  it("shows what the AIs did, without what they asked or got", async () => {
    const me = await enter();
    await mcp("run_tool", { name: "mail.read", input: { id: "m1" } });
    await mcp("run_tool", { name: "987-65-4320" });
    const { text } = await send("GET", "/api/state", { cookie: me.cookie });
    const state = JSON.parse(text) as PageState;
    expect(state.logIntact).toBe(true);
    expect(state.activity.map((a) => [a.tool, a.result])).toEqual([["(unknown)", "refused"], ["mail.read", "done"]]);
    expect(state.activity[1]!.hidden).toBeGreaterThan(0);
    expect(text).not.toMatch(/987-65|Sampleton|m1/);
  });
  it("saves good settings and refuses bad ones", async () => {
    const me = await enter();
    const good = { perMinute: 5, perDay: 50, askBeforeEverySend: true, askBeforeEvents: false };
    expect((JSON.parse((await post("/api/settings", me, good)).text) as PageState).settings).toEqual(good);
    for (const bad of [{ ...good, perMinute: 9999 }, { ...good, admin: true }, {}, "[]", "null", "{"]) {
      expect((await post("/api/settings", me, bad)).status).toBe(400);
    }
    expect(clam.control.settings).toEqual(good);
  });
  it.each<[string, Headers]>([
    ["another website", { origin: "https://evil.example" }],
    ["another program on this computer", { origin: "http://localhost:3000" }],
    ["no origin", { origin: "" }],
    ["a wrong page token", { "x-clam-page": "x".repeat(43) }],
    ["no page token", { "x-clam-page": "" }],
    ["a plain form", { "content-type": "text/plain" }],
    ["only the AI's key", { cookie: "", authorization: `Bearer ${KEY}` }],
  ])("refuses a change from %s", async (_, extra) => {
    clam.control.stop();
    expect((await post("/api/start", await enter(), {}, extra)).status).toBeGreaterThanOrEqual(400);
    expect(clam.control.stopped).toBe(true);
  });
  it("refuses GET, unknown and oversized changes", async () => {
    const me = await enter();
    expect((await send("GET", "/api/stop", { cookie: me.cookie })).status).toBe(405);
    expect((await post("/api/nothing", me)).status).toBe(404);
    expect((await post("/api/settings", me, JSON.stringify({ x: "a".repeat(70_000) }))).status).toBe(400);
    expect(clam.control.stopped).toBe(false);
  });
});
