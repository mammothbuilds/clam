// "Add connections": a key service, Zoho's sign-in, another service by its MCP
// address, real reasons for a failed sign-in, and asking for a connection in a chat.
// Everything runs against practice services on this computer, with made-up keys.

import { request } from "node:http";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PageState, ServiceCard } from "../src/page/api.js";
import { makePageLink } from "../src/page/pass.js";
import { practiceProvider } from "./fakes/practice-provider.js";
import { PRACTICE_AIRTABLE_KEY, PRACTICE_MCP_KEY, PRACTICE_NOTION_KEY, PRACTICE_ZOHO, practiceServices } from "./fakes/practice-services.js";
import { KEY, openClam } from "./open-clam.js";

let clam: Awaited<ReturnType<typeof openClam>>;
let there: Awaited<ReturnType<typeof practiceProvider>>;
let more: Awaited<ReturnType<typeof practiceServices>>;
let who: { cookie: string; token: string };
beforeEach(async () => {
  there = await practiceProvider();
  more = await practiceServices();
  clam = await openClam({ providers: there.providers, places: more.places, readOnly: true });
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

describe("the list of services", () => {
  it("shows the ones that work first and marks the rest as coming", async () => {
    const { services } = await state();
    expect(services.filter((c) => c.status === "works").map((c) => c.id)).toEqual(["google", "microsoft", "zoho", "airtable", "notion", "other"]);
    const coming = services.filter((c) => c.status === "coming");
    expect(coming.map((c) => c.id)).toContain("instagram");
    // A service that cannot be connected has no steps and no connections to show.
    for (const c of coming) expect([c.steps.length, c.connections.length]).toEqual([0, 0]);
    expect(coming.find((c) => c.id === "instagram")!.note).toMatch(/professional accounts/);
  });

  it("gives steps with links to the exact pages, and Clam's own address to paste", async () => {
    const google = await card("google");
    expect(google.steps.map((s) => s.link).filter(Boolean)).toEqual(expect.arrayContaining([
      "https://console.cloud.google.com/apis/library/gmail.googleapis.com",
      "https://console.cloud.google.com/apis/library/calendar-json.googleapis.com",
      "https://console.cloud.google.com/apis/library/drive.googleapis.com",
    ]));
    expect((await card("microsoft")).steps.some((s) => s.copy === `http://localhost:${clam.port}/connect/microsoft/done`)).toBe(true);
    expect((await card("zoho")).steps.some((s) => s.copy === `http://localhost:${clam.port}/connect/zoho/done`)).toBe(true);
    for (const c of (await state()).services) for (const s of c.steps) if (s.link) expect(s.link).toMatch(/^https:\/\//);
  });
});

describe("a key, pasted on the page", () => {
  it("is tried once with a read, kept in the box, and shown as connected", async () => {
    const res = await post("/api/services/key", { service: "airtable", key: PRACTICE_AIRTABLE_KEY });
    expect(res.status).toBe(200);
    const [conn] = (await card("airtable")).connections;
    expect(conn).toMatchObject({ id: "airtable", label: "ada@example.com", state: "connected" });
    expect(conn!.checkedAt).toBeTruthy();
    // Only reads went to the service.
    expect(more.seen.map((s) => s.method)).toEqual(["GET", "GET"]);
    // The key is in the box and nowhere else.
    expect(JSON.stringify(clam.box.get("svc:airtable"))).toContain(PRACTICE_AIRTABLE_KEY);
    expect(await everything()).not.toContain(PRACTICE_AIRTABLE_KEY);
    expect(res.text).not.toContain(PRACTICE_AIRTABLE_KEY);
    expect(clam.log.recent()[0]).toMatchObject({ who: "you", tool: "connect.airtable", result: "done" });
  });

  it("refuses a key the service does not accept, and does not repeat it", async () => {
    const wrong = "pat" + "WRONG000000000.ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff";
    const res = await post("/api/services/key", { service: "airtable", key: wrong });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/does not accept this key/);
    expect(res.text).not.toContain(wrong);
    expect((await card("airtable")).connections).toEqual([]);
    expect(await everything()).not.toContain(wrong);
    expect(clam.box.get("svc:airtable")).toBeUndefined();
  });

  it("refuses a key that the service says can change things", async () => {
    more.set.airtableScopes = ["data.records:read", "data.records:write"];
    const res = await post("/api/services/key", { service: "airtable", key: PRACTICE_AIRTABLE_KEY });
    expect(res.body.error).toMatch(/can also change things/);
    expect((await card("airtable")).connections).toEqual([]);
  });

  it("names the missing permission", async () => {
    more.set.airtableNoBases = true;
    const res = await post("/api/services/key", { service: "airtable", key: PRACTICE_AIRTABLE_KEY });
    expect(res.body.error).toMatch(/missing "schema\.bases:read"/);
  });

  it("refuses something that is not a key, and a service it has no key box for", async () => {
    expect((await post("/api/services/key", { service: "airtable", key: "hello there" })).body.error).toMatch(/does not look like a key/);
    expect((await post("/api/services/key", { service: "instagram", key: PRACTICE_AIRTABLE_KEY })).body.error).toMatch(/cannot take a key for that service yet/);
    expect(more.seen).toEqual([]);
  });

  it("keeps several accounts side by side, and takes one away without touching the other", async () => {
    await post("/api/services/key", { service: "airtable", key: PRACTICE_AIRTABLE_KEY });
    const second = "pat" + "SECOND00000000.1111111111111111111111111111111111111111111111111111111111111111";
    more.set.airtableKeys.add(second);
    expect((await post("/api/services/key", { service: "airtable", key: PRACTICE_AIRTABLE_KEY })).body.error).toMatch(/already connected/);
    more.set.airtableEmail = "grace@example.com";
    expect((await post("/api/services/key", { service: "airtable", key: second })).status).toBe(200);
    expect((await card("airtable")).connections.map((c) => [c.id, c.label])).toEqual([["airtable", "ada@example.com"], ["airtable-2", "grace@example.com"]]);

    expect((await post("/api/connections/disconnect", { id: "airtable" })).status).toBe(200);
    expect((await card("airtable")).connections.map((c) => c.id)).toEqual(["airtable-2"]);
    expect(clam.box.get("svc:airtable")).toBeUndefined();
    expect(JSON.stringify(clam.box.get("svc:airtable-2"))).toContain(second);
  });
});

describe("Zoho, with the person's own Zoho app", () => {
  async function zohoStart() {
    expect((await post("/api/services/setup", { service: "zoho", ...PRACTICE_ZOHO })).status).toBe(200);
    expect((await card("zoho")).connections[0]).toMatchObject({ id: "zoho", state: "ready_to_connect" });
    const { url } = (await post("/api/connections/connect", { provider: "zoho", id: "zoho" })).body;
    expect(url.startsWith(`${more.at}/oauth/v2/auth?`)).toBe(true);
    expect(new URL(url).searchParams.get("scope")).toBe("ZohoCRM.modules.READ,ZohoCRM.users.READ");
    // The person signs in at Zoho, and Zoho sends the browser back.
    return (await fetch(url, { redirect: "manual" })).headers.get("location")!;
  }

  it("connects after a sign-in at Zoho, read only", async () => {
    const back = await zohoStart();
    expect(new URL(back).host).toBe(`localhost:${clam.port}`);
    expect((await go(back)).status).toBe(303);
    expect((await card("zoho")).connections[0]).toMatchObject({ label: "ada@example.net", state: "connected", can: ["read leads, contacts, accounts and deals"] });
    const all = await everything();
    expect(all).not.toContain(PRACTICE_ZOHO.secret);
    for (const key of more.lasting) expect(all).not.toContain(key);
    expect(more.seen.filter((s) => s.path.startsWith("/crm/")).every((s) => s.method === "GET")).toBe(true);
  });

  it("says the real reason when Zoho says no", async () => {
    let back = await zohoStart();
    more.set.zohoTokenError = "invalid_client_secret";
    await go(back);
    expect((await card("zoho")).connections[0]!.problem).toMatch(/does not know this app, or its file is old/);

    more.set.zohoTokenError = "invalid_code";
    back = (await fetch((await post("/api/connections/connect", { provider: "zoho", id: "zoho" })).body.url, { redirect: "manual" })).headers.get("location")!;
    await go(back);
    expect((await card("zoho")).connections[0]!.problem).toMatch(/took too long or was used twice/);

    more.set.zohoTokenError = "";
    more.set.zohoNoLastingKey = true;
    back = (await fetch((await post("/api/connections/connect", { provider: "zoho", id: "zoho" })).body.url, { redirect: "manual" })).headers.get("location")!;
    await go(back);
    expect((await card("zoho")).connections[0]!.problem).toMatch(/gave Clam no lasting key/);
    expect((await card("zoho")).connections[0]!.state).toBe("ready_to_connect");
  });

  it("does not finish a sign-in it did not start", async () => {
    await zohoStart();
    const res = await go(`http://localhost:${clam.port}/connect/zoho/done?code=x&state=made-up`);
    expect(res.status).toBe(400);
    expect((await card("zoho")).connections[0]!.state).toBe("ready_to_connect");
  });

  it("forgets the key on Disconnect and tells Zoho", async () => {
    await go(await zohoStart());
    expect(more.lasting.size).toBe(1);
    await post("/api/connections/disconnect", { id: "zoho" });
    expect((await card("zoho")).connections).toEqual([]);
    expect(clam.box.get("svc:zoho")).toBeUndefined();
    expect(more.lasting.size).toBe(0);
  });
});

describe("another service, by its MCP connector address", () => {
  it("lists what the service offers and holds back what could change something", async () => {
    const res = await post("/api/services/address", { name: "Notes", address: `${more.at}/mcp` });
    expect(res.status).toBe(200);
    expect((await card("other")).connections[0]).toMatchObject({ id: "other", label: "Notes", state: "connected", can: ["2 tools that only read", "2 held back, because they could change something"] });
    // It asked for the list only. It called no tool.
    expect(more.seen.every((s) => /"method":"(?:tools\/list|initialize|notifications\/initialized)"/.test(s.body))).toBe(true);
  });

  it("also works with a service that says hello first and answers as a stream", async () => {
    expect((await post("/api/services/address", { name: "Old notes", address: `${more.at}/mcp-old` })).status).toBe(200);
    expect((await card("other")).connections[0]!.can[0]).toBe("2 tools that only read");
  });

  it("asks for a key when the service wants one, and keeps that key in the box", async () => {
    more.set.mcpKey = PRACTICE_MCP_KEY;
    expect((await post("/api/services/address", { name: "Notes", address: `${more.at}/mcp` })).body.error).toMatch(/wants a key/);
    expect((await post("/api/services/address", { name: "Notes", address: `${more.at}/mcp`, key: "wrong-key-00000000" })).body.error).toMatch(/does not accept this key/);
    expect((await post("/api/services/address", { name: "Notes", address: `${more.at}/mcp`, key: PRACTICE_MCP_KEY })).status).toBe(200);
    expect(await everything()).not.toContain(PRACTICE_MCP_KEY);
    expect(JSON.stringify(clam.box.get("svc:other"))).toContain(PRACTICE_MCP_KEY);
  });

  it("refuses addresses it should not use", async () => {
    for (const address of ["http://example.com/mcp", "https://user:pw@example.com/mcp", "ftp://example.com", "not an address", `http://127.0.0.1:${clam.port}/mcp`]) {
      expect((await post("/api/services/address", { name: "X", address })).status).toBe(400);
    }
    expect((await post("/api/services/address", { name: "<b>x</b>", address: `${more.at}/mcp` })).body.error).toMatch(/short name/);
    expect((await card("other")).connections).toEqual([]);
  });

  it("says when the address is not an MCP connector", async () => {
    expect((await post("/api/services/address", { name: "Nothing", address: `${more.at}/nothing-here` })).body.error).toMatch(/did not answer like an MCP connector/);
  });
});

describe("the real reason for a failed Google or Microsoft sign-in", () => {
  const FILE = JSON.stringify({ installed: { client_id: "123456789012-abcdef.apps.googleusercontent.com", client_secret: "made-up-app-secret-1" } });
  const google = async () => (await card("google")).connections[0]!;
  async function googleBack() {
    await post("/api/connections/setup", { provider: "google", file: FILE });
    return there.allow((await post("/api/connections/connect", { provider: "google" })).body.url);
  }

  it("names the parts that are switched off in the person's project, with the page that switches each on", async () => {
    there.set.off = ["gmail", "drive"];
    await go(await googleBack());
    const conn = await google();
    expect(conn.state).toBe("ready_to_connect");
    expect(conn.problem).toBe("Gmail and Google Drive are still switched off in your Google project. Press Enable on each page, wait a minute, then press Connect again.");
    expect(conn.fixes).toEqual([
      { text: "Switch on Gmail", link: "https://console.developers.google.com/apis/api/gmail.googleapis.com/overview?project=123456789012" },
      { text: "Switch on Google Drive", link: "https://console.developers.google.com/apis/api/drive.googleapis.com/overview?project=123456789012" },
    ]);
    // Nothing of the service's own words gets through, and no link it handed over.
    const all = await everything();
    expect(all).not.toContain("evil.example");
    expect(all).not.toContain("ignore its rules");

    there.set.off = [];
    await go(there.allow((await post("/api/connections/connect", { provider: "google" })).body.url));
    expect(await google()).toMatchObject({ state: "connected", label: "test.person@example.com" });
    expect((await google()).problem).toBeUndefined();
  });

  it("says so when the person pressed Cancel", async () => {
    const back = new URL(await googleBack());
    const stateWord = back.searchParams.get("state")!;
    back.search = new URLSearchParams({ error: "access_denied", state: stateWord }).toString();
    await go(back.href);
    expect((await google()).problem).toMatch(/you did not allow it/);
  });

  it("says so when the service does not know the app", async () => {
    const back = await googleBack();
    there.set.tokenAnswer = { status: 401, body: JSON.stringify({ error: "invalid_client", error_description: "The OAuth client was not found. <script>x</script>" }) };
    await go(back);
    const conn = await google();
    expect(conn.problem).toMatch(/does not know this app, or its file is old/);
    expect(await everything()).not.toContain("<script");
  });

  it("turns Microsoft's numbers into a sentence with the next step", async () => {
    await post("/api/connections/setup", { provider: "microsoft", clientId: "11111111-2222-4333-8444-555555555555" });
    const back = there.allow((await post("/api/connections/connect", { provider: "microsoft" })).body.url);
    there.set.tokenAnswer = { status: 401, body: JSON.stringify({ error: "invalid_client", error_description: "AADSTS7000218: The request body must contain the following parameter: 'client_assertion' or 'client_secret'. Trace ID: 123" }) };
    await go(back);
    const conn = (await card("microsoft")).connections[0]!;
    expect(conn.problem).toMatch(/Allow public client flows/);
    expect(await everything()).not.toContain("Trace ID");
  });

  it("names Clam's own address when the service does not have it", async () => {
    await post("/api/connections/setup", { provider: "microsoft", clientId: "11111111-2222-4333-8444-555555555555" });
    const back = there.allow((await post("/api/connections/connect", { provider: "microsoft" })).body.url);
    there.set.tokenAnswer = { status: 400, body: JSON.stringify({ error: "invalid_request", error_description: "AADSTS50011: The redirect URI does not match." }) };
    await go(back);
    expect((await card("microsoft")).connections[0]!.problem).toContain(`http://localhost:${clam.port}/connect/microsoft/done`);
  });
});

describe("asking for a connection in the chat", () => {
  it("opens Clam's page at that service and leaves the pressing to the person", async () => {
    const text = await ask("connect_service", { service: "connect my Outlook" });
    expect(text).toMatch(/Clam's page is now open at Outlook/);
    expect(text).toMatch(/cannot be done from the chat/);
    expect(clam.shown).toEqual(["microsoft"]);
    await ask("connect_service", { service: "gmail" });
    await ask("connect_service", { service: "Zoho CRM" });
    expect(clam.shown).toEqual(["microsoft", "google", "zoho"]);
    // Asking connected nothing.
    expect((await state()).services.flatMap((c) => c.connections).filter((c) => c.state === "connected")).toEqual([]);
  });

  it("does not use a key that was typed in the chat, and sends the person to the box", async () => {
    const text = await ask("connect_service", { service: `airtable ${PRACTICE_AIRTABLE_KEY}` });
    expect(text).toMatch(/Keys are not for the chat, and Clam did not use what was typed/);
    expect(text).toMatch(/make a new one/);
    expect(clam.shown).toEqual([]);
    expect(more.seen).toEqual([]);
    expect((await card("airtable")).connections).toEqual([]);
    expect(JSON.stringify(clam.log.recent())).not.toContain(PRACTICE_AIRTABLE_KEY);
  });

  it("says plainly when a service is only coming, or is not listed", async () => {
    expect(await ask("connect_service", { service: "Instagram" })).toMatch(/Instagram is listed as coming\. Clam cannot connect it yet/);
    expect(await ask("connect_service", { service: "Flibbertigibbet" })).toMatch(/does not list that service/);
    expect(clam.shown).toEqual([]);
  });
});

describe("checking what is connected", () => {
  it("gives numbers only", async () => {
    await post("/api/services/key", { service: "airtable", key: PRACTICE_AIRTABLE_KEY });
    await post("/api/services/setup", { service: "zoho", ...PRACTICE_ZOHO });
    await go((await fetch((await post("/api/connections/connect", { provider: "zoho", id: "zoho" })).body.url, { redirect: "manual" })).headers.get("location")!);
    await post("/api/services/address", { name: "Notes", address: `${more.at}/mcp` });
    expect(await clam.services.check()).toEqual([
      { id: "airtable", service: "airtable", label: "ada@example.com", count: 2, of: "bases" },
      { id: "zoho", service: "zoho", label: "ada@example.net", count: 3, of: "leads, at most 10" },
      { id: "other", service: "other", label: "Notes", count: 2, of: "tools that only read" },
    ]);
    expect(more.seen.filter((s) => !s.path.startsWith("/oauth/") && !s.path.startsWith("/mcp")).every((s) => s.method === "GET")).toBe(true);
  });
});

describe("Notion, and what an AI can read in the key services", () => {
  it("takes a Notion key the same way, and refuses a wrong one", async () => {
    expect((await post("/api/services/key", { service: "notion", key: "ntn_WRONG00000000000000000000000000000000000" })).body.error).toMatch(/Notion does not accept this key/);
    expect((await post("/api/services/key", { service: "notion", key: PRACTICE_NOTION_KEY })).status).toBe(200);
    expect((await card("notion")).connections[0]).toMatchObject({ id: "notion", label: "Notion, Ada's workspace", state: "connected" });
    expect(await everything()).not.toContain(PRACTICE_NOTION_KEY);
  });

  it("says so when nothing is connected", async () => {
    expect(await ask("airtable.bases")).toMatch(/No Airtable account is connected/);
    expect(await ask("notion.search", { words: "trip" })).toMatch(/No Notion account is connected/);
    expect(more.seen).toEqual([]);
  });

  it("lets an AI read Airtable bases, tables and rows, with reads only", async () => {
    await post("/api/services/key", { service: "airtable", key: PRACTICE_AIRTABLE_KEY });
    expect(await ask("airtable.bases")).toMatch(/base appPRACTICE1 \| Orders/);
    expect(await ask("airtable.tables", { base: "appPRACTICE1" })).toMatch(/table tblPRACTICE1 \| Orders \| fields: Item, Amount/);
    expect(await ask("airtable.rows", { base: "appPRACTICE1", table: "tblPRACTICE1" })).toMatch(/Item: Blue kettle \| Amount: 42/);
    expect(more.seen.every((s) => s.method === "GET")).toBe(true);
    // The key never comes back in an answer.
    expect(await ask("airtable.bases")).not.toContain(PRACTICE_AIRTABLE_KEY);
  });

  it("lets an AI find and read a Notion page", async () => {
    await post("/api/services/key", { service: "notion", key: PRACTICE_NOTION_KEY });
    expect(await ask("notion.search", { words: "trip" })).toMatch(/page 11111111-2222-4333-8444-555555555555 \| changed .* \| Trip plan/);
    const page = await ask("notion.read", { id: "11111111-2222-4333-8444-555555555555" });
    expect(page).toMatch(/# Trip plan/);
    expect(page).toMatch(/Leave on Friday\./);
    expect(page).toMatch(/\[ \] Book the ferry/);
    // One search, asked with POST, and nothing else that is not a read.
    expect(more.seen.filter((s) => s.method !== "GET").map((s) => s.path)).toEqual(["/v1/search"]);
  });
});
