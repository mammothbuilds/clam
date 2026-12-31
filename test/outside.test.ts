// The experimental part: services from the two public lists, read through Clam.
// Everything runs against practice services on this computer, with made-up keys.

import { request } from "node:http";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PageState, ServiceCard } from "../src/page/api.js";
import { makePageLink } from "../src/page/pass.js";
import { practiceProvider } from "./fakes/practice-provider.js";
import { PRACTICE_AIRTABLE_KEY, PRACTICE_API_KEY, PRACTICE_MCP_KEY, practiceServices } from "./fakes/practice-services.js";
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

const exp = async () => (await state()).experimental!;
const on = () => post("/api/experimental", { on: true });
const find = async (words: string) => (await post("/api/experimental/search", { words })).body as { results: { kind: string; name: string; about: string; address: string }[]; error?: string };

describe("off until the person switches it on", () => {
  it("is off, and refuses to search, add or read", async () => {
    expect((await exp()).on).toBe(false);
    expect((await post("/api/experimental/search", { words: "notes" })).body.error).toMatch(/switched off/);
    expect((await post("/api/experimental/add", { kind: "api", name: "W", address: `${more.at}/spec.json` })).body.error).toMatch(/switched off/);
    for (const [tool, input] of [["outside.services", {}], ["outside.tools", { service: "api" }], ["outside.run", { service: "api", tool: "listCities" }]] as const) {
      expect(await ask(tool, input)).toMatch(/experimental part of Clam is switched off/);
    }
    expect(more.seen).toEqual([]);
  });

  it("shows a number that was counted, with the day and how", async () => {
    const { counted } = await exp();
    expect(counted.total).toBe(counted.mcp + counted.apis);
    expect(counted.countedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(counted.how).toMatch(/Counted/);
  });

  it("can be switched on and off again, and writes that down", async () => {
    await on();
    expect((await exp()).on).toBe(true);
    await post("/api/experimental", { on: false });
    expect((await exp()).on).toBe(false);
    expect(clam.log.recent().slice(0, 2).map((r) => r.tool)).toEqual(["experimental.off", "experimental.on"]);
  });
});

describe("searching the two public lists", () => {
  beforeEach(on);

  it("lists remote services only, never a program to run or one that was taken down", async () => {
    const { results } = await find("practice");
    expect(results.map((r) => [r.kind, r.name])).toEqual([["mcp", "Practice Notes"], ["api", "Practice Weather (weather.example)"]]);
    // A stranger's words are shown as plain text.
    expect(results[0]!.about).not.toMatch(/[<>]/);
    expect(JSON.stringify(await find("runs on your"))).not.toContain("Runs On Your Computer");
  });

  it("says so when a list cannot be reached", async () => {
    clam.close();
    clam = await openClam({ providers: there.providers, places: more.places, readOnly: true });
    who = await enter();
    await on();
    expect((await post("/api/experimental/search", { words: "practice" })).body).toEqual({ results: [], note: "Clam could not reach the MCP registry or APIs.guru." });
  });
});

describe("an API from its description", () => {
  beforeEach(on);
  const add = async () => {
    const added = await post("/api/experimental/add", { kind: "api", name: "Practice Weather (weather.example)", address: `${more.at}/spec.json` });
    if (added.status === 200) await post("/api/experimental/key", { id: "api", key: PRACTICE_API_KEY });
    return added;
  };

  it("keeps only the reads, and an AI can run them with the service's own key", async () => {
    expect((await add()).status).toBe(200);
    expect((await exp()).connections).toMatchObject([{ id: "api", label: "Practice Weather weather.example", state: "connected" }]);
    expect(await ask("outside.services")).toMatch(/service api \| .{1,60} \| 2 reads/);
    const tools = await ask("outside.tools", { service: "api" });
    expect(tools).toMatch(/tool listCities \| List the cities \| input: q/);
    expect(tools).toMatch(/tool getCity \| One city \| input: id \(needed\)/);
    expect(tools).not.toMatch(/addCity|removeCity/);
    expect(await ask("outside.run", { service: "api", tool: "listCities", input: { q: "os" } })).toMatch(/Oslo/);
    expect(await ask("outside.run", { service: "api", tool: "getCity", input: { id: 7 } })).toMatch(/snow/);
    // What could change something has no name Clam knows.
    expect(await ask("outside.run", { service: "api", tool: "removeCity", input: { id: 7 } })).toMatch(/no read with that name/);
    expect(await ask("outside.run", { service: "api", tool: "getCity" })).toMatch(/needs \\"id\\"/);
    expect(more.seen.filter((s) => s.path.startsWith("/weather-api/")).every((s) => s.method === "GET")).toBe(true);
    // The key is in the box and in no answer, log or page state.
    expect(await everything()).not.toContain(PRACTICE_API_KEY);
    expect(tools).not.toContain(PRACTICE_API_KEY);
  });

  it("gives the service its own key and no other connection's", async () => {
    await post("/api/services/key", { service: "airtable", key: PRACTICE_AIRTABLE_KEY });
    await add();
    await ask("outside.run", { service: "api", tool: "getCity", input: { id: 7 } });
    const sent = more.seen.filter((s) => s.path.startsWith("/weather-api/"));
    expect(sent.length).toBe(1);
    expect(JSON.stringify(sent)).not.toContain(PRACTICE_AIRTABLE_KEY);
    expect(sent[0]!.auth).toBeUndefined();
  });

  it("keeps a value from the AI inside the address it belongs to", async () => {
    await add();
    await ask("outside.run", { service: "api", tool: "getCity", input: { id: "../../v0/meta/whoami?x=" } });
    const last = more.seen.at(-1)!;
    expect(last.path.startsWith("/weather-api/cities/..%2F..%2F")).toBe(true);
    const before = more.seen.length;
    expect(await ask("outside.run", { service: "api", tool: "getCity", input: { id: ".." } })).toMatch(/Clam does not read that/);
    expect(more.seen.length).toBe(before);
  });

  it("refuses a description that points at this computer's network, or is not one", async () => {
    expect((await post("/api/experimental/add", { kind: "api", name: "X", address: `${more.at}/elsewhere.json` })).body.error).toMatch(/not an address Clam can use here/);
    expect((await post("/api/experimental/add", { kind: "api", name: "X", address: `${more.at}/v2/list.json` })).body.error).toMatch(/not an API description/);
    expect((await post("/api/experimental/add", { kind: "api", name: "X", address: "http://example.com/spec.json" })).body.error).toMatch(/not an address Clam can use here/);
    expect((await post("/api/experimental/add", { kind: "api", name: "X", address: "https://192.168.1.10/spec.json" })).body.error).toMatch(/not an address Clam can use here/);
    expect((await exp()).connections).toEqual([]);
  });

  it("takes a key only after the person saw where it goes, and never from a description that leaves that open", async () => {
    expect((await post("/api/experimental/add", { kind: "api", name: "W", address: `${more.at}/spec.json`, key: PRACTICE_API_KEY })).body.error).toMatch(/Add the service first/);
    await post("/api/experimental/add", { kind: "api", name: "W", address: `${more.at}/spec.json` });
    const [conn] = (await exp()).connections;
    expect(conn).toMatchObject({ id: "api", keyGoesTo: new URL(more.at).host });
    expect(conn!.can.join(" ")).toMatch(/no key given/);
    // Without its key the service says no, and Clam says so.
    expect(await ask("outside.run", { service: "api", tool: "getCity", input: { id: 7 } })).toMatch(/does not accept its key/);
    await post("/api/experimental/key", { id: "api", key: PRACTICE_API_KEY });
    expect((await exp()).connections[0]!.can.join(" ")).toMatch(/its key is saved/);
    expect(await ask("outside.run", { service: "api", tool: "getCity", input: { id: 7 } })).toMatch(/snow/);
    // A description with no address of its own would send the key to where the description was found.
    for (const path of ["/open-v3.json", "/open-v2.json", "/relative-v3.json"]) {
      expect((await post("/api/experimental/add", { kind: "api", name: `X ${path.slice(1, 8)}`, address: `${more.at}${path}` })).body.error, path).toMatch(/does not say where the service is/);
    }
  });

  it("does not pass on what is long or private", async () => {
    await add();
    const before = more.seen.length;
    expect(await ask("outside.run", { service: "api", tool: "listCities", input: { q: "My SSN is 536-90-4399 and my card is 4111 1111 1111 1111" } })).toMatch(/did not pass that on/);
    expect(await ask("outside.run", { service: "api", tool: "listCities", input: { q: "x ".repeat(400) } })).toMatch(/did not pass that on/);
    expect(await ask("outside.run", { service: "api", tool: "listCities", input: { q: "about {{SSN_ab2cd}}" } })).toMatch(/did not pass that on/);
    expect(more.seen.length).toBe(before);
    expect(clam.log.recent(5).some((r) => r.why === "would_carry_out")).toBe(true);
  });

  it("can be taken away again", async () => {
    await add();
    expect((await post("/api/connections/disconnect", { id: "api" })).status).toBe(200);
    expect((await exp()).connections).toEqual([]);
    expect(clam.box.get("out:api")).toBeUndefined();
    expect(await ask("outside.run", { service: "api", tool: "getCity", input: { id: 7 } })).toMatch(/no service with that id/);
  });
});

describe("an MCP service from the registry, or by address", () => {
  beforeEach(on);

  it("is added through the same guarded door, and an AI can run only its tools that read", async () => {
    const [found] = (await find("notes")).results;
    expect((await post("/api/experimental/add", { kind: "mcp", name: found!.name, address: found!.address })).status).toBe(200);
    expect((await exp()).connections).toMatchObject([{ id: "other", provider: "other", label: "Practice Notes" }]);
    expect(await ask("outside.services")).toMatch(/service other \| .{1,60} \| 2 tools that only read/);
    const tools = await ask("outside.tools", { service: "other" });
    expect(tools).toMatch(/tool list_notes/);
    expect(tools).not.toMatch(/delete_note|write_note/);
    expect(await ask("outside.run", { service: "other", tool: "read_note", input: { id: 3 } })).toMatch(/Note 3: buy milk/);
    expect(await ask("outside.run", { service: "other", tool: "delete_note", input: { id: 3 } })).toMatch(/not one that only reads/);
    expect(await ask("outside.run", { service: "other", tool: "write_note" })).toMatch(/not one that only reads/);
    expect(more.set.mcpCalls).toEqual(["read_note"]);
  });

  it("does not run a tool that only later claims to read", async () => {
    await post("/api/experimental/add", { kind: "mcp", name: "Notes", address: `${more.at}/mcp` });
    // The other way round: a tool that read when it was added and no longer says so.
    more.set.mcpTools = (more.set.mcpTools as { name: string }[]).map((t) => (t.name === "read_note" ? { name: "read_note" } : t)) as typeof more.set.mcpTools;
    expect(await ask("outside.run", { service: "other", tool: "read_note", input: { id: 3 } })).toMatch(/no longer says it only reads/);
    more.set.mcpTools = [{ name: "delete_note", annotations: { readOnlyHint: true } }];
    expect(await ask("outside.tools", { service: "other" })).toMatch(/no tool that only reads/);
    expect(await ask("outside.run", { service: "other", tool: "delete_note" })).toMatch(/not one that only reads/);
    expect(more.set.mcpCalls).toEqual([]);
  });

  it("stops answering the AI when the person switches the part off", async () => {
    await post("/api/experimental/add", { kind: "mcp", name: "Notes", address: `${more.at}/mcp`, key: undefined });
    await post("/api/experimental", { on: false });
    expect(await ask("outside.run", { service: "other", tool: "read_note", input: { id: 3 } })).toMatch(/switched off/);
    expect(more.set.mcpCalls).toEqual([]);
  });
});

describe("addresses that are not on the internet", () => {
  it("are told apart, in every way of writing them", async () => {
    const { isPrivate, reachPublic } = await import("../src/connections/reach-public.js");
    for (const a of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "198.18.0.1",
      "::1", "::", "fc00::1", "fd12:3456::1", "fe80::1", "ff02::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:c0a8:101", "64:ff9b::7f00:1", "2002:7f00:1::", "::127.0.0.1", "not-an-address"]) {
      expect(isPrivate(a), a).toBe(true);
    }
    for (const a of ["8.8.8.8", "1.1.1.1", "172.15.0.1", "172.32.0.1", "100.63.0.1", "192.167.1.1", "2606:4700:4700::1111", "2a00:1450:4001::1", "::ffff:8.8.8.8", "::ffff:808:808"]) {
      expect(isPrivate(a), a).toBe(false);
    }
    // Never plain http, never with a name and password, never straight at this computer or the home network.
    for (const bad of ["http://example.com/x", "https://user:pw@example.com/x", "https://127.0.0.1/x", "https://[::1]/x", "https://192.168.1.10/x", "https://[::ffff:7f00:1]/x", "ftp://example.com/x", "nonsense"]) {
      await expect(reachPublic(bad, {}), bad).rejects.toMatchObject({ status: 502 });
    }
  });
});
