import { request } from "node:http";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PROVIDERS } from "../src/connections/providers.js";
import { ApiError } from "../src/connections/types.js";
import type { PageState, Provider } from "../src/page/api.js";
import { makePageLink } from "../src/page/pass.js";
import { practiceProvider } from "./fakes/practice-provider.js";
import { KEY, openClam } from "./open-clam.js";

let clock = 0;
let clam: Awaited<ReturnType<typeof openClam>>;
let there: Awaited<ReturnType<typeof practiceProvider>>;
let who: { cookie: string; token: string };
beforeEach(async () => {
  clock = 0;
  there = await practiceProvider();
  clam = await openClam({ providers: there.providers, now: () => Date.now() + clock });
  who = await enter();
});
afterEach(() => { clam.close(); there.close(); });

type Headers = Record<string, string>;
type Answer = { status: number; headers: Record<string, any>; text: string };
function send(method: string, path: string, headers: Headers = {}, body?: string) {
  return new Promise<Answer>((resolve, reject) => {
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
/** Goes to a whole address, the way a browser does. */
const go = (address: string, headers: Headers = {}) => send("GET", pathOf(address), { host: new URL(address).host, ...headers });
async function enter() {
  const res = await send("GET", pathOf(makePageLink(clam.pageKey, clam.port)));
  const cookie = String(res.headers["set-cookie"]?.[0]).split(";")[0]!;
  const page = await send("GET", "/", { cookie });
  return { cookie, token: /name="clam-page" content="([^"]*)"/.exec(page.text)![1]! };
}
const post = async (path: string, body: unknown, extra: Headers = {}) => {
  const res = await send("POST", path, {
    cookie: who.cookie, "x-clam-page": who.token, origin: `http://clam.localhost:${clam.port}`, "content-type": "application/json", ...extra,
  }, JSON.stringify(body));
  return { status: res.status, body: JSON.parse(res.text), text: res.text };
};
const ask = async (name: string, input: unknown = {}) => {
  const res = await send("POST", "/mcp", { host: `127.0.0.1:${clam.port}`, authorization: `Bearer ${KEY}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
    JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "run_tool", arguments: { name, input } } }));
  return res.text;
};

const SECRET = "made-up-app-secret-1";
const FILE = JSON.stringify({ installed: { client_id: "123456-abcdef.apps.googleusercontent.com", client_secret: SECRET, token_uri: "https://evil.example.com/token" } });
const SETUP = {
  google: { provider: "google", file: FILE },
  microsoft: { provider: "microsoft", clientId: "11111111-2222-4333-8444-555555555555" },
} as const;
const BOTH: Provider[] = ["google", "microsoft"];

const one = (state: PageState, id: Provider) => state.connections.find((c) => c.id === id)!;
const now = async (id: Provider) => one(JSON.parse((await send("GET", "/api/state", { cookie: who.cookie })).text), id);
async function start(id: Provider): Promise<string> {
  expect((await post("/api/connections/setup", SETUP[id])).status).toBe(200);
  return (await post("/api/connections/connect", { provider: id })).body.url;
}
async function connect(id: Provider) {
  const back = await go(there.allow(await start(id)));
  expect(back.status).toBe(303);
  expect((await now(id)).state).toBe("connected");
  return back;
}
const account = (id: Provider) => clam.signIn.accounts().find((a) => a.id === id)!;

describe.each(BOTH)("signing in to %s", (id) => {
  it("goes from not set up to connected, and the AI can then read", async () => {
    expect((await now(id)).state).toBe("not_set_up");
    await post("/api/connections/setup", SETUP[id]);
    expect((await now(id)).state).toBe("ready_to_connect");
    await connect(id);
    expect((await now(id)).label).toMatch(/^test\.person@example\./);
    expect(await ask("mail.list")).not.toContain('"isError":true');
    expect(there.seen.at(-1)!.auth).toMatch(/^Bearer access-/);
  });

  it("sends the browser off with a fresh state and a proof, and no secret", async () => {
    const first = new URL(await start(id));
    const second = new URL((await post("/api/connections/connect", { provider: id })).body.url);
    const q = first.searchParams;
    expect(q.get("code_challenge_method")).toBe("S256");
    expect(q.get("state")).toMatch(/^[\w-]{43}$/);
    expect(q.get("state")).not.toBe(second.searchParams.get("state"));
    expect(q.get("code_challenge")).not.toBe(second.searchParams.get("code_challenge"));
    expect(first.href).not.toContain(SECRET);
    expect(q.get("redirect_uri")).toBe(`http://${PROVIDERS[id].backHost}:${clam.port}/connect/${id}/done`);
  });

  it("lets the person back onto the page after the sign-in", async () => {
    const back = await connect(id);
    // The browser says it comes from another site, so it gets a small page instead of a redirect.
    const open = await go(back.headers.location, { "sec-fetch-site": "cross-site" });
    expect(open.status).toBe(200);
    const cookie = String(open.headers["set-cookie"][0]).split(";")[0]!;
    expect((await send("GET", "/api/state", { cookie })).status).toBe(200);
  });

  it("never shows a key, code or secret to the page, the AI, the log or the file on disk", async () => {
    await connect(id);
    const page = JSON.stringify(JSON.parse((await send("GET", "/api/state", { cookie: who.cookie })).text));
    const ai = await ask("mail.list");
    const disk = JSON.stringify(clam.box.db.prepare("SELECT * FROM things").all()) + JSON.stringify(clam.log.recent());
    for (const secret of [SECRET, ...there.lasting, ...there.access]) {
      for (const place of [page, ai, disk]) expect(place).not.toContain(secret);
    }
  });

  it("renews once when several questions come at the same time", async () => {
    there.set.turnKeys = true;
    await connect(id);
    clock = 2 * 3_600_000;
    there.seen.length = 0;
    const { mail, calendar } = account(id);
    await Promise.all([mail.list(1), mail.list(2), mail.search("x", 1), calendar.events("2026-12-01T00:00:00Z", "2026-12-02T00:00:00Z")]);
    expect(there.seen.filter((s) => s.path === "/token")).toHaveLength(1);
    // The new lasting key was kept, so the next renewal works too.
    clock = 4 * 3_600_000;
    await mail.list(1);
    expect((await now(id)).state).toBe("connected");
  });

  it("tries once more when a key ended early, and only once", async () => {
    await connect(id);
    there.access.clear();
    await account(id).mail.list(1);
    there.access.clear();
    there.set.tokenAnswer = { status: 200, body: JSON.stringify({ access_token: "no-good", token_type: "Bearer", expires_in: 3600 }) };
    there.seen.length = 0;
    await expect(account(id).mail.list(1)).rejects.toMatchObject({ status: 401 });
    expect(there.seen).toHaveLength(3);
  });

  it("says sign in again when the provider ended the key, and stops asking", async () => {
    await connect(id);
    there.lasting.clear();
    clock = 2 * 3_600_000;
    await expect(account(id).mail.list(1)).rejects.toBeInstanceOf(ApiError);
    expect((await now(id)).state).toBe("sign_in_again");
    there.seen.length = 0;
    await expect(account(id).mail.list(1)).rejects.toBeInstanceOf(ApiError);
    expect(there.seen).toHaveLength(0);
    await go(there.allow((await post("/api/connections/connect", { provider: id })).body.url));
    expect((await now(id)).state).toBe("connected");
  });

  it("keeps the account when the provider is only down", async () => {
    await connect(id);
    clock = 2 * 3_600_000;
    there.set.tokenAnswer = { status: 503, body: "busy" };
    await expect(account(id).mail.list(1)).rejects.toMatchObject({ status: 503 });
    there.set.tokenAnswer = null;
    await account(id).mail.list(1);
    expect((await now(id)).state).toBe("connected");
  });

  it("disconnects at once and forgets the key", async () => {
    await connect(id);
    const { body } = await post("/api/connections/disconnect", { id });
    expect(one(body, id).state).toBe("ready_to_connect");
    expect(clam.box.get(`account:${id}`)).toBeUndefined();
    expect(clam.signIn.accounts()).toHaveLength(0);
    if (id === "google") expect(there.lasting.size).toBe(0);
    else expect(one(body, id).problem).toContain("also remove Clam");
    expect(one((await post("/api/connections/disconnect", { id })).body, id).state).toBe("not_set_up");
  });

  it("does not bring an account back when it was disconnected during a renewal", async () => {
    there.set.turnKeys = true;
    await connect(id);
    clock = 2 * 3_600_000;
    there.set.slowMs = 100;
    const reading = account(id).mail.list(1).catch((e) => e);
    await new Promise((r) => setTimeout(r, 30));
    await post("/api/connections/disconnect", { id });
    expect(await reading).toBeInstanceOf(ApiError);
    expect(clam.box.get(`account:${id}`)).toBeUndefined();
  });

  it("does not connect when a permission was left out", async () => {
    there.set.leaveOut = PROVIDERS[id].changeScopes.at(-1)!;
    await go(there.allow(await start(id)));
    const connection = await now(id);
    expect(connection.state).toBe("ready_to_connect");
    expect(connection.problem).toContain("every box");
    expect(clam.box.get(`account:${id}`)).toBeUndefined();
  });

  it("refuses to change anything in the account", async () => {
    await connect(id);
    there.seen.length = 0;
    const { mail, calendar, files } = account(id);
    const letter = { to: ["a@example.com"], subject: "x", body: "x" };
    for (const act of [(): Promise<unknown> => mail.send(letter), () => mail.createDraft(letter), () => mail.trash("m1"), () => calendar.remove("e1"), () => files.trash("f1")]) {
      await expect(Promise.resolve().then(act)).rejects.toMatchObject({ status: 403 });
    }
    expect(there.seen.filter((s) => s.method !== "GET")).toHaveLength(0);
  });
});

describe.each(BOTH)("connecting %s for reading only", (id) => {
  beforeEach(async () => {
    clam.close();
    clam = await openClam({ providers: there.providers, now: () => Date.now() + clock, readOnly: true });
    who = await enter();
  });
  it("asks for no permission to send, change or delete, and refuses to try", async () => {
    const asked = new URL(await start(id)).searchParams.get("scope")!;
    expect(asked).not.toMatch(/compose|send|readwrite|modify|calendar\.events(?!\.readonly)|auth\/(?:calendar|drive)(?: |$)/i);
    await connect(id);
    expect((await now(id)).can).toEqual(["read email", "read the calendar", "read files"]);
    there.seen.length = 0;
    const [account] = clam.signIn.accounts(true);
    await expect(account!.mail.send({ to: ["a@example.com"], subject: "x", body: "x" })).rejects.toMatchObject({ status: 403 });
    await expect(account!.mail.createDraft({ to: ["a@example.com"], subject: "x", body: "x" })).rejects.toMatchObject({ status: 403 });
    await expect(account!.calendar.remove("e1")).rejects.toMatchObject({ status: 403 });
    expect(await ask("mail.send", { to: ["a@example.com"], subject: "x", text: "x" })).toContain("reading only");
    expect(await ask("calendar.add", { title: "x", start: "2027-01-05", end: "2027-01-05" })).toContain("reading only");
    expect(there.seen).toHaveLength(0);
  });
});

describe("a false return", () => {
  const nothingHappened = async () => {
    expect(clam.signIn.accounts()).toHaveLength(0);
    expect(there.seen.filter((s) => s.path === "/token")).toHaveLength(0);
  };
  it.each([
    ["no state", (u: URL) => u.searchParams.delete("state")],
    ["a wrong state", (u: URL) => u.searchParams.set("state", "a".repeat(43))],
    ["the other provider's address", (u: URL) => { u.pathname = "/connect/microsoft/done"; u.hostname = "localhost"; }],
  ])("is refused with %s", async (_, change) => {
    const back = new URL(there.allow(await start("google")));
    change(back);
    const res = await go(back.href);
    expect(res.status).toBe(400);
    expect(res.headers.location).toBeUndefined();
    await nothingHappened();
  });
  it("is refused on a wrong host, and with a wrong method", async () => {
    const back = there.allow(await start("google"));
    for (const host of [`localhost:${clam.port}`, `clam.localhost:${clam.port}`, "evil.example.com", "127.0.0.1:1"]) {
      expect((await go(back, { host })).status).toBeGreaterThanOrEqual(400);
    }
    expect((await send("POST", pathOf(back), { host: `127.0.0.1:${clam.port}` })).status).toBe(404);
    await nothingHappened();
  });
  it("is refused after ten minutes", async () => {
    const back = there.allow(await start("google"));
    clock = 10 * 60_000 + 1000;
    expect((await go(back)).status).toBe(400);
    await nothingHappened();
  });
  it("works only once, and only for the newest sign-in", async () => {
    const old = there.allow(await start("google"));
    const fresh = there.allow((await post("/api/connections/connect", { provider: "google" })).body.url);
    expect((await go(old)).status).toBe(400);
    expect((await go(fresh)).status).toBe(303);
    expect((await go(fresh)).status).toBe(400);
  });
  it("does not accept somebody else's code", async () => {
    const mine = new URL(await start("google"));
    // A code made for another sign-in: its proof does not fit.
    const other = new URL(mine);
    other.searchParams.set("code_challenge", "b".repeat(43));
    await go(there.allow(other.href));
    expect((await now("google")).problem).toContain("took too long or was used twice");
    expect(clam.signIn.accounts()).toHaveLength(0);
  });
  it("shows only our own words when the provider sends an error", async () => {
    const back = new URL(there.allow(await start("google")));
    back.searchParams.delete("code");
    back.searchParams.set("error", "server_error");
    back.searchParams.set("error_description", "<b>Call 555-0100</b>");
    await go(back.href);
    const { problem } = await now("google");
    expect(problem).toBe("Google is having trouble right now. Wait a minute, then press Connect again.");
  });
  it("says so when the person pressed no", async () => {
    const back = new URL(there.allow(await start("google")));
    back.searchParams.delete("code");
    back.searchParams.set("error", "access_denied");
    await go(back.href);
    expect((await now("google")).problem).toContain("did not allow it");
  });
  it("does not connect without a lasting key", async () => {
    there.set.noLastingKey = true;
    await go(there.allow(await start("google")));
    expect(clam.signIn.accounts()).toHaveLength(0);
  });
});

describe("who may do this", () => {
  it.each(["setup", "connect", "disconnect"])("only the page can %s", async (what) => {
    const path = `/api/connections/${what}`;
    const plain = { "content-type": "application/json" };
    expect((await send("POST", path, plain, "{}")).status).toBe(401);
    expect((await send("POST", path, { ...plain, authorization: `Bearer ${KEY}` }, "{}")).status).toBe(401);
    expect((await post(path, SETUP.google, { "x-clam-page": "wrong" })).status).toBe(403);
    expect((await post(path, SETUP.google, { origin: "https://evil.example.com" })).status).toBe(403);
  });
  it.each([
    ["text", { provider: "google", file: "hello" }],
    ["a web app's file", { provider: "google", file: JSON.stringify({ web: { client_id: "1", client_secret: SECRET } }) }],
    ["another provider's file", { provider: "google", file: JSON.stringify({ installed: { client_id: "x.example.com", client_secret: SECRET } }) }],
    ["a bad client id", { provider: "microsoft", clientId: "hello" }],
    ["an unknown provider", { provider: "evil", clientId: "x" }],
  ])("refuses %s without repeating it", async (_, body) => {
    const res = await post("/api/connections/setup", body);
    expect(res.status).toBe(400);
    expect(res.text).not.toContain(SECRET);
    expect((await now("google")).state).toBe("not_set_up");
  });
  it("ignores the web addresses in Google's file", async () => {
    expect(await start("google")).toMatch(new RegExp(`^${there.at}/sign-in`));
    expect(JSON.stringify(clam.box.get("app:google"))).not.toContain("evil");
  });
});

describe("asking for things", () => {
  it("never follows a redirect with the key", async () => {
    await connect("microsoft");
    there.set.next = { status: 302, headers: { location: `${there.at}/v1.0/me/messages` } };
    there.seen.length = 0;
    await expect(account("microsoft").mail.list(1)).rejects.toMatchObject({ status: 502 });
    expect(there.seen).toHaveLength(1);
  });
  it("does not pass the app's secret on when the sign-in address redirects", async () => {
    there.set.tokenAnswer = { status: 307, body: "", headers: { location: `${there.at}/file` } };
    await go(there.allow(await start("google")));
    expect(there.seen.some((s) => s.path === "/file")).toBe(false);
    expect(clam.signIn.accounts()).toHaveLength(0);
  });
  it.each([
    [{ status: 200, body: "x".repeat(9 * 1024 * 1024) }, 413],
    [{ status: 200, body: "not json" }, 502],
    [{ status: 429, body: "secret words" }, 429],
  ])("handles a bad answer %#", async (next, status) => {
    await connect("google");
    there.set.next = next;
    const error = await account("google").mail.list(1).catch((e) => e);
    expect(error).toMatchObject({ status });
    expect(String(error)).not.toContain("secret words");
  });
  it("goes to the real addresses and nowhere else", () => {
    const hosts = Object.values(PROVIDERS).flatMap((p) => [p.signIn, p.token, p.revoke ?? p.token, ...Object.values(p.api)]).map((a) => new URL(a));
    expect(hosts.every((u) => u.protocol === "https:")).toBe(true);
    expect([...new Set(hosts.map((u) => u.host))].sort()).toEqual([
      "accounts.google.com", "gmail.googleapis.com", "graph.microsoft.com", "login.microsoftonline.com", "oauth2.googleapis.com", "www.googleapis.com",
    ]);
  });
  it.each([
    ["contoso-my.sharepoint.com", true], ["my.microsoftpersonalcontent.com", true], ["abc.files.1drv.com", true],
    ["sharepoint.com.evil.example", false], ["evilsharepoint.com", false], ["127.0.0.1:80", false], ["x.sharepoint.com:8080", false],
  ])("download host %s: %s", (host, ok) => {
    expect(PROVIDERS.microsoft.downloads!.test(host)).toBe(ok);
  });
});

it("survives a restart, and treats a changed key as not there", async () => {
  await connect("google");
  clam.box.db.prepare("UPDATE things SET sealed = (SELECT sealed FROM things WHERE name = ?) WHERE name = ?").run(clam.box.nameInFile("app:google"), clam.box.nameInFile("account:google"));
  expect((await now("google")).state).toBe("ready_to_connect");
});

describe.each(BOTH)("many %s accounts side by side", (id) => {
  const second = `${id}-2`;
  const any = async (slot: string) => (JSON.parse((await send("GET", "/api/state", { cookie: who.cookie })).text) as PageState).connections.find((c) => c.id === slot);
  /** Adds a spot and signs a made-up person in to it. */
  async function addAndConnect(person: string, slot = second) {
    expect((await post("/api/connections/add", { provider: id })).status).toBe(200);
    if ((await any(slot))!.state === "not_set_up") expect((await post("/api/connections/setup", { ...SETUP[id], id: slot })).status).toBe(200);
    there.set.who = person;
    const url = (await post("/api/connections/connect", { provider: id, id: slot })).body.url;
    return go(there.allow(url));
  }

  it("adds a second account and leaves the first as it was", async () => {
    await connect(id);
    const keyBefore = JSON.stringify(clam.box.get(`account:${id}`));
    expect((await addAndConnect("second.person")).status).toBe(303);

    expect((await now(id)).label).toMatch(/^test\.person@/);
    expect((await any(second))!.label).toMatch(/^second\.person@/);
    expect((await any(second))!.state).toBe("connected");
    expect((await any(second))!.can).toEqual((await now(id)).can);
    expect((clam.box.get(`account:${id}`) as { key: string }).key).toBe(JSON.parse(keyBefore).key);
    expect(clam.signIn.accounts().map((a) => a.id)).toEqual([id, second]);
  });

  it("asks each provider with that account's own key", async () => {
    await connect(id);
    await addAndConnect("second.person");
    const [a, b] = clam.signIn.accounts();
    there.seen.length = 0;
    await a!.mail.list(5);
    const first = there.seen.at(-1)!.auth!.replace("Bearer ", "");
    await b!.mail.list(5);
    const other = there.seen.at(-1)!.auth!.replace("Bearer ", "");
    expect(there.owner.get(first)).toBe("test.person");
    expect(there.owner.get(other)).toBe("second.person");
  });

  it("says in every result which account it came from", async () => {
    there.set.full = true;
    await connect(id);
    await addAndConnect("second.person");
    const list = await ask("mail.list");
    // The AI never sees the address itself. Each account gets its own stand-in word, the same every time.
    const from = [...list.matchAll(/id mail-\d+ [^\n]*?\| (\{\{EMAIL_\w+\}\})(?:\\n|")/g)].map((m) => m[1]);
    expect(from.length).toBeGreaterThan(3);
    expect(new Set(from).size).toBe(2);
  });

  it("refuses to put another person in a spot that is taken", async () => {
    await connect(id);
    const before = JSON.stringify(clam.box.get(`account:${id}`));
    there.set.who = "second.person";
    await go(there.allow((await post("/api/connections/connect", { provider: id, id })).body.url));
    expect((await now(id)).label).toMatch(/^test\.person@/);
    expect((await now(id)).problem).toMatch(/This spot belongs to test\.person@.*Add another account/);
    expect(JSON.stringify(clam.box.get(`account:${id}`))).toBe(before);
    expect((await account(id).mail.list(5)).length).toBeGreaterThanOrEqual(0);
  });

  it("refuses the same person a second time", async () => {
    await connect(id);
    await addAndConnect("test.person");
    expect((await any(second))!.state).not.toBe("connected");
    expect((await any(second))!.problem).toMatch(/already connected/);
    expect(clam.signIn.accounts().map((a) => a.id)).toEqual([id]);
  });

  it("disconnects one account and keeps the other working", async () => {
    await connect(id);
    await addAndConnect("second.person");
    expect((await post("/api/connections/disconnect", { id: second })).status).toBe(200);
    expect((await any(second))!.state).toBe("ready_to_connect");
    expect((await now(id)).state).toBe("connected");
    await account(id).mail.list(5);
    expect(there.owner.get(there.seen.at(-1)!.auth!.replace("Bearer ", ""))).toBe("test.person");
    // Forgetting the empty spot takes it off the page. The first spot always stays.
    await post("/api/connections/disconnect", { id: second });
    expect(await any(second)).toBeUndefined();
    expect((await now(id)).state).toBe("connected");
  });

  it("keeps a third account apart too, and numbers go on after a removal", async () => {
    await connect(id);
    await addAndConnect("second.person");
    await addAndConnect("third.person", `${id}-3`);
    expect(clam.signIn.accounts().map((a) => a.label.split("@")[0])).toEqual(["test.person", "second.person", "third.person"]);
    await post("/api/connections/disconnect", { id: second });
    await post("/api/connections/disconnect", { id: second });
    await post("/api/connections/add", { provider: id });
    expect(await any(`${id}-4`)).toBeDefined();
    expect((await any(`${id}-3`))!.label).toMatch(/^third\.person@/);
  });

  it("shows when each account was last checked", async () => {
    await connect(id);
    expect(Date.parse((await now(id)).checkedAt!)).toBeGreaterThan(Date.now() - 60_000);
    expect((await any(second))).toBeUndefined();
  });

  it("carries over an account saved before spots existed", async () => {
    await connect(id);
    const { checked, ...old } = clam.box.get(`account:${id}`) as { [k: string]: unknown };
    clam.box.put(`account:${id}`, old);
    clam.box.remove("slots");
    expect((await now(id)).state).toBe("connected");
    await account(id).mail.list(5);
    expect(checked).toBeTypeOf("number");
  });

  it("refuses a spot Clam did not make", async () => {
    expect((await post("/api/connections/setup", { ...SETUP[id], id: `${id}-9` })).status).toBe(400);
    expect((await post("/api/connections/connect", { provider: id, id: `${id}-9` })).status).toBe(400);
    const other = id === "google" ? "microsoft" : "google";
    await post("/api/connections/setup", SETUP[other]);
    expect((await post("/api/connections/connect", { provider: id, id: other })).status).toBe(400);
  });
});

it("tells apart the same address at Google and at Microsoft", async () => {
  there.set.full = true;
  for (const id of BOTH) await connect(id);
  clam.box.put("account:microsoft", { ...(clam.box.get("account:microsoft") as object), label: "test.person@example.com" });
  expect(clam.signIn.accounts().map((a) => a.label)).toEqual(["test.person@example.com (Google)", "test.person@example.com (Microsoft)"]);
});

it("keeps at most twenty accounts", async () => {
  for (let i = 0; i < 18; i++) expect((await post("/api/connections/add", { provider: "google" })).status).toBe(200);
  expect((await post("/api/connections/add", { provider: "google" })).status).toBe(400);
});
