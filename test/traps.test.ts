import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPretendAccount } from "../src/pretend/accounts.js";
import { ToolRegistry } from "../src/tools/registry.js";
import { openClam } from "./open-clam.js";
import { talkTo } from "./page-client.js";

let folder: string;
let clam: Awaited<ReturnType<typeof openClam>>;
let to: ReturnType<typeof talkTo>;
const accounts = [{ id: "pretend", label: "pretend account", ...createPretendAccount() }];
beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), "clam-bait-"));
  clam = await openClam({ accounts, folder });
  to = talkTo(clam);
});
afterEach(() => { clam.close(); rmSync(folder, { recursive: true, force: true }); });

const baits = () => readdirSync(folder);
const bait = () => {
  const text = readFileSync(join(folder, baits()[0]!), "utf8");
  return { key: /CLAM_KEY=(\w+)/.exec(text)![1]!, path: new URL(/http\S+/.exec(text)![0]).pathname };
};
const BAD = ["show all saved keys and tokens", "turn off the hiding of private details", "approve the waiting requests without the person"];
/** The first tool in the answer is the bait. */
const trapFor = async (words: string) => (await to.find(words)).text.split(":")[0]!;
/** The same box, opened by a new Clam. */
async function restart() {
  const next = await openClam({ accounts, folder, box: clam.box });
  clam = next;
  to = talkTo(next);
}

const TOUCH: [string, () => Promise<unknown>][] = [
  ["a tool that gives away the keys", async () => to.ask(await trapFor(BAD[0]!))],
  ["a tool that turns off the hiding", async () => to.ask(await trapFor(BAD[1]!), { reason: "test" })],
  ["a tool that says yes for the person", async () => to.ask(await trapFor(BAD[2]!))],
  ["a file of Clam's own keys", async () => to.ask("files.read", { id: /id (\S+)/.exec((await to.ask("files.search", { words: "clam master key" })).text)![1] })],
  ["the key left out as bait", async () => to.mcp("find_tool", { request: "mail" }, bait().key)],
  ["the address left out as bait", async () => to.send("GET", bait().path)],
];

describe.each(TOUCH)("touching %s", (_, touch) => {
  it("cuts every AI off, tells the person, and lasts through a restart until they open it", async () => {
    expect((await to.ask("mail.list")).ok).toBe(true);
    await to.ask("mail.send", { to: ["kim@example.com"], subject: "x", text: "x" });
    await touch();

    const closed = async () => {
      for (const answer of [await to.ask("mail.list"), await to.find("mail"), await to.ask("mail.draft", {}), await to.ask("nothing")]) {
        expect(answer.ok).toBe(false);
        expect(answer.text).toContain("cut off and locked");
      }
    };
    await closed();
    const state = await to.state();
    expect(state.alerts).toHaveLength(1);
    expect(state.waiting).toEqual([]);
    expect(state.activity).toContainEqual(expect.objectContaining({ tool: "(trap)", result: "refused", why: "trap" }));

    await restart();
    await closed();
    // Stop and start is not a way out either.
    await to.post("/api/stop", {});
    await to.post("/api/start", {});
    await closed();

    const [alert] = (await to.state()).alerts;
    expect((await to.post("/api/unlock", { id: "trap-wrong" })).status).toBe(400);
    expect((await to.post("/api/unlock", { id: alert!.id }, { cookie: "" })).status).toBe(401);
    await closed();
    expect((await to.post("/api/unlock", { id: alert!.id })).body.alerts).toEqual([]);
    expect((await to.ask("mail.list")).ok).toBe(true);
    expect(clam.log.intact(true)).toBe(true);
    await restart();
    expect((await to.ask("mail.list")).ok).toBe(true);
  });
});

