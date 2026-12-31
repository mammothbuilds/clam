import type {
  CalendarAccount,
  CalendarEvent,
  FileEntry,
  FilesAccount,
  MailAccount,
  MailSummary,
} from "./types.js";

export interface Account {
  id: string;
  label: string;
  mail: MailAccount;
  calendar: CalendarAccount;
  files: FilesAccount;
  /** Clam did not ask this account for permission to move email to the trash. */
  noTrash?: boolean;
  /** Connected for reading only. */
  readOnly?: boolean;
}

export type Found<T> = { items: (T & { account: string })[]; missing: string[] };

type Options = { waitMs?: number };
type Located<T> = { item: T & { account: string }; accountId: string };
type Span = { start: number; end: number };

const minute = 60_000;
const day = 24 * 60 * minute;

function instant(value: string): number {
  const iso = /^(\d{4}|[+-]\d{6})-(\d{2})-(\d{2})(T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(value);
  if (!iso) return NaN;
  const [, year, month, date, time, offset] = iso;
  const y = Number(year);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const m = Number(month);
  if (m < 1 || m > 12 || Number(date) < 1 || Number(date) > monthDays[m - 1]) return NaN;
  return Date.parse(time && !offset ? `${value}Z` : value);
}

function sortable(value: string, invalid: number): number {
  const time = instant(value);
  return Number.isNaN(time) ? invalid : time;
}

function rowLimit(limit: number): number {
  return Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 0;
}

async function collect<T extends { id: string }>(
  accounts: readonly Account[],
  load: (account: Account) => Promise<T[]>,
  options?: Options,
): Promise<{ rows: Located<T>[]; missing: string[] }> {
  const wait = options?.waitMs;
  const waitMs = wait !== undefined && Number.isFinite(wait) && wait >= 0
    ? Math.min(wait, 2_147_483_647)
    : 15_000;
  const results = await Promise.all(accounts.map(async (account) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const deadline = new Promise<null>((resolve) => {
        timer = setTimeout(resolve, waitMs, null);
      });
      return await Promise.race([Promise.resolve().then(() => load(account)), deadline]);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }));
  const rows: Located<T>[] = [];
  const missing: string[] = [];
  for (const [index, account] of accounts.entries()) {
    const result = results[index];
    if (result === null) {
      missing.push(account.label);
      continue;
    }
    for (const value of result) {
      rows.push({
        accountId: account.id,
        item: { ...value, id: `${account.id}:${value.id}`, account: account.label },
      });
    }
  }
  return { rows, missing };
}

async function mail(
  accounts: readonly Account[],
  limit: number,
  load: (account: Account, count: number) => Promise<MailSummary[]>,
  options?: Options,
): Promise<Found<MailSummary>> {
  const count = rowLimit(limit);
  if (count === 0) return { items: [], missing: [] };
  const { rows, missing } = await collect(accounts, (account) => load(account, count), options);
  const items = rows
    .map(({ item }) => ({ item, time: sortable(item.date, -Infinity) }))
    .sort((a, b) => b.time - a.time)
    .slice(0, count)
    .map(({ item }) => item);
  return { items, missing };
}

export function allMail(accounts: readonly Account[], limit: number, options?: Options): Promise<Found<MailSummary>> {
  return mail(accounts, limit, (account, count) => account.mail.list(count), options);
}

export function searchMail(
  accounts: readonly Account[],
  words: string,
  limit: number,
  options?: Options,
): Promise<Found<MailSummary>> {
  return mail(accounts, limit, (account, count) => account.mail.search(words, count), options);
}

type SearchFile = FileEntry & { alsoIn?: string[] };

