import { needId } from "../outgoing.js";
import type { ApiRequest, CalendarAccount, CalendarEvent, NewEvent } from "../types.js";

function readString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function readTimeBlock(block: unknown): { value: string; allDay: boolean } {
  if (!block || typeof block !== "object") return { value: "", allDay: false };
  const date = readString((block as { date?: unknown }).date);
  if (date) return { value: date, allDay: true };
  const dateTime = readString((block as { dateTime?: unknown }).dateTime);
  return { value: dateTime, allDay: false };
}

function mapEvent(item: unknown): CalendarEvent | null {
  if (!item || typeof item !== "object") return null;
  const o = item as Record<string, unknown>;
  const id = readString(o.id);
  if (!id) return null;
  const start = readTimeBlock(o.start);
  const end = readTimeBlock(o.end);
  const people: string[] = [];
  if (Array.isArray(o.attendees)) {
    for (const a of o.attendees) {
      if (a && typeof a === "object") {
        const email = readString((a as { email?: unknown }).email);
        if (email) people.push(email);
      }
    }
  }
  return {
    id,
    title: readString(o.summary),
    start: start.value,
    end: end.value,
    allDay: start.allDay,
    place: readString(o.location),
    notes: readString(o.description),
    people,
  };
}

export function googleCalendar(api: ApiRequest): CalendarAccount {
  return {
    async events(from: string, to: string): Promise<CalendarEvent[]> {
      const out: CalendarEvent[] = [];
      let pageToken = "";
      const cap = 500;
      while (out.length < cap) {
        const params = new URLSearchParams({
          timeMin: from,
          timeMax: to,
          singleEvents: "true",
          orderBy: "startTime",
          maxResults: String(Math.min(250, cap - out.length)),
        });
        if (pageToken) params.set("pageToken", pageToken);
        const res = (await api(
          "GET",
          `/calendar/v3/calendars/primary/events?${params.toString()}`,
        )) as Record<string, unknown>;
        const items = Array.isArray(res.items) ? res.items : [];
        for (const it of items) {
          const ev = mapEvent(it);
          if (ev) out.push(ev);
          if (out.length >= cap) break;
        }
        pageToken = readString(res.nextPageToken);
        if (!pageToken || items.length === 0) break;
      }
      return out;
    },

    async create(event: NewEvent): Promise<{ id: string }> {
      const body: Record<string, unknown> = {
        summary: event.title,
      };
      if (event.place) body.location = event.place;
      if (event.notes) body.description = event.notes;
      const allDay = /^\d{4}-\d{2}-\d{2}$/.test(event.start) && /^\d{4}-\d{2}-\d{2}$/.test(event.end);
      if (allDay) {
        body.start = { date: event.start };
        body.end = { date: event.end };
      } else {
        body.start = { dateTime: event.start };
        body.end = { dateTime: event.end };
      }
      if (event.people?.length) {
        body.attendees = event.people.map((email) => ({ email }));
      }
      const res = await api(
        "POST",
        "/calendar/v3/calendars/primary/events?sendUpdates=none",
        { json: body },
      );
      return { id: needId(res) };
    },

    async remove(id: string): Promise<void> {
      await api(
        "DELETE",
        `/calendar/v3/calendars/primary/events/${encodeURIComponent(id)}?sendUpdates=none`,
      );
    },
  };
}