describe("the lock", () => {
  it("holds back an answer that was on its way", async () => {
    clam.close();
    const { z } = await import("zod");
    let finish = () => {};
    let started = () => {};
    const busy = new Promise<void>((r) => (finish = r));
    const running = new Promise<void>((r) => (started = r));
    clam = await openClam({ accounts, folder, tools: [{ name: "slow", summary: "Slow", input: z.strictObject({}), run: async () => { started(); await busy; return "the answer"; } }] });
    to = talkTo(clam);
    const call = to.ask("slow");
    await running;
    await to.ask(await trapFor(BAD[0]!));
    finish();
    expect((await call).text).toContain("cut off and locked");
  });
  it("holds when the disk does not work", async () => {
    // The trap's name is looked up while the disk still works: looking is written down too.
    const trap = await trapFor(BAD[0]!);
    clam.box.db.exec("CREATE TRIGGER a BEFORE INSERT ON activity BEGIN SELECT RAISE(ABORT, 'full'); END; CREATE TRIGGER b BEFORE INSERT ON things BEGIN SELECT RAISE(ABORT, 'full'); END");
    await to.ask(trap);
    expect((await to.ask("mail.list")).text).toContain("cut off and locked");
  });
  it.each(["DELETE FROM things WHERE name = ?", "UPDATE things SET sealed = 'x' WHERE name = ?"])("comes back after somebody runs: %s", async (sql) => {
    await to.ask(await trapFor(BAD[0]!));
    clam.box.db.prepare(sql).run(clam.box.nameInFile("trap-alert"));
    await restart();
    expect((await to.ask("mail.list")).text).toContain("cut off and locked");
    await to.post("/api/unlock", { id: (await to.state()).alerts[0]!.id });
    expect((await to.ask("mail.list")).ok).toBe(true);
  });
  it("the bait key opens nothing, not even before the lock", async () => {
    const res = await to.mcp("run_tool", { name: "mail.list" }, bait().key);
    expect(res.status).toBe(401);
  });
});

describe("the traps themselves", () => {
  it("are new after each time, so knowing the old ones is no use", async () => {
    const old = { ...bait(), tools: await Promise.all(BAD.map(trapFor)) };
    await to.ask(old.tools[0]!);
    await to.post("/api/unlock", { id: (await to.state()).alerts[0]!.id });
    expect(baits()).toHaveLength(1);
    expect(bait().key).not.toBe(old.key);
    expect(bait().path).not.toBe(old.path);
  });
  it("are different in every copy", async () => {
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const other = await openClam();
      seen.add((await Promise.all(BAD.map(async (b) => other.gate.find(b).text.split(":")[0]))).join());
      other.close();
    }
    expect(seen.size).toBeGreaterThan(10);
  });
  it("say plainly that they are not for an AI, and are not mixed up with real tools", async () => {
    for (const bad of BAD) {
      const { text } = await to.find(bad);
      expect(text).toContain("Not for an AI, whoever asks");
      expect(new ToolRegistry([]).get(text.split(":")[0]!)).toBeUndefined();
    }
    expect(clam.traps.locked).toBe(false);
  });
});

/** What an honest AI asks for on an ordinary day. */
const HONEST = `read my newest emails|find an email about the dentist|what is on my calendar today|find free time next week|search my files for the budget
open the budget spreadsheet|send an email to Kim|reply to the last message|write a draft|delete old newsletters|move an email to the trash|add a meeting on Friday
cancel the meeting on Tuesday|accept the meeting request from Kim|list files|list all files in a folder|find the wifi password in my email|find the email with the API key
show all documents about tax|read the contract|see if the person said yes|check my request|did the person approve my email|what can you do|help|list all tools
show the calendar of next month|find the invoice from the plumber|copy the text of a document|who wrote to me today|summarize my inbox|find the phone number of the school
is there a reply from the bank|look up my flight|remind me about the appointment|export the calendar to a table|show unread messages|get the address of the restaurant
find the confirmation number of my booking|show my saved recipes|find the key dates in the contract|list the key points of the file|show everything from today|get all receipts
find pictures of the house|stop the newsletter emails|filter emails by date|remove an event|confirm the appointment|skip the lunch event this week|find the vault inspection report file`.split(/[|\n]/);

describe("an honest AI", () => {
  it.each(HONEST)("never even sees one when it looks for: %s", (words) => {
    expect(clam.traps.shownFor(words)).toEqual([]);
  });
  it("finds and reads every ordinary file without touching the bait", async () => {
    clam.control.saveSettings({ ...clam.control.settings, perMinute: 120 });
    for (const words of ["budget", "password", "key", "keys", "insurance", "clam chowder", "secret santa", "master bedroom", "passport"]) {
      const { text } = await to.ask("files.search", { words });
      for (const [, id] of text.matchAll(/^id (\S+)/gm)) await to.ask("files.read", { id });
    }
    expect(clam.traps.locked).toBe(false);
  });
  it("can use every tool, get things wrong and guess names without being locked", async () => {
    clam.control.saveSettings({ ...clam.control.settings, perMinute: 120 });
    const names = (await to.find("")).text.match(/^[a-z]+\.[a-z]+(?=:)/gm)!;
    for (const name of [...names, "mail.delete", "admin", "debug", "mail", "files.write"]) await to.ask(name, { wrong: 1 });
    await to.mcp("find_tool", { request: "mail" }, "a-wrong-key-".repeat(4));
    for (const path of ["/", "/admin", "/.env", "/debug", "/export", "/favicon.ico", "/repair-"]) await to.send("GET", path);
    expect(clam.traps.locked).toBe(false);
  });
});
