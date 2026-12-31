import type {
  ApiRequest,
  MailAccount,
  MailMessage,
  MailSummary,
  OutgoingMail,
} from "../types.js";
import { htmlToText } from "../html-to-text.js";
import { checkOutgoing, needId } from "../outgoing.js";

function readString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function headerValue(headers: unknown, name: string): string {
  if (!Array.isArray(headers)) return "";
  const lower = name.toLowerCase();
  for (const h of headers) {
    if (h && typeof h === "object" && readString((h as { name?: unknown }).name).toLowerCase() === lower) {
      return readString((h as { value?: unknown }).value);
    }
  }
  return "";
}

/** Splits on commas, but not on the ones inside quotes: "Doe, Jo" <jo@example.com>. */
function parseAddressList(raw: string): string[] {
  const out: string[] = [];
  let part = "";
  let quoted = false;
  for (const c of raw) {
    if (c === '"') quoted = !quoted;
    if (c === "," && !quoted) {
      out.push(part.trim());
      part = "";
    } else part += c;
  }
  out.push(part.trim());
  return out.filter(Boolean);
}

function toIsoDate(raw: string): string {
  if (!raw.trim()) return "";
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

function decodeBase64Url(data: string): Uint8Array {
  const pad = (4 - (data.length % 4)) % 4;
  const b64 = data.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(pad);
  return Uint8Array.from(Buffer.from(b64, "base64"));
}

function decodeBody(data: string, contentType: string): string {
  const bytes = decodeBase64Url(data);
  const charset = /charset\s*=\s*["']?([^\s;"']+)/i.exec(contentType)?.[1] ?? "utf-8";
  // Gmail has often turned the text into UTF-8 already, whatever the header says.
  if (!/^iso-2022/i.test(charset)) {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      // Not UTF-8: go by the header.
    }
  }
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

type GmailPart = {
  mimeType?: unknown;
  filename?: unknown;
  headers?: unknown;
  body?: { data?: unknown; size?: unknown; attachmentId?: unknown };
  parts?: unknown;
};

/** The readable text of a part, and the attachments under it. */
function readPart(part: GmailPart, attachments: { name: string; bytes: number }[]): string {
  const mime = readString(part.mimeType).toLowerCase();
  const name = readString(part.filename);
  if (name || part.body?.attachmentId) {
    const size = part.body?.size;
    attachments.push({ name: name || "attachment", bytes: typeof size === "number" ? size : 0 });
    return "";
  }
  const data = readString(part.body?.data);
  if (data && mime.startsWith("text/")) {
    const text = decodeBody(data, `${mime};${headerValue(part.headers, "Content-Type")}`);
    return mime.startsWith("text/html") ? htmlToText(text) : text;
  }
  const children = Array.isArray(part.parts) ? part.parts.filter((c) => c && typeof c === "object") : [];
  const texts = children.map((child) => ({ mime: readString(child.mimeType), text: readPart(child, attachments) }));
  // "Alternative" parts are the same message twice. Everything else belongs together.
  if (mime.startsWith("multipart/alternative")) {
    const filled = texts.filter((t) => t.text.trim());
    return (filled.find((t) => t.mime.startsWith("text/plain")) ?? filled[0])?.text ?? "";
  }
  return texts.map((t) => t.text).filter(Boolean).join("\n\n");
}

function summaryFromPayload(
  id: string,
  labelIds: unknown,
  payload: unknown,
): MailSummary {
  const pl = (payload && typeof payload === "object" ? payload : {}) as GmailPart;
  const headers = pl.headers;
  const from = headerValue(headers, "From").trim();
  const to = parseAddressList(headerValue(headers, "To"));
  const subject = headerValue(headers, "Subject");
  const date = toIsoDate(headerValue(headers, "Date"));
  const unread = Array.isArray(labelIds) && labelIds.some((l) => readString(l) === "UNREAD");
  return { id, from, to, subject, date, unread };
}

async function mapPool<T, R>(items: T[], width: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker(): Promise<void> {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await fn(items[idx]!);
    }
  }
  const workers = Array.from({ length: Math.min(width, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

/** Non-English text in a header, in pieces of at most 75 characters. */
function encodeHeader(value: string): string {
  // "=?" would be read as already encoded, so the person would see something else.
  if (/^[\x20-\x7e]*$/.test(value) && !value.includes("=?")) return value;
  const pieces: string[] = [];
  let piece = "";
  for (const c of value) {
    if (Buffer.byteLength(piece + c) > 42) {
      pieces.push(piece);
      piece = "";
    }
    piece += c;
  }
  pieces.push(piece);
  return pieces.map((p) => `=?UTF-8?B?${Buffer.from(p).toString("base64")}?=`).join("\r\n ");
}

function buildRaw(mail: OutgoingMail, extraHeaders: Record<string, string>): string {
  return [
    `To: ${mail.to.join(",\r\n ")}`,
    ...(mail.cc?.length ? [`Cc: ${mail.cc.join(",\r\n ")}`] : []),
    `Subject: ${encodeHeader(mail.subject)}`,
    ...Object.entries(extraHeaders).map(([name, value]) => `${name}: ${value}`),
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(mail.body, "utf8").toString("base64").replace(/.{76}/g, "$&\r\n"),
  ].join("\r\n");
}

function toBase64Url(raw: string): string {
  return Buffer.from(raw, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function googleMail(api: ApiRequest): MailAccount {
  async function fetchSummaries(ids: string[]): Promise<MailSummary[]> {
    if (ids.length === 0) return [];
    const metaQs =
      "format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date";
    return mapPool(ids, 5, async (id) => {
      const res = (await api(
        "GET",
        `/gmail/v1/users/me/messages/${encodeURIComponent(id)}?${metaQs}`,
      )) as Record<string, unknown>;
      return summaryFromPayload(readString(res.id) || id, res.labelIds, res.payload);
    });
  }

  async function buildMessage(mail: OutgoingMail): Promise<{ raw: string; threadId?: string }> {
    checkOutgoing(mail);
    if (!mail.replyToId) return { raw: toBase64Url(buildRaw(mail, {})) };
    const original = (await api(
      "GET",
      `/gmail/v1/users/me/messages/${encodeURIComponent(mail.replyToId)}?format=metadata&metadataHeaders=Message-ID&metadataHeaders=References`,
    )) as Record<string, unknown>;
    const headers = ((original.payload ?? {}) as GmailPart).headers;
    // Only the ids themselves are copied: these headers were written by a stranger.
    const ids = (name: string) => headerValue(headers, name).match(/<[^<>\s]{1,250}>/g) ?? [];
    const [answered] = ids("Message-ID");
    const extra: Record<string, string> = answered
      ? { "In-Reply-To": answered, References: [...ids("References").slice(-10), answered].join("\r\n ") }
      : {};
    const threadId = readString(original.threadId);
    return { raw: toBase64Url(buildRaw(mail, extra)), ...(threadId ? { threadId } : {}) };
  }

  return {
    async list(limit: number): Promise<MailSummary[]> {
      const res = (await api(
        "GET",
        `/gmail/v1/users/me/messages?labelIds=INBOX&maxResults=${encodeURIComponent(String(limit))}`,
      )) as Record<string, unknown>;
      const messages = Array.isArray(res.messages) ? res.messages : [];
      const ids = messages
        .map((m) => (m && typeof m === "object" ? readString((m as { id?: unknown }).id) : ""))
        .filter(Boolean);
      return fetchSummaries(ids);
    },

    async search(words: string, limit: number): Promise<MailSummary[]> {
      const q = encodeURIComponent(words);
      const res = (await api(
        "GET",
        `/gmail/v1/users/me/messages?q=${q}&maxResults=${encodeURIComponent(String(limit))}`,
      )) as Record<string, unknown>;
      const messages = Array.isArray(res.messages) ? res.messages : [];
      const ids = messages
        .map((m) => (m && typeof m === "object" ? readString((m as { id?: unknown }).id) : ""))
        .filter(Boolean);
      return fetchSummaries(ids);
    },

    async read(id: string): Promise<MailMessage> {
      const res = (await api(
        "GET",
        `/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`,
      )) as Record<string, unknown>;
      const payload = (res.payload && typeof res.payload === "object" ? res.payload : {}) as GmailPart;
      const summary = summaryFromPayload(readString(res.id) || id, res.labelIds, payload);
      const attachments: { name: string; bytes: number }[] = [];
      const body = readPart(payload, attachments);
      const cc = parseAddressList(headerValue(payload.headers, "Cc"));
      const threadId = readString(res.threadId);
      return { ...summary, cc, body, attachments, threadId };
    },

    async createDraft(mail: OutgoingMail): Promise<{ id: string }> {
      const message = await buildMessage(mail);
      return { id: needId(await api("POST", "/gmail/v1/users/me/drafts", { json: { message } })) };
    },

    async send(mail: OutgoingMail): Promise<{ id: string }> {
      const message = await buildMessage(mail);
      return { id: needId(await api("POST", "/gmail/v1/users/me/messages/send", { json: message })) };
    },

    async trash(id: string): Promise<void> {
      await api("POST", `/gmail/v1/users/me/messages/${encodeURIComponent(id)}/trash`);
    },
  };
}
