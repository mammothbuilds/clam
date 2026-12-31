// Five ways a private number can hide that the main rules do not look for:
//   1. written out in words:   "nine eight seven, six five, four three two oh"
//   2. inside encoded text:    base64 or hex that decodes to something private
//   3. a phone with no area code: "555-0142"
//   4. a code jotted down:        "gate code 4821", "WiFi: CafeGuest / welcome-9"
//   5. a social security number in three boxes, as a form prints it: one part per line
//
// Every loop here moves forward through the text once, so a long or hostile
// text costs time in proportion to its length and no more.

import type { MaskCategory, MaskConfidence } from "./detector.js";
// ".ts" on purpose: the scan worker runs this file directly in Node.
import { scanNearWords } from "./near-words.ts";

export interface ExtraCatch {
  category: MaskCategory;
  confidence: MaskConfidence;
  rule: string;
  start: number;
  end: number;
}

// ─── 1. Numbers in words ────────────────────────────────────────────────────

const ONES = new Set("zero oh o nought one two three four five six seven eight nine".split(" "));
const TEENS = new Set(
  "ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "),
);
const TENS = new Set("twenty thirty forty fourty fifty sixty seventy eighty ninety".split(" "));
const REPEAT = new Map([["double", 2], ["triple", 3]]);
/** Said between digits, and worth nothing on their own. */
const JOINERS = new Set("dash hyphen minus dot point slash space then and".split(" "));

const TOKEN_RE = /[A-Za-z]+|\d+/g;
const GAP_ONLY_RE = /^[\s,.;:()/_‐-―−-]{0,4}$/;
/** Shorter runs are ordinary counting ("one two three"), not an id or a phone. */
const MIN_DIGITS = 7;
const MIN_WORDS = 3;

function categoryFor(digits: number): MaskCategory {
  if (digits === 9) return "SSN";
  if (digits >= 13 && digits <= 19) return "CARD";
  if (digits === 7 || digits === 10 || digits === 11) return "PHONE";
  return "BANK_ACCOUNT";
}

function scanNumberWords(text: string, out: ExtraCatch[]): void {
  let start = -1;
  let end = -1;
  let digits = 0;
  let words = 0;
  let afterTens = false;
  let times = 1;

  const flush = (): void => {
    if (start >= 0 && digits >= MIN_DIGITS && words >= MIN_WORDS) {
      out.push({ category: categoryFor(digits), confidence: "low", rule: "number.words", start, end });
    }
    start = -1;
    digits = 0;
    words = 0;
    afterTens = false;
    times = 1;
  };

  let lastEnd = 0;
  for (const m of text.matchAll(TOKEN_RE)) {
    const at = m.index;
    const word = m[0].toLowerCase();
    if (start >= 0 && !(at - lastEnd <= 4 && GAP_ONLY_RE.test(text.slice(lastEnd, at)))) flush();
    lastEnd = at + m[0].length;

    let worth = 0;
    if (ONES.has(word)) {
      // "eighty" then "seven" is 87: two digits, not three.
      worth = afterTens && !/^(zero|oh|o|nought)$/.test(word) ? 0 : 1;
      afterTens = false;
    } else if (TEENS.has(word) || TENS.has(word)) {
      worth = 2;
      afterTens = TENS.has(word);
    } else if (/^\d/.test(word) && word.length <= 4) {
      if (start < 0) start = at;
      digits += word.length;
      end = lastEnd;
      afterTens = false;
      continue;
    } else if (REPEAT.has(word)) {
      times = REPEAT.get(word)!;
      if (start < 0) start = at;
      continue;
    } else if (JOINERS.has(word)) {
      afterTens = false;
      continue; // stays inside a run, never starts or ends one
    } else {
      flush();
      continue;
    }
    if (start < 0) start = at;
    digits += worth * times;
    times = 1;
    words += 1;
    end = lastEnd;
  }
  flush();
}

// ─── 2. Encoded text ────────────────────────────────────────────────────────

/** Mail wraps base64 at 60 to 76 characters, so only long lines may continue. */
const BASE64_RE = /(?:[A-Za-z0-9+/_-]{60,}\r?\n)*[A-Za-z0-9+/_-]{8,}={0,2}/g;
const HEX_RE = /(?<![0-9A-Za-z])(?:[0-9A-Fa-f]{2}){7,}(?![0-9A-Za-z])/g;

/** Decoded bytes, or null when they are not plain readable text. */
function readable(bytes: Buffer): string | null {
  if (bytes.length < 6) return null;
  const decoded = bytes.toString("utf8");
  let odd = 0;
  for (let i = 0; i < decoded.length; i++) {
    const c = decoded.charCodeAt(i);
    if (c === 0xfffd || (c < 32 && c !== 9 && c !== 10 && c !== 13)) odd++;
  }
  return odd * 20 > decoded.length ? null : decoded;
}

