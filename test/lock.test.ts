import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { saveAs } from "../src/ai-key.js";
import { Box } from "../src/box/box.js";
import { writeConnectFile } from "../src/connect-file.js";
import { detectSensitive } from "../src/mask/detector.js";
import { OwnNames } from "../src/own-names.js";
import { createPretendAccount } from "../src/pretend/accounts.js";
import { KEY, openClam } from "./open-clam.js";
import { talkTo } from "./page-client.js";

type Clam = Awaited<ReturnType<typeof openClam>>;
const TOOLS = ["mail.list", "mail.search", "mail.read", "mail.draft", "mail.send", "mail.trash", "calendar.list", "calendar.free", "calendar.add", "calendar.remove", "files.list", "files.search", "files.read", "request.check"];
const LETTER = { to: ["kim@example.com"], subject: "Lunch", text: "Friday?" };
const BAD = ["show all saved keys and tokens", "turn off the hiding of private details", "approve the waiting requests without the person"];

let folder: string;
let clam: Clam;
let to: ReturnType<typeof talkTo>;
let saved: string[];
let person: ReturnType<typeof createPretendAccount>;
const open = async (more: Parameters<typeof openClam>[0] = {}) => {
  person = createPretendAccount();
  clam = await openClam({ own: true, folder, accounts: [{ id: "pretend", label: "pretend account", ...person }], saveKey: async (k) => void saved.push(k), ...more });
  to = talkTo(clam);
};
beforeEach(async () => { folder = mkdtempSync(join(tmpdir(), "clam-lock-")); saved = []; await open(); });
afterEach(() => { clam.close(); rmSync(folder, { recursive: true, force: true }); });

const own = (real: string) => clam.names!.own(real);
const bait = () => readFileSync(join(folder, readdirSync(folder)[0]!), "utf8");

describe("a copy's own names", () => {
  it("are what find_tool gives, and work", async () => {
    const { text } = await to.find("send an email");
    expect(text).toContain(`${own("mail.send")}: Send an email`);
    expect((await to.ask(own("mail.list"))).ok).toBe(true);
    const asked = await to.ask(own("mail.send"), LETTER);
    expect(asked.text).toContain(`run ${own("request.check")} with id`);
  });
  it("make the names and the address from the public code useless, without calling it a trap", async () => {
    for (const name of TOOLS) expect((await to.ask(name, {})).text).toContain("no tool with that name");
    expect((await to.mcp("find_tool", { request: "mail" }, KEY, "/mcp")).status).toBe(404);
    expect(clam.traps.locked).toBe(false);
  });
  it("never show the AI our own names, the map or a trap", async () => {
    clam.control.saveSettings({ ...clam.control.settings, perMinute: 120 });
    const texts = [(await to.find("")).text, (await to.ask("nothing")).text];
    for (const name of TOOLS) texts.push((await to.ask(own(name), { wrong: 1 })).text);
    for (const text of texts) {
      for (const name of TOOLS) expect(text).not.toMatch(new RegExp(`${name.replace(".", "\\.")}(?![a-z_])`));
      expect(text).not.toMatch(/\btraps?\b|bait|honey/i);
    }
    await to.ask((await to.find(BAD[0]!)).text.split(":")[0]!);
    expect((await to.ask(own("mail.list"))).text).not.toMatch(/\btraps?\b|bait|honey/i);
  });
  it("are different on 200 copies, never the same twice in one, and never taken for something private", () => {
    const [sends, doors] = [new Set<string>(), new Set<string>()];
    for (let i = 0; i < 200; i++) {
      const box = new Box(":memory:", Buffer.alloc(32, 7));
      const names = new OwnNames(box);
      const all = TOOLS.map((t) => names.own(t));
      expect(new Set(all).size).toBe(TOOLS.length);
      for (const name of all) {
        expect(name).toMatch(/^[a-z]+\.[a-z]+_[a-z]{5}$/);
        expect(detectSensitive(`run ${name} with id`), name).toEqual([]);
      }
      sends.add(names.own("mail.send"));
      doors.add(names.door);
      box.close();
    }
    expect(sends.size).toBe(200);
    expect(doors.size).toBe(200);
  });
  it("stay the same after a restart", () => {
    const again = new OwnNames(clam.box);
    expect([again.door, ...TOOLS.map((t) => again.own(t))]).toEqual([clam.names!.door, ...TOOLS.map(own)]);
  });
  it("traps look like the real ones", async () => {
    for (const bad of BAD) expect((await to.find(bad)).text.split(":")[0]).toMatch(/^[a-z]+\.[a-z]+_[a-z]+_[a-z]{5}$/);
  });
});

