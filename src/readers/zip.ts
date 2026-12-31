import { crc32, inflateRawSync } from "node:zlib";
import { ReadError, SENTENCES, readXml } from "./xml.ts";

export const MAX_ENTRIES = 2000;
export const MAX_PART_BYTES = 5 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 20 * 1024 * 1024;

const EOCD_SIG = 0x06054b50;
const LOCATOR64_SIG = 0x07064b50;
const CENTRAL_SIG = 0x02014b50;
const LOCAL_SIG = 0x04034b50;
// Bits for: encrypted, strong encryption, masked central directory.
const ENCRYPTED = 1 | 64 | 8192;

function fail(sentence: string): never {
  throw new ReadError(sentence);
}

interface Entry {
  name: string;
  method: number;
  crc: number;
  size: number;
  packed: number;
  offset: number;
  start: number;
  end: number;
}

// Only ever looks at claimed sizes to find where data sits. Limits are counted on
// the bytes that really come out of inflate.
export function readZip(bytes: Buffer, want: (name: string) => boolean): Map<string, Buffer> {
  const n = bytes.length;
  if (n < 22) fail(SENTENCES.zipDamaged);

  // The comment must run exactly to the end. Two records that both fit mean one is
  // planted inside the other's comment, and readers could disagree on which is real.
  let eocd = -1;
  const lowest = Math.max(0, n - 22 - 0xffff);
  for (let p = n - 22; p >= lowest; p--) {
    if (bytes[p] === 0x50 && bytes.readUInt32LE(p) === EOCD_SIG && p + 22 + bytes.readUInt16LE(p + 20) === n) {
      if (eocd >= 0) fail(SENTENCES.zipDamaged);
      eocd = p;
    }
  }
  if (eocd < 0) fail(SENTENCES.zipDamaged);
  if (eocd >= 20 && bytes.readUInt32LE(eocd - 20) === LOCATOR64_SIG) fail(SENTENCES.zipZip64);

  const disk = bytes.readUInt16LE(eocd + 4);
  const cdDisk = bytes.readUInt16LE(eocd + 6);
  const onDisk = bytes.readUInt16LE(eocd + 8);
  const total = bytes.readUInt16LE(eocd + 10);
  const cdSize = bytes.readUInt32LE(eocd + 12);
  const cdOff = bytes.readUInt32LE(eocd + 16);
  if (total === 0xffff || cdSize === 0xffffffff || cdOff === 0xffffffff) fail(SENTENCES.zipZip64);
  if (disk !== 0 || cdDisk !== 0 || onDisk !== total) fail(SENTENCES.zipDamaged);
  if (total > MAX_ENTRIES) fail(SENTENCES.zipEntries);
  const cdEnd = cdOff + cdSize;
  if (cdEnd > eocd) fail(SENTENCES.zipOutside);

  const entries: Entry[] = [];
  const seen = new Set<string>();
  let pos = cdOff;
  for (let k = 0; k < total; k++) {
    if (pos + 46 > cdEnd || bytes.readUInt32LE(pos) !== CENTRAL_SIG) fail(SENTENCES.zipDamaged);
    const flags = bytes.readUInt16LE(pos + 8);
    const method = bytes.readUInt16LE(pos + 10);
    const crc = bytes.readUInt32LE(pos + 16);
    const packed = bytes.readUInt32LE(pos + 20);
    const size = bytes.readUInt32LE(pos + 24);
    const nameLen = bytes.readUInt16LE(pos + 28);
    const extraLen = bytes.readUInt16LE(pos + 30);
    const commentLen = bytes.readUInt16LE(pos + 32);
    const diskNo = bytes.readUInt16LE(pos + 34);
    const offset = bytes.readUInt32LE(pos + 42);
    const nameAt = pos + 46;
    const extraAt = nameAt + nameLen;
    const next = extraAt + extraLen + commentLen;
    if (next > cdEnd) fail(SENTENCES.zipDamaged);
    if (packed === 0xffffffff || size === 0xffffffff || offset === 0xffffffff || diskNo === 0xffff) {
      fail(SENTENCES.zipZip64);
    }
    if (hasZip64Extra(bytes, extraAt, extraAt + extraLen)) fail(SENTENCES.zipZip64);
    if (flags & ENCRYPTED) fail(SENTENCES.zipEncrypted);
    if (diskNo !== 0) fail(SENTENCES.zipDamaged);

    const nameBytes = bytes.subarray(nameAt, extraAt);
    const name = nameBytes.toString("utf8");
    // Office treats part names as case-insensitive, so two spellings are one name.
    const key = name.toLowerCase();
    if (seen.has(key)) fail(SENTENCES.zipDuplicate);
    seen.add(key);

    if (offset + 30 > cdOff) fail(SENTENCES.zipOutside);
    if (bytes.readUInt32LE(offset) !== LOCAL_SIG) fail(SENTENCES.zipDamaged);
    const localFlags = bytes.readUInt16LE(offset + 6);
    const localMethod = bytes.readUInt16LE(offset + 8);
    const localNameLen = bytes.readUInt16LE(offset + 26);
    const localExtraLen = bytes.readUInt16LE(offset + 28);
    if (localFlags & ENCRYPTED) fail(SENTENCES.zipEncrypted);
    if (localMethod !== method) fail(SENTENCES.zipDamaged);
    const localNameEnd = offset + 30 + localNameLen;
    if (localNameEnd + localExtraLen > cdOff) fail(SENTENCES.zipOutside);
    if (!bytes.subarray(offset + 30, localNameEnd).equals(nameBytes)) fail(SENTENCES.zipName);
    const start = localNameEnd + localExtraLen;
    const end = start + packed;
    if (end > cdOff) fail(SENTENCES.zipOutside);

    entries.push({ name, method, crc, size, packed, offset, start, end });
    pos = next;
  }
  if (pos !== cdEnd) fail(SENTENCES.zipDamaged);

  const spans = entries.map((e): [number, number] => [e.offset, e.end]).sort((a, b) => a[0] - b[0]);
  for (let k = 1; k < spans.length; k++) {
    if (spans[k][0] < spans[k - 1][1]) fail(SENTENCES.zipOverlap);
  }

  const out = new Map<string, Buffer>();
  let used = 0;
  for (const e of entries) {
    if (!want(e.name)) continue;
    const room = Math.min(MAX_PART_BYTES, MAX_TOTAL_BYTES - used);
    const packedBytes = bytes.subarray(e.start, e.end);
    if (e.method !== 0 && e.method !== 8) fail(SENTENCES.zipMethod);
    if (e.method === 0 && e.packed !== e.size) fail(SENTENCES.zipDamaged);
    const data = e.method === 0 ? packedBytes : inflate(packedBytes, room);
    if (data.length > room) fail(SENTENCES.zipSize);
    if (data.length !== e.size) fail(SENTENCES.zipDamaged);
    if (crc32(data) !== e.crc) fail(SENTENCES.zipCrc);
    used += data.length;
    out.set(e.name, data);
  }
  return out;
}

