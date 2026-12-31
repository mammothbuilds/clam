import { htmlToText } from "../html-to-text.js";
import { needId } from "../outgoing.js";
import type { ApiRequest, CalendarAccount, CalendarEvent, NewEvent } from "../types.js";

const GRAPH_PREFIX = "https://graph.microsoft.com/v1.0/";
const EVENT_SELECT =
  "id,subject,start,end,isAllDay,location,body,attendees";
const MAX_EVENTS = 500;
const MAX_PAGES = 20;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function readString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function readRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function readBoolean(value: unknown): boolean {
  return value === true;
}

function pathFromNextLink(link: unknown): string | null {
  if (typeof link !== "string" || !link.startsWith(GRAPH_PREFIX)) {
    return null;
  }
  return link.slice("https://graph.microsoft.com".length);
}

function timePoint(raw: unknown, allDay: boolean): string {
  const point = readRecord(raw);
  const dateTime = readString(point.dateTime);
  // Microsoft gives an all-day event as midnight to midnight.
  if (allDay || !dateTime) return dateTime.slice(0, 10);
  if (dateTime.endsWith("Z")) {
    return dateTime;
  }
  const withoutFraction = dateTime.replace(/\.\d+$/, "");
  return `${withoutFraction}Z`;
}

function eventFromRaw(raw: unknown): CalendarEvent {
  const e = readRecord(raw);
  const allDay = readBoolean(e.isAllDay);
  const location = readRecord(e.location);
  const body = readRecord(e.body);
  const attendees = readArray(e.attendees)
    .map((row) => {
      const box = readRecord(row);
      const email = readRecord(box.emailAddress);
      return readString(email.address);
    })
    .filter((s) => s.length > 0);

  return {
    id: readString(e.id),
    title: readString(e.subject),
    start: timePoint(e.start, allDay),
    end: timePoint(e.end, allDay),
    allDay,
    place: readString(location.displayName),
    notes: /html/i.test(readString(body.contentType)) ? htmlToText(readString(body.content)) : readString(body.content),
    people: attendees,
  };
}

function sortByStart(events: CalendarEvent[]): CalendarEvent[] {
  return [...events].sort((a, b) => {
    if (a.start === b.start) {
      return a.id.localeCompare(b.id);
    }
    return a.start < b.start ? -1 : 1;
  });
}

function graphDateTime(time: string): { dateTime: string; timeZone: "UTC" } {
  // A time without an offset could mean any time zone, so it is not guessed.
  if (!DAY.test(time) && !/T.*(Z|[+-]\d{2}:\d{2})$/.test(time)) throw new Error("A time needs its time zone.");
  return { dateTime: new Date(time).toISOString().slice(0, 19), timeZone: "UTC" };
}

export function microsoftCalendar(api: ApiRequest): CalendarAccount {
  return {
    async events(from: string, to: string): Promise<CalendarEvent[]> {
      const headers = { Prefer: 'outlook.timezone="UTC", outlook.body-content-type="text"' };
      const firstPath =
        `/v1.0/me/calendarView?startDateTime=${encodeURIComponent(from)}` +
        `&endDateTime=${encodeURIComponent(to)}&$select=${EVENT_SELECT}&$top=50`;
      const collected: CalendarEvent[] = [];
      let path: string | null = firstPath;

      for (let page = 0; path && page < MAX_PAGES && collected.length < MAX_EVENTS; page++) {
        const raw = await api("GET", path, { headers });
        const answer = readRecord(raw);
        for (const item of readArray(answer.value)) {
          collected.push(eventFromRaw(item));
          if (collected.length >= MAX_EVENTS) {
            break;
          }
        }
        path = pathFromNextLink(answer["@odata.nextLink"]);
      }

      return sortByStart(collected);
    },

    async create(event: NewEvent): Promise<{ id: string }> {
      const allDay = DAY.test(event.start) && DAY.test(event.end);
      const payload: Record<string, unknown> = {
        subject: event.title,
        start: graphDateTime(event.start),
        end: graphDateTime(event.end),
        isAllDay: allDay,
      };
      if (event.place) {
        payload.location = { displayName: event.place };
      }
      if (event.notes) {
        payload.body = { contentType: "Text", content: event.notes };
      }
      if (event.people && event.people.length > 0) {
        payload.attendees = event.people.map((address) => ({
          emailAddress: { address },
          type: "required",
        }));
      }
      const raw = await api("POST", "/v1.0/me/events?$select=id", { json: payload });
      return { id: needId(raw) };
    },

    async remove(id: string): Promise<void> {
      await api("DELETE", `/v1.0/me/events/${encodeURIComponent(id)}`);
    },
  };
}
