import { performance } from "node:perf_hooks";
import { describe, expect, it, vi } from "vitest";
import {
  allEvents, allFiles, allMail, clashes, freeTimes, searchFiles, searchMail, splitId,
} from "../../src/connections/together.js";
import type { Account } from "../../src/connections/together.js";
import type {
  CalendarAccount, CalendarEvent, FileEntry, FilesAccount, MailAccount, MailSummary,
} from "../../src/connections/types.js";

function account(
  id: string,
  label: string,
  methods: { mail?: Partial<MailAccount>; calendar?: Partial<CalendarAccount>; files?: Partial<FilesAccount> } = {},
): Account {
  function unused(): never {
    throw new Error("Unexpected adapter call.");
  }
  return {
    id,
    label,
    mail: {
      list: async () => [], search: async () => [], read: unused, createDraft: unused, send: unused, trash: unused,
      ...methods.mail,
    },
    calendar: { events: async () => [], create: unused, remove: unused, ...methods.calendar },
    files: { list: async () => [], search: async () => [], readText: unused, trash: unused, ...methods.files },
  };
}

function message(id: string, date: string): MailSummary {
  return { id, date, from: "lark@example.com", to: ["wren@example.org"], subject: "Paper stars", unread: false };
}

function file(id: string, name: string, bytes: number, folder = false): FileEntry {
  return { id, name, bytes, folder, changed: "" };
}

function event(id: string, title: string, start: string, end: string, allDay = false): CalendarEvent {
  return { id, title, start, end, allDay, place: "", notes: "", people: [] };
}

const range = ["2026-03-08T00:00:00Z", "2026-03-09T00:00:00Z"] as const;
const spring = ["2026-03-08T05:00:00Z", "2026-03-09T04:00:00Z"] as const;
const fall = ["2026-11-01T04:00:00Z", "2026-11-02T05:00:00Z"] as const;
const newYork = "America/New_York";

