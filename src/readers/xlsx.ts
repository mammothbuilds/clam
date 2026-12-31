import { MAX_TEXT, ReadError, SENTENCES, TextSink, onOff, oneLine, readXml } from "./xml.ts";
import { findMain, readZip, relatedParts, relsOf, resolveTarget, wantXml } from "./zip.ts";
import type { Rel } from "./zip.ts";

interface Sheet {
  name: string;
  rid: string;
  hidden: boolean;
}

interface Cell {
  type: string;
  /** Counted from 0. */
  column: number;
  style: string | undefined;
  value: string;
  inline: string;
}

export function readXlsx(bytes: Buffer): string {
  const parts = readZip(bytes, wantXml);
  const main = findMain(parts);
  if (main === null || main.kind !== "xlsx") throw new ReadError(SENTENCES.wrongKind);
  const book = parts.get(main.name);
  if (!book) throw new ReadError(SENTENCES.unreadable);

  const rels = relsOf(parts, main.name);
  const { sheets, date1904 } = readWorkbook(book);
  const sharedPart = relatedParts(parts, main.name, rels, "sharedStrings")[0];
  const shared = sharedPart ? readShared(sharedPart) : [];
  const stylesPart = relatedParts(parts, main.name, rels, "styles")[0];
  const formats = stylesPart ? readFormats(stylesPart) : [];

  const byId = new Map<string, Rel>();
  for (const rel of rels) {
    if (!byId.has(rel.id)) byId.set(rel.id, rel);
  }

  const sink = new TextSink();
  for (const sheet of sheets) {
    sink.line("Sheet: " + oneLine(sheet.name) + (sheet.hidden ? " [hidden sheet]" : ""));
    const rel = byId.get(sheet.rid);
    const name = rel && !rel.external ? resolveTarget(main.name, rel.target) : null;
    const data = name === null ? undefined : parts.get(name);
    if (data) readSheet(data, shared, formats, date1904, sink);
  }
  return sink.toString();
}

function readWorkbook(xml: Buffer): { sheets: Sheet[]; date1904: boolean } {
  const sheets: Sheet[] = [];
  const path: string[] = [];
  let date1904 = false;
  for (const ev of readXml(xml)) {
    if (ev.type === "text") continue;
    if (ev.type === "close") {
      path.pop();
      continue;
    }
    if (ev.name === "workbookPr") {
      const flag = ev.attrs.get("date1904");
      date1904 = flag !== undefined && onOff(flag);
    } else if (ev.name === "sheet" && path[path.length - 1] === "sheets") {
      const state = ev.attrs.get("state");
      sheets.push({
        name: ev.attrs.get("name") ?? "",
        rid: ev.attrs.get("id") ?? "",
        hidden: state === "hidden" || state === "veryHidden",
      });
    }
    path.push(ev.name);
  }
  return { sheets, date1904 };
}

// Rich text is several runs; they join with nothing between. Phonetic guides
// (furigana) are a second spelling of the same text, so they stay out.
function readShared(xml: Buffer): string[] {
  const out: string[] = [];
  let inItem = false;
  let phonetic = 0;
  let take = false;
  let cur = "";
  for (const ev of readXml(xml)) {
    if (ev.type === "text") {
      if (take) cur += ev.text;
    } else if (ev.type === "open") {
      if (ev.name === "si") {
        inItem = true;
        cur = "";
      } else if (ev.name === "rPh") {
        phonetic++;
      } else if (ev.name === "t" && inItem && phonetic === 0) {
        take = true;
      }
    } else if (ev.name === "si") {
      out.push(cur);
      inItem = false;
    } else if (ev.name === "rPh") {
      phonetic--;
    } else if (ev.name === "t") {
      take = false;
    }
  }
  return out;
}

/** "date", a digit pattern such as "000-00-0000", or null for a plain number. */
type Format = "date" | { mask: string } | null;

function readFormats(xml: Buffer): Format[] {
  const formats = new Map<number, string>();
  const ids: number[] = [];
  const path: string[] = [];
  for (const ev of readXml(xml)) {
    if (ev.type === "text") continue;
    if (ev.type === "close") {
      path.pop();
      continue;
    }
    const parent = path[path.length - 1];
    if (ev.name === "numFmt" && parent === "numFmts") {
      formats.set(Number(ev.attrs.get("numFmtId")), ev.attrs.get("formatCode") ?? "");
    } else if (ev.name === "xf" && parent === "cellXfs") {
      ids.push(Number(ev.attrs.get("numFmtId") ?? "0"));
    }
    path.push(ev.name);
  }
  return ids.map((id) => {
    const code = formats.get(id);
    if (isDateFormat(id, code)) return "date";
    const mask = code === undefined ? null : digitMask(code);
    return mask === null ? null : { mask };
  });
}

