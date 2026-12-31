// Every refusal in the readers is a ReadError carrying one of these fixed
// sentences. Nothing from the file ever goes into a message.
export class ReadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReadError";
  }
}

export const SENTENCES = {
  unreadable: "This file could not be read.",
  zipDamaged: "The zip structure of this file is damaged.",
  zipEncrypted: "This file has encrypted parts, so it was not read.",
  zipZip64: "This file uses zip64, which is not supported.",
  zipDuplicate: "This file has two entries with the same name.",
  zipOverlap: "This file has entries that overlap each other.",
  zipOutside: "This file has entries that point outside the file.",
  zipCrc: "A part of this file failed its checksum.",
  zipName: "An entry name in this file does not match its local header.",
  zipMethod: "This file uses a compression method that is not supported.",
  zipEntries: "This file has too many entries.",
  zipSize: "This file expands to more than the safe size limit.",
  xmlDoctype: "A part of this file has a document type declaration, so it was refused.",
  xmlBad: "A part of this file is not well-formed XML.",
  xmlDeep: "A part of this file is nested too deeply.",
  wrongKind: "This file is not the kind of Office file expected.",
  tooMuchText: "This file holds more than 2,000,000 characters of text, so it was not read.",
} as const;

export const MAX_TEXT = 2_000_000;

// Collects output lines and stops loudly at the cap, so text is never cut off quietly.
export class TextSink {
  private parts: string[] = [];
  private size = 0;

  line(text: string): void {
    this.size += text.length + (this.parts.length > 0 ? 1 : 0);
    if (this.size > MAX_TEXT) throw new ReadError(SENTENCES.tooMuchText);
    this.parts.push(text);
  }

  toString(): string {
    return this.parts.join("\n");
  }
}

// Line breaks inside a cell would break the one-row-per-line layout.
export function oneLine(text: string): string {
  return text
    .split(/[\r\n]+/)
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .join(" ");
}

// An on/off flag: a bare element means on, "0", "false" and "off" mean off.
export function onOff(value: string | undefined): boolean {
  return value === undefined ? true : !(value === "0" || value === "false" || value === "off");
}

export type XmlEvent =
  | { type: "open"; name: string; attrs: Map<string, string> }
  | { type: "close"; name: string }
  | { type: "text"; text: string };

const MAX_DEPTH = 256;
const MAX_ATTRS = 1000;

function bad(): never {
  throw new ReadError(SENTENCES.xmlBad);
}

function decodeBytes(bytes: Buffer): string {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return bytes.toString("utf8", 3);
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return bytes.toString("utf16le", 2);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    // Swap needs an even length and must not touch the caller's bytes.
    const even = bytes.length - 2 - ((bytes.length - 2) % 2);
    return Buffer.from(bytes.subarray(2, 2 + even)).swap16().toString("utf16le");
  }
  return bytes.toString("utf8");
}

function isSpace(c: number): boolean {
  return c === 32 || c === 9 || c === 10 || c === 13;
}

function isBlank(text: string): boolean {
  for (let k = 0; k < text.length; k++) {
    if (!isSpace(text.charCodeAt(k))) return false;
  }
  return true;
}

function isNameChar(c: number): boolean {
  return (
    (c >= 97 && c <= 122) ||
    (c >= 65 && c <= 90) ||
    (c >= 48 && c <= 57) ||
    c === 95 ||
    c === 58 ||
    c === 45 ||
    c === 46 ||
    c > 127
  );
}

function skipSpace(s: string, from: number): number {
  let k = from;
  while (k < s.length && isSpace(s.charCodeAt(k))) k++;
  return k;
}

function localName(qualified: string): string {
  const colon = qualified.indexOf(":");
  return colon === -1 ? qualified : qualified.slice(colon + 1);
}

function validChar(code: number): boolean {
  return (
    code === 9 ||
    code === 10 ||
    code === 13 ||
    (code >= 0x20 && code <= 0xd7ff) ||
    (code >= 0xe000 && code <= 0xfffd) ||
    (code >= 0x10000 && code <= 0x10ffff)
  );
}

function digitValue(c: number, hex: boolean): number {
  if (c >= 48 && c <= 57) return c - 48;
  if (hex && c >= 97 && c <= 102) return c - 87;
  if (hex && c >= 65 && c <= 70) return c - 55;
  return -1;
}

// The body of one reference, without "&" and ";". Null means "leave it as typed".
function entity(body: string): string | null {
  switch (body) {
    case "lt":
      return "<";
    case "gt":
      return ">";
    case "amp":
      return "&";
    case "quot":
      return '"';
    case "apos":
      return "'";
  }
  if (body.charCodeAt(0) !== 35) return null;
  const hex = body.charCodeAt(1) === 120;
  const digits = body.slice(hex ? 2 : 1);
  if (digits.length === 0 || digits.length > 7) return null;
  let code = 0;
  for (let k = 0; k < digits.length; k++) {
    const d = digitValue(digits.charCodeAt(k), hex);
    if (d < 0) return null;
    code = code * (hex ? 16 : 10) + d;
  }
  return validChar(code) ? String.fromCodePoint(code) : null;
}

