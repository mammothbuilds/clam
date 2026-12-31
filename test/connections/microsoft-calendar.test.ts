import { describe, expect, it } from "vitest";
import { microsoftCalendar } from "../../src/connections/microsoft/calendar.js";
import { ApiError } from "../../src/connections/types.js";
import { createFakeMicrosoft } from "../fakes/fake-microsoft.js";

describe("microsoftCalendar", () => {
  it("loads calendarView in UTC preference with expanded instances in order", async () => {
    const { api, calls } = createFakeMicrosoft();
    const calendar = microsoftCalendar(api);
    const events = await calendar.events("2026-01-01T00:00:00Z", "2026-12-31T23:59:59Z");
    expect(events.length).toBeGreaterThanOrEqual(10);
    expect(events.some((e) => e.allDay && e.start === "2026-06-15")).toBe(true);
    expect(events.some((e) => e.title === "Stand-up")).toBe(true);
    for (let i = 1; i < events.length; i++) {
      expect(events[i - 1].start <= events[i].start).toBe(true);
    }
    const viewCall = calls.find((c) => c.path.includes("/calendarView"));
    expect(viewCall?.path).toContain("$select=");
    expect(events.filter((e) => !e.allDay).every((e) => e.start.endsWith("Z"))).toBe(true);
  });

  it("follows a Graph-hosted next link once", async () => {
    const fake = createFakeMicrosoft();
    const from = "2026-01-01T00:00:00Z";
    const to = "2026-12-31T23:59:59Z";
    fake.setCalendarNextLink(
      `https://graph.microsoft.com/v1.0/me/calendarView?startDateTime=${encodeURIComponent(from)}` +
        `&endDateTime=${encodeURIComponent(to)}&$skip=10`,
    );
    const calendar = microsoftCalendar(fake.api);
    await calendar.events(from, to);
    expect(fake.calls.filter((c) => c.path.includes("/calendarView")).length).toBe(2);
  });

  it("does not follow a next link aimed at another website", async () => {
    const fake = createFakeMicrosoft();
    fake.setCalendarNextLink("https://evil.example/phish?$top=50");
    const calendar = microsoftCalendar(fake.api);
    await calendar.events("2026-01-01T00:00:00Z", "2026-12-31T23:59:59Z");
    const viewCalls = fake.calls.filter((c) => c.path.includes("/calendarView"));
    expect(viewCalls.length).toBe(1);
  });

  it("creates events with UTC dateTime and removes with DELETE", async () => {
    const { api, calls, state } = createFakeMicrosoft();
    const calendar = microsoftCalendar(api);
    const created = await calendar.create({
      title: "Demo",
      start: "2026-04-01T10:00:00Z",
      end: "2026-04-01T11:00:00Z",
      place: "Room 2",
      notes: "Bring slides",
      people: ["guest@example.com"],
    });
    expect(created.id).toMatch(/^evt-new-/);
    const post = calls.find((c) => c.method === "POST" && c.path.startsWith("/v1.0/me/events"));
    const body = post?.json as { start?: { timeZone?: string }; end?: { timeZone?: string } };
    expect(body?.start?.timeZone).toBe("UTC");

    await calendar.remove(created.id);
    expect(state.events.has(created.id)).toBe(false);
    expect(calls.some((c) => c.method === "DELETE" && c.path.includes(encodeURIComponent(created.id)))).toBe(
      true,
    );
  });

  it("encodes odd event ids for delete", async () => {
    const fake = createFakeMicrosoft();
    fake.state.events.set("evt/weird?#", {
      id: "evt/weird?#",
      subject: "Odd",
      start: { dateTime: "2026-05-01T12:00:00.0000000", timeZone: "UTC" },
      end: { dateTime: "2026-05-01T13:00:00.0000000", timeZone: "UTC" },
      isAllDay: false,
    });
    const calendar = microsoftCalendar(fake.api);
    await calendar.remove("evt/weird?#");
    expect(
      fake.calls.some(
        (c) => c.method === "DELETE" && c.path.includes(encodeURIComponent("evt/weird?#")),
      ),
    ).toBe(true);
  });

  it("returns ApiError for missing events", async () => {
    const { api } = createFakeMicrosoft();
    const calendar = microsoftCalendar(api);
    await expect(calendar.remove("no-such-event")).rejects.toBeInstanceOf(ApiError);
  });
});