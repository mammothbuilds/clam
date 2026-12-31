// What Clam agrees to put in an email. The same rules for every provider, so the
// person who approves an email sees exactly what will be sent.

import type { OutgoingMail } from "./types.js";

const ADDRESS = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
const CONTROL = /[\u0000-\u001f\u007f\u2028\u2029]/;
/** Turns text around, or is not seen at all. A person cannot say yes to what they cannot see. */
const UNSEEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufff9-\ufffb\u{e0000}-\u{e0fff}]/u;
const MAX_PEOPLE = 50;

export const onlySeen = (text: string): string => text.replace(new RegExp(UNSEEN.source, "gu"), "");
export const isPlainText = (text: string): boolean => !UNSEEN.test(text);
export const isAddress = (text: string): boolean => ADDRESS.test(text);

export function checkOutgoing(mail: OutgoingMail): void {
  const people = [...mail.to, ...(mail.cc ?? [])];
  if (mail.to.length === 0 || people.length > MAX_PEOPLE) throw new Error("An email needs between 1 and 50 people.");
  if (!people.every((address) => ADDRESS.test(address))) throw new Error("Each person must be one plain email address.");
  if (CONTROL.test(mail.subject)) throw new Error("The subject must be one plain line.");
}

/** A provider that answers without an id did not do what was asked. */
export function needId(answer: unknown): string {
  const id = answer !== null && typeof answer === "object" ? (answer as { id?: unknown }).id : undefined;
  if (typeof id !== "string" || id === "") throw new Error("The service gave no id.");
  return id;
}
