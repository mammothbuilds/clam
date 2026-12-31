// What every mail, calendar and file connection can do. Google and Microsoft
// both fit this shape, so the rest of Clam does not care which one it is.

/**
 * Asks the provider for something. Clam's sign-in code supplies this. It adds
 * the access token and only ever talks to the provider's own address, so an
 * adapter never sees a token and never builds a full web address.
 *
 * `path` starts with "/" and must already be encoded. Resolves with parsed
 * JSON, with text when `as` is "text", or with a Buffer when it is "bytes". Rejects with ApiError otherwise.
 */
export type ApiRequest = (
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  options?: { json?: unknown; as?: "json" | "text" | "bytes"; headers?: { [name: string]: string } },
) => Promise<unknown>;

/**
 * Carries a status, and sometimes one word for why. That word is always one Clam
 * itself knows (see reasons.ts). Never put the provider's message in it: it can hold private details.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly reason: string | undefined;
  constructor(status: number, reason?: string) {
    super(`The service answered ${status}.`);
    this.status = status;
    this.reason = reason;
  }
}

export interface MailSummary {
  id: string;
  from: string;
  to: string[];
  subject: string;
  /** ISO 8601, or "" when the provider gave none. */
  date: string;
  unread: boolean;
}

export interface MailMessage extends MailSummary {
  cc: string[];
  /** Plain text. HTML-only mail is turned into text. */
  body: string;
  /** Names only. Contents are held back until Clam can scan them. */
  attachments: { name: string; bytes: number }[];
  threadId: string;
}

export interface OutgoingMail {
  to: string[];
  cc?: string[];
  subject: string;
  body: string;
  /** Set when this answers an existing message. */
  replyToId?: string;
}

export interface MailAccount {
  list(limit: number): Promise<MailSummary[]>;
  search(words: string, limit: number): Promise<MailSummary[]>;
  read(id: string): Promise<MailMessage>;
  createDraft(mail: OutgoingMail): Promise<{ id: string }>;
  send(mail: OutgoingMail): Promise<{ id: string }>;
  /** Moves to the trash. Never deletes for good. */
  trash(id: string): Promise<void>;
}

export interface CalendarEvent {
  id: string;
  title: string;
  /** ISO 8601 with an offset, or a plain date (2026-12-31) for an all-day event. */
  start: string;
  end: string;
  allDay: boolean;
  place: string;
  notes: string;
  people: string[];
}

export interface NewEvent {
  title: string;
  start: string;
  end: string;
  place?: string;
  notes?: string;
  people?: string[];
}

export interface CalendarAccount {
  /** Every event that overlaps [from, to), repeating ones expanded, in time order. */
  events(from: string, to: string): Promise<CalendarEvent[]>;
  create(event: NewEvent): Promise<{ id: string }>;
  remove(id: string): Promise<void>;
}

export interface FileEntry {
  id: string;
  name: string;
  folder: boolean;
  bytes: number;
  changed: string;
}

export interface FilesAccount {
  list(folderId: string | null, limit: number): Promise<FileEntry[]>;
  search(words: string, limit: number): Promise<FileEntry[]>;
  /** Text files and documents as plain text. Anything else resolves null, meaning "held back". */
  readText(id: string): Promise<string | null>;
  /** Moves to the trash or recycle bin. Never deletes for good. */
  trash(id: string): Promise<void>;
}