async function files(
  accounts: readonly Account[],
  limit: number,
  load: (account: Account, count: number) => Promise<FileEntry[]>,
  markCopies: boolean,
  options?: Options,
): Promise<Found<SearchFile>> {
  const count = rowLimit(limit);
  if (count === 0) return { items: [], missing: [] };
  const { rows, missing } = await collect(accounts, (account) => load(account, count), options);
  const copies = new Map<string, Map<string, string>>();
  const keyFor = (file: FileEntry) => JSON.stringify([file.name, file.bytes]);
  if (markCopies) {
    for (const { item, accountId } of rows) {
      if (item.folder || !Number.isFinite(item.bytes)) continue;
      const key = keyFor(item);
      let sources = copies.get(key);
      if (!sources) {
        sources = new Map();
        copies.set(key, sources);
      }
      sources.set(accountId, item.account);
    }
  }
  const items = rows
    .sort((a, b) => Number(b.item.folder) - Number(a.item.folder) || a.item.name.localeCompare(b.item.name, "en"))
    .slice(0, count)
    .map(({ item, accountId }) => {
      if (!markCopies || item.folder || !Number.isFinite(item.bytes)) return item;
      const sources = copies.get(keyFor(item));
      if (!sources || sources.size < 2) return item;
      const alsoIn = Array.from(sources).filter(([id]) => id !== accountId).map(([, label]) => label);
      return { ...item, alsoIn };
    });
  return { items, missing };
}

export function allFiles(accounts: readonly Account[], limit: number, options?: Options): Promise<Found<FileEntry>> {
  return files(accounts, limit, (account, count) => account.files.list(null, count), false, options);
}

export function searchFiles(
  accounts: readonly Account[],
  words: string,
  limit: number,
  options?: Options,
): Promise<Found<SearchFile>> {
  return files(accounts, limit, (account, count) => account.files.search(words, count), true, options);
}

type MergedEvent = CalendarEvent & { accounts: string[] };

export async function allEvents(
  accounts: readonly Account[],
  from: string,
  to: string,
  options?: Options,
): Promise<Found<MergedEvent>> {
  const { rows, missing } = await collect(accounts, (account) => account.calendar.events(from, to), options);
  type Entry = { item: MergedEvent & { account: string }; start: number };
  type Group = { entries: Entry[]; counts: Map<string, number> };
  const groups = new Map<string, Group>();
  const entries: Entry[] = [];
  for (const { item, accountId } of rows) {
    const start = sortable(item.start, Infinity);
    const end = instant(item.end);
    const entry = { item: { ...item, accounts: [item.account] }, start };
    if (Number.isFinite(start) && Number.isFinite(end)) {
      const key = JSON.stringify([item.allDay, item.title.toLowerCase().replace(/\s/g, ""), start, end]);
      let group = groups.get(key);
      if (!group) {
        group = { entries: [], counts: new Map() };
        groups.set(key, group);
      }
      // Match occurrences one for one, so two rows from one calendar never collapse.
      const occurrence = group.counts.get(accountId) ?? 0;
      group.counts.set(accountId, occurrence + 1);
      const existing = group.entries[occurrence];
      if (existing) {
        existing.item.accounts.push(item.account);
        continue;
      }
      group.entries.push(entry);
    }
    entries.push(entry);
  }
  return { items: entries.sort((a, b) => a.start - b.start).map(({ item }) => item), missing };
}

function eventSpan(event: CalendarEvent): Span | undefined {
  const start = instant(event.start);
  const end = instant(event.end);
  return start < end ? { start, end } : undefined;
}

export function clashes<T extends CalendarEvent>(events: readonly T[]): [T, T][] {
  const timed = events.flatMap((event) => {
    const span = event.allDay ? undefined : eventSpan(event);
    return span ? [{ ...span, event }] : [];
  }).sort((a, b) => a.start - b.start);
  const pairs: [T, T][] = [];
  // Every inner iteration yields a pair, even when one event covers many others.
  for (const [i, first] of timed.entries()) {
    for (let j = i + 1; j < timed.length && timed[j].start < first.end; j++) {
      pairs.push([first.event, timed[j].event]);
    }
  }
  return pairs;
}

function clock(value: string): number {
  if (value === "24:00") return day;
  const parts = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return parts ? (Number(parts[1]) * 60 + Number(parts[2])) * minute : NaN;
}