describe("mail across accounts", () => {
  it("orders by instant, with empty and invalid dates last", async () => {
    const east = message("memo:one", "2026-03-08T09:00:00+02:00");
    const west = message("memo:two", "2026-03-08T04:00:00-04:00");
    const bad = message("bad", "2026-02-30T10:00:00Z");
    const empty = message("empty", "");
    const first = account("amber", "Amber", { mail: { list: async () => [bad, east] } });
    const second = account("plum", "Plum", { mail: { list: async () => [empty, west] } });

    expect(await allMail([first, second], 4)).toEqual({
      items: [
        { ...west, id: "plum:memo:two", account: "Plum" },
        { ...east, id: "amber:memo:one", account: "Amber" },
        { ...bad, id: "amber:bad", account: "Amber" },
        { ...empty, id: "plum:empty", account: "Plum" },
      ],
      missing: [],
    });
    expect(east.id).toBe("memo:one");
  });

  it("forwards search words and applies a global limit of one", async () => {
    const older = message("older", "2026-03-08T04:00:00Z");
    const newer = message("newer", "2026-03-08T05:00:00Z");
    const firstSearch = vi.fn(async () => [older]);
    const secondSearch = vi.fn(async () => [newer]);
    const first = account("amber", "Amber", { mail: { search: firstSearch } });
    const second = account("plum", "Plum", { mail: { search: secondSearch } });

    expect(await searchMail([first, second], "paper stars", 1)).toEqual({
      items: [{ ...newer, id: "plum:newer", account: "Plum" }],
      missing: [],
    });
    expect(firstSearch).toHaveBeenCalledWith("paper stars", 1);
    expect(secondSearch).toHaveBeenCalledWith("paper stars", 1);
  });

  it("does not call adapters at limit zero", async () => {
    const list = vi.fn(async () => []);
    const search = vi.fn(async () => []);
    const source = account("amber", "Amber", { mail: { list, search }, files: { list, search } });
    for (const result of await Promise.all([
      allMail([source], 0), searchMail([source], "stars", 0),
      allFiles([source], 0), searchFiles([source], "stars", 0),
    ])) {
      expect(result).toEqual({ items: [], missing: [] });
    }
    expect(list).not.toHaveBeenCalled();
    expect(search).not.toHaveBeenCalled();
  });

  it("keeps successful mail when an adapter rejects and another never answers", async () => {
    vi.useFakeTimers();
    try {
      const mail = message("note", "2026-03-08T04:00:00Z");
      const one = account("copper", "Copper", { mail: { list: () => new Promise<MailSummary[]>(() => {}) } });
      const two = account("amber", "Amber", { mail: { list: async () => [mail] } });
      const three = account("plum", "Plum", {
        mail: { list: async () => { throw new Error("wren@example.org: synthetic provider text"); } },
      });
      let done = false;
      const result = allMail([one, two, three], 5).then((value) => {
        done = true;
        return value;
      });

      await vi.advanceTimersByTimeAsync(14_999);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(done).toBe(true);
      expect(await result).toEqual({
        items: [{ ...mail, id: "amber:note", account: "Amber" }],
        missing: ["Copper", "Plum"],
      });
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses the supplied deadline and safely absorbs a rejection after it", async () => {
    vi.useFakeTimers();
    try {
      const slow = account("plum", "Plum", {
        mail: { search: () => new Promise<MailSummary[]>((_, reject) => {
          setTimeout(() => reject(new Error("synthetic late response")), 50);
        }) },
      });
      const fast = account("amber", "Amber");
      let done = false;
      const result = searchMail([slow, fast], "stars", 1, { waitMs: 20 }).then((value) => {
        done = true;
        return value;
      });
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(19);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(done).toBe(true);
      expect(await result).toEqual({ items: [], missing: ["Plum"] });
      await vi.advanceTimersByTimeAsync(30);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("files across accounts", () => {
  it("lists roots, sorts folders before files, and does not mark copies while listing", async () => {
    const firstList = vi.fn(async () => [file("a", "Atlas", 12), file("z", "Zither", 0, true)]);
    const secondList = vi.fn(async () => [file("b", "Atlas", 12), file("a", "Alcove", 0, true)]);
    const first = account("amber", "Amber", { files: { list: firstList } });
    const second = account("plum", "Plum", { files: { list: secondList } });

    expect(await allFiles([first, second], 4)).toEqual({
      items: [
        { ...file("plum:a", "Alcove", 0, true), account: "Plum" },
        { ...file("amber:z", "Zither", 0, true), account: "Amber" },
        { ...file("amber:a", "Atlas", 12), account: "Amber" },
        { ...file("plum:b", "Atlas", 12), account: "Plum" },
      ],
      missing: [],
    });
    expect(firstList).toHaveBeenCalledWith(null, 4);
    expect(secondList).toHaveBeenCalledWith(null, 4);
    expect((await allFiles([first, second], 1)).items.map(({ name }) => name)).toEqual(["Alcove"]);
  });

  it("marks exact name and size matches in other accounts, excluding folders and self", async () => {
    const atlas = file("draft:2", "Atlas", 12);
    const firstSearch = vi.fn(async () => [atlas, file("draft:3", "Atlas", 12), file("c", "Chart", 5)]);
    const secondSearch = vi.fn(async () => [file("a", "Atlas", 12), file("b", "Atlas", 13), file("c", "Chart", 5, true)]);
    const thirdSearch = vi.fn(async () => [file("a", "Atlas", 12), file("b", "atlas", 12)]);
    const first = account("amber", "Amber", { files: { search: firstSearch } });
    const second = account("plum", "Plum", { files: { search: secondSearch } });
    const third = account("copper", "Copper", { files: { search: thirdSearch } });
    const { items, missing } = await searchFiles([first, second, third], "maps", 8);

    expect(missing).toEqual([]);
    expect(items[0]).toMatchObject({ name: "Chart", folder: true });
    const byId = new Map(items.map((item) => [item.id, item]));
    expect(byId.get("amber:draft:2")).toEqual({ ...atlas, id: "amber:draft:2", account: "Amber", alsoIn: ["Plum", "Copper"] });
    expect(byId.get("amber:draft:3")?.alsoIn).toEqual(["Plum", "Copper"]);
    expect(byId.get("plum:a")?.alsoIn).toEqual(["Amber", "Copper"]);
    for (const id of ["plum:b", "plum:c", "amber:c", "copper:b"]) {
      expect(byId.get(id)).not.toHaveProperty("alsoIn");
    }
    expect(atlas).not.toHaveProperty("alsoIn");
    for (const search of [firstSearch, secondSearch, thirdSearch]) expect(search).toHaveBeenCalledWith("maps", 8);
  });

  it("marks a copy even if only one result fits the limit, and hides adapter failures", async () => {
    const first = account("amber", "Amber", { files: { search: async () => [file("a", "Atlas", 12)] } });
    const second = account("plum", "Plum", { files: { search: async () => [file("b", "Atlas", 12)] } });
    const broken = account("copper", "Copper", {
      files: { search: () => { throw new Error("synthetic provider text"); } },
    });
    expect(await searchFiles([first, second, broken], "atlas", 1)).toEqual({
      items: [{ ...file("amber:a", "Atlas", 12), account: "Amber", alsoIn: ["Plum"] }],
      missing: ["Copper"],
    });
  });
});

describe("calendars across accounts", () => {
  it("merges equivalent instants across calendars, but not repeated titles or all-day with timed", async () => {
    const firstMeeting = event("meet:one", "Paper Stars", "2026-03-08T08:00:00+01:00", "2026-03-08T09:00:00+01:00");
    const secondMeeting = event("meet:two", " PAPER\tSTARS ", "2026-03-08T03:00:00-04:00", "2026-03-08T04:00:00-04:00");
    const repeat = event("repeat", "Paper Stars", "2026-03-08T07:00:00Z", "2026-03-08T08:30:00Z");
    const later = event("later", "Paper Stars", "2026-03-08T11:00:00Z", "2026-03-08T12:00:00Z");
    const allDay = event("day", "Paper Stars", "2026-03-08", "2026-03-09", true);
    const timed = event("timed", "Paper Stars", ...range);
    const listFirst = vi.fn(async () => [later, firstMeeting, allDay]);
    const listSecond = vi.fn(async () => [secondMeeting, repeat, timed]);
    const first = account("amber", "Amber", { calendar: { events: listFirst } });
    const second = account("plum", "Plum", { calendar: { events: listSecond } });
    const broken = account("copper", "Copper", { calendar: { events: async () => { throw new Error("synthetic failure"); } } });

    const { items, missing } = await allEvents([first, second, broken], ...range);
    expect(missing).toEqual(["Copper"]);
    expect(items.map(({ id, accounts }) => [id, accounts])).toEqual([
      ["amber:day", ["Amber"]],
      ["plum:timed", ["Plum"]],
      ["amber:meet:one", ["Amber", "Plum"]],
      ["plum:repeat", ["Plum"]],
      ["amber:later", ["Amber"]],
    ]);
    expect(items[2]).toEqual({ ...firstMeeting, id: "amber:meet:one", account: "Amber", accounts: ["Amber", "Plum"] });
    expect(listFirst).toHaveBeenCalledWith(...range);
    expect(listSecond).toHaveBeenCalledWith(...range);
  });

  it("matches repeated identical rows one for one, including all-day rows", async () => {
    const one = event("one", "Studio", "2026-03-08", "2026-03-09", true);
    const two = { ...one, id: "two" };
    const bad = { ...one, id: "bad", start: "" };
    const first = account("amber", "Amber", { calendar: { events: async () => [one, two, bad] } });
    const second = account("plum", "Plum", { calendar: { events: async () => [one, bad] } });
    const { items } = await allEvents([first, second], ...range);
    expect(items.map(({ id, accounts }) => [id, accounts])).toEqual([
      ["amber:one", ["Amber", "Plum"]],
      ["amber:two", ["Amber"]],
      ["amber:bad", ["Amber"]],
      ["plum:bad", ["Plum"]],
    ]);
  });
});

describe("clashes", () => {
  it("finds timed overlaps by instant, but ignores touching ends, all-day and invalid spans", () => {
    const one = event("one", "Studio", "2026-03-08T05:00:00-04:00", "2026-03-08T06:00:00-04:00");
    const two = event("two", "Studio", "2026-03-08T09:30:00Z", "2026-03-08T10:30:00Z");
    const three = event("three", "Studio", "2026-03-08T11:00:00+01:00", "2026-03-08T12:00:00+01:00");
    const empty = event("empty", "Studio", two.start, two.start);
    const invalid = event("invalid", "Studio", "", two.end);
    const allDay = event("day", "Studio", "2026-03-08", "2026-03-09", true);
    expect(clashes([three, allDay, two, one, empty, invalid])).toEqual([[one, two], [two, three]]);
  });

  it("finds overlaps among 1,000 unsorted events in under a second", () => {
    const base = Date.parse("2026-03-08T00:00:00Z");
    const events = Array.from({ length: 1_000 }, (_, i) =>
      event(`slot:${i}`, "Studio", new Date(base + i * 120_000).toISOString(),
        new Date(base + (i === 0 ? 1_000 * 120_000 : i * 120_000 + 60_000)).toISOString()));
    const reversed = events.slice().reverse();
    const started = performance.now();
    const pairs = clashes(reversed);
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(pairs).toEqual(events.slice(1).map((other) => [events[0], other]));
  });
});

describe("free times", () => {
  it("clips to the request, subtracts overlapping events, and keeps exact minimum gaps", () => {
    const busy = [
      event("one", "Studio", "2026-03-08T10:00:00+01:00", "2026-03-08T11:00:00+01:00"),
      event("two", "Studio", "2026-03-08T09:45:00Z", "2026-03-08T11:00:00Z"),
      event("three", "Studio", "2026-03-08T12:00:00Z", "2026-03-08T13:00:00Z"),
    ];
    expect(freeTimes(busy, "2026-03-08T08:30:00Z", "2026-03-08T13:15:00Z", 30, "08:00", "17:00", "UTC"))
      .toEqual([
        { start: "2026-03-08T08:30:00.000Z", end: "2026-03-08T09:00:00.000Z" },
        { start: "2026-03-08T11:00:00.000Z", end: "2026-03-08T12:00:00.000Z" },
      ]);
  });

  it("uses local working hours and the local all-day date with a fractional offset", () => {
    const blocked = event("day", "Closed studio", "2026-03-08", "2026-03-09", true);
    expect(freeTimes([blocked], "2026-03-08T00:00:00Z", "2026-03-10T00:00:00Z", 20, "09:00", "10:00", "Asia/Kathmandu"))
      .toEqual([{ start: "2026-03-09T03:15:00.000Z", end: "2026-03-09T04:15:00.000Z" }]);
  });

  it("carries a busy span between work windows and treats midnight as an exclusive end", () => {
    const blocker = event("long", "Studio", "2026-03-08T22:30:00Z", "2026-03-09T23:00:00Z");
    expect(freeTimes([blocker], "2026-03-08", "2026-03-10", 30, "22:00", "24:00", "UTC")).toEqual([
      { start: "2026-03-08T22:00:00.000Z", end: "2026-03-08T22:30:00.000Z" },
      { start: "2026-03-09T23:00:00.000Z", end: "2026-03-10T00:00:00.000Z" },
    ]);
  });

  it("skips the missing spring hour and measures real elapsed minutes", () => {
    expect(freeTimes([], ...spring, 120, "01:00", "04:00", newYork)).toEqual([
      { start: "2026-03-08T06:00:00.000Z", end: "2026-03-08T08:00:00.000Z" },
    ]);
    expect(freeTimes([], ...spring, 121, "01:00", "04:00", newYork)).toEqual([]);
    expect(freeTimes([], ...spring, 1, "02:15", "02:45", newYork)).toEqual([]);
    expect(freeTimes([], ...spring, 30, "02:30", "03:30", newYork)).toEqual([
      { start: "2026-03-08T07:00:00.000Z", end: "2026-03-08T07:30:00.000Z" },
    ]);
  });

  it("keeps both copies of a repeated working window and blocks only the specified instant", () => {
    const busy = event("first", "Studio", "2026-11-01T01:15:00-04:00", "2026-11-01T01:30:00-04:00");
    expect(freeTimes([busy], ...fall, 15, "01:15", "01:45", newYork)).toEqual([
      { start: "2026-11-01T05:30:00.000Z", end: "2026-11-01T05:45:00.000Z" },
      { start: "2026-11-01T06:15:00.000Z", end: "2026-11-01T06:45:00.000Z" },
    ]);
    expect(freeTimes([], ...fall, 181, "00:30", "02:30", newYork)).toEqual([]);
    expect(freeTimes([], ...fall, 180, "00:30", "02:30", newYork)).toEqual([
      { start: "2026-11-01T04:30:00.000Z", end: "2026-11-01T07:30:00.000Z" },
    ]);
  });

  it("returns no gaps for invalid scheduling input", () => {
    expect(freeTimes([], ...range, 30, "17:00", "09:00", "UTC")).toEqual([]);
    expect(freeTimes([], ...range, 30, "09:00", "17:00", "Example/Nowhere")).toEqual([]);
    expect(freeTimes([], range[1], range[0], 30, "09:00", "17:00", "UTC")).toEqual([]);
    expect(freeTimes([], ...range, 0, "09:00", "17:00", "UTC")).toEqual([]);
  });
});

describe("splitId", () => {
  it("round-trips an issued ID without splitting colons in the real ID", async () => {
    const source = account("amber", "Amber", { mail: { list: async () => [message("note::part:2", "")] } });
    const { items } = await allMail([source], 1);
    expect(splitId(items[0].id, [source])).toEqual({ account: source, id: "note::part:2" });
    expect(splitId("plum:note::part:2", [source])).toBeNull();
    expect(splitId("amber", [source])).toBeNull();
    expect(splitId(":note:2", [source])).toBeNull();
  });
});
