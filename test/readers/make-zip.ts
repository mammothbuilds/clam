import { crc32, deflateRawSync } from "node:zlib";
import { ReadError, SENTENCES } from "../../src/readers/xml.js";

// Every field a test may want to lie about. Anything left out is written honestly.
export interface Spec {
  name: string;
  data?: Buffer | string;
  method?: number;
  // Stored as the entry bytes instead of compressing `data`.
  packed?: Buffer;
  crc?: number;
  flags?: number;
  // What the file claims about itself, in both headers.
  size?: number;
  // Claims made in the central directory only.
  packedSize?: number;
  offset?: number;
  centralExtra?: Buffer;
  // Name written in the local header only.
  localName?: string;
}

export interface ZipOptions {
  comment?: Buffer;
  locator64?: boolean;
  cdOffset?: number;
}

function u16(v: number): Buffer {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(v & 0xffff);
  return b;
}

function u32(v: number): Buffer {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(v >>> 0);
  return b;
}

function bytesOf(data: Buffer | string | undefined): Buffer {
  if (data === undefined) return Buffer.alloc(0);
  return typeof data === "string" ? Buffer.from(data) : data;
}

function pack(spec: Spec) {
  const data = bytesOf(spec.data);
  const method = spec.method ?? 8;
  const packed = spec.packed ?? (method === 8 ? deflateRawSync(data) : data);
  return { method, packed, crc: spec.crc ?? crc32(data), size: spec.size ?? data.length };
}

function localOf(spec: Spec, p: ReturnType<typeof pack>): Buffer {
  const name = Buffer.from(spec.localName ?? spec.name);
  return Buffer.concat([
    u32(0x04034b50), u16(20), u16(spec.flags ?? 0), u16(p.method), u16(0), u16(0x21),
    u32(p.crc), u32(p.packed.length), u32(p.size), u16(name.length), u16(0), name, p.packed,
  ]);
}

// A bare local header plus data, for hiding one entry inside another.
export function localRecord(spec: Spec): Buffer {
  return localOf(spec, pack(spec));
}

export function makeZip(specs: Spec[], options: ZipOptions = {}): Buffer {
  const chunks: Buffer[] = [];
  const central: Buffer[] = [];
  let pos = 0;
  for (const spec of specs) {
    const p = pack(spec);
    const record = localOf(spec, p);
    const name = Buffer.from(spec.name);
    const extra = spec.centralExtra ?? Buffer.alloc(0);
    central.push(
      Buffer.concat([
        u32(0x02014b50), u16(20), u16(20), u16(spec.flags ?? 0), u16(p.method), u16(0), u16(0x21),
        u32(p.crc), u32(spec.packedSize ?? p.packed.length), u32(p.size),
        u16(name.length), u16(extra.length), u16(0), u16(0), u16(0), u32(0),
        u32(spec.offset ?? pos), name, extra,
      ]),
    );
    chunks.push(record);
    pos += record.length;
  }
  const directory = Buffer.concat(central);
  const comment = options.comment ?? Buffer.alloc(0);
  const locator = options.locator64 ? Buffer.concat([u32(0x07064b50), Buffer.alloc(16)]) : Buffer.alloc(0);
  const end = Buffer.concat([
    u32(0x06054b50), u16(0), u16(0), u16(specs.length), u16(specs.length),
    u32(directory.length), u32(options.cdOffset ?? pos), u16(comment.length), comment,
  ]);
  return Buffer.concat([...chunks, directory, locator, end]);
}

// ---- Office packages ----

const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
const MAIN = {
  docx: {
    path: "word/document.xml",
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
  },
  xlsx: {
    path: "xl/workbook.xml",
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml",
  },
  pptx: {
    path: "ppt/presentation.xml",
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml",
  },
};

export type OfficeKind = keyof typeof MAIN;

export function relsXml(items: [id: string, kind: string, target: string][]): string {
  const body = items.map(([id, kind, target]) => `<Relationship Id="${id}" Type="${REL}${kind}" Target="${target}"/>`);
  return (
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    body.join("") +
    "</Relationships>"
  );
}

export function officeSpecs(kind: OfficeKind, parts: Record<string, string | Buffer>): Spec[] {
  const main = MAIN[kind];
  const types =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    `<Override PartName="/${main.path}" ContentType="${main.type}"/>` +
    "</Types>";
  return [
    { name: "[Content_Types].xml", data: types },
    { name: "_rels/.rels", data: relsXml([["rId1", "officeDocument", main.path]]) },
    ...Object.entries(parts).map(([name, data]) => ({ name, data })),
  ];
}

export function makeOffice(kind: OfficeKind, parts: Record<string, string | Buffer>, extra: Spec[] = []): Buffer {
  return makeZip([...officeSpecs(kind, parts), ...extra]);
}

// Runs something that must refuse, and returns the sentence it refused with.
export function refusal(run: () => unknown): string {
  try {
    run();
  } catch (err) {
    if (!(err instanceof ReadError)) throw err;
    if (!(Object.values(SENTENCES) as string[]).includes(err.message)) throw new Error("unknown sentence");
    return err.message;
  }
  return "did not refuse";
}
