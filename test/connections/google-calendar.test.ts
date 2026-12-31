import { describe, expect, it } from "vitest";
import { googleCalendar } from "../../src/connections/google/calendar.js";
import { createFakeGoogle } from "../fakes/fake-google.js";

describe("googleCalendar", () => {
  it("returns expanded events in range sorted by time", async () => {
    const { api } = createFakeGoogle();
    const cal = googleCalendar(api);
    const events = await cal.events("2026-02-01T00:00:00Z", "2026-03-15T00:00:00Z");
    const titles = events.map((e) => e.id);
    expect(titles).toContain("ev-repeat-a");
    expect(titles).toContain("ev-repeat-b");
    expect(titles.indexOf("ev-repeat-a")).toBeLessThan(titles.indexOf("ev-repeat-b"));
  });

  it("maps all-day events from date fields", async () => {
    const { api } = createFakeGoogle();
    const cal = googleCalendar(api);
    const events = await cal.events("2026-07-01", "2026-07-10");
    const hol = events.find((e) => e.id === "ev-allday-01");
    expect(hol?.allDay).toBe(true);
    expect(hol?.start).toBe("2026-07-04");
  });

  it("pages up to five hundred items", async () => {
    const { api, state } = createFakeGoogle();
    for (let i = 0; i < 260; i++) {
      const id = `ev-bulk-${i}`;
      state.events.set(id, {
        id,
        summary: `Bulk ${i}`,
        start: { dateTime: `2026-08-${String((i % 28) + 1).padStart(2, "0")}T10:00:00Z` },
        end: { dateTime: `2026-08-${String((i % 28) + 1).padStart(2, "0")}T11:00:00Z` },
      });
    }
    const cal = googleCalendar(api);
    const events = await cal.events("2026-08-01T00:00:00Z", "2026-09-01T00:00:00Z");
    expect(events.length).toBeLessThanOrEqual(500);
    expect(events.length).toBeGreaterThan(250);
  });

  it("create and remove pass sendUpdates none", async () => {
    const { api, calls } = createFakeGoogle();
    const cal = googleCalendar(api);
    const { id } = await cal.create({
      title: "Demo",
      start: "2026-12-01T12:00:00Z",
      end: "2026-12-01T13:00:00Z",
      people: ["guest@example.com"],
    });
    expect(calls.some((c) => c.path.includes("sendUpdates=none") && c.method === "POST")).toBe(true);
    await cal.remove(id);
    expect(
      calls.some((c) => c.method === "DELETE" && c.path.includes(encodeURIComponent(id))),
    ).toBe(true);
  });
});