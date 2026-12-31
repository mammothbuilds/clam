// The tools an AI can use on the person's accounts. These only read.

import { z } from "zod";
import { allEvents, allFiles, allMail, clashes, freeTimes, searchFiles, searchMail, type Account, type Found } from "../connections/together.js";
import { ApiError, type FileEntry, type MailSummary } from "../connections/types.js";
import { ReadError } from "../readers/xml.js";
import type { Ids } from "./ids.js";
import { defineTool, type Tool } from "./registry.js";

const day = z.iso.date();
const id = z.string().min(3).max(600);
const words = z.string().trim().min(2).max(100);
const howMany = z.int().min(1).max(50).default(20);
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const MAX_DAYS = 62;
export const NOT_FOUND = "There is nothing with that id.";

export const midnight = (date: string, plus = 0): Date => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y!, m! - 1, d! + plus);
};
const pad = (n: number) => String(n).padStart(2, "0");
/** In this computer's own time zone, which is the person's. */
export function local(time: string): string {
  const d = new Date(time);
  if (/^\d{4}-\d{2}-\d{2}$/.test(time) || Number.isNaN(d.getTime())) return time;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function show<T>(found: Found<T>, line: (item: T & { account: string }) => string): string {
  const lines = found.items.map(line);
  if (lines.length === 0) lines.push("Nothing found.");
  if (found.missing.length > 0) lines.push(`Did not answer, so not included: ${found.missing.join(", ")}.`);
  return lines.join("\n");
}
const mailLine = (ids: Ids) => (m: MailSummary & { account: string }) =>
  `id ${ids.give("mail", m.id)} | ${local(m.date)} | ${m.unread ? "unread | " : ""}from ${m.from} | ${m.subject} | ${m.account}`;
const fileLine = (ids: Ids) => (f: FileEntry & { account: string; alsoIn?: string[] }) =>
  `id ${ids.give("file", f.id)} | ${f.folder ? "folder" : `${f.bytes} bytes`} | changed ${local(f.changed)} | ${f.name} | ${f.account}` +
  (f.alsoIn?.length ? ` | also in ${f.alsoIn.join(", ")}` : "");

async function orNotFound(work: Promise<string>): Promise<string> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return NOT_FOUND;
    throw error;
  }
}

function range(from: string, to: string): { start: string; end: string } | string {
  const [start, end] = [midnight(from), midnight(to, 1)];
  if (end <= start) return "The last day has to be on or after the first day.";
  if ((end.getTime() - start.getTime()) / 86_400_000 > MAX_DAYS + 1) return `Ask for at most ${MAX_DAYS} days at a time.`;
  return { start: start.toISOString(), end: end.toISOString() };
}

/** `now` is asked at every call, because accounts come and go while Clam runs. */
export function accountTools(now: () => readonly Account[], ids: Ids): Tool[] {
  const [mails, files] = [mailLine(ids), fileLine(ids)];
  return [
    defineTool({
      name: "mail.list",
      summary: "List the newest emails in the inbox of every connected account: id, date, sender and subject.",
      input: z.strictObject({ limit: howMany }),
      run: async ({ limit }) => show(await allMail(now(), limit), mails),
    }),
    defineTool({
      name: "mail.search",
      summary: "Search the email of every connected account for words.",
      input: z.strictObject({ words, limit: howMany }),
      run: async ({ words, limit }) => show(await searchMail(now(), words, limit), mails),
    }),
    defineTool({
      name: "mail.read",
      summary: "Read one email by its id.",
      input: z.strictObject({ id }),
      run: async ({ id }) => {
        const at = ids.find(id, now());
        if (!at) return NOT_FOUND;
        return orNotFound(
          at.account.mail.read(at.id).then((m) =>
            [
              `From: ${m.from}`,
              `To: ${m.to.join(", ")}`,
              ...(m.cc.length ? [`Cc: ${m.cc.join(", ")}`] : []),
              `Date: ${local(m.date)}`,
              `Subject: ${m.subject}`,
              "",
              m.body,
              ...m.attachments.map((a) => `[Attachment held back: ${a.name}. Clam cannot check it for private details yet.]`),
            ].join("\n"),
          ),
        );
      },
    }),
    defineTool({
      name: "calendar.list",
      summary: "List the events, meetings and appointments between two days, from every connected calendar, and which ones clash. Also says what today is.",
      input: z.strictObject({ from: day, to: day }),
      run: async ({ from, to }) => {
        const days = range(from, to);
        if (typeof days === "string") return days;
        const found = await allEvents(now(), days.start, days.end);
        const list = show(found, (e) =>
          [
            `id ${ids.give("event", e.id)}`,
            e.allDay ? `${e.start} all day` : `${local(e.start)} to ${local(e.end)}`,
            e.title,
            ...(e.place ? [`at ${e.place}`] : []),
            ...(e.people.length ? [`with ${e.people.join(", ")}`] : []),
            ...(e.notes ? [`notes: ${e.notes}`] : []),
            e.accounts.join(" and "),
          ].join(" | "),
        );
        const pairs = clashes(found.items).slice(0, 50).map(([a, b]) => `Clash: ${a.title} (${local(a.start)}) and ${b.title} (${local(b.start)})`);
        return [`Now: ${local(new Date().toISOString())}`, list, ...pairs].join("\n");
      },
    }),
    defineTool({
      name: "calendar.free",
      summary: "Find free time between two days, looking at every connected calendar.",
      input: z.strictObject({
        from: day,
        to: day,
        minutes: z.int().min(5).max(720).default(30),
        dayStart: clock.default("09:00"),
        dayEnd: clock.default("17:00"),
      }),
      run: async ({ from, to, minutes, dayStart, dayEnd }) => {
        const days = range(from, to);
        if (typeof days === "string") return days;
        const { items, missing } = await allEvents(now(), days.start, days.end);
        // Offering a time without seeing every calendar could double-book the person.
        if (missing.length > 0) return `Not every calendar answered (${missing.join(", ")}), so free time cannot be trusted. Try again later.`;
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const free = freeTimes(items, days.start, days.end, minutes, dayStart, dayEnd, zone);
        return free.map((f) => `${local(f.start)} to ${local(f.end)}`).join("\n") || "No free time found.";
      },
    }),
    defineTool({
      name: "files.list",
      summary: "List the files and folders at the top of every connected drive, or inside one folder.",
      input: z.strictObject({ folder: id.optional(), limit: howMany }),
      run: async ({ folder, limit }) => {
        if (!folder) return show(await allFiles(now(), limit), files);
        const at = ids.find(folder, now());
        if (!at) return NOT_FOUND;
        const { account } = at;
        return orNotFound(
          account.files.list(at.id, limit).then((found) =>
            show({ items: found.map((f) => ({ ...f, id: `${account.id}:${f.id}`, account: account.label })), missing: [] }, files),
          ),
        );
      },
    }),
    defineTool({
      name: "files.search",
      summary: "Search the files and documents of every connected drive for words.",
      input: z.strictObject({ words, limit: howMany }),
      run: async ({ words, limit }) => show(await searchFiles(now(), words, limit), files),
    }),
    defineTool({
      name: "files.read",
      summary: "Read one text, Word, Excel or PowerPoint file by its id.",
      input: z.strictObject({ id }),
      run: async ({ id }) => {
        const at = ids.find(id, now());
        if (!at) return NOT_FOUND;
        const held = "This file was held back: Clam can read text, Word, Excel and PowerPoint files of a normal size, and this is not one.";
        return orNotFound(at.account.files.readText(at.id).then(
            (text) => (text === null ? held : text.trim() || "This file has no text."),
            (error: unknown) => {
              // One of our own fixed sentences, never words from the file.
              if (error instanceof ReadError) return `This file was held back. ${error.message}`;
              throw error;
            },
          ),
        );
      },
    }),
  ];
}
