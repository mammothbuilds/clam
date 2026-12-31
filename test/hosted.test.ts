// A Clam on the open internet, attacked the way a stranger would. The host in
// front of it (which ends https and adds x-forwarded-proto and x-real-ip) is
// played by the headers these requests send.

import { request } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readHosted, sourceOf, Tries, type Hosted } from "../src/hosted.js";
import { makePageLink } from "../src/page/pass.js";
import { KEY, openClam } from "./open-clam.js";

const OWNER = "owner-secret-".repeat(4);
const HOST = "clam.example.test";
const hosted: Hosted = { origin: `https://${HOST}`, host: HOST, ownerSecret: OWNER, port: 0 };
type Headers = Record<string, string>;
type Answer = { status: number; headers: Record<string, any>; text: string };

describe("a hosted Clam, from outside", () => {
  let clam: Awaited<ReturnType<typeof openClam>>;
  const seen: string[] = [];
  const send = (method: string, path: string, headers: Headers = {}, body?: string, proxy: Headers = { "x-forwarded-proto": "https", "x-real-ip": "203.0.113.9" }) =>
    new Promise<Answer>((resolve, reject) => {
      const req = request({ host: "127.0.0.1", port: clam.port, method, path, headers: { host: HOST, ...proxy, ...headers } }, (res) => {
        let text = "";
        res.on("data", (d) => (text += d));
        res.on("end", () => { seen.push(text, JSON.stringify(res.headers)); resolve({ status: res.statusCode ?? 0, headers: res.headers, text }); });
      });
      req.on("error", reject);
      req.end(body);
    });
  const json = { "content-type": "application/json", origin: hosted.origin };
  const enter = (secret: unknown, from = "203.0.113.9", extra: Headers = {}) =>
    send("POST", "/enter", { ...json, ...extra }, JSON.stringify({ secret }), { "x-forwarded-proto": "https", "x-real-ip": from });
  const ai = (key: string, from = "198.51.100.7", extra: Headers = {}) =>
    send("POST", "/mcp", { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json, text/event-stream", ...extra },
      JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }), { "x-forwarded-proto": "https", "x-real-ip": from });
  let cookie = "";
  let token = "";

  beforeAll(async () => { clam = await openClam({ hosted }); });
  afterAll(() => clam.close());

  it("answers only over https and only under its own name", async () => {
    expect((await send("GET", "/", {}, undefined, {})).status).toBe(400);
    expect((await send("GET", "/api/state", {}, undefined, { "x-forwarded-proto": "http" })).status).toBe(400);
    expect((await send("POST", "/mcp", { authorization: `Bearer ${KEY}` }, "{}", {})).status).toBe(400);
    expect((await send("GET", "/", { host: "other.example.test" })).status).toBe(421);
    expect((await send("GET", "/", { host: `clam.localhost:${clam.port}` })).status).toBe(421);
    expect((await send("GET", "/", { host: `127.0.0.1:${clam.port}` })).status).toBe(421);
    // The health check says it is up and nothing more.
    const health = await send("GET", "/health", { host: "healthcheck.railway.app" }, undefined, {});
    expect(health).toMatchObject({ status: 200, text: "ok" });
  });

  it("shows a stranger nothing but the place to type the owner's secret", async () => {
    const page = await send("GET", "/");
    expect(page.status).toBe(200);
    expect(page.text).toContain("Owner's secret");
    expect(page.text).not.toContain("clam-page");
    expect(page.headers["strict-transport-security"]).toMatch(/max-age=\d{7,}/);
    expect(page.headers["content-security-policy"]).toContain("default-src 'none'");
    expect((await send("GET", "/api/state")).status).toBe(401);
    for (const path of ["/api/stop", "/api/start", "/api/settings", "/api/lock", "/api/approvals", "/api/connections/add", "/api/services/key", "/api/experimental", "/api/leave"]) {
      expect((await send("POST", path, json, "{}")).status, path).toBe(401);
    }
    expect((await send("GET", "/somewhere-else")).status).toBe(404);
  });

  it("lets nobody in with a made-up link, the AI's key, or a guess", async () => {
    const forged = makePageLink(Buffer.alloc(32, 1), hosted.origin);
    const open = await send("GET", new URL(forged).pathname + new URL(forged).search);
    expect(open.headers["set-cookie"]).toBeUndefined();
    expect((await send("GET", "/api/state", { authorization: `Bearer ${KEY}` })).status).toBe(401);
    expect((await send("GET", "/api/state", { cookie: "clam_page=" + "a".repeat(43) })).status).toBe(401);
    expect((await enter(KEY, "203.0.113.50")).status).toBe(401);
    expect((await enter("", "203.0.113.50")).status).toBe(401);
    expect((await enter({ $ne: "" }, "203.0.113.50")).status).toBe(401);
    expect((await enter("x".repeat(5000), "203.0.113.50")).status).toBe(401);
  });

  it("does not take the owner's secret from another website", async () => {
    expect((await enter(OWNER, "203.0.113.60", { origin: "https://evil.example" })).status).toBe(403);
    expect((await send("POST", "/enter", { "content-type": "application/json" }, JSON.stringify({ secret: OWNER }))).status).toBe(403);
    expect((await send("POST", "/enter", { origin: hosted.origin, "content-type": "application/x-www-form-urlencoded" }, `secret=${OWNER}`)).status).toBe(403);
    expect((await send("GET", `/enter?secret=${OWNER}`)).status).toBe(405);
  });

  it("makes a source wait after five wrong tries, and no other source", async () => {
    for (let i = 0; i < 5; i++) expect((await enter(`wrong-${i}`, "203.0.113.77")).status).toBe(401);
    expect((await enter("wrong", "203.0.113.77")).status).toBe(429);
    // Not even the right secret gets through from there, so the wait cannot be used to test guesses.
    expect((await enter(OWNER, "203.0.113.77")).status).toBe(429);
    // A caller cannot pass as another source by adding a line of its own.
    const sneaky = await send("POST", "/enter", { ...json, "x-forwarded-for": "10.9.8.7" }, JSON.stringify({ secret: "wrong" }), { "x-forwarded-proto": "https", "x-real-ip": "203.0.113.77" });
    expect(sneaky.status).toBe(429);
    expect(clam.log.recent(20).some((r) => r.why === "wrong_owner_secret")).toBe(true);
  }, 20_000);

  it("lets the owner in with their secret, over a cookie only https carries", async () => {
    const res = await enter(OWNER, "192.0.2.1");
    expect(res.status).toBe(200);
    const set = String(res.headers["set-cookie"]?.[0]);
    expect(set).toMatch(/^clam_page=[\w-]{43}; HttpOnly; Secure; SameSite=Strict; Path=\//);
    cookie = set.split(";")[0]!;
    const page = await send("GET", "/", { cookie });
    token = /name="clam-page" content="([^"]*)"/.exec(page.text)![1]!;
    expect(token).toHaveLength(43);
    const state = JSON.parse((await send("GET", "/api/state", { cookie })).text);
    expect(state.hostedAt).toBe(`${hosted.origin}/mcp`);
  });

  it("does what the owner asks only from Clam's own page", async () => {
    expect((await send("POST", "/api/stop", { cookie, ...json }, "{}")).status).toBe(403);
    expect((await send("POST", "/api/stop", { cookie, "content-type": "application/json", origin: "https://evil.example", "x-clam-page": token }, "{}")).status).toBe(403);
    expect((await send("POST", "/api/stop", { cookie, "content-type": "application/json", origin: `http://${HOST}`, "x-clam-page": token }, "{}")).status).toBe(403);
    expect(clam.control.stopped).toBe(false);
    const stop = await send("POST", "/api/stop", { cookie, ...json, "x-clam-page": token }, "{}");
    expect(stop.status).toBe(200);
    expect(clam.control.stopped).toBe(true);
    await send("POST", "/api/start", { cookie, ...json, "x-clam-page": token }, "{}");
    expect(clam.control.stopped).toBe(false);
  });

  it("opens the AI's door to the key only, never to a web page, and counts wrong keys", async () => {
    const ok = await ai(KEY);
    expect(ok.status).toBe(200);
    expect(ok.text).toContain("find_tool");
    expect((await ai(OWNER)).status).toBe(401);
    expect((await ai(KEY, "198.51.100.7", { origin: "https://evil.example" })).status).toBe(403);
    expect((await ai(KEY, "198.51.100.7", { origin: hosted.origin })).status).toBe(403);
    for (let i = 0; i < 10; i++) expect((await ai(`wrong-key-${i}-${"x".repeat(40)}`, "198.51.100.99")).status).toBe(401);
    expect((await ai(KEY, "198.51.100.99")).status).toBe(429);
    expect((await ai(KEY, "198.51.100.7")).status).toBe(200);
  });

  it("still springs its traps and cuts every AI off", async () => {
    const trap = clam.box.get("traps") as { path: string; key: string };
    await send("POST", trap.path, { "content-type": "application/json" }, "{}", { "x-forwarded-proto": "https", "x-real-ip": "198.51.100.200" });
    expect(clam.traps.locked).toBe(true);
    const state = JSON.parse((await send("GET", "/api/state", { cookie })).text);
    expect(state.alerts.length).toBeGreaterThan(0);
  });

  it("sends the browser back to its public address after a sign-in, and gives its setup steps that address", async () => {
    const state = JSON.parse((await send("GET", "/api/state", { cookie })).text);
    const copies = JSON.stringify(state.services);
    expect(copies).toContain(`${hosted.origin}/connect/zoho/done`);
    expect(copies).not.toContain("localhost");
    expect(clam.signIn.returning(HOST, "/connect/google/done")).toBe("google");
    expect(clam.signIn.returning(`127.0.0.1:${clam.port}`, "/connect/google/done")).toBeNull();
  });

  it("ends the owner's session on sign out", async () => {
    expect((await send("POST", "/api/leave", { cookie, ...json, "x-clam-page": token }, "{}")).status).toBe(200);
    expect((await send("GET", "/api/state", { cookie })).status).toBe(401);
  });

  it("never sends the owner's secret or the AI's key back", () => {
    const all = seen.join("\n") + JSON.stringify(clam.log.recent(200));
    expect(all).not.toContain(OWNER);
    expect(all).not.toContain(KEY);
  });
});

