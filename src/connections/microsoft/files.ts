import { mayBeOffice, officeText } from "../office.js";
import type { ApiRequest, FileEntry, FilesAccount } from "../types.js";

const FILE_SELECT = "id,name,folder,file,lastModifiedDateTime,size";
const TEXT_BYTE_LIMIT = 1_048_576;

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

function readNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function entryFromRaw(raw: unknown): FileEntry {
  const item = readRecord(raw);
  const isFolder = item.folder !== undefined && item.folder !== null;
  const bytes = isFolder ? 0 : readNumber(item.size);
  const changed = readString(item.lastModifiedDateTime);
  return {
    id: readString(item.id),
    name: readString(item.name),
    folder: isFolder,
    bytes,
    changed,
  };
}

function listPath(folderId: string | null, limit: number): string {
  const top = Math.max(0, limit);
  if (folderId === null) {
    return `/v1.0/me/drive/root/children?$select=${FILE_SELECT}&$top=${top}`;
  }
  return `/v1.0/me/drive/items/${encodeURIComponent(folderId)}/children?$select=${FILE_SELECT}&$top=${top}`;
}

function searchPath(words: string): string {
  const escaped = words.replace(/'/g, "''");
  return `/v1.0/me/drive/root/search(q='${encodeURIComponent(escaped)}')?$select=${FILE_SELECT}`;
}

function mimeAllowsText(mime: string): boolean {
  const lower = mime.toLowerCase();
  return lower.startsWith("text/") || lower === "application/json" || lower === "application/csv";
}

export function microsoftFiles(api: ApiRequest): FilesAccount {
  return {
    async list(folderId: string | null, limit: number): Promise<FileEntry[]> {
      const raw = await api("GET", listPath(folderId, limit));
      const page = readRecord(raw);
      return readArray(page.value).map(entryFromRaw).slice(0, limit);
    },

    async search(words: string, limit: number): Promise<FileEntry[]> {
      const raw = await api("GET", searchPath(words));
      const page = readRecord(raw);
      return readArray(page.value).map(entryFromRaw).slice(0, limit);
    },

    async readText(id: string): Promise<string | null> {
      const metaPath = `/v1.0/me/drive/items/${encodeURIComponent(id)}?$select=name,size,file`;
      const metaRaw = await api("GET", metaPath);
      const meta = readRecord(metaRaw);
      const fileFacet = readRecord(meta.file);
      if (Object.keys(fileFacet).length === 0) {
        return null;
      }
      const mime = readString(fileFacet.mimeType);
      const size = readNumber(meta.size);
      const contentPath = `/v1.0/me/drive/items/${encodeURIComponent(id)}/content`;
      if (mayBeOffice(readString(meta.name), mime, size)) return officeText(api, contentPath);
      if (!mimeAllowsText(mime) || size > TEXT_BYTE_LIMIT) {
        return null;
      }
      const text = await api("GET", contentPath, { as: "text" });
      return typeof text === "string" && text.length <= TEXT_BYTE_LIMIT ? text : null;
    },

    async trash(id: string): Promise<void> {
      await api("DELETE", `/v1.0/me/drive/items/${encodeURIComponent(id)}`);
    },
  };
}