function inflate(packed: Buffer, room: number): Buffer {
  try {
    return inflateRawSync(packed, { maxOutputLength: Math.max(1, room) });
  } catch (err) {
    // Going over maxOutputLength is a RangeError; anything else is bad data.
    return fail(err instanceof RangeError ? SENTENCES.zipSize : SENTENCES.zipDamaged);
  }
}

function hasZip64Extra(bytes: Buffer, from: number, to: number): boolean {
  let p = from;
  while (p + 4 <= to) {
    const id = bytes.readUInt16LE(p);
    const len = bytes.readUInt16LE(p + 2);
    if (id === 1) return true;
    const next = p + 4 + len;
    if (next > to) fail(SENTENCES.zipDamaged);
    p = next;
  }
  return false;
}

// ---- Office package helpers (parts, relationships, content types) ----

export type Kind = "docx" | "xlsx" | "pptx";

export interface Rel {
  id: string;
  type: string;
  target: string;
  external: boolean;
}

export const CONTENT_TYPES = "[Content_Types].xml";
export const ROOT_RELS = "_rels/.rels";

// Parts that hold nothing we read. Skipping them keeps big charts, pivot caches and
// layouts from eating the size limits.
const SKIPPED_DIRS = [
  "/charts/",
  "/theme/",
  "/diagrams/",
  "/drawings/",
  "/embeddings/",
  "/media/",
  "/pivotcache/",
  "/pivottables/",
  "/externallinks/",
  "/querytables/",
  "/slidelayouts/",
  "/slidemasters/",
  "/notesmasters/",
  "/handoutmasters/",
  "/activex/",
  "/ctrlprops/",
  "/customxml/",
  "/docprops/",
  "/printersettings/",
];

