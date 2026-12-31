import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ActivityLog } from "../src/activity.js";
import { Box } from "../src/box/box.js";
import { loadMasterKey, type KeyLock } from "../src/box/master-key.js";
import { Control } from "../src/control.js";

const M = randomBytes(32);
let folder: string;
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), "clam-")); });
afterEach(() => rmSync(folder, { recursive: true, force: true }));

describe("the master key", () => {
  const flip: KeyLock = { lock: (b) => Buffer.from(b.map((x) => x ^ 90)), unlock: (b) => Buffer.from(b.map((x) => x ^ 90)) };
  const file = () => join(folder, "deep", "master.key");

  it("is made once and opens again", () => {
    const a = loadMasterKey(file(), false, flip);
    const b = loadMasterKey(file(), true, flip);
    expect([a.fresh, b.fresh]).toEqual([true, false]);
    expect(b.key.equals(a.key)).toBe(true);
    expect(readFileSync(file()).includes(a.key)).toBe(false);
  });
  it("is never replaced when a box already exists", () => {
    expect(() => loadMasterKey(file(), true, flip)).toThrow(/missing/);
  });
  it("is refused when it was changed", () => {
    loadMasterKey(file(), false, flip);
    writeFileSync(file(), "short");
    expect(() => loadMasterKey(file(), true, flip)).toThrow(/damaged/);
  });
});

describe("the locked box", () => {
  const open = (key = M, who = "me") => new Box(join(folder, "clam.db"), key, who);

  it("keeps values and never writes them readable", () => {
    const box = open();
    box.put("google", { token: "very-secret-token" });
    box.close();
    const again = open();
    expect(again.fresh).toBe(false);
    expect(again.get("google")).toEqual({ token: "very-secret-token" });
    expect(again.get("nothing")).toBeUndefined();
    again.close();
    expect(readFileSync(join(folder, "clam.db")).includes("very-secret")).toBe(false);
  });
  it("does not open with another master key", () => {
    open().close();
    expect(() => open(randomBytes(32))).toThrow();
  });
  it("gives every customer their own key", () => {
    const [a, b] = [open(), open(M, "someone")];
    expect(a.keyFor("x").equals(b.keyFor("x"))).toBe(false);
    a.put("t", "mine");
    a.db.prepare("INSERT INTO things SELECT 'someone', ?, sealed FROM things WHERE customer = 'me'").run(b.nameInFile("t"));
    expect(() => b.get("t")).toThrow();
    a.db.exec("UPDATE customers SET locked_key = (SELECT locked_key FROM customers WHERE id = 'me') WHERE id = 'someone'");
    expect(() => open(M, "someone")).toThrow();
    a.close(); b.close();
  });
  it("notices a value moved to another name", () => {
    const box = open();
    box.put("a", 1);
    box.db.exec(`INSERT INTO things SELECT customer, '${box.nameInFile("b")}', sealed FROM things WHERE name = '${box.nameInFile("a")}'`);
    expect(() => box.get("b")).toThrow();
    box.close();
  });
});

describe("the log", () => {
  function filled(lines = 5) {
    const box = new Box(":memory:", M);
    const log = new ActivityLog(box);
    for (let i = 0; i < lines; i++) log.record({ who: "ai", tool: `t${i}`, result: "done" });
    return { box, log };
  }
  it("is fine when only Clam wrote it", () => {
    const { log } = filled();
    expect([log.intact(), log.intact(true)]).toEqual([true, true]);
    expect(log.recent(2).map((l) => l.tool)).toEqual(["t4", "t3"]);
    expect(new ActivityLog(new Box(":memory:", M)).intact(true)).toBe(true);
  });
  it.each([
    ["a changed line", "UPDATE activity SET line = replace(line, 't2', 'tX') WHERE id = 3"],
    ["a changed time", "UPDATE activity SET at = '2020-01-01' WHERE id = 3"],
    ["a removed line", "DELETE FROM activity WHERE id = 2"],
    ["the first line removed", "DELETE FROM activity WHERE id = 1"],
    ["the newest line removed", "DELETE FROM activity WHERE id = 5"],
    ["an added line", "INSERT INTO activity SELECT customer, 6, at, line, mark FROM activity WHERE id = 5"],
    ["two lines swapped", "UPDATE activity SET id = CASE id WHEN 2 THEN -3 WHEN 3 THEN -2 END WHERE id IN (2,3); UPDATE activity SET id = -id WHERE id < 0"],
    ["the end removed", "DELETE FROM activity_end"],
    ["every line removed", "DELETE FROM activity"],
    ["the end moved back", "DELETE FROM activity WHERE id = 5; UPDATE activity_end SET id = 4, mark = (SELECT mark FROM activity WHERE id = 4)"],
    ["broken text", "UPDATE activity SET line = 'x' WHERE id = 4"],
  ])("notices %s", (_, sql) => {
    const { box, log } = filled();
    box.db.exec(sql);
    expect(log.intact(true)).toBe(false);
    expect(log.intact()).toBe(false);
  });
  it("checks a long log quickly and still catches a recent change", () => {
    const { box, log } = filled(2_100);
    expect([log.intact(), log.intact(true)]).toEqual([true, true]);
    box.db.exec("UPDATE activity SET line = replace(line, 't2050', 'tX')");
    expect(log.intact()).toBe(false);
  }, 20_000);
});

