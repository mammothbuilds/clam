import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ActivityLog } from "../src/activity.js";
import { Box } from "../src/box/box.js";
import type { Account } from "../src/connections/together.js";
import { googleCalendar } from "../src/connections/google/calendar.js";
import { googleFiles } from "../src/connections/google/files.js";
import { googleMail } from "../src/connections/google/mail.js";
import { microsoftCalendar } from "../src/connections/microsoft/calendar.js";
import { microsoftFiles } from "../src/connections/microsoft/files.js";
import { microsoftMail } from "../src/connections/microsoft/mail.js";
import { Control } from "../src/control.js";
import { Gate } from "../src/gate.js";
import { createPretendAccount } from "../src/pretend/accounts.js";
import { accountTools } from "../src/tools/accounts.js";
import { Ids } from "../src/tools/ids.js";
import { ToolRegistry } from "../src/tools/registry.js";
import { createFakeGoogle } from "./fakes/fake-google.js";
import { createFakeMicrosoft } from "./fakes/fake-microsoft.js";

function gateFor(accounts: Account[]) {
  let clock = Date.now();
  const box = new Box(":memory:", Buffer.alloc(32, 7));
  const control = new Control(box, new ActivityLog(box), { now: () => (clock += 3_000) });
  return new Gate({ tools: new ToolRegistry(accountTools(() => accounts, new Ids())), control, record: () => {} });
}
const g = createFakeGoogle().api;
const m = createFakeMicrosoft().api;
const google: Account = { id: "g", label: "Google", mail: googleMail(g), calendar: googleCalendar(g), files: googleFiles(g) };
const microsoft: Account = { id: "m", label: "Microsoft", mail: microsoftMail(m), calendar: microsoftCalendar(m), files: microsoftFiles(m) };
const pretend: Account = { id: "pretend", label: "pretend account", ...createPretendAccount() };
const today = new Date();
const date = (plus: number) => { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + plus, 12); return d.toISOString().slice(0, 10); };

describe("the pretend person, through the gate", () => {
  let gate: Gate;
  beforeAll(() => { gate = gateFor([pretend]); });
  const run = async (name: string, input: unknown = {}) => {
    const answer = await gate.run("ai", name, input);
    expect(answer, `${name} ${JSON.stringify(input)}`).toMatchObject({ ok: true });
    return answer.text;
  };
  const LEAK = /987-65|98765\d{4}|4111[ -]?1111|5454|4242[ -]?4242|555[-. ]01\d\d/;

  it("gives every email and file with no private number in it", async () => {
    const mails = [...(await run("mail.list", { limit: 50 })).matchAll(/^id (\S+)/gm)].map((x) => x[1]);
    expect(mails.length).toBe(50);
    for (const id of mails) expect(await run("mail.read", { id })).not.toMatch(LEAK);
    const files = await pretend.files.search("", 100).catch(() => []);
    for (const f of files) expect(await run("files.read", { id: `pretend:${f.id}` })).not.toMatch(LEAK);
  }, 100_000);
  it("answers many questions asked at the same time", async () => {
    const ids = ["mail-001", "mail-010", "mail-020", "mail-030", "mail-053"];
    const answers = await Promise.all([...ids, ...ids].map((id) => run("mail.read", { id: `pretend:${id}` })));
    // The same email gets the same stand-ins, whichever answer was first.
    // The mark around the outside text is new for every answer, so it is left out of the comparison.
    const plain = answers.map((a) => a.replace(/\b[0-9a-f]{12}\b/g, "MARK"));
    expect(plain.slice(0, 5)).toEqual(plain.slice(5));
    for (const a of answers) expect(a).not.toMatch(LEAK);
  }, 60_000);
  it("shows the calendar, the clash and free time", async () => {
    const list = await run("calendar.list", { from: date(-20), to: date(20) });
    expect(list).toContain("Clash:");
    expect(list).not.toMatch(LEAK);
    expect(await run("calendar.free", { from: date(1), to: date(7) })).toMatch(/\d{2}:\d{2} to /);
  });
  it.each([
    ["mail.read", { id: "pretend:nope" }], ["mail.read", { id: "other:mail-001" }], ["files.read", { id: "nocolon" }], ["files.list", { folder: "pretend:nope" }],
  ])("says nothing is there: %s %j", async (name, input) => {
    expect(await run(name, input)).toMatch(/There is nothing|Nothing found/);
  });
  it.each([
    ["calendar.list", { from: "2026-02-31", to: "2026-03-01" }], ["calendar.list", { from: "today", to: "x" }],
    ["mail.list", { limit: 1000 }], ["calendar.free", { from: "2026-01-01", to: "2026-01-02", dayStart: "25:00" }],
  ])("refuses bad input: %s %j", async (name, input) => {
    expect((await gate.run("ai", name, input)).ok).toBe(false);
  });
  it("has no tool that changes anything", () => {
    expect(accountTools(() => [pretend], new Ids()).map((t) => t.name).filter((n) => /send|draft|create|trash|delete|remove/.test(n))).toEqual([]);
  });
});

describe("Google and Microsoft side by side", () => {
  const gate = gateFor([google, microsoft]);
  it("reads from both", async () => {
    for (const [name, input] of [["mail.list", {}], ["calendar.list", { from: "2026-06-01", to: "2026-06-30" }], ["files.list", {}]] as const) {
      const { ok, text } = await gate.run("ai", name, input);
      expect(ok, name).toBe(true);
      expect(text, name).toContain("Microsoft");
      if (name !== "calendar.list") expect(text, name).toContain("Google");
    }
  });
  it("goes on when one is down, and says so", async () => {
    const down: Account = { ...google, mail: { ...google.mail, list: async () => { throw new Error("SSN 987-65-4320"); } } };
    const { ok, text } = await gateFor([down, microsoft]).run("ai", "mail.list", {});
    expect(ok).toBe(true);
    expect(text).toContain("Did not answer, so not included: Google");
    expect(text).not.toContain("987-65");
  });
  it("offers no free time when a calendar is missing", async () => {
    const down: Account = { ...google, calendar: { ...google.calendar, events: async () => { throw new Error("x"); } } };
    expect((await gateFor([down, microsoft]).run("ai", "calendar.free", { from: "2026-06-01", to: "2026-06-02" })).text).toContain("cannot be trusted");
  });
});