function scanEncoded(
  text: string,
  out: ExtraCatch[],
  inside: (decoded: string) => MaskCategory | null,
): void {
  const tryRun = (rule: string, start: number, raw: string, encoding: "base64" | "hex"): void => {
    const decoded = readable(Buffer.from(raw, encoding));
    const category = decoded === null ? null : inside(decoded);
    if (category) out.push({ category, confidence: "high", rule, start, end: start + raw.length });
  };
  for (const m of text.matchAll(HEX_RE)) tryRun("encoded.hex", m.index, m[0], "hex");
  for (const m of text.matchAll(BASE64_RE)) tryRun("encoded.base64", m.index, m[0], "base64");
}

// ─── 3. Phones with no area code ────────────────────────────────────────────

const SHORT_PHONE_RE = /(?<![\w./‐-―−-])[2-9]\d{2}[‐-―−-]\d{4}(?![\w‐-―−-]|\.\d)/g;

// ─── 4. Codes people jot down ───────────────────────────────────────────────

const CODE_VALUE = String.raw`(?=[^\s,;]{0,63}\d)[A-Za-z0-9#*][^\s,;]{2,63}`;
/** "code" alone could be a discount or a zip code, so it needs to say what it opens. */
const JOTTED_RES = [
  new RegExp(
    String.raw`\b(?:reset|access|door|gate|alarm|entry|entrance|lock|lockbox|garage|safe|security|log-?in|sign-?in|verification|one[- ]time|backup|recovery|unlock|voicemail|zoom|meeting|wi-?fi)[ \t]{1,3}(?:pass|pin|code|key)(?:[ \t]{0,3}[:=#-]|[ \t]{1,3}(?:is|was))?[ \t]{1,3}(${CODE_VALUE})`,
    "gid",
  ),
  new RegExp(String.raw`\b(?:passcode|pass|pin|alarm|combination|otp)[ \t]{0,3}[:=][ \t]{0,3}(${CODE_VALUE})`, "gid"),
  new RegExp(String.raw`\b(?:employee|staff|badge)[ \t]{1,3}(?:id|number|no\.?)(?:[ \t]{0,3}[:=#]|[ \t]{1,3}is)?[ \t]{1,3}(${CODE_VALUE})`, "gid"),
  // Passports and identity cards in other languages, and prescriptions.
  new RegExp(String.raw`\b(?:pasaporte|passeport|reisepass|passaporte|ausweis|personalausweis|dni|nie|rx)(?:[ \t]{0,3}(?:n[ºo°]\.?|nr\.?|number|#))?[ \t]{0,3}[:#]?[ \t]{0,3}(${CODE_VALUE})`, "gid"),
  // A network name, a mark, and then the password.
  /\bwi-?fi[ \t]{0,3}:[ \t]{0,3}[^\n/|]{1,40}[/|][ \t]{0,3}(\S{4,63})/gid,
];

function scanJotted(text: string, out: ExtraCatch[]): void {
  for (const re of JOTTED_RES) {
    for (const m of text.matchAll(re)) {
      const [start, end] = m.indices![1]!;
      const value = text.slice(start, end).replace(/[.)\]"'!?]+$/, "");
      out.push({ category: "SECRET", confidence: "low", rule: "secret.jotted", start, end: start + value.length });
    }
  }
}

// ─── 5. A social security number in boxes ───────────────────────────────────

const BOXED_SSN_RE =
  /\b(?:ssn|social security)\b[^\d\n]{0,40}\n?[^\d\n]{0,10}(\d{3}[ \t]{0,10}\r?\n[ \t]{0,10}\d{2}[ \t]{0,10}\r?\n[ \t]{0,10}\d{4})(?!\d)/gid;

export function scanExtras(
  text: string,
  inside: (decoded: string) => MaskCategory | null,
): ExtraCatch[] {
  const out: ExtraCatch[] = [];
  scanNumberWords(text, out);
  scanEncoded(text, out, inside);
  scanJotted(text, out);
  scanNearWords(text, out);
  for (const m of text.matchAll(BOXED_SSN_RE)) {
    const [start, end] = m.indices![1]!;
    out.push({ category: "SSN", confidence: "high", rule: "ssn.boxed", start, end });
  }
  for (const m of text.matchAll(SHORT_PHONE_RE)) {
    out.push({
      category: "PHONE",
      confidence: "low",
      rule: "phone.short",
      start: m.index,
      end: m.index + m[0].length,
    });
  }
  return out;
}