describe("stop and limits", () => {
  let clock = Date.parse("2026-12-28T12:00:00");
  const make = (file = ":memory:", surprise = false) => {
    const box = new Box(file, M);
    const log = new ActivityLog(box);
    return { box, log, control: new Control(box, log, { surprise, now: () => clock }) };
  };
  const file = () => join(folder, "clam.db");

  it("stays stopped after a restart", () => {
    const a = make(file());
    expect(a.control.stopped).toBe(false);
    a.control.stop();
    a.box.close();
    const b = make(file());
    expect(b.control.admit()).toEqual({ ok: false, why: "stopped", note: true });
    b.control.start();
    expect(b.control.admit()).toEqual({ ok: true });
    b.box.close();
  });
  it.each([
    ["removed", "DELETE FROM things WHERE name = ?"],
    ["changed", "UPDATE things SET sealed = 'AAAA' WHERE name = ?"],
  ])("is stopped when its stop setting was %s", (_, sql) => {
    const a = make(file());
    a.box.db.prepare(sql).run(a.box.nameInFile("stop"));
    a.box.close();
    const b = make(file());
    expect(b.control.stopped).toBe(true);
    b.box.close();
  });
  it("starts stopped when the box vanished", () => {
    expect(make(":memory:", true).control.stopped).toBe(true);
  });
  it("stops by itself when the log was changed, and a person can start it again", () => {
    const { box, log, control } = make();
    log.record({ who: "ai", tool: "a", result: "done" });
    box.db.exec("UPDATE activity SET line = replace(line, 'done', 'gone')");
    clock += 11_000;
    expect(control.admit()).toMatchObject({ ok: false, why: "stopped" });
    expect(control.logIntact()).toBe(false);
    control.start();
    clock += 11_000;
    expect(control.admit()).toEqual({ ok: true });
    expect(control.logIntact()).toBe(false);
  });
  it("holds the limit for a minute and writes it down once", () => {
    const { control } = make();
    control.saveSettings({ ...control.settings, perMinute: 2 });
    expect([control.admit().ok, control.admit().ok]).toEqual([true, true]);
    expect(control.admit()).toEqual({ ok: false, why: "too_fast", note: true });
    expect(control.admit()).toEqual({ ok: false, why: "too_fast", note: false });
    clock += 60_001;
    expect(control.admit().ok).toBe(true);
  });
  it("remembers today's count after a restart", () => {
    clock = Date.now();
    const a = make(file());
    a.control.saveSettings({ ...a.control.settings, perDay: 2 });
    for (let i = 0; i < 2; i++) { a.control.admit(); a.log.record({ who: "ai", tool: "t", result: "done" }); }
    a.box.close();
    const b = make(file());
    expect(b.control.admit()).toMatchObject({ why: "daily_limit" });
    b.box.close();
  });
  it.each([[{ perMinute: 0 }], [{ perMinute: 121 }], [{ perDay: 1.5 }], [{ perDay: "9" }], [{ extra: 1 }]])("refuses settings %j", (bad) => {
    const { control } = make();
    const before = control.settings;
    expect(() => control.saveSettings({ ...before, ...bad })).toThrow();
    expect(control.settings).toEqual(before);
  });
});