describe("the settings of a hosted Clam", () => {
  const good = { CLAM_HOSTED: "1", CLAM_PUBLIC_HOST: HOST, CLAM_OWNER_SECRET: OWNER, CLAM_KEY: "k".repeat(64), CLAM_MASTER_KEY: "ab".repeat(32), PORT: "8080" };
  it("is not hosted unless it is told to be", () => {
    expect(readHosted({})).toBeUndefined();
    expect(readHosted({ ...good, CLAM_HOSTED: "0" })).toBeUndefined();
  });
  it("reads its name, port and the owner's secret, and takes the secret out of reach", () => {
    const env = { ...good };
    expect(readHosted(env)).toEqual({ origin: `https://${HOST}`, host: HOST, ownerSecret: OWNER, port: 8080 });
    expect(env.CLAM_OWNER_SECRET).toBeUndefined();
    expect(readHosted({ ...good, CLAM_PUBLIC_HOST: undefined, RAILWAY_PUBLIC_DOMAIN: "Clam-Abc.up.railway.app" })?.host).toBe("clam-abc.up.railway.app");
  });
  it("will not start without an owner's secret, with a short or reused one, or without a name", () => {
    expect(() => readHosted({ ...good, CLAM_OWNER_SECRET: undefined })).toThrow(/CLAM_OWNER_SECRET/);
    expect(() => readHosted({ ...good, CLAM_OWNER_SECRET: "short" })).toThrow(/CLAM_OWNER_SECRET/);
    expect(() => readHosted({ ...good, CLAM_OWNER_SECRET: good.CLAM_KEY })).toThrow(/same/);
    expect(() => readHosted({ ...good, CLAM_OWNER_SECRET: "AB".repeat(32) })).toThrow(/same/);
    for (const name of [undefined, "", "https://clam.example.test", "clam.example.test/path", "localhost", "a b.example"]) {
      expect(() => readHosted({ ...good, CLAM_PUBLIC_HOST: name }), String(name)).toThrow(/public name/);
    }
  });
  it("counts wrong tries by source and lets them run out", () => {
    let now = 0;
    const tries = new Tries(3, () => now);
    for (let i = 0; i < 3; i++) tries.wrong("a");
    expect(tries.blocked("a")).toBe(true);
    expect(tries.blocked("b")).toBe(false);
    now += 16 * 60_000;
    expect(tries.blocked("a")).toBe(false);
  });
  it("takes the source from the host in front, not from the caller", () => {
    expect(sourceOf({ "x-real-ip": "203.0.113.5", "x-forwarded-for": "1.1.1.1" }, "10.0.0.1")).toBe("203.0.113.5");
    expect(sourceOf({ "x-forwarded-for": "1.1.1.1, 203.0.113.5" }, "10.0.0.1")).toBe("203.0.113.5");
    expect(sourceOf({}, "10.0.0.1")).toBe("10.0.0.1");
  });
});
