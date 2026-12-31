import type { ApiRequest } from "./types.js";
import { MAX_OFFICE_BYTES, readOfficeSafely } from "../readers/safe-read.js";

/** Worth fetching to look inside. What it really is gets decided by its content. */
export function mayBeOffice(name: string, mime: string, bytes: number): boolean {
  const looks = /\.(?:docx|xlsx|pptx|docm|xlsm|pptm)$/i.test(name) || mime.toLowerCase().startsWith("application/vnd.openxmlformats-officedocument.");
  return looks && bytes <= MAX_OFFICE_BYTES;
}

export async function officeText(api: ApiRequest, path: string): Promise<string | null> {
  const body = await api("GET", path, { as: "bytes" });
  return Buffer.isBuffer(body) ? readOfficeSafely(body) : null;
}
