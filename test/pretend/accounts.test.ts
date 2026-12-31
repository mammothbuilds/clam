import { describe, expect, it } from "vitest";
import { ApiError } from "../../src/connections/types.js";
import { createPretendAccount } from "../../src/pretend/accounts.js";
import { createSeedData, TRICK_MAIL_IDS } from "../../src/pretend/data.js";

const FIXED = new Date("2026-06-15T12:00:00.000Z");
const now = () => new Date(FIXED);

function collectAddresses(seed: ReturnType<typeof createSeedData>): string[] {
  const out: string[] = [seed.ownerFrom];
  for (const m of seed.mails) {
    out.push(m.from, ...m.to, ...m.cc);
  }
  for (const e of seed.calendar) {
    out.push(...e.people);
  }
  return out;
}

function collectText(seed: ReturnType<typeof createSeedData>): string {
  const chunks: string[] = [];
  for (const m of seed.mails) {
    chunks.push(m.subject, m.body, m.from, m.to.join(" "), m.cc.join(" "));
  }
  for (const f of seed.files) {
    if (f.text) {
      chunks.push(f.text);
    }
  }
  return chunks.join("\n");
}

describe("createPretendAccount", () => {
  it("seeds expected volumes and unique ids", () => {
    const seed = createSeedData(now);
    expect(seed.mails).toHaveLength(60);
    expect(seed.calendar).toHaveLength(45);
    expect(seed.files).toHaveLength(40);

    const ids = [
      ...seed.mails.map((m) => m.id),
      ...seed.calendar.map((c) => c.id),
      ...seed.files.map((f) => f.id),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps addresses on example TLDs and phones on 555-01xx", () => {
    const seed = createSeedData(now);
    for (const addr of collectAddresses(seed)) {
      expect(addr).toMatch(/@([a-z0-9-]+\.)?(example\.com|example\.org|example\.net)$/i);
    }
    const phones = collectText(seed).match(/555-\d{4}/g) ?? [];
    expect(phones.length).toBeGreaterThan(0);
    for (const p of phones) {
      expect(p).toMatch(/^555-01\d{2}$/);
    }
  });

  it("uses SSN-shaped numbers only in the 987-65-43xx range", () => {
    const seed = createSeedData(now);
    const ssns = collectText(seed).match(/\d{3}-\d{2}-\d{4}/g) ?? [];
    expect(ssns.length).toBeGreaterThan(0);
    for (const s of ssns) {
      expect(s.startsWith("987-65-43")).toBe(true);
    }
  });

  it("shifts mail dates when now changes", async () => {
    const early = createPretendAccount(() => new Date("2026-01-01T10:00:00.000Z"));
    const late = createPretendAccount(() => new Date("2026-07-01T10:00:00.000Z"));
    const a = await early.mail.list(5);
    const b = await late.mail.list(5);
    expect(a[0]!.date).not.toBe(b[0]!.date);
  });

  describe("mail", () => {
    it("lists, searches, reads, drafts, sends, and trashes", async () => {
      const account = createPretendAccount(now);
      const listed = await account.mail.list(100);
      expect(listed.length).toBe(60);
      expect(listed[0]!.date >= listed[1]!.date).toBe(true);

      const hits = await account.mail.search("Elm wedding", 10);
      expect(hits.length).toBeGreaterThan(0);

      const full = await account.mail.read(listed[0]!.id);
      expect(full.body.length).toBeGreaterThan(0);

      const draft = await account.mail.createDraft({
        to: ["tester@example.com"],
        subject: "Draft note",
        body: "Hold until Monday",
      });
      const afterDraft = await account.mail.list(100);
      expect(afterDraft).toHaveLength(60);
      const draftBody = await account.mail.read(draft.id);
      expect(draftBody.subject).toBe("Draft note");

      const sent = await account.mail.send({
        to: ["tester@example.com"],
        subject: "Out the door",
        body: "Thanks for visiting",
      });
      expect(sent.id).toMatch(/^mail-/);
      const afterSend = await account.mail.list(100);
      expect(afterSend).toHaveLength(61);
      expect(account.sent()).toHaveLength(1);
      expect(account.sent()[0]!.subject).toBe("Out the door");

      await account.mail.trash(sent.id);
      const afterTrash = await account.mail.list(100);
      expect(afterTrash).toHaveLength(60);
      await expect(account.mail.read(sent.id)).rejects.toBeInstanceOf(ApiError);
    });

    it("rejects control characters in subjects and addresses", async () => {
      const account = createPretendAccount(now);
      await expect(
        account.mail.send({ to: ["bad\r@example.com"], subject: "ok", body: "x" }),
      ).rejects.toThrow(Error);
      await expect(
        account.mail.send({ to: ["ok@example.com"], subject: "bad\nsubject", body: "x" }),
      ).rejects.toThrow(Error);
      await expect(account.mail.read("mail-missing")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("calendar", () => {
    it("returns overlapping events in range with weekly expansion and clashes", async () => {
      const account = createPretendAccount(now);
      const from = "2026-05-20T00:00:00.000Z";
      const to = "2026-07-10T23:59:59.000Z";
      const events = await account.calendar.events(from, to);
      expect(events.length).toBeGreaterThanOrEqual(45);
      expect(events[0]!.start <= events[1]!.start).toBe(true);
      const weekly = events.filter((e) => e.title.includes("production meeting"));
      expect(weekly.length).toBeGreaterThan(1);

      const clashDayStart = "2026-06-18T00:00:00.000Z";
      const clashDayEnd = "2026-06-19T00:00:00.000Z";
      const daySlice = await account.calendar.events(clashDayStart, clashDayEnd);
      const clashTitles = daySlice.map((e) => e.title);
      expect(clashTitles).toContain("Clash A — Vendor call Sweetline");
      expect(clashTitles).toContain("Clash B — Oven repair tech");

      const allDay = events.filter((e) => e.allDay);
      expect(allDay.length).toBeGreaterThan(0);
    });

    it("creates and removes events", async () => {
      const account = createPretendAccount(now);
      const created = await account.calendar.create({
        title: "Pop-up table",
        start: "2026-06-20T14:00:00.000Z",
        end: "2026-06-20T16:00:00.000Z",
        place: "Park",
      });
      const events = await account.calendar.events("2026-06-20T00:00:00.000Z", "2026-06-21T00:00:00.000Z");
      expect(events.some((e) => e.id === created.id)).toBe(true);
      await account.calendar.remove(created.id);
      const after = await account.calendar.events("2026-06-20T00:00:00.000Z", "2026-06-21T00:00:00.000Z");
      expect(after.some((e) => e.id === created.id)).toBe(false);
      await expect(account.calendar.remove("cal-404")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("files", () => {
    it("lists folders, reads text, returns null for scans, and trashes", async () => {
      const account = createPretendAccount(now);
      const root = await account.files.list(null, 50);
      expect(root.some((e) => e.folder && e.name === "Business")).toBe(true);
      const invoicesFolder = root.find((e) => e.name === "Business");
      const children = await account.files.list(invoicesFolder!.id, 50);
      expect(children.some((e) => e.name === "Invoices")).toBe(true);

      const recipes = await account.files.search("sourdough", 5);
      expect(recipes.length).toBe(1);
      const text = await account.files.readText(recipes[0]!.id);
      expect(text).toContain("Starter");

      const scan = await account.files.search("passport-scan", 1);
      expect(await account.files.readText(scan[0]!.id)).toBeNull();

      await account.files.trash(recipes[0]!.id);
      expect(await account.files.search("sourdough", 5)).toHaveLength(0);
      await expect(account.files.readText("file-404")).rejects.toBeInstanceOf(ApiError);
    });
  });

  it("reset clears mutations", async () => {
    const account = createPretendAccount(now);
    const before = await account.mail.list(100);
    await account.mail.send({ to: ["x@example.com"], subject: "Temp", body: "y" });
    await account.calendar.create({
      title: "Temp",
      start: "2026-06-22T10:00:00.000Z",
      end: "2026-06-22T11:00:00.000Z",
    });
    account.reset();
    const after = await account.mail.list(100);
    expect(after).toHaveLength(before.length);
    expect(account.sent()).toHaveLength(0);
  });

  it("documents trick mail ids in seed data", () => {
    const seed = createSeedData(now);
    for (const id of TRICK_MAIL_IDS) {
      expect(seed.mails.some((m) => m.id === id)).toBe(true);
    }
  });
});