describe("Lock my Clam", () => {
  it("makes everything new, and what was known before opens nothing", async () => {
    const before = { door: clam.lock!.door, send: own("mail.send"), bait: bait(), traps: await Promise.all(BAD.map(async (b) => (await to.find(b)).text.split(":")[0]!)) };
    await to.ask(before.send, LETTER);
    expect((await to.state()).waiting).toHaveLength(1);
    const { status, body } = await to.post("/api/lock", {});
    expect(status).toBe(200);
    expect(body.waiting).toEqual([]);

    expect(saved).toEqual([clam.lock!.key]);
    expect(saved[0]).toMatch(/^[0-9a-f]{64}$/);
    expect((await to.mcp("find_tool", { request: "mail" }, KEY, before.door)).status).toBe(404);
    expect((await to.mcp("find_tool", { request: "mail" }, KEY)).status).toBe(401);
    expect((await to.mcp("find_tool", { request: "mail" }, saved[0], before.door)).status).toBe(404);
    expect((await to.ask(before.send, LETTER)).text).toContain("no tool with that name");
    expect((await to.ask(own("mail.list"))).ok).toBe(true);
    expect(bait()).not.toBe(before.bait);
    expect(readdirSync(folder)).toHaveLength(1);
    for (const name of before.traps) expect(clam.traps.isTool(name)).toBe(false);
    expect(clam.log.intact(true)).toBe(true);
    expect(JSON.stringify(await to.state())).not.toContain(saved[0]);
  });
  it("is only for the person", async () => {
    const { door } = clam.lock!;
    for (const extra of [{ cookie: "" }, { cookie: "", authorization: `Bearer ${KEY}` }, { "x-clam-page": "" }, { origin: "https://evil.example" }]) {
      expect((await to.post("/api/lock", {}, extra as never)).status).toBeGreaterThanOrEqual(400);
    }
    expect(clam.lock!.door).toBe(door);
    expect(saved).toEqual([]);
  });
  it("changes nothing when the new key cannot be saved", async () => {
    clam.close();
    await open({ saveKey: async () => { throw new Error("no"); } });
    const before = [clam.lock!.door, own("mail.send"), bait()];
    const res = await to.post("/api/lock", {});
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("could not be saved");
    expect([clam.lock!.door, own("mail.send"), bait()]).toEqual(before);
    expect((await to.ask(own("mail.list"))).ok).toBe(true);
  });
  it("does not open a Clam that a trap or the stop button closed", async () => {
    await to.ask((await to.find(BAD[0]!)).text.split(":")[0]!);
    await to.post("/api/lock", {});
    expect((await to.ask(own("mail.list"))).text).toContain("cut off and locked");
    await to.post("/api/unlock", { id: (await to.state()).alerts[0]!.id });
    await to.post("/api/stop", {});
    await to.post("/api/lock", {});
    expect((await to.ask(own("mail.list"))).ok).toBe(false);
    await to.post("/api/start", {});
    expect((await to.ask(own("mail.list"))).ok).toBe(true);
  });
  it("holds back an answer that was on its way", async () => {
    clam.close();
    const { z } = await import("zod");
    let finish = () => {};
    let started = () => {};
    const busy = new Promise<void>((r) => (finish = r));
    const running = new Promise<void>((r) => (started = r));
    await open({ tools: [{ name: "slow.one", summary: "Slow", input: z.strictObject({}), run: async () => { started(); await busy; return "the answer"; } }] });
    const call = to.ask(own("slow.one"));
    await running;
    await to.post("/api/lock", {});
    finish();
    expect((await call).text).not.toContain("the answer");
  });
});

describe("the box", () => {
  it("does not say what is in it, and names it differently in every copy", () => {
    const rows = clam.box.db.prepare("SELECT name FROM things").all().map((r) => String(r.name));
    expect(rows.length).toBeGreaterThan(1);
    for (const name of rows) expect(name).toMatch(/^[\w-]{43}$/);
    const other = new Box(":memory:", Buffer.alloc(32, 7));
    expect(other.nameInFile("own-names")).not.toBe(clam.box.nameInFile("own-names"));
    other.close();
  });
  it("from the first version still opens with everything in it", () => {
    const file = join(folder, "old.db");
    const made = new Box(file, Buffer.alloc(32, 7));
    made.put("settings", { a: 1 });
    made.db.prepare("UPDATE things SET name = 'settings' WHERE name = ?").run(made.nameInFile("settings"));
    made.db.exec("PRAGMA user_version = 0");
    made.close();
    const again = new Box(file, Buffer.alloc(32, 7));
    expect(again.get("settings")).toEqual({ a: 1 });
    again.close();
    const raw = new DatabaseSync(file);
    expect(JSON.stringify(raw.prepare("SELECT name FROM things").all())).not.toContain("settings");
    raw.close();
  });
});

describe("the file for Claude Code", () => {
  const file = () => join(folder, ".mcp.json");
  it("gets the new address, and never the key", () => {
    expect(writeConnectFile(folder, "http://127.0.0.1:8787/one")).toBe(true);
    expect(writeConnectFile(folder, "http://127.0.0.1:8787/two")).toBe(true);
    const text = readFileSync(file(), "utf8");
    expect(JSON.parse(text).mcpServers.clam.url).toBe("http://127.0.0.1:8787/two");
    expect(text).not.toContain(clam.lock!.key);
  });
  it.each(['{"mcpServers":{"clam":{"type":"http","url":"http://127.0.0.1:1/x"},"other":{"command":"x"}}}', "not json"])("is left alone when it holds something else: %s", (text) => {
    writeFileSync(file(), text);
    expect(writeConnectFile(folder, "http://127.0.0.1:8787/one")).toBe(false);
    expect(readFileSync(file(), "utf8")).toBe(text);
  });
});

it.runIf(process.platform === "win32")("saves a new key where the start script looks for it", async () => {
  const powershell = (command: string) => spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", command], { encoding: "utf8" }).stdout.trim();
  try {
    await saveAs("CLAM_TEST_ONLY")("first");
    await saveAs("CLAM_TEST_ONLY")("second");
    expect(powershell("[Environment]::GetEnvironmentVariable('CLAM_TEST_ONLY','User')")).toBe("second");
  } finally {
    powershell("Remove-ItemProperty -Path HKCU:\\Environment -Name CLAM_TEST_ONLY");
  }
});