// Excel's own formats for Social Security, phone and postal numbers put the
// dashes in the format, not in the cell. Without them Clam sees a bare number.
function digitMask(code: string): string | null {
  if (code.length > 100) return null;
  const parts = code.split(";");
  // "[<=9999999]###-####;(###) ###-####" has the full number second.
  const part = (parts[0]!.startsWith("[<") ? parts[1] : parts[0]) ?? "";
  const mask = part.replace(/\[[^\]]*\]/g, "").replace(/_./g, "").replace(/["\\]/g, "");
  return /^[0#\-() .\/]+$/.test(mask) && /[0#][^0#.]+[0#]/.test(mask) && !mask.includes(".") ? mask : null;
}

function applyMask(digits: string, mask: string): string | null {
  const places = mask.replace(/[^0#]/g, "").length;
  if (!allDigits(digits) || digits.length > places) return null;
  const zeros = mask.replace(/[^0#]/g, "").replace(/#/g, "").length;
  let left = digits.padStart(zeros, "0");
  let out = "";
  for (let i = mask.length - 1; i >= 0; i--) {
    const ch = mask[i]!;
    if (ch !== "0" && ch !== "#") out = ch + out;
    else if (left !== "") {
      out = left.at(-1) + out;
      left = left.slice(0, -1);
    }
  }
  return out;
}

function isDateFormat(id: number, code: string | undefined): boolean {
  if (code !== undefined) return isDateCode(code);
  // Built-in ids 18 to 21 and 45 to 47 are times only, which have no date to show.
  return id === 14 || id === 15 || id === 16 || id === 17 || id === 22 || (id >= 27 && id <= 36) || (id >= 50 && id <= 58);
}

function isDateCode(code: string): boolean {
  const c = code.toLowerCase();
  if (c === "general" || c === "standard") return false;
  let dayOrYear = false;
  let month = false;
  let time = false;
  for (let i = 0; i < c.length; i++) {
    const ch = c[i];
    if (ch === '"') {
      const end = c.indexOf('"', i + 1);
      if (end === -1) break;
      i = end;
    } else if (ch === "[") {
      const end = c.indexOf("]", i + 1);
      if (end === -1) break;
      // [h], [mm] and [ss] are elapsed time; other brackets are colours or locale.
      const inner = c.slice(i + 1, end);
      if (inner === "h" || inner === "hh" || inner === "m" || inner === "mm" || inner === "s" || inner === "ss") {
        time = true;
      }
      i = end;
    } else if (ch === "\\" || ch === "_" || ch === "*") {
      i++;
    } else if (ch === ";") {
      break;
    } else if (ch === "y" || ch === "d") {
      dayOrYear = true;
    } else if (ch === "m") {
      month = true;
    } else if (ch === "h" || ch === "s") {
      time = true;
    }
  }
  // "m" next to hours or seconds means minutes, not a month.
  return dayOrYear || (month && !time);
}

function readSheet(
  xml: Buffer,
  shared: string[],
  formats: Format[],
  is1904: boolean,
  sink: TextSink,
): void {
  let cells: string[] = [];
  let rowChars = 0;
  let rowHidden = false;
  let inRow = false;
  let cell: Cell | null = null;
  let inValue = false;
  let inInline = false;
  let inText = false;
  let phonetic = 0;

  for (const ev of readXml(xml)) {
    if (ev.type === "text") {
      if (cell !== null) {
        if (inValue) cell.value += ev.text;
        else if (inText) cell.inline += ev.text;
      }
    } else if (ev.type === "open") {
      switch (ev.name) {
        case "row": {
          const hidden = ev.attrs.get("hidden");
          inRow = true;
          cells = [];
          rowChars = 0;
          rowHidden = hidden !== undefined && onOff(hidden);
          break;
        }
        case "c":
          cell = { type: ev.attrs.get("t") ?? "n", column: columnOf(ev.attrs.get("r")) ?? cells.length, style: ev.attrs.get("s"), value: "", inline: "" };
          break;
        case "v":
          if (cell !== null) inValue = true;
          break;
        case "is":
          if (cell !== null) inInline = true;
          break;
        case "rPh":
          phonetic++;
          break;
        case "t":
          if (cell !== null && inInline && phonetic === 0) inText = true;
          break;
      }
    } else {
      switch (ev.name) {
        case "v":
          inValue = false;
          break;
        case "is":
          inInline = false;
          break;
        case "t":
          inText = false;
          break;
        case "rPh":
          phonetic--;
          break;
        case "c": {
          if (cell === null) break;
          const text = cellText(cell, shared, formats, is1904);
          const { column } = cell;
          cell = null;
          if (text === "") break;
          if (!inRow) {
            sink.line(text);
            break;
          }
          // One cell can point at a long shared string many times; stop before the row is built.
          const gap = Math.max(0, column - cells.length);
          rowChars += text.length + 3 + gap * 3;
          if (rowChars > MAX_TEXT) throw new ReadError(SENTENCES.tooMuchText);
          // Empty cells are not in the file. Put them back, so a value stays under its own heading.
          for (let i = 0; i < gap; i++) cells.push("");
          cells.push(text);
          break;
        }
        case "row":
          inRow = false;
          if (cells.length > 0) sink.line((rowHidden ? "[hidden] " : "") + cells.join(" | "));
          cells = [];
          break;
      }
    }
  }
}

function cellText(cell: Cell, shared: string[], formats: Format[], is1904: boolean): string {
  const value = cell.value.trim();
  switch (cell.type) {
    case "s": {
      const index = parseIndex(value);
      return index === null ? "" : oneLine(shared[index] ?? "");
    }
    case "inlineStr":
      return oneLine(cell.inline !== "" ? cell.inline : cell.value);
    case "b":
      return value === "1" ? "TRUE" : value === "0" ? "FALSE" : oneLine(value);
    case "e":
    case "str":
    case "d":
      return oneLine(cell.value);
  }
  if (value === "") return "";
  const style = cell.style === undefined ? null : parseIndex(cell.style);
  const format = style === null ? null : (formats[style] ?? null);
  if (format === "date") {
    const date = serialToDate(value, is1904);
    if (date !== null) return date;
  }
  const number = plainNumber(value);
  return (format !== null && format !== "date" && applyMask(number, format.mask)) || number;
}

/** "C7" is column 2. */
function columnOf(ref: string | undefined): number | null {
  const letters = /^([A-Z]{1,3})\d{1,7}$/.exec(ref ?? "")?.[1];
  if (!letters) return null;
  let n = 0;
  for (const ch of letters) n = n * 26 + ch.charCodeAt(0) - 64;
  return n <= 16_384 ? n - 1 : null;
}

function parseIndex(text: string): number | null {
  if (text === "" || text.length > 9 || !allDigits(text)) return null;
  return Number(text);
}

function allDigits(text: string): boolean {
  for (let k = 0; k < text.length; k++) {
    const c = text.charCodeAt(k);
    if (c < 48 || c > 57) return false;
  }
  return true;
}

function isDecimal(text: string): boolean {
  let dots = 0;
  let digits = 0;
  for (let k = 0; k < text.length; k++) {
    const c = text.charCodeAt(k);
    if (c === 46) dots++;
    else if (c >= 48 && c <= 57) digits++;
    else return false;
  }
  return dots <= 1 && digits > 0;
}

// Time of day is dropped on purpose: the contract asks for YYYY-MM-DD.
function serialToDate(text: string, is1904: boolean): string | null {
  if (!isDecimal(text)) return null;
  const day = Math.floor(Number(text));
  let ms: number;
  if (is1904) {
    if (day > 2957003) return null;
    ms = Date.UTC(1904, 0, 1) + day * 86_400_000;
  } else {
    if (day < 1 || day > 2958465) return null;
    // Excel counts a 29 February 1900 that never existed; day 60 is that day.
    if (day === 60) return "1900-02-29";
    ms = (day < 60 ? Date.UTC(1899, 11, 31) : Date.UTC(1899, 11, 30)) + day * 86_400_000;
  }
  const d = new Date(ms);
  const year = String(d.getUTCFullYear()).padStart(4, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const date = String(d.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${date}`;
}

// Excel saves big numbers as "1.2345678901234568E+17". Spell the digits out
// with string work only; a Number would round them.
function plainNumber(text: string): string {
  let e = text.indexOf("E");
  if (e === -1) e = text.indexOf("e");
  if (e < 1) return text;
  let exp = text.slice(e + 1);
  if (exp.startsWith("+")) exp = exp.slice(1);
  if (exp === "" || exp.length > 2 || !allDigits(exp)) return text;
  const shift = Number(exp);
  if (shift > 30) return text;
  let mantissa = text.slice(0, e);
  let sign = "";
  if (mantissa.startsWith("-") || mantissa.startsWith("+")) {
    sign = mantissa[0] === "-" ? "-" : "";
    mantissa = mantissa.slice(1);
  }
  const dot = mantissa.indexOf(".");
  const whole = dot === -1 ? mantissa : mantissa.slice(0, dot);
  const fraction = dot === -1 ? "" : mantissa.slice(dot + 1);
  if (whole === "" && fraction === "") return text;
  if (!allDigits(whole) || !allDigits(fraction)) return text;
  const digits = whole + fraction;
  const point = whole.length + shift;
  let out =
    point >= digits.length ? digits + "0".repeat(point - digits.length) : digits.slice(0, point) + "." + digits.slice(point);
  let k = 0;
  while (k < out.length - 1 && out[k] === "0" && out[k + 1] !== ".") k++;
  out = out.slice(k);
  if (out.startsWith(".")) out = "0" + out;
  return sign + out;
}
