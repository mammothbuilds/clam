import {
  ApiError,
  type CalendarAccount,
  type CalendarEvent,
  type FileEntry,
  type FilesAccount,
  type MailAccount,
  type MailMessage,
  type MailSummary,
  type NewEvent,
  type OutgoingMail,
} from "../connections/types.js";
import { createSeedData, type SeedCalendarEvent, type SeedFile } from "./data.js";

const CONTROL = /\r|\n|\0/;

function assertPlainText(value: string): void {
  if (CONTROL.test(value)) {
    throw new Error("The value must not contain carriage return, line feed, or NUL.");
  }
}

function assertAddresses(addrs: string[]): void {
  for (const a of addrs) {
    assertPlainText(a);
  }
}

function toSummary(m: MailMessage): MailSummary {
  return {
    id: m.id,
    from: m.from,
    to: m.to,
    subject: m.subject,
    date: m.date,
    unread: m.unread,
  };
}

function wordsMatch(haystack: string, words: string): boolean {
  const parts = words
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return true;
  }
  const blob = haystack.toLowerCase();
  return parts.every((w) => blob.includes(w));
}

function parseInstant(iso: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return new Date(`${iso}T00:00:00.000Z`);
  }
  return new Date(iso);
}

function parseRangeEnd(iso: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const d = new Date(`${iso}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d;
  }
  return new Date(iso);
}

function overlaps(start: string, end: string, from: string, to: string): boolean {
  const s = parseInstant(start).getTime();
  const e = parseRangeEnd(end).getTime();
  const f = parseInstant(from).getTime();
  const t = parseRangeEnd(to).getTime();
  return s < t && e > f;
}

function addDaysUtc(base: Date, days: number): Date {
  const d = new Date(base.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

type CalendarRecord = CalendarEvent & {
  recurrence?: SeedCalendarEvent["recurrence"];
  removed: boolean;
  /** Single times of a repeating event that were removed. */
  gone?: Set<string>;
};

function expandWeekly(master: CalendarRecord, from: string, to: string): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  const { recurrence: _r, removed: _x, gone, ...base } = master;
  const masterStart = parseInstant(base.start);
  const durationMs = parseRangeEnd(base.end).getTime() - masterStart.getTime();
  for (let n = 0; n < 520; n += 1) {
    const instStart = addDaysUtc(masterStart, n * 7);
    const instEnd = new Date(instStart.getTime() + durationMs);
    if (instStart >= parseRangeEnd(to)) {
      break;
    }
    const startIso = base.allDay
      ? instStart.toISOString().slice(0, 10)
      : instStart.toISOString();
    const endIso = base.allDay
      ? instEnd.toISOString().slice(0, 10)
      : instEnd.toISOString();
    const inst: CalendarEvent = {
      ...base,
      id: n === 0 ? base.id : `${base.id}~${n}`,
      start: startIso,
      end: endIso,
    };
    if (!gone?.has(inst.id) && overlaps(inst.start, inst.end, from, to)) {
      out.push(inst);
    }
  }
  return out;
}

type MailRecord = MailMessage & { trashed: boolean; draft: boolean };

type FileRecord = SeedFile & { trashed: boolean };

function cloneMail(m: MailRecord): MailRecord {
  return {
    ...m,
    to: [...m.to],
    cc: [...m.cc],
    attachments: m.attachments.map((a) => ({ ...a })),
  };
}

function buildState(now: () => Date) {
  const seed = createSeedData(now);
  const mails = new Map<string, MailRecord>();
  for (const m of seed.mails) {
    mails.set(m.id, { ...m, trashed: false, draft: false });
  }
  const calendar = new Map<string, CalendarRecord>();
  for (const e of seed.calendar) {
    const { recurrence, ...rest } = e;
    calendar.set(rest.id, { ...rest, recurrence, removed: false });
  }
  const files = new Map<string, FileRecord>();
  for (const f of seed.files) {
    files.set(f.id, { ...f, trashed: false });
  }
  return {
    ownerFrom: seed.ownerFrom,
    mails,
    calendar,
    files,
    sent: [] as OutgoingMail[],
    nextMail: seed.nextIds.mail,
    nextCal: seed.nextIds.calendar,
    nextFile: seed.nextIds.file,
  };
}

type State = ReturnType<typeof buildState>;

function listFilesInFolder(state: State, folderId: string | null, limit: number): FileEntry[] {
  const rows: FileEntry[] = [];
  for (const f of state.files.values()) {
    if (f.trashed) {
      continue;
    }
    const parent = f.parentId;
    if (folderId === null ? parent === null : parent === folderId) {
      rows.push({
        id: f.id,
        name: f.name,
        folder: f.folder,
        bytes: f.bytes,
        changed: f.changed,
      });
    }
  }
  rows.sort((a, b) => b.changed.localeCompare(a.changed));
  return rows.slice(0, limit);
}

function mailAccount(holder: { state: State }): MailAccount {
  return {
    async list(limit: number) {
      const state = holder.state;
      const rows = [...state.mails.values()]
        .filter((m) => !m.trashed && !m.draft)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, limit)
        .map(toSummary);
      return rows;
    },
    async search(words: string, limit: number) {
      const state = holder.state;
      const rows = [...state.mails.values()]
        .filter((m) => !m.trashed && !m.draft)
        .filter((m) =>
          wordsMatch(
            `${m.from} ${m.to.join(" ")} ${m.subject} ${m.body}`,
            words,
          ),
        )
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, limit)
        .map(toSummary);
      return rows;
    },
    async read(id: string) {
      const state = holder.state;
      const m = state.mails.get(id);
      if (!m || m.trashed) {
        throw new ApiError(404);
      }
      return cloneMail(m);
    },
    async createDraft(mail: OutgoingMail) {
      const state = holder.state;
      assertAddresses(mail.to);
      if (mail.cc) {
        assertAddresses(mail.cc);
      }
      assertPlainText(mail.subject);
      const id = `mail-${state.nextMail++}`;
      const record: MailRecord = {
        id,
        from: state.ownerFrom,
        to: [...mail.to],
        cc: mail.cc ? [...mail.cc] : [],
        subject: mail.subject,
        body: mail.body,
        date: "",
        unread: false,
        attachments: [],
        threadId: mail.replyToId ?? id,
        trashed: false,
        draft: true,
      };
      state.mails.set(id, record);
      return { id };
    },
    async send(mail: OutgoingMail) {
      const state = holder.state;
      assertAddresses(mail.to);
      if (mail.cc) {
        assertAddresses(mail.cc);
      }
      assertPlainText(mail.subject);
      const id = `mail-${state.nextMail++}`;
      const now = new Date().toISOString();
      const record: MailRecord = {
        id,
        from: state.ownerFrom,
        to: [...mail.to],
        cc: mail.cc ? [...mail.cc] : [],
        subject: mail.subject,
        body: mail.body,
        date: now,
        unread: false,
        attachments: [],
        threadId: mail.replyToId ?? id,
        trashed: false,
        draft: false,
      };
      state.mails.set(id, record);
      state.sent.push({
        to: [...mail.to],
        cc: mail.cc ? [...mail.cc] : undefined,
        subject: mail.subject,
        body: mail.body,
        replyToId: mail.replyToId,
      });
      return { id };
    },
    async trash(id: string) {
      const state = holder.state;
      const m = state.mails.get(id);
      if (!m) {
        throw new ApiError(404);
      }
      m.trashed = true;
      m.draft = false;
    },
  };
}

function inferAllDay(start: string, end: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(start) && /^\d{4}-\d{2}-\d{2}$/.test(end);
}

function calendarAccount(holder: { state: State }): CalendarAccount {
  return {
    async events(from: string, to: string) {
      const state = holder.state;
      const expanded: CalendarEvent[] = [];
      for (const e of state.calendar.values()) {
        if (e.removed) {
          continue;
        }
        if (e.recurrence?.kind === "weekly") {
          expanded.push(...expandWeekly(e, from, to));
        } else if (overlaps(e.start, e.end, from, to)) {
          const { recurrence: _recurrence, removed: _removed, ...event } = e;
          expanded.push(event);
        }
      }
      expanded.sort((a, b) => a.start.localeCompare(b.start));
      return expanded;
    },
    async create(event: NewEvent) {
      const state = holder.state;
      assertPlainText(event.title);
      const allDay = inferAllDay(event.start, event.end);
      const id = `cal-${state.nextCal++}`;
      const row: CalendarRecord = {
        id,
        title: event.title,
        start: event.start,
        end: event.end,
        allDay,
        place: event.place ?? "",
        notes: event.notes ?? "",
        people: event.people ? [...event.people] : [],
        removed: false,
      };
      state.calendar.set(id, row);
      return { id };
    },
    async remove(id: string) {
      const state = holder.state;
      const baseId = id.split("~")[0]!;
      const e = state.calendar.get(baseId);
      if (!e) {
        throw new ApiError(404);
      }
      // Like the real ones: one time of a repeating event, not all of them.
      if (e.recurrence) (e.gone ??= new Set()).add(id);
      else e.removed = true;
    },
  };
}

function filesAccount(holder: { state: State }): FilesAccount {
  return {
    async list(folderId: string | null, limit: number) {
      return listFilesInFolder(holder.state, folderId, limit);
    },
    async search(words: string, limit: number) {
      const state = holder.state;
      const rows: FileEntry[] = [];
      for (const f of state.files.values()) {
        if (f.trashed) {
          continue;
        }
        if (wordsMatch(`${f.name}`, words)) {
          rows.push({
            id: f.id,
            name: f.name,
            folder: f.folder,
            bytes: f.bytes,
            changed: f.changed,
          });
        }
      }
      rows.sort((a, b) => b.changed.localeCompare(a.changed));
      return rows.slice(0, limit);
    },
    async readText(id: string) {
      const state = holder.state;
      const f = state.files.get(id);
      if (!f || f.trashed) {
        throw new ApiError(404);
      }
      if (f.kind === "binary") {
        return null;
      }
      return f.text ?? "";
    },
    async trash(id: string) {
      const state = holder.state;
      const f = state.files.get(id);
      if (!f) {
        throw new ApiError(404);
      }
      f.trashed = true;
    },
  };
}

export function createPretendAccount(now: () => Date = () => new Date()): {
  mail: MailAccount;
  calendar: CalendarAccount;
  files: FilesAccount;
  sent(): OutgoingMail[];
  reset(): void;
} {
  const holder: { state: State } = { state: buildState(now) };

  return {
    mail: mailAccount(holder),
    calendar: calendarAccount(holder),
    files: filesAccount(holder),
    sent() {
      return holder.state.sent.map((s) => ({
        to: [...s.to],
        cc: s.cc ? [...s.cc] : undefined,
        subject: s.subject,
        body: s.body,
        replyToId: s.replyToId,
      }));
    },
    reset() {
      holder.state = buildState(now);
    },
  };
}