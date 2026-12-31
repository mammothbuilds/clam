// The tools that change something. None of them does it: each works out exactly
// what would happen, for the person to see. approvals.ts decides and does it.

import { z } from "zod";
import type { Account } from "../connections/together.js";
import { ApiError, type NewEvent, type OutgoingMail } from "../connections/types.js";
import { isAddress, isPlainText, onlySeen } from "../connections/outgoing.js";
import { local, midnight, NOT_FOUND } from "./accounts.js";
import type { Ids } from "./ids.js";
import { defineChange, type Change, type ChangeTool } from "./registry.js";

const MAX_TRASH = 10;
const id = z.string().min(3).max(600);
const line = (most: number) => z.string().trim().min(1).max(most).regex(/^[^\r\n\u2028\u2029]*$/);
const people = z.array(z.string().trim().max(320)).max(20);
const time = z.string().regex(/^\d{4}-\d{2}-\d{2}(?: ([01]\d|2[0-3]):[0-5]\d)?$/).describe("2026-12-31 14:30, or 2026-12-31 for a whole day");
const NOT_SEEN = "This holds characters a person cannot see. Write it in plain text.";
const READ_ONLY = "This account is connected for reading only. Clam cannot change anything in it.";
const NOT_ADDRESS = "Each person must be one plain email address, or its stand-in, and nothing else.";

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** Subjects and names were written by strangers, so what cannot be seen is taken out. */
const row = (label: string, value: string, text = false) => ({ label, value: text ? value : onlySeen(value).slice(0, 7_000), ...(text ? { text } : {}) });