// Looks at most 10 characters ahead, so a run of "&" cannot make this quadratic.
function findSemicolon(s: string, amp: number): number {
  const end = Math.min(s.length, amp + 11);
  for (let k = amp + 1; k < end; k++) {
    if (s.charCodeAt(k) === 59) return k;
  }
  return -1;
}

function decode(s: string): string {
  let amp = s.indexOf("&");
  if (amp === -1) return s;
  let out = "";
  let from = 0;
  while (amp !== -1) {
    const semi = findSemicolon(s, amp);
    const rep = semi === -1 ? null : entity(s.slice(amp + 1, semi));
    if (rep === null) {
      amp = s.indexOf("&", amp + 1);
      continue;
    }
    out += s.slice(from, amp) + rep;
    from = semi + 1;
    amp = s.indexOf("&", from);
  }
  return out + s.slice(from);
}

// A prefixed attribute wins over a bare one with the same local name; relationship
// ids ("r:id") need that next to plain "id" attributes.
function setAttr(attrs: Map<string, string>, qualified: string, value: string): void {
  if (qualified === "xmlns" || qualified.startsWith("xmlns:")) return;
  const local = localName(qualified);
  if (local === qualified) {
    if (!attrs.has(local)) attrs.set(local, value);
  } else {
    attrs.set(local, value);
  }
}

// Forward-only: one pass, every index only moves ahead, nothing is re-scanned.
export function* readXml(bytes: Buffer): Generator<XmlEvent, void, undefined> {
  const s = decodeBytes(bytes);
  const n = s.length;
  const names: string[] = [];
  let rootSeen = false;
  let i = 0;

  while (i < n) {
    const lt = s.indexOf("<", i);
    const stop = lt === -1 ? n : lt;
    if (stop > i) {
      const raw = s.slice(i, stop);
      if (names.length > 0) yield { type: "text", text: decode(raw) };
      else if (!isBlank(raw)) bad();
    }
    if (lt === -1) break;
    i = lt;
    const next = s.charCodeAt(i + 1);

    if (next === 33) {
      if (s.startsWith("<!--", i)) {
        const end = s.indexOf("-->", i + 4);
        if (end === -1) bad();
        i = end + 3;
        continue;
      }
      if (s.startsWith("<![CDATA[", i)) {
        if (names.length === 0) bad();
        const end = s.indexOf("]]>", i + 9);
        if (end === -1) bad();
        if (end > i + 9) yield { type: "text", text: s.slice(i + 9, end) };
        i = end + 3;
        continue;
      }
      const head = s.slice(i, i + 9).toUpperCase();
      if (head === "<!DOCTYPE" || head.startsWith("<!ENTITY")) {
        throw new ReadError(SENTENCES.xmlDoctype);
      }
      bad();
    }

    if (next === 63) {
      const end = s.indexOf("?>", i + 2);
      if (end === -1) bad();
      i = end + 2;
      continue;
    }

    if (next === 47) {
      let j = i + 2;
      const start = j;
      while (j < n && isNameChar(s.charCodeAt(j))) j++;
      if (j === start) bad();
      const qualified = s.slice(start, j);
      j = skipSpace(s, j);
      if (s.charCodeAt(j) !== 62) bad();
      if (names.pop() !== qualified) bad();
      i = j + 1;
      yield { type: "close", name: localName(qualified) };
      continue;
    }

    if (names.length === 0 && rootSeen) bad();
    let j = i + 1;
    const start = j;
    while (j < n && isNameChar(s.charCodeAt(j))) j++;
    if (j === start) bad();
    const qualified = s.slice(start, j);
    const attrs = new Map<string, string>();
    let count = 0;
    let selfClosing = false;
    for (;;) {
      const afterSpace = skipSpace(s, j);
      const spaced = afterSpace > j;
      j = afterSpace;
      if (j >= n) bad();
      const c = s.charCodeAt(j);
      if (c === 62) {
        j++;
        break;
      }
      if (c === 47) {
        if (s.charCodeAt(j + 1) !== 62) bad();
        j += 2;
        selfClosing = true;
        break;
      }
      if (!spaced) bad();
      const nameStart = j;
      while (j < n && isNameChar(s.charCodeAt(j))) j++;
      if (j === nameStart) bad();
      const attrName = s.slice(nameStart, j);
      j = skipSpace(s, j);
      if (s.charCodeAt(j) !== 61) bad();
      j = skipSpace(s, j + 1);
      const quote = s.charCodeAt(j);
      if (quote !== 34 && quote !== 39) bad();
      const closeQuote = s.indexOf(quote === 34 ? '"' : "'", j + 1);
      if (closeQuote === -1) bad();
      const value = s.slice(j + 1, closeQuote);
      if (value.includes("<")) bad();
      count++;
      if (count > MAX_ATTRS) bad();
      setAttr(attrs, attrName, decode(value));
      j = closeQuote + 1;
    }
    i = j;
    if (!selfClosing && names.length >= MAX_DEPTH) throw new ReadError(SENTENCES.xmlDeep);
    rootSeen = true;
    const name = localName(qualified);
    yield { type: "open", name, attrs };
    if (selfClosing) yield { type: "close", name };
    else names.push(qualified);
  }

  if (names.length > 0 || !rootSeen) bad();
}
