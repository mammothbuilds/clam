import { mayBeOffice, officeText } from "../office.js";
import type { ApiRequest, FileEntry, FilesAccount } from "../types.js";

const MAX_BYTES = 1_048_576;

function readString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

/** Drive sends sizes as text. */
function readSize(v: unknown): number {
  const size = Number(typeof v === "string" || typeof v === "number" ? v : 0);
  return Number.isFinite(size) ? size : Infinity;
}

function escapeDriveQuery(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function mapFile(item: unknown): FileEntry | null {
  if (!item || typeof item !== "object") return null;
  const o = item as Record<string, unknown>;
  const id = readString(o.id);
  if (!id) return null;
  const mime = readString(o.mimeType);
  const folder = mime === "application/vnd.google-apps.folder";
  return {
    id,
    name: readString(o.name),
    folder,
    bytes: readSize(o.size),
    changed: readString(o.modifiedTime),
  };
}

export function googleFiles(api: ApiRequest): FilesAccount {
  async function find(query: string, limit: number): Promise<FileEntry[]> {
    const res = (await api(
      "GET",
      `/drive/v3/files?q=${encodeURIComponent(query)}&pageSize=${limit}&fields=files(id,name,mimeType,size,modifiedTime)`,
    )) as Record<string, unknown>;
    return (Array.isArray(res.files) ? res.files : []).map(mapFile).filter((f) => f !== null);
  }

  async function text(path: string): Promise<string | null> {
    const body = await api("GET", path, { as: "text" });
    return typeof body === "string" && body.length <= MAX_BYTES ? body : null;
  }

  return {
    list: (folderId, limit) => find(`'${escapeDriveQuery(folderId ?? "root")}' in parents and trashed=false`, limit),

    search: (words, limit) => find(`fullText contains '${escapeDriveQuery(words)}' and trashed=false`, limit),

    async readText(id: string): Promise<string | null> {
      const meta = (await api(
        "GET",
        `/drive/v3/files/${encodeURIComponent(id)}?fields=id,name,mimeType,size`,
      )) as Record<string, unknown>;
      const mime = readString(meta.mimeType);
      const file = `/drive/v3/files/${encodeURIComponent(id)}`;
      if (mayBeOffice(readString(meta.name), mime, readSize(meta.size))) return officeText(api, `${file}?alt=media`);
      if (readSize(meta.size) > MAX_BYTES) return null;
      if (mime === "application/vnd.google-apps.document") return text(`${file}/export?mimeType=text%2Fplain`);
      if (mime === "application/vnd.google-apps.spreadsheet") return text(`${file}/export?mimeType=text%2Fcsv`);
      if (mime.startsWith("text/") || mime === "application/json") return text(`${file}?alt=media`);
      return null;
    },

    async trash(id: string): Promise<void> {
      await api("PATCH", `/drive/v3/files/${encodeURIComponent(id)}`, {
        json: { trashed: true },
      });
    },
  };
}