function zoneOffset(format: Intl.DateTimeFormat, at: number): number {
  const name = format.formatToParts(at).find(({ type }) => type === "timeZoneName")?.value;
  if (name === "GMT") return 0;
  const parts = /^GMT([+-])(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(name ?? "");
  if (!parts) throw new RangeError("Could not read the time zone offset.");
  const [, sign, hours, minutes, seconds] = parts;
  return (sign === "-" ? -1 : 1) * ((Number(hours) * 60 + Number(minutes)) * minute + Number(seconds ?? 0) * 1000);
}

function* offsetSpans(from: number, to: number, format: Intl.DateTimeFormat): Generator<Span & { offset: number }> {
  let start = from;
  let offset = zoneOffset(format, from);
  for (let probe = from; probe < to;) {
    const next = Math.min(to, probe + 6 * 60 * minute);
    const nextOffset = zoneOffset(format, next);
    if (nextOffset === offset) {
      probe = next;
      continue;
    }
    let lo = probe;
    let hi = next;
    while (hi - lo > 1) {
      const mid = lo + Math.floor((hi - lo) / 2);
      if (zoneOffset(format, mid) === offset) lo = mid;
      else hi = mid;
    }
    yield { start, end: hi, offset };
    start = probe = hi;
    offset = nextOffset;
  }
  if (start < to) yield { start, end: to, offset };
}

function append(spans: Span[], start: number, end: number): void {
  if (start >= end) return;
  const last = spans.at(-1);
  if (last && last.end >= start) last.end = Math.max(last.end, end);
  else spans.push({ start, end });
}

function blockedDay(blocked: readonly Span[], date: number): boolean {
  let lo = 0;
  let hi = blocked.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (blocked[mid].end <= date) lo = mid + 1;
    else hi = mid;
  }
  return lo < blocked.length && blocked[lo].start <= date;
}

export function freeTimes(
  events: readonly CalendarEvent[],
  from: string,
  to: string,
  minutes: number,
  dayStart: string,
  dayEnd: string,
  timeZone: string,
): { start: string; end: string }[] {
  const start = instant(from);
  const end = instant(to);
  const open = clock(dayStart);
  const close = clock(dayEnd);
  const duration = minutes * minute;
  if (!(start < end && open < close && duration > 0 && Number.isFinite(duration))) return [];
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "longOffset" });
  } catch {
    return [];
  }

  const busy: Span[] = [];
  const days: Span[] = [];
  for (const event of events) {
    const span = eventSpan(event);
    if (!span) continue;
    const target = event.allDay && !event.start.includes("T") && !event.end.includes("T") ? days : busy;
    target.push(span);
  }
  busy.sort((a, b) => a.start - b.start);
  const blocked: Span[] = [];
  for (const span of days.sort((a, b) => a.start - b.start)) append(blocked, span.start, span.end);

  const work: Span[] = [];
  // Intersect in each offset separately so skipped hours vanish and repeated hours stay distinct.
  for (const span of offsetSpans(start, end, format)) {
    for (let date = Math.floor((span.start + span.offset) / day) * day; date < span.end + span.offset; date += day) {
      if (!blockedDay(blocked, date)) {
        append(work, Math.max(span.start, date + open - span.offset), Math.min(span.end, date + close - span.offset));
      }
    }
  }

  const slots: { start: string; end: string }[] = [];
  const addGap = (lo: number, hi: number) => {
    if (hi - lo >= duration) slots.push({ start: new Date(lo).toISOString(), end: new Date(hi).toISOString() });
  };
  let i = 0;
  for (const window of work) {
    let cursor = window.start;
    while (i < busy.length && busy[i].end <= cursor) i++;
    while (i < busy.length && busy[i].start < window.end) {
      addGap(cursor, busy[i].start);
      cursor = Math.max(cursor, busy[i].end);
      if (cursor >= window.end) break;
      i++;
    }
    addGap(cursor, window.end);
  }
  return slots;
}

export function splitId(
  id: string,
  accounts: readonly Account[],
): { account: Account; id: string } | null {
  const separator = id.indexOf(":");
  if (separator <= 0) return null;
  const accountId = id.slice(0, separator);
  const account = accounts.find((source) => source.id === accountId);
  return account ? { account, id: id.slice(separator + 1) } : null;
}
