import type { ApiRequest, MailAccount, MailMessage, MailSummary, OutgoingMail } from "../types.js";
import { htmlToText } from "../html-to-text.js";
import { checkOutgoing, needId } from "../outgoing.js";

const LIST_SELECT = "id,from,toRecipients,subject,receivedDateTime,isRead";
const READ_SELECT = `${LIST_SELECT},ccRecipients,body,hasAttachments,conversationId`;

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

function emailFromRecipient(value: unknown): string {
  const box = readRecord(value);
  const email = readRecord(box.emailAddress);
  const address = readString(email.address);
  const name = readString(email.name);
  if (address && name) {
    return `${name} <${address}>`;
  }
  return address;
}

function recipientsFrom(value: unknown): string[] {
  return readArray(value).map((item) => emailFromRecipient(item)).filter((s) => s.length > 0);
}

function toGraphRecipients(addresses: string[]): { emailAddress: { address: string } }[] {
  return addresses.map((address) => ({ emailAddress: { address } }));
}

function summaryFromMessage(raw: unknown): MailSummary {
  const m = readRecord(raw);
  return {
    id: readString(m.id),
    from: emailFromRecipient(m.from),
    to: recipientsFrom(m.toRecipients),
    subject: readString(m.subject),
    date: readString(m.receivedDateTime),
    unread: !readBoolean(m.isRead),
  };
}

function escapeSearchPhrase(words: string): string {
  const escaped = words.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"${escaped}"`;
}

function sortSummariesNewestFirst(items: MailSummary[]): MailSummary[] {
  return [...items].sort((a, b) => {
    const da = a.date;
    const db = b.date;
    if (da === db) {
      return 0;
    }
    return da < db ? 1 : -1;
  });
}

function bodyAsText(raw: unknown): string {
  const body = readRecord(raw);
  const content = readString(body.content);
  const type = readString(body.contentType).toLowerCase();
  if (type.includes("html")) {
    return htmlToText(content);
  }
  return content;
}

async function loadAttachments(api: ApiRequest, id: string): Promise<{ name: string; bytes: number }[]> {
  const path = `/v1.0/me/messages/${encodeURIComponent(id)}/attachments?$select=name,size`;
  const raw = await api("GET", path);
  const page = readRecord(raw);
  const items = readArray(page.value);
  return items.map((item) => {
    const row = readRecord(item);
    return {
      name: readString(row.name),
      bytes: typeof row.size === "number" && Number.isFinite(row.size) ? row.size : 0,
    };
  });
}

async function createDraftMessage(api: ApiRequest, mail: OutgoingMail): Promise<{ id: string }> {
  checkOutgoing(mail);
  const payload = {
    subject: mail.subject,
    body: { contentType: "Text", content: mail.body },
    toRecipients: toGraphRecipients(mail.to),
    ...(mail.cc && mail.cc.length > 0 ? { ccRecipients: toGraphRecipients(mail.cc) } : {}),
  };

  if (mail.replyToId) {
    const replyPath = `/v1.0/me/messages/${encodeURIComponent(mail.replyToId)}/createReply`;
    const created = await api("POST", replyPath, { json: {} });
    const draftId = needId(created);
    const patchPath = `/v1.0/me/messages/${encodeURIComponent(draftId)}?$select=id`;
    await api("PATCH", patchPath, { json: payload });
    return { id: draftId };
  }

  const path = `/v1.0/me/messages?$select=id`;
  const created = await api("POST", path, { json: payload });
  return { id: needId(created) };
}

export function microsoftMail(api: ApiRequest): MailAccount {
  return {
    async list(limit: number): Promise<MailSummary[]> {
      const top = Math.max(0, limit);
      const path =
        `/v1.0/me/mailFolders/inbox/messages?$select=${LIST_SELECT}` +
        `&$orderby=receivedDateTime%20desc&$top=${top}`;
      const raw = await api("GET", path);
      const page = readRecord(raw);
      return readArray(page.value).map(summaryFromMessage);
    },

    async search(words: string, limit: number): Promise<MailSummary[]> {
      const top = Math.max(0, limit);
      const search = encodeURIComponent(escapeSearchPhrase(words));
      const path = `/v1.0/me/messages?$search=${search}&$select=${LIST_SELECT}&$top=${top}`;
      const raw = await api("GET", path);
      const page = readRecord(raw);
      const summaries = readArray(page.value).map(summaryFromMessage);
      return sortSummariesNewestFirst(summaries).slice(0, top);
    },

    async read(id: string): Promise<MailMessage> {
      const path = `/v1.0/me/messages/${encodeURIComponent(id)}?$select=${READ_SELECT}`;
      const raw = await api("GET", path, {
        headers: { Prefer: 'outlook.body-content-type="text"' },
      });
      const m = readRecord(raw);
      const base = summaryFromMessage(m);
      const attachments =
        readBoolean(m.hasAttachments) ? await loadAttachments(api, id) : [];

      return {
        ...base,
        cc: recipientsFrom(m.ccRecipients),
        body: bodyAsText(m.body),
        attachments,
        threadId: readString(m.conversationId),
      };
    },

    createDraft(mail: OutgoingMail): Promise<{ id: string }> {
      return createDraftMessage(api, mail);
    },

    async send(mail: OutgoingMail): Promise<{ id: string }> {
      const { id } = await createDraftMessage(api, mail);
      const sendPath = `/v1.0/me/messages/${encodeURIComponent(id)}/send`;
      await api("POST", sendPath, { json: {} });
      return { id };
    },

    async trash(id: string): Promise<void> {
      const path = `/v1.0/me/messages/${encodeURIComponent(id)}/move`;
      await api("POST", path, { json: { destinationId: "deleteditems" } });
    },
  };
}