/** `now` gives accounts that can change things. It is asked again at the moment of doing. */
export function changeTools(now: () => readonly Account[], ids: Ids): ChangeTool[] {
  /** The very same account the person saw. Another one may have been connected since. */
  const still = (seen: Account): Account => {
    const account = now().find((a) => a.id === seen.id && a.label === seen.label);
    if (!account) throw new Error("account_gone");
    return account;
  };
  const choose = (wanted: string | undefined): Account | string => {
    const all = now();
    const account = wanted === undefined && all.length === 1 ? all[0] : all.find((a) => a.id === wanted);
    return account ?? (all.length === 0 ? "No account is connected." : `Say which account: ${all.map((a) => a.id).join(" or ")}.`);
  };

  async function letter(input: { account?: string; to: string[]; cc: string[]; subject: string; text: string; reply_to?: string }) {
    let account: Account;
    let answers: { from: string; subject: string } | undefined;
    const mail: OutgoingMail = { to: input.to, cc: input.cc, subject: input.subject, body: input.text };
    if (input.reply_to) {
      const at = ids.find(input.reply_to, now());
      if (!at || (input.account && input.account !== at.account.id)) return NOT_FOUND;
      account = at.account;
      try {
        answers = await account.mail.read(at.id);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return NOT_FOUND;
        throw error;
      }
      mail.replyToId = at.id;
    } else {
      const chosen = choose(input.account);
      if (typeof chosen === "string") return chosen;
      account = chosen;
    }
    if (account.readOnly) return READ_ONLY;
    if (![...mail.to, ...input.cc].every(isAddress)) return NOT_ADDRESS;
    if (!isPlainText(mail.subject) || !isPlainText(mail.body)) return NOT_SEEN;
    return {
      account,
      mail,
      everyone: [...mail.to, ...input.cc],
      details: [
        row("From", account.label),
        row("To", mail.to.join(", ")),
        ...(input.cc.length ? [row("Copy to", input.cc.join(", "))] : []),
        ...(answers ? [row("Answers", `"${answers.subject}" from ${answers.from}`)] : []),
        row("Subject", mail.subject),
        row("Text", mail.body, true),
      ],
    };
  }
  const letterInput = z.strictObject({
    account: z.string().max(40).optional(),
    to: people.min(1),
    cc: people.default([]),
    subject: line(300),
    text: z.string().trim().min(1).max(10_000),
    reply_to: id.optional().describe("The id of the email this answers"),
  });
  const letterFields = { input: letterInput, fill: ["to", "cc", "subject", "text"], texts: ["subject", "text"] };

  return [
    defineChange({
      name: "mail.draft",
      summary: "Write an email and save it as a draft. Nothing is sent.",
      ...letterFields,
      prepare: async (input): Promise<Change | string> => {
        const made = await letter(input);
        if (typeof made === "string") return made;
        const { account, mail, details } = made;
        return { what: "Save a draft of an email", details, ask: "never", people: [], act: async () => void (await still(account).mail.createDraft(mail)) };
      },
    }),
    defineChange({
      name: "mail.send",
      summary: "Send an email, or answer one.",
      ...letterFields,
      prepare: async (input): Promise<Change | string> => {
        const made = await letter(input);
        if (typeof made === "string") return made;
        const { account, mail, everyone, details } = made;
        return {
          what: `Send an email to ${everyone.length === 1 ? "1 person" : `${everyone.length} people`}`,
          details, ask: "send", people: everyone,
          act: async () => void (await still(account).mail.send(mail)),
        };
      },
    }),
    defineChange({
      name: "mail.trash",
      summary: `Delete emails by moving them to the trash, at most ${MAX_TRASH} at a time.`,
      input: z.strictObject({ ids: z.array(id).min(1).max(MAX_TRASH) }),
      fill: [],
      texts: [],
      prepare: async ({ ids: wanted }): Promise<Change | string> => {
        const all: { account: Account; id: string }[] = [];
        const details: Change["details"] = [];
        for (const each of new Set(wanted)) {
          const at = ids.find(each, now());
          if (!at) return NOT_FOUND;
          if (at.account.readOnly) return READ_ONLY;
          if (at.account.noTrash) return "Clam has no permission to delete email in this account. The person can do it themselves.";
          try {
            const mail = await at.account.mail.read(at.id);
            details.push(row(`Email ${details.length + 1}`, `"${mail.subject}" from ${mail.from}, ${local(mail.date)}, in ${at.account.label}`));
          } catch (error) {
            if (error instanceof ApiError && error.status === 404) return NOT_FOUND;
            throw error;
          }
          all.push(at);
        }
        return {
          what: `Move ${count(all.length, "email")} to the trash`,
          details, ask: "always", people: [],
          act: async () => {
            for (const at of all) await still(at.account).mail.trash(at.id);
          },
        };
      },
    }),
    defineChange({
      name: "calendar.add",
      summary: "Add an event, meeting or appointment to the calendar. Give people only when they should be invited.",
      input: z.strictObject({
        account: z.string().max(40).optional(),
        title: line(300),
        start: time,
        end: time.describe("Same form as start. For a whole day, the last day."),
        place: line(300).optional(),
        notes: z.string().trim().max(5_000).optional(),
        people: people.default([]),
      }),
      fill: ["title", "place", "notes", "people"],
      texts: ["title", "place", "notes"],
      prepare: async (input): Promise<Change | string> => {
        const account = choose(input.account);
        if (typeof account === "string") return account;
        if (account.readOnly) return READ_ONLY;
        const wholeDay = input.start.length === 10;
        if (wholeDay !== (input.end.length === 10)) return "Give both a time, or neither.";
        const [start, end] = [moment(input.start), moment(input.end)];
        if (!start || !end) return "That day or time does not exist.";
        if (wholeDay ? end < start : end <= start) return "The end has to be after the start.";
        if (!input.people.every(isAddress)) return NOT_ADDRESS;
        if (![input.title, input.place ?? "", input.notes ?? ""].every(isPlainText)) return NOT_SEEN;
        const event: NewEvent = {
          title: input.title,
          start: wholeDay ? input.start : start.toISOString(),
          // A calendar wants the day after the last one.
          end: wholeDay ? local(midnight(input.end, 1).toISOString()).slice(0, 10) : end.toISOString(),
          ...(input.place ? { place: input.place } : {}),
          ...(input.notes ? { notes: input.notes } : {}),
          ...(input.people.length ? { people: input.people } : {}),
        };
        return {
          what: "Add an event to the calendar",
          details: [
            row("Calendar", account.label),
            row("Title", input.title),
            row("When", input.start === input.end ? input.start : `${input.start} to ${input.end}`),
            ...(input.place ? [row("Place", input.place)] : []),
            ...(input.people.length ? [row("Invited", `${input.people.join(", ")}. They may get a message.`)] : []),
            ...(input.notes ? [row("Notes", input.notes, true)] : []),
          ],
          ask: "event", people: input.people,
          act: async () => void (await still(account).calendar.create(event)),
        };
      },
    }),
    defineChange({
      name: "calendar.remove",
      summary: "Delete one event from the calendar, by its id and the day it is on.",
      input: z.strictObject({ id, day: z.iso.date() }),
      fill: [],
      texts: [],
      prepare: async (input): Promise<Change | string> => {
        const at = ids.find(input.id, now());
        if (!at) return NOT_FOUND;
        if (at.account.readOnly) return READ_ONLY;
        const events = await at.account.calendar.events(midnight(input.day).toISOString(), midnight(input.day, 1).toISOString());
        const event = events.find((e) => e.id === at.id);
        if (!event) return NOT_FOUND;
        return {
          what: "Delete an event from the calendar",
          details: [
            row("Calendar", at.account.label),
            row("Title", event.title),
            row("When", event.allDay ? `${event.start}, all day` : `${local(event.start)} to ${local(event.end)}`),
            ...(event.people.length ? [row("People in it", `${event.people.join(", ")}. They may get a message.`)] : []),
          ],
          ask: "always", people: [],
          act: () => still(at.account).calendar.remove(at.id),
        };
      },
    }),
  ];
}

/** In this computer's own time zone. Null when there is no such moment, such as February 30. */
function moment(value: string): Date | null {
  const [day = "", clock = "00:00"] = value.split(" ");
  const [h, min] = clock.split(":").map(Number);
  const at = midnight(day);
  at.setHours(h!, min!);
  return local(at.toISOString()) === `${day} ${clock}` ? at : null;
}