export function wantXml(name: string): boolean {
  const low = name.toLowerCase();
  if (name === CONTENT_TYPES || low.endsWith(".rels")) return true;
  if (!low.endsWith(".xml")) return false;
  const path = "/" + low;
  return !SKIPPED_DIRS.some((dir) => path.includes(dir));
}

export function parseRels(xml: Buffer): Rel[] {
  const rels: Rel[] = [];
  for (const ev of readXml(xml)) {
    if (ev.type !== "open" || ev.name !== "Relationship") continue;
    rels.push({
      id: ev.attrs.get("Id") ?? "",
      type: ev.attrs.get("Type") ?? "",
      target: ev.attrs.get("Target") ?? "",
      external: (ev.attrs.get("TargetMode") ?? "").toLowerCase() === "external",
    });
  }
  return rels;
}

// Turns a relationship target into a part name. Null when it climbs out of the package.
export function resolveTarget(from: string, target: string): string | null {
  const raw = target.startsWith("/") ? target.slice(1) : from.slice(0, from.lastIndexOf("/") + 1) + target;
  const out: string[] = [];
  for (const seg of raw.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (out.pop() === undefined) return null;
      continue;
    }
    out.push(seg);
  }
  return out.length > 0 ? out.join("/") : null;
}

export function relsOf(parts: Map<string, Buffer>, part: string): Rel[] {
  const slash = part.lastIndexOf("/");
  const data = parts.get(part.slice(0, slash + 1) + "_rels/" + part.slice(slash + 1) + ".rels");
  return data ? parseRels(data) : [];
}

// Contents of the existing parts a part points at, one per distinct target.
export function relatedParts(parts: Map<string, Buffer>, from: string, rels: Rel[], suffix: string): Buffer[] {
  const out: Buffer[] = [];
  const seen = new Set<string>();
  for (const rel of rels) {
    if (rel.external || !rel.type.endsWith("/" + suffix)) continue;
    const name = resolveTarget(from, rel.target);
    if (name === null || seen.has(name)) continue;
    seen.add(name);
    const data = parts.get(name);
    if (data) out.push(data);
  }
  return out;
}

function contentTypeOf(parts: Map<string, Buffer>, partName: string): string | null {
  const xml = parts.get(CONTENT_TYPES);
  if (!xml) return null;
  const wanted = "/" + partName.toLowerCase();
  const dot = partName.lastIndexOf(".");
  const ext = dot === -1 ? "" : partName.slice(dot + 1).toLowerCase();
  let byExtension: string | null = null;
  for (const ev of readXml(xml)) {
    if (ev.type !== "open") continue;
    if (ev.name === "Override") {
      if ((ev.attrs.get("PartName") ?? "").toLowerCase() === wanted) return ev.attrs.get("ContentType") ?? null;
    } else if (ev.name === "Default") {
      if ((ev.attrs.get("Extension") ?? "").toLowerCase() === ext) byExtension = ev.attrs.get("ContentType") ?? null;
    }
  }
  return byExtension;
}

function kindOfType(type: string): Kind | null {
  const t = type.toLowerCase();
  if (!t.endsWith(".main+xml")) return null;
  if (t.includes("wordprocessingml") || t.startsWith("application/vnd.ms-word.")) return "docx";
  if (t.includes("spreadsheetml") || t.startsWith("application/vnd.ms-excel.")) return "xlsx";
  if (t.includes("presentationml") || t.startsWith("application/vnd.ms-powerpoint.")) return "pptx";
  return null;
}

// Decides what a package is from its content type, never from a file name.
export function findMain(parts: Map<string, Buffer>): { name: string; kind: Kind } | null {
  const root = parts.get(ROOT_RELS);
  if (!root) return null;
  // One is normal. Trying thousands would read the content types thousands of times.
  const mains = parseRels(root).filter((rel) => !rel.external && rel.type.endsWith("/officeDocument"));
  for (const rel of mains.slice(0, 4)) {
    const name = resolveTarget("", rel.target);
    if (name === null) continue;
    const type = contentTypeOf(parts, name);
    const kind = type === null ? null : kindOfType(type);
    if (kind !== null) return { name, kind };
  }
  return null;
}
