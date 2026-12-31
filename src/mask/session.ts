// ─── the mask session: one job's placeholder mapping ────────────
//
// Fail closed: every refusal answers a fixed reason code and no text, and no
// value is ever logged (stdout is the MCP protocol). serialize() emits plain
// JSON that contains EVERY REAL VALUE IN THE CLEAR — each entry's forms and
// canonical key — so it must never be logged, sent or stored unencrypted;
// stores it encrypted (lib/encryption.ts) with the turn and the
// card, and nothing else may persist it.
//
// Three behaviours other cards must know about (/ ):
//  * unmask fills a placeholder spelled with one layer of percent or numeric
//    entity escaping — including one that sits inside a URL argument — so
//    needs a rule for which arguments of a tool call may be filled.
//  * a model's own "{{first_name}}"-style token is placeholder-shaped and is
//    reported unknown by design: that is the hard stop on a tool call.
//  * known values are matched over a normalized view (case-, width- and
//    spacing-folded). On the wire (the default) every spelling of one value
//    shares ONE placeholder — the model must see one number as one number —
//    so "MARGARET WHITFIELD" unmasks to the FIRST form the session saw
//    ("Margaret Whitfield"). with { exact: true } (the
//    journal's at-rest copy, never shown to a model) each spelling gets its
//    own placeholder of the same entry, so fill restores the text exactly —
//    case, separators, invisibles and a JSON number's type included.

import { randomBytes, randomInt } from "node:crypto";
import { performance } from "node:perf_hooks";
import { MASK_MAX_SCAN_CHARS, isSecretKeyLabel, unicodeDigitValue, type MaskCategory, type MaskSpan } from "./detector.js";
import type { BudgetedDetectResult } from "./budgeted-detect.js";

export type ScanFn = (text: string) => Promise<BudgetedDetectResult>;
export type MaskFailureReason = "scan_failed" | "too_large" | "session_full" | "invalid_input" | "too_slow";
type FailureResult = { ok: false; reason: MaskFailureReason };
export type MaskResult = { ok: true; text: string } | FailureResult;
export type MaskJsonResult = { ok: true; value: unknown } | FailureResult;
export type UnknownPlaceholder = { category: string; length: number; index: number };
/**
 * exact: give each spelling of a known value its own placeholder (of the same
 * entry) so unmask restores the text exactly. For a copy that only the
 * session fills back (the journal at rest); the wire keeps the default, one
 * placeholder per value.
 */
export type MaskOptions = { exact?: boolean };
export interface MaskSession {
  readonly size: number;
  /** 16 random bytes, hex — bind envelope to this session (expectedId). */
  readonly id: string;
  mask(text: string, scan: ScanFn, opts?: MaskOptions): Promise<MaskResult>;
  maskJson(value: unknown, scan: ScanFn, opts?: MaskOptions): Promise<MaskJsonResult>;
  unmask(text: string): { text: string; unknown: UnknownPlaceholder[] };
  /** Unknown offsets are local to each string/key, in traversal order. Invalid JSON throws a fixed error. */
  unmaskJson(value: unknown): { value: unknown; unknown: UnknownPlaceholder[] };
  findUnknownPlaceholders(text: string): UnknownPlaceholder[];
  /**
   * Plain JSON for the owning flow only. This is not encrypted storage or an
   * integrity envelope. THE SERIALIZED FORM CONTAINS EVERY REAL VALUE IN THE
   * CLEAR — each entry's forms and its canonical key — so it must never be
   * logged, sent or stored unencrypted. stores it encrypted (with
   * the turn and the card, checking `id` against its own binding); nothing
   * else may persist it.
   */
  serialize(): string;
}

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const MAX_ENTRIES = 5_000;
const MAX_VALUE = 2_000;
const MAX_INTERVALS = 100_000;
const MAX_ATTACHED_POINTS = 32;
// Ceiling on the total characters of ALL stored forms AND canonical keys,
// counted at the greater of original and normalized length. This bounds both
// stored strings and the match automaton (normalization can expand characters
// or remove zero-widths). One Map node per stored character means 10,000,000 could
// build millions of nodes (hundreds of MB); 500,000 counted characters bounds
// the automaton while holding dozens of max-length values or thousands of
// short ones.
const MAX_FORM_CHARS = 500_000;
// Includes worst-case JSON escaping of forms and canonical keys, plus entry metadata.
const MAX_SERIALIZED = 8_000_000;
const MAX_FILL_CHARS = 4 * MASK_MAX_SCAN_CHARS;
// The clock is read at least every this many characters of any scan loop, and
// between segments/leaves, so the work budget fails closed without itself
// becoming measurable work.
const TICK_CHARS = 4_096;
// Substituted for every protected (placeholder-shaped) token in the normalized
// match view. No normalized form can contain it — see ZERO_WIDTH — so no known
// value can ever match across, into, or out of a protected token.
const BARRIER = "\u0001";
// Retain the design's removed controls/non-characters, including BARRIER,
// alongside every Unicode default-ignorable and format code point.
// U+2800 BRAILLE PATTERN BLANK and U+FFFC OBJECT REPLACEMENT
// CHARACTER render blank or as a box; inside a value they are dropped like
// the zero-widths (the detector's working copy drops them too).
const ZERO_WIDTH = new Set([0x00, 0x01, 0x00ad, 0x200b, 0x200c, 0x200d, 0x2060, 0xfeff, 0xffff, 0x2800, 0xfffc]);
const DEFAULT_IGNORABLE = /[\p{Default_Ignorable_Code_Point}\p{Cf}]/u;
// A pure-ASCII text (NUL excepted) takes the linear fast path: NFKC is the
// identity on it, so the view is just fold-case + collapse whitespace.
const MARK = /\p{M}/u;
const WHITESPACE = /^\s+$/u;
const CATEGORIES = new Set<MaskCategory>([
  "SSN", "GOV_ID", "CARD", "BANK_ROUTING", "BANK_ACCOUNT", "DOB", "SECRET",
  "MEDICAL_ID", "HEALTH", "POLICY_ID", "PERSON_NAME", "EMAIL", "PHONE",
  "ADDRESS", "IP_ADDRESS", "URL", "CUSTOM",
]);
// Ids whose canonical key ignores separators: also matched separator-free.
const SEPARATOR_BLIND = new Set<MaskCategory>(["SSN", "CARD", "BANK_ROUTING", "PHONE"]);
// Ids whose detector span may carry its label ("Account number 123..."): the
// trailing digit run is remembered on its own too, so the value is found later
// without that label.
const DIGIT_RUN_CATEGORIES = new Set<MaskCategory>(["SSN", "BANK_ACCOUNT", "BANK_ROUTING", "CARD", "PHONE"]);
// The fewest digits an id needs before it is matched without its exact spelling.
const MIN_ID_DIGITS = 4;
// a learned digits-only value (separators allowed) with
// fewer than MIN_ID_DIGITS digits is masked where it was found but is never
// indexed as a KNOWN value: a one-digit "1" CARD remainder used to be matched,
// and masked, in every later "1" of the turn.
// The separators an id's canonical key ignores (added "_",
// ",", the Unicode dashes U+2010..U+2015 — en dash included — and U+2212
// minus); whitespace includes every Unicode space.
const ID_SEPARATOR_CHARS = "\\s.\\/\\-()_,\\u2010-\\u2015\\u2212";
const ID_SEPARATOR_RE = new RegExp(`[${ID_SEPARATOR_CHARS}]`, "g");
const ID_SEPARATOR_ONE = new RegExp(`^[${ID_SEPARATOR_CHARS}]$`);
// In a JSON document, a camelCase/snake_case key is scanned under two labels;
// the second (legacy) copy carries at most this much of the value — every
// label rule reads at most ~4,350 characters past its label — so a large
// value is not scanned twice (the doubled document used to
// halve the 1,000,000-character limit).
const LEGACY_VALUE_PREFIX = 8_192;
function isAsciiDigit(char: string | undefined): boolean { return char !== undefined && char >= "0" && char <= "9"; }
function digitCount(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i++) if (isAsciiDigit(text[i])) count++;
  return count;
}
/**
 * The trailing digit run of an id span, /\d[\d<separators>]*\d$/ with at
 * least MIN_ID_DIGITS digits, found by one linear backward scan (no backtracking).
 */
function trailingDigitRun(value: string): string | undefined {
  let start = value.length;
  if (!isAsciiDigit(value[start - 1])) return undefined;
  while (start > 0 && (isAsciiDigit(value[start - 1]) || ID_SEPARATOR_ONE.test(value[start - 1]))) start--;
  while (start < value.length && !isAsciiDigit(value[start])) start++;
  const run = value.slice(start);
  return digitCount(run) >= MIN_ID_DIGITS ? run : undefined;
}
/**
 * Width- and digit-folded spelling for canonical keys: NFKC (fullwidth "＠",
 * letters and digits), every Unicode decimal digit as its ASCII digit, and
 * the invisible characters the match view drops removed. Case is kept.
 */
function foldChars(value: string): string {
  const nfkc = value.normalize("NFKC");
  let out = "";
  for (const char of nfkc) {
    const point = char.codePointAt(0)!;
    if (point < 128 && point > 1) { out += char; continue; }
    if (ZERO_WIDTH.has(point) || DEFAULT_IGNORABLE.test(char)) continue;
    const digit = unicodeDigitValue(point);
    out += digit === null ? char : String(digit);
  }
  return out;
}
/** A JSON number's exact spelling: what fill turns back into a number. */
function isNumberSpelling(text: string): boolean {
  const value = Number(text);
  return text.length > 0 && Number.isFinite(value) && String(value) === text;
}
/**
 * One spelling of an entry that has its own placeholder: forms[form], as a
 * JSON number when `numeric`. Spelling (0, entry.numeric) is the entry's
 * primary tag; every other spelling (exact mode only) is drawn lazily.
 */
type AltTag = [form: number, numeric: 0 | 1, tag: string];
type Entry = {
  category: MaskCategory; tag: string; canonical: string; forms: string[]; literal: boolean;
  /** forms[0] was first learned from a JSON number (fill restores a number). */
  numeric: boolean;
  alt: AltTag[];
};
type Owned = { entry: Entry; form: number; numeric: boolean };
/** A detector span (or a whole secret leaf) inside one segment, in segment offsets. */
type LocalSpan = { start: number; end: number; category: MaskCategory; confidence?: "high" | "low" };
type Token = { start: number; end: number; category: string; tag: string };
type Replacement = { start: number; end: number; text: string; numeric?: boolean };

class Refusal extends Error {
  constructor(readonly reason: MaskFailureReason) { super(reason); }
}

/**
 * Per-category canonical key (design §4): which differences between two
 * spellings still mean "the same value, one placeholder". Separator-blind
 * only where separators are formatting (SSN/card/routing/phone digits);
 * whitespace-blind for the id-shaped categories; spacing- and case-blind for
 * names and addresses; EXACT everywhere else — two different e-mail, URL, IP,
 * date, secret, health or literal strings are two different values and must
 * never share a placeholder.
 */
// the id, e-mail, date and IP keys are width- and
// digit-folded first (foldChars), so a fullwidth or Arabic-Indic spelling,
// an en dash, a U+2212 minus, an underscore or an invisible inside the value
// no longer creates a second entry — and a second placeholder — for one value.
function canonicalFor(category: MaskCategory, value: string): string {
  switch (category) {
    case "SSN": case "CARD": case "BANK_ROUTING": case "PHONE":
      return foldChars(value).replace(ID_SEPARATOR_RE, "").toUpperCase();
    case "BANK_ACCOUNT": case "GOV_ID": case "MEDICAL_ID": case "POLICY_ID":
      return foldChars(value).replace(/\s+/g, "").toUpperCase();
    case "PERSON_NAME": case "ADDRESS":
      return normalizeMatchText(value);
    case "EMAIL": case "DOB": case "IP_ADDRESS":
      return foldChars(value);
    default:
      return value;
  }
}
function key(category: MaskCategory, value: string, literal: boolean): string {
  return JSON.stringify([category, literal, value]);
}
function foldedForms(entry: Entry): string[] {
  switch (entry.category) {
    case "PERSON_NAME": case "ADDRESS": return [entry.canonical, ...entry.forms];
    case "SSN": case "CARD": case "BANK_ROUTING": case "PHONE":
    case "BANK_ACCOUNT": case "GOV_ID": case "MEDICAL_ID": case "POLICY_ID":
      return [entry.canonical];
    default: return [];
  }
}
function placeholder(entry: Entry): string { return `{{${entry.category}_${entry.tag}}}`; }
function placeholderWithTag(entry: Entry, tag: string): string { return `{{${entry.category}_${tag}}}`; }
/** Is this form matched as a KNOWN value elsewhere? Not a digits-only value with under MIN_ID_DIGITS digits. */
function indexable(entry: Entry, form: string): boolean {
  if (entry.literal) return true;
  const folded = normalizeMatchText(form);
  if (/^[0-9\s.\/\-()_,‐-―−]*$/.test(folded)) return digitCount(folded) >= MIN_ID_DIGITS;
  return true;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/**
 * the spellings of a known date of birth, separator-free
 * (matched against the view with id separators removed): year-first, US
 * month-first, day-first only where it cannot be read as another date (day
 * over 12, or day = month), with and without zero padding, two-digit-year
 * forms, and month names (full, three letters, "sept") with and without
 * ordinals in both orders. Empty when the stored date cannot be parsed.
 * A two-number date such as "01/02/1990" is read month-first (the US form).
 */
function dobSpellings(canonical: string): string[] {
  const text = canonical.toLowerCase();
  let year: number | undefined;
  let month: number | undefined;
  let day: number | undefined;
  const nums = text.match(/\d+/g) ?? [];
  const named = MONTHS.findIndex((name) => text.includes(name.slice(0, 3)));
  if (named >= 0 && nums.length === 2) {
    const yearIndex = nums.findIndex((n) => n.length === 4);
    if (yearIndex < 0) return [];
    year = Number(nums[yearIndex]);
    day = Number(nums[1 - yearIndex]);
    month = named + 1;
  } else if (nums.length === 3) {
    if (nums[0]!.length === 4) [year, month, day] = nums.map(Number);
    else if (nums[2]!.length === 4 || nums[2]!.length === 2) {
      const [a, b, y] = nums.map(Number);
      year = nums[2]!.length === 2 ? (y! > 30 ? 1900 + y! : 2000 + y!) : y;
      if (a! <= 12) { month = a; day = b; } else { month = b; day = a; }
    }
  } else if (nums.length === 1 && nums[0]!.length === 8) {
    const n = nums[0]!;
    if (Number(n.slice(0, 4)) > 1800) { year = Number(n.slice(0, 4)); month = Number(n.slice(4, 6)); day = Number(n.slice(6, 8)); }
    else { month = Number(n.slice(0, 2)); day = Number(n.slice(2, 4)); year = Number(n.slice(4, 8)); }
  }
  if (year === undefined || month === undefined || day === undefined
    || year < 1800 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return [];
  const y4 = String(year);
  const y2 = y4.slice(2);
  const ms = [String(month), String(month).padStart(2, "0")];
  const ds = [String(day), String(day).padStart(2, "0")];
  const out = new Set<string>();
  for (const m of ms) for (const d of ds) {
    out.add(y4 + m + d);
    out.add(m + d + y4);
    if (day > 12 || day === month) out.add(d + m + y4);
  }
  out.add(ms[1] + ds[1] + y2);
  if (day > 12 || day === month) out.add(ds[1] + ms[1] + y2);
  const name = MONTHS[month - 1]!;
  const names = [name, name.slice(0, 3), ...(month === 9 ? ["sept"] : [])];
  const ordinal = day % 10 === 1 && day !== 11 ? "st" : day % 10 === 2 && day !== 12 ? "nd" : day % 10 === 3 && day !== 13 ? "rd" : "th";
  for (const n of names) for (const d of ds) for (const o of ["", ordinal]) {
    out.add(n + d + o + y4);
    out.add(d + o + n + y4);
  }
  out.add(y4 + names[1] + ds[1]);
  return [...out];
}
function category(value: unknown): value is MaskCategory {
  return typeof value === "string" && CATEGORIES.has(value as MaskCategory);
}

/** Decode one escape layer for token recognition, retaining ORIGINAL UTF-16 offsets. */
function tokenView(text: string): { text: string; starts?: Int32Array; ends?: Int32Array } {
  const escapes = /%[0-9a-f]{2}|&#(?:[0-9]{1,7}|x[0-9a-f]{1,6});/gi;
  if (!escapes.test(text)) return { text };
  escapes.lastIndex = 0;
  const starts = new Int32Array(text.length);
  const ends = new Int32Array(text.length);
  const chunks: string[] = [];
  let offset = 0;
  let cursor = 0;
  const raw = (end: number): void => {
    chunks.push(text.slice(cursor, end));
    while (cursor < end) { starts[offset] = cursor; ends[offset++] = ++cursor; }
  };
  for (const match of text.matchAll(escapes)) {
    raw(match.index);
    const encoded = match[0];
    const code = encoded[0] === "%" ? parseInt(encoded.slice(1), 16)
      : encoded[2].toLowerCase() === "x" ? parseInt(encoded.slice(3, -1), 16)
        : parseInt(encoded.slice(2, -1), 10);
    if (code > 127) { raw(cursor + encoded.length); continue; }
    chunks.push(String.fromCharCode(code));
    starts[offset] = cursor;
    cursor += encoded.length;
    ends[offset++] = cursor;
  }
  raw(text.length);
  return { text: chunks.join(""), starts, ends };
}

/**
 * Flat, disjoint body class: an unsuccessful opener cannot scan past another opener.
 *
 * A run is a token ONLY when it is placeholder-shaped (section 4): the decoded
 * body, after trimming the brackets and surrounding whitespace, parses as
 * `<name>_<tag>` with BOTH halves non-empty. Every other bracketed run —
 * "[1]", embedded JSON text, "[Draft]", "{x}" — is ordinary text: never
 * shielded in mask(), never reported unknown, and never a protected zone that
 * a detected span may not touch. The plain, single-brace, square-bracket,
 * spaced and %- / &#-escaped spellings of a shaped body all still count.
 */
function tokens(text: string): Token[] {
  const view = tokenView(text);
  const out: Token[] = [];
  const pattern = /\{\{?[^{}\[\]]*\}\}?|\[[^{}\[\]]*\]/g;
  const letter = (code: number): boolean => code >= 65 && code <= 90 || code >= 97 && code <= 122;
  const alnum = (code: number): boolean => letter(code) || code >= 48 && code <= 57;
  for (const match of view.text.matchAll(pattern)) {
    // Parse backwards from the alphanumeric tag: its preceding underscore is
    // the only possible delimiter. No backtracking regex, trim, or case fold
    // ever receives an unbounded body (fill must still report giant tokens).
    const body = match[0];
    let left = 0;
    let right = body.length;
    while (body[left] === "{" || body[left] === "[") left++;
    while (body[right - 1] === "}" || body[right - 1] === "]") right--;
    while (left < right && WHITESPACE.test(body[left])) left++;
    while (left < right && WHITESPACE.test(body[right - 1])) right--;
    const tagEnd = right;
    while (right > left && alnum(body.charCodeAt(right - 1))) right--;
    const tagStart = right;
    if (tagStart === tagEnd) continue;
    while (right > left && WHITESPACE.test(body[right - 1])) right--;
    if (body[--right] !== "_") continue;
    while (right > left && WHITESPACE.test(body[right - 1])) right--;
    if (right <= left || !letter(body.charCodeAt(left))) continue;
    let valid = true;
    for (let i = left; i < right; i++) {
      if (!alnum(body.charCodeAt(i)) && body[i] !== "_") { valid = false; break; }
    }
    if (!valid) continue;
    const categoryChunks: string[] = [];
    for (let i = left; i < right; i += MAX_VALUE) categoryChunks.push(body.slice(i, Math.min(i + MAX_VALUE, right)).toUpperCase());
    const start = match.index;
    const end = start + match[0].length;
    out.push({
      start: view.starts ? view.starts[start] : start,
      end: view.ends ? view.ends[end - 1] : end,
      category: categoryChunks.join(""),
      tag: body.slice(tagStart, tagEnd),
    });
  }
  return out;
}

/**
 * The legacy-label copy of a JSON value: at most LEGACY_VALUE_PREFIX
 * characters, cut at the last whitespace in its final 1,024 characters when
 * there is one, and never inside a placeholder (a shielded value's tokens
 * hold no whitespace; without whitespace the cut moves before an unclosed
 * "{{").
 */
function legacyPrefix(text: string): string {
  if (text.length <= LEGACY_VALUE_PREFIX) return text;
  let cut = LEGACY_VALUE_PREFIX;
  for (let i = LEGACY_VALUE_PREFIX; i > LEGACY_VALUE_PREFIX - 1_024; i--) {
    if (/\s/.test(text[i - 1]!)) { cut = i; break; }
  }
  const open = text.lastIndexOf("{{", cut);
  if (open >= 0) {
    const close = text.indexOf("}}", open);
    if (close < 0 || close + 2 > cut) cut = open;
  }
  return text.slice(0, cut);
}

/**
 * The parts of a secret-keyed JSON leaf to mask as SECRET: every stretch
 * between protected tokens, whitespace trimmed at its edges, in pieces of at
 * most MAX_VALUE characters (a long private key stays maskable).
 */
function secretPieces(leaf: string): LocalSpan[] {
  const out: LocalSpan[] = [];
  const add = (from: number, to: number): void => {
    while (from < to && /\s/.test(leaf[from]!)) from++;
    while (to > from && /\s/.test(leaf[to - 1]!)) to--;
    for (let start = from; start < to; start += MAX_VALUE) {
      out.push({ start, end: Math.min(start + MAX_VALUE, to), category: "SECRET", confidence: "high" });
    }
  };
  let cursor = 0;
  for (const token of tokens(leaf)) {
    add(cursor, token.start);
    cursor = token.end;
  }
  add(cursor, leaf.length);
  return out;
}

function replace(text: string, replacements: Replacement[], ceiling = Infinity): string {
  let length = text.length;
  for (const r of replacements) length += r.text.length - (r.end - r.start);
  if (length > ceiling) throw new Refusal("too_large");
  const chunks: string[] = [];
  let end = text.length;
  // Spans have already been checked and ordered. Build backwards without quadratic copying.
  for (let i = replacements.length - 1; i >= 0; i--) {
    const r = replacements[i];
    chunks.push(text.slice(r.end, end), r.text);
    end = r.start;
  }
  chunks.push(text.slice(0, end));
  return chunks.reverse().join("");
}

/** The normalized view one segment is matched in (design §6). */
type MatchView = { text: string; starts: Int32Array; ends: Int32Array; dropped?: Int32Array };

/**
 * Build the normalized copy of `text` that known values are matched over:
 * NFKC per code-point group (base + combining marks, so precomposed and
 * decomposed accents agree), default-ignorable characters dropped, every whitespace
 * run collapsed to one space, edges trimmed, case folded. Each normalized
 * character remembers the ORIGINAL range it came from, so a match reports
 * original offsets that cover collapsed whitespace and removed zero-widths.
 *
 * Every range in `tokenRanges` (a protected token in `text`) becomes BARRIER:
 * a character no normalized form can contain, so no known value can match
 * across, into, or out of a protected token.
 */
function buildMatchView(text: string, tokenRanges: { start: number; end: number }[], tick: () => void = () => {}): MatchView {
  // NFKC expands a code point by at most 18 UTF-16 units; allow another
  // factor of two for case folding. Allocate each buffer ONCE, never beyond
  // the scan cap, including for compatibility characters such as U+FDFA.
  let capacity = text.length;
  for (let i = 0; i < text.length; i++) {
    if ((i & (TICK_CHARS - 1)) === 0) tick();
    if (text.charCodeAt(i) > 127) { capacity = Math.min(MASK_MAX_SCAN_CHARS, text.length * 36); break; }
  }
  const chars = new Uint16Array(capacity);
  const starts = new Int32Array(capacity);
  const ends = new Int32Array(capacity);
  let length = 0;
  let rangeIndex = 0;
  let nextTick = 0;
  let droppedOffsets: Int32Array | undefined;
  let droppedCount = 0;
  const recordDrop = (offset: number): void => {
    droppedOffsets ??= new Int32Array(text.length);
    droppedOffsets[droppedCount++] = offset;
  };
  let runStart = -1;
  const flushRun = (end: number): void => {
    if (runStart >= 0) {
      if (length > 0) push(" ", runStart, end);
      runStart = -1;
    }
  };
  const push = (unit: string, start: number, end: number): void => {
    if (length + unit.length > MASK_MAX_SCAN_CHARS) throw new Refusal("too_large");
    while (rangeIndex < tokenRanges.length && tokenRanges[rangeIndex].end <= start) rangeIndex++;
    const range = tokenRanges[rangeIndex];
    const protectedUnit = range !== undefined && start < range.end && end > range.start;
    for (let i = 0; i < unit.length; i++) {
      chars[length] = protectedUnit && unit[i] !== " " ? BARRIER.charCodeAt(0) : unit.charCodeAt(i);
      starts[length] = start;
      ends[length++] = end;
    }
  };
  for (let i = 0; i < text.length;) {
    if (i >= nextTick) { tick(); nextTick = i + TICK_CHARS; }
    const point = text.codePointAt(i)!;
    let end = i + (point > 0xffff ? 2 : 1);
    // Ordinary ASCII needs no native normalization or case conversion. Check
    // the next point so a base followed by Unicode marks still forms a group.
    if (point > 1 && point < 128 && (end === text.length || text.charCodeAt(end) < 128)) {
      const c = text[i];
      if (c === " " || (c >= "\t" && c <= "\r")) {
        if (runStart < 0) runStart = i;
        i = end;
        continue;
      }
      flushRun(i);
      push(point >= 65 && point <= 90 ? String.fromCharCode(point + 32) : c, i, end);
    } else {
      const first = String.fromCodePoint(point);
      const dropped = ZERO_WIDTH.has(point) || DEFAULT_IGNORABLE.test(first);
      if (dropped) recordDrop(i);
      let group = dropped ? "" : first;
      let groupStart = dropped ? -1 : i;
      let groupEnd = end;
      let attached = !dropped && MARK.test(first) ? 1 : 0;
      while (end < text.length) {
        if (end >= nextTick) { tick(); nextTick = end + TICK_CHARS; }
        const mark = text.codePointAt(end)!;
        const char = String.fromCodePoint(mark);
        if (!ZERO_WIDTH.has(mark) && !DEFAULT_IGNORABLE.test(char)) {
          if (!MARK.test(char)) break;
          if (++attached > MAX_ATTACHED_POINTS) throw new Refusal("invalid_input");
          group += char;
          if (groupStart < 0) groupStart = end;
          groupEnd = end + (mark > 0xffff ? 2 : 1);
        } else recordDrop(end);
        end += mark > 0xffff ? 2 : 1;
      }
      // Only retained points enter the bounded group: a million dropped
      // points must never reach a slice/spread/normalize native call together.
      // At most one base + 32 retained marks reach normalization.
      if (group) {
        const unit = group.normalize("NFKC");
        if (unit) {
          if (WHITESPACE.test(unit)) { if (runStart < 0) runStart = i; }
          else { flushRun(i); push(unit.toLowerCase(), groupStart, groupEnd); }
        }
      }
    }
    i = end;
  }
  // A pending whitespace run is trailing whitespace and is trimmed.
  const chunks: string[] = [];
  for (let i = 0; i < length; i += TICK_CHARS) {
    tick();
    chunks.push(String.fromCharCode(...chars.subarray(i, Math.min(i + TICK_CHARS, length))));
  }
  return { text: chunks.join(""), starts: starts.subarray(0, length), ends: ends.subarray(0, length),
    dropped: droppedOffsets?.subarray(0, droppedCount) };
}

/** The separators an SSN/card/routing/phone canonical key is blind to (canonicalFor). */
function isIdSeparatorUnit(char: string): boolean {
  return char === " " || char === "." || char === "/" || char === "-" || char === "(" || char === ")"
    || char === "_" || char === "," || char === "−" || (char >= "‐" && char <= "―");
}

/**
 * Remove the view units `remove` selects (spaces by default), once, retaining
 * the normalized view's original offsets and drops. `index` maps each kept
 * unit back to its position in `view`, so a caller can inspect its neighbours.
 */
function compactMatchView(view: MatchView, tick: () => void,
  remove: (char: string) => boolean = char => char === " "): MatchView & { index: Int32Array } {
  const chars = new Uint16Array(view.text.length);
  const starts = new Int32Array(view.text.length);
  const ends = new Int32Array(view.text.length);
  const index = new Int32Array(view.text.length);
  let length = 0;
  for (let i = 0; i < view.text.length; i++) {
    if ((i & (TICK_CHARS - 1)) === 0) tick();
    if (remove(view.text[i])) continue;
    chars[length] = view.text.charCodeAt(i);
    starts[length] = view.starts[i];
    index[length] = i;
    ends[length++] = view.ends[i];
  }
  const chunks: string[] = [];
  for (let i = 0; i < length; i += TICK_CHARS) {
    tick();
    chunks.push(String.fromCharCode(...chars.subarray(i, Math.min(i + TICK_CHARS, length))));
  }
  return { text: chunks.join(""), starts: starts.subarray(0, length), ends: ends.subarray(0, length), dropped: view.dropped,
    index: index.subarray(0, length) };
}

/** Exact UTF-16 spelling with only the match view's dropped code points removed. */
function strippedRawView(text: string, tokenRanges: Token[], dropped: Int32Array, tick: () => void): MatchView {
  const chars = new Uint16Array(text.length);
  const starts = new Int32Array(text.length);
  const ends = new Int32Array(text.length);
  let length = 0;
  let dropIndex = 0;
  let rangeIndex = 0;
  let nextTick = 0;
  for (let i = 0; i < text.length;) {
    if (i >= nextTick) { tick(); nextTick = i + TICK_CHARS; }
    // Reuse the exact ZERO_WIDTH / DEFAULT_IGNORABLE decisions already made
    // by buildMatchView. Astral drops consume both original UTF-16 units.
    if (dropIndex < dropped.length && dropped[dropIndex] === i) {
      i += text.codePointAt(i)! > 0xffff ? 2 : 1;
      dropIndex++;
      continue;
    }
    while (rangeIndex < tokenRanges.length && tokenRanges[rangeIndex].end <= i) rangeIndex++;
    const range = tokenRanges[rangeIndex];
    chars[length] = range && range.start <= i ? BARRIER.charCodeAt(0) : text.charCodeAt(i);
    starts[length] = i;
    ends[length++] = ++i;
  }
  const chunks: string[] = [];
  for (let i = 0; i < length; i += TICK_CHARS) {
    tick();
    chunks.push(String.fromCharCode(...chars.subarray(i, Math.min(i + TICK_CHARS, length))));
  }
  return { text: chunks.join(""), starts: starts.subarray(0, length), ends: ends.subarray(0, length), dropped };
}

/** The normalized spelling of one stored form: exactly what the automaton inserts. */
function normalizeMatchText(form: string): string {
  return buildMatchView(form, []).text;
}
function formCost(form: string, normalized = normalizeMatchText(form)): number {
  return Math.max(form.length, normalized.length);
}

type TrieNode = { edges: Map<string, number>; fail: number; best?: { length: number; entry: Entry; seq: number; verbatim: boolean } };
/** Reversed Aho-Corasick over pre-normalized forms: one longest output per position. */
function automaton(forms: IndexedForm[], tick: () => void): TrieNode[] {
  const nodes: TrieNode[] = [{ edges: new Map(), fail: 0 }];
  let work = 0;
  for (const { form, entry, seq, verbatim = false } of forms) {
    if (!form) continue;
    let state = 0;
    for (let i = form.length - 1; i >= 0; i--) {
      if ((work++ & (TICK_CHARS - 1)) === 0) tick();
      const char = form[i];
      let next = nodes[state].edges.get(char);
      if (next === undefined) {
        next = nodes.length;
        nodes[state].edges.set(char, next);
        nodes.push({ edges: new Map(), fail: 0 });
      }
      state = next;
    }
    // Prefer the spelling fill restores, then the earliest entry, even if an
    // older entry acquired an alternate form after a newer entry was indexed.
    const prior = nodes[state].best;
    if (!prior || Number(verbatim) > Number(prior.verbatim)
      || (verbatim === prior.verbatim && seq < prior.seq)) {
      nodes[state].best = { length: form.length, entry, seq, verbatim };
    }
  }
  const queue = [...nodes[0].edges.values()];
  for (let i = 0; i < queue.length; i++) {
    const state = queue[i];
    for (const [char, child] of nodes[state].edges) {
      if ((work++ & (TICK_CHARS - 1)) === 0) tick();
      let fail = nodes[state].fail;
      while (fail && !nodes[fail].edges.has(char)) {
        fail = nodes[fail].fail;
        if ((work++ & (TICK_CHARS - 1)) === 0) tick();
      }
      nodes[child].fail = nodes[fail].edges.get(char) ?? 0;
      const inherited = nodes[nodes[child].fail].best;
      if (inherited && (!nodes[child].best || inherited.length > nodes[child].best!.length)) {
        nodes[child].best = inherited;
      }
      queue.push(child);
    }
  }
  return nodes;
}

type IndexedForm = { form: string; entry: Entry; seq: number; verbatim?: boolean };
type Level = { autom: TrieNode[]; count: number; forms: IndexedForm[] };
function buildLevel(forms: IndexedForm[], tick: () => void): Level {
  return { autom: automaton(forms, tick), count: forms.length, forms };
}
/**
 * The incremental match index (design §5b) — a logarithmic-method set of
 * immutable Aho-Corasick levels instead of the old "rebuild the whole trie
 * when >64 forms are pending, else one whole-text indexOf per pending form".
 *
 * Adding forms creates a new small level; whenever an older level is at most
 * twice the size of its newer neighbour the two are merged by rebuilding from
 * the union (older forms first, preserving insertion order). The invariant
 * level counts double towards the front, so there are at most ~log2(N)+1 of
 * them, and each form participates in O(log N) amortized rebuilds. A carry
 * can rebuild the whole index; its work is metered too. Matching walks every level and keeps, per start
 * position, the LONGEST match (ties: the entry inserted first).
 */
function mergeLevels(levels: Level[], tick: () => void): Level[] {
  let out = levels;
  while (out.length > 1 && out[1].count <= 2 * out[0].count) {
    out = [buildLevel(out[1].forms.concat(out[0].forms), tick), ...out.slice(2)];
  }
  return out;
}

/** Validate and copy before invoking user callbacks; reject getters and lossy JSON constructs. */
function jsonCopy(value: unknown, tick: () => void = () => {}): unknown {
  let count = 0;
  const ancestors = new Set<object>();
  const visit = (item: unknown, depth: number): unknown => {
    tick();
    if (++count > 100_000 || depth > 64) throw new Refusal("invalid_input");
    if (item === null || typeof item === "string" || typeof item === "boolean") return item;
    if (typeof item === "number" && Number.isFinite(item)) return item;
    if (typeof item !== "object" || item === null || ancestors.has(item)) throw new Refusal("invalid_input");
    const array = Array.isArray(item);
    const proto: unknown = Object.getPrototypeOf(item);
    if (array ? proto !== Array.prototype : proto !== Object.prototype && proto !== null) throw new Refusal("invalid_input");
    const keys = Reflect.ownKeys(item);
    if (array && (item.length > 100_000 || keys.length !== item.length + 1)) throw new Refusal("invalid_input");
    ancestors.add(item);
    const copy: Record<string, unknown> | unknown[] = array ? [] : Object.create(null) as Record<string, unknown>;
    for (const k of keys) {
      if (array && k === "length") continue;
      const descriptor = Object.getOwnPropertyDescriptor(item, k);
      if (typeof k !== "string" || !descriptor || !descriptor.enumerable || !("value" in descriptor)
        || (array && !/^(0|[1-9][0-9]*)$/.test(k))) throw new Refusal("invalid_input");
      Object.defineProperty(copy, k, { value: visit(descriptor.value, depth + 1), enumerable: true, writable: true, configurable: true });
    }
    ancestors.delete(item);
    return copy;
  };
  return visit(value, 0);
}

function exactKeys(value: unknown, names: string[]): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    && Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name));
}

export function createMaskSession(opts?: {
  random?: (maxExclusive: number) => number;
  restore?: string;
  /** When given, a restored session whose id differs throws mask_session_invalid (binding). */
  expectedId?: string;
  /** Wall-clock ceiling on the session's OWN synchronous work per mask()/maskJson() call. */
  workBudgetMs?: number;
  now?: () => number;
  /** Test seam: keep ONE whole-rebuild automaton instead of incremental levels, for the differential test. */
  singleIndex?: boolean;
}): MaskSession {
  const random = opts?.random ?? randomInt;
  const budgetMs = opts?.workBudgetMs ?? 500;
  const clock = opts?.now ?? ((): number => performance.now());
  const entries: Entry[] = [];
  const byKey = new Map<string, Entry>();
  // Every tag the session has drawn: an entry's primary tag and, in exact
  // mode, the tags of its other spellings (see AltTag).
  const byTag = new Map<string, Owned>();
  let formChars = 0;
  // ── the incremental match index (§5b) ──
  let levels: Level[] = [];
  let masterForms: IndexedForm[] = [];
  let rawLevels: Level[] = [];
  let rawMasterForms: IndexedForm[] = [];
  // Compact aliases are eligible only across a dropped character: an
  // invisible may replace a word's space, while plain concatenation retains
  // its existing meaning. Keep this index separate from ordinary matches.
  let compactLevels: Level[] = [];
  // Separator-blind ids (SSN, card, routing, phone): their lower-cased
  // canonical key, matched against the view with its separators removed, so
  // "987­65-4320" or fullwidth hyphens still find a known "987-65-4320".
  let separatorLevels: Level[] = [];
  const entrySeq = new WeakMap<Entry, number>();
  let seqCounter = 0;
  const addForms = (list: IndexedForm[], raw = false): void => {
    if (list.length === 0) return;
    if (raw) {
      if (opts?.singleIndex === true) {
        rawMasterForms = rawMasterForms.concat(list);
        rawLevels = [buildLevel(rawMasterForms, tick)];
      } else rawLevels = mergeLevels([buildLevel(list, tick), ...rawLevels], tick);
      return;
    }
    if (opts?.singleIndex === true) {
      masterForms = masterForms.concat(list);
      levels = [buildLevel(masterForms, tick)];
      return;
    }
    levels = mergeLevels([buildLevel(list, tick), ...levels], tick);
  };
  const remember = (entry: Entry): void => {
    const needles: IndexedForm[] = [];
    const seen = new Set<string>();
    const seq = seqCounter++;
    entrySeq.set(entry, seq);
    let charged = 0;
    for (const form of [entry.canonical, ...entry.forms]) {
      const needle = normalizeMatchText(form);
      charged += formCost(form, needle);
      // Enforce while reading a restored entry, before constructing its trie.
      if (formChars + charged > MAX_FORM_CHARS) throw new Refusal("session_full");
    }
    // Separator-free needles: an id's bare canonical key; a date of birth's
    // other spellings. Charged like stored forms.
    const separatorNeedles: string[] = [];
    if (SEPARATOR_BLIND.has(entry.category)) {
      // The same normalization as the view (NFKC, case fold, drops), minus separators.
      let bare = "";
      for (const char of normalizeMatchText(entry.canonical)) if (!isIdSeparatorUnit(char)) bare += char;
      if (digitCount(bare) >= MIN_ID_DIGITS) separatorNeedles.push(bare);
    } else if (entry.category === "DOB") {
      for (const spelling of dobSpellings(entry.canonical)) if (digitCount(spelling) >= MIN_ID_DIGITS) separatorNeedles.push(spelling);
    }
    for (const needle of separatorNeedles) charged += needle.length;
    if (formChars + charged > MAX_FORM_CHARS) throw new Refusal("session_full");
    for (const form of foldedForms(entry)) {
      if (!indexable(entry, form)) continue;
      const needle = normalizeMatchText(form);
      if (!needle || seen.has(needle)) continue;
      seen.add(needle);
      needles.push({ form: needle, entry, seq });
    }
    const owned: [string, Owned][] = [[entry.tag, { entry, form: 0, numeric: entry.numeric }],
      ...entry.alt.map(([form, numeric, tag]): [string, Owned] => [tag, { entry, form, numeric: numeric === 1 }])];
    entries.push(entry);
    byKey.set(key(entry.category, entry.canonical, entry.literal), entry);
    for (const [tag, record] of owned) byTag.set(tag, record);
    formChars += charged;
    journal?.push(() => {
      entries.pop();
      byKey.delete(key(entry.category, entry.canonical, entry.literal));
      for (const [tag] of owned) byTag.delete(tag);
      formChars -= charged;
    });
    addForms(needles);
    if ((entry.category === "PERSON_NAME" || entry.category === "ADDRESS") && entry.canonical.includes(" ")
      && indexable(entry, entry.canonical)) {
      compactLevels = mergeLevels([buildLevel([{ form: entry.canonical.replace(/ /g, ""), entry, seq }], tick), ...compactLevels], tick);
    }
    if (separatorNeedles.length) {
      separatorLevels = mergeLevels([buildLevel(separatorNeedles.map((form) => ({ form, entry, seq })), tick), ...separatorLevels], tick);
    }
    addForms(entry.forms.flatMap((form, index) => indexable(entry, form) ? [{ form, entry, seq, verbatim: index === 0 }] : []), true);
  };
  // ── the work budget (§5c) and the mutation journal (§7) ──
  // `clock` meters only the session's OWN synchronous work: lap() before an
  // await and resume() after, so time spent awaiting the scan never counts.
  let journal: (() => void)[] | null = null;
  let levelsSnapshot: Level[] = levels;
  let masterSnapshot: IndexedForm[] = masterForms;
  let rawLevelsSnapshot: Level[] = rawLevels;
  let rawMasterSnapshot: IndexedForm[] = rawMasterForms;
  let compactSnapshot: Level[] = compactLevels;
  let separatorSnapshot: Level[] = separatorLevels;
  let seqSnapshot = 0;
  let elapsed = 0;
  let intervalCount = 0;
  let windowStart: number | null = null;
  const lap = (): void => { if (windowStart !== null) { elapsed += clock() - windowStart; windowStart = null; } };
  const resume = (): void => { windowStart = clock(); };
  const tick = (): void => {
    if (windowStart !== null && clock() - windowStart + elapsed > budgetMs) throw new Refusal("too_slow");
  };
  const begin = (): void => {
    journal = [];
    levelsSnapshot = levels;
    masterSnapshot = masterForms;
    rawLevelsSnapshot = rawLevels;
    rawMasterSnapshot = rawMasterForms;
    compactSnapshot = compactLevels;
    separatorSnapshot = separatorLevels;
    seqSnapshot = seqCounter;
    elapsed = 0;
    intervalCount = 0;
    windowStart = clock();
  };
  const commit = (): void => { tick(); journal = null; windowStart = null; };
  const rollback = (): void => {
    if (journal) for (let i = journal.length - 1; i >= 0; i--) journal[i]();
    journal = null;
    levels = levelsSnapshot;
    masterForms = masterSnapshot;
    rawLevels = rawLevelsSnapshot;
    rawMasterForms = rawMasterSnapshot;
    compactLevels = compactSnapshot;
    separatorLevels = separatorSnapshot;
    seqCounter = seqSnapshot;
    windowStart = null;
  };
  // The session id: 16 random bytes, hex, created once and kept across restore.
  let sessionId: string;
  if (opts?.restore !== undefined) {
    try {
      if (typeof opts.restore !== "string" || opts.restore.length > MAX_SERIALIZED) throw 0;
      const data: unknown = JSON.parse(opts.restore);
      // serialize() emits canonical JSON. Reject duplicate keys and alternate/lossy spellings.
      if (JSON.stringify(data) !== opts.restore) throw 0;
      // Version 3 adds per-entry `numeric` and `alt`;
      // a version 2 mapping restores with neither (every fill as before).
      if (!exactKeys(data, ["version", "id", "entries"]) || (data.version !== 2 && data.version !== 3)
        || !Array.isArray(data.entries) || data.entries.length > MAX_ENTRIES) throw 0;
      const v3 = data.version === 3;
      if (typeof data.id !== "string" || !/^[0-9a-f]{32}$/.test(data.id)) throw 0;
      if (opts.expectedId !== undefined && opts.expectedId !== data.id) throw 0;
      sessionId = data.id;
      const validTag = (tag: unknown): tag is string =>
        typeof tag === "string" && /^[abcdefghjkmnpqrstuvwxyz23456789]{5}$/.test(tag) && !byTag.has(tag);
      for (const candidate of data.entries) {
        if (!exactKeys(candidate, v3 ? ["category", "tag", "canonical", "forms", "literal", "numeric", "alt"]
          : ["category", "tag", "canonical", "forms", "literal"]) || !category(candidate.category)
          || !validTag(candidate.tag) || typeof candidate.canonical !== "string" || typeof candidate.literal !== "boolean"
          || (candidate.literal && candidate.category !== "CUSTOM") || !Array.isArray(candidate.forms)
          || candidate.forms.length === 0 || candidate.forms.length > MAX_FORM_CHARS) throw 0;
        const entry = (v3 ? candidate : { ...candidate, numeric: false, alt: [] }) as Entry;
        if (entry.canonical.length > MAX_FORM_CHARS || new Set(entry.forms).size !== entry.forms.length
          || byKey.has(key(entry.category, entry.canonical, entry.literal))) throw 0;
        for (const form of entry.forms) {
          if (typeof form !== "string" || form.length === 0 || form.length > MAX_VALUE
            || (entry.literal ? form !== entry.canonical : canonicalFor(entry.category, form) !== entry.canonical)) throw 0;
        }
        if (entry.literal && (entry.forms.length !== 1 || tokens(entry.forms[0]).length !== 1
          || tokens(entry.forms[0])[0].end !== entry.forms[0].length || tokens(entry.forms[0])[0].start !== 0)) throw 0;
        if (typeof entry.numeric !== "boolean" || (entry.numeric && (entry.literal || !isNumberSpelling(entry.forms[0])))
          || !Array.isArray(entry.alt) || entry.alt.length > entry.forms.length * 2) throw 0;
        const spellings = new Set<string>([`0:${entry.numeric ? 1 : 0}`]);
        const altTags = new Set<string>();
        for (const alt of entry.alt) {
          if (!Array.isArray(alt) || alt.length !== 3 || !Number.isInteger(alt[0]) || alt[0] < 0 || alt[0] >= entry.forms.length
            || (alt[1] !== 0 && alt[1] !== 1) || !validTag(alt[2]) || alt[2] === entry.tag || altTags.has(alt[2])
            || spellings.has(`${alt[0]}:${alt[1]}`) || (alt[1] === 1 && !isNumberSpelling(entry.forms[alt[0]]))) throw 0;
          spellings.add(`${alt[0]}:${alt[1]}`);
          altTags.add(alt[2]);
        }
        remember(entry);
        if (formChars > MAX_FORM_CHARS) throw 0;
      }
    } catch { throw new Error("mask_session_invalid"); }
  } else {
    sessionId = randomBytes(16).toString("hex");
  }

  /** A fresh 5-character tag no entry or spelling uses. */
  const drawTag = (): string => {
    for (let attempt = 0; attempt < 100; attempt++) {
      let candidate = "";
      try {
        for (let i = 0; i < 5; i++) {
          const draw = random(ALPHABET.length);
          if (!Number.isInteger(draw) || draw < 0 || draw >= ALPHABET.length) throw 0;
          candidate += ALPHABET[draw];
        }
      } catch { throw new Refusal("session_full"); }
      if (!byTag.has(candidate)) return candidate;
    }
    throw new Refusal("session_full");
  };
  /** Add one more spelling to an existing entry (charged, journaled, indexed). Returns its form index. */
  const addSpelling = (existing: Entry, value: string): number => {
    const found = existing.forms.indexOf(value);
    if (found >= 0) return found;
    if (existing.forms.length >= MAX_FORM_CHARS) throw new Refusal("session_full");
    const needle = normalizeMatchText(value);
    const charged = formCost(value, needle);
    if (formChars + charged > MAX_FORM_CHARS) throw new Refusal("session_full");
    existing.forms.push(value);
    formChars += charged;
    journal?.push(() => { existing.forms.pop(); formChars -= charged; });
    const seq = entrySeq.get(existing)!;
    if (indexable(existing, value)) {
      addForms([{ form: value, entry: existing, seq }], true);
      if (existing.category === "PERSON_NAME" || existing.category === "ADDRESS") addForms([{ form: needle, entry: existing, seq }]);
    }
    return existing.forms.length - 1;
  };
  /**
   * The entry for a value (one per canonical key), created on first sight.
   * `numeric`: the value is a whole JSON number leaf; a NEW entry then
   * remembers that its first form fills back as a number.
   */
  const intern = (value: string, cat: MaskCategory, literal = false, numeric = false): Entry => {
    if (!value || value.length > MAX_VALUE) throw new Refusal("invalid_input");
    // Pasted tokens are opaque literal values: case/spacing must survive exactly (section 4).
    const normalized = literal ? value : canonicalFor(cat, value);
    const existing = byKey.get(key(cat, normalized, literal));
    if (existing) {
      addSpelling(existing, value);
      return existing;
    }
    // The new entry will store the form AND its canonical key; both are charged now
    // so remember() can never push formChars past the ceiling unchecked.
    if (entries.length >= MAX_ENTRIES
      || formChars + formCost(value) + formCost(normalized) > MAX_FORM_CHARS) {
      throw new Refusal("session_full");
    }
    const entry: Entry = { category: cat, tag: drawTag(), canonical: normalized, forms: [value], literal,
      numeric: numeric && !literal && isNumberSpelling(value), alt: [] };
    remember(entry);
    return entry;
  };
  /**
   * The placeholder for one spelling (exact mode): the primary tag when it is
   * forms[0] in the entry's own type, else that spelling's own tag, drawn on
   * first use and kept in the mapping so fill restores exactly this spelling.
   */
  const spellingPlaceholder = (entry: Entry, form: number, numeric: boolean): string => {
    if (form === 0 && numeric === entry.numeric) return placeholder(entry);
    const flag: 0 | 1 = numeric ? 1 : 0;
    const prior = entry.alt.find(([f, n]) => f === form && n === flag);
    if (prior) return placeholderWithTag(entry, prior[2]);
    const tag = drawTag();
    entry.alt.push([form, flag, tag]);
    byTag.set(tag, { entry, form, numeric });
    journal?.push(() => { entry.alt.pop(); byTag.delete(tag); });
    return placeholderWithTag(entry, tag);
  };
  /** The placeholder for the exact text `value` of a range masked as `entry` (or as `cat` when not its spelling). */
  const exactPlaceholder = (entry: Entry, value: string): string => {
    let target = entry;
    let form = entry.forms.indexOf(value);
    if (form < 0 && !entry.literal && canonicalFor(entry.category, value) === entry.canonical) form = addSpelling(entry, value);
    if (form < 0) {
      target = intern(value, entry.category);
      form = target.forms.indexOf(value);
    }
    return spellingPlaceholder(target, form, false);
  };
  const owner = (token: Token): Owned | undefined => {
    // Tags are drawn lower-case only. A near-miss whose tag was written in any
    // case (a model upper-cased it) still fills when its lower-cased spelling
    // is this session's tag; the category comparison is already case-insensitive.
    if (token.tag.length !== 5) return undefined;
    const record = byTag.get(token.tag.toLowerCase());
    return record?.entry.category === token.category ? record : undefined;
  };
  const unknown = (token: Token): UnknownPlaceholder => ({ category: token.category, index: token.start, length: token.end - token.start });

  /** Walk every automaton level over the view, keeping per start the longest match (ties: earliest inserted). */
  const knownMatches = (text: string, family: Level[], tokenRanges: Token[] = [], view?: MatchView,
    requiresDrop = false, rawPriority = view === undefined,
    accept?: (first: number, last: number) => boolean): { start: number; end: number; entry: Entry; priority: number; complete: boolean }[] => {
    const out: { start: number; end: number; entry: Entry; priority: number; complete: boolean }[] = [];
    const length = text.length;
    const bestLen = new Int32Array(length);
    const bestSeq = new Int32Array(length);
    const bestVerbatim = new Uint8Array(length);
    const sameUnit = (a: number, b: number): boolean => view !== undefined
      && a >= 0 && b < length && view.starts[a] === view.starts[b] && view.ends[a] === view.ends[b];
    const spansDrop = (start: number, end: number): boolean => {
      const dropped = view?.dropped;
      if (!dropped?.length) return false;
      let low = 0;
      let high = dropped.length;
      while (low < high) {
        const middle = (low + high) >>> 1;
        if (dropped[middle] < start) low = middle + 1;
        else high = middle;
      }
      return low < dropped.length && dropped[low] < end;
    };
    for (const level of family) {
      const autom = level.autom;
      let state = 0;
      let tokenIndex = tokenRanges.length - 1;
      for (let i = length - 1; i >= 0; i--) {
        while (tokenIndex >= 0 && tokenRanges[tokenIndex].start > i) tokenIndex--;
        if (tokenIndex >= 0 && i < tokenRanges[tokenIndex].end) { state = 0; continue; }
        const char = text[i];
        if (view && char === BARRIER) { state = 0; continue; }
        while (state && !autom[state].edges.has(char)) state = autom[state].fail;
        state = autom[state].edges.get(char) ?? 0;
        const best = autom[state].best;
        if (best && (!requiresDrop || spansDrop(view!.starts[i], view!.ends[i + best.length - 1]))
          && (accept === undefined || accept(i, i + best.length - 1))
          && (best.length > bestLen[i] || (best.length === bestLen[i]
          && (Number(best.verbatim) > bestVerbatim[i]
            || (Number(best.verbatim) === bestVerbatim[i] && best.seq < bestSeq[i]))))) {
          // Count first hits while walking, before allocating match objects.
          // Other levels can improve this position without adding an interval.
          if (bestLen[i] === 0 && ++intervalCount > MAX_INTERVALS) throw new Refusal("too_large");
          bestLen[i] = best.length;
          bestSeq[i] = best.seq;
          bestVerbatim[i] = Number(best.verbatim);
        }
        if ((i & (TICK_CHARS - 1)) === 0) tick();
      }
    }
    for (let i = 0; i < length; i++) {
      if ((i & (TICK_CHARS - 1)) === 0) tick();
      if (bestLen[i] > 0) {
        const last = i + bestLen[i] - 1;
        // A compatibility character or base-plus-marks group can expand into
        // several view characters. A cut inside it covers MORE original text
        // than the known value: retain the interval, but intern it as a union.
        out.push({ start: view ? view.starts[i] : i,
          end: view ? view.ends[last] : last + 1, entry: entries[bestSeq[i]],
          priority: rawPriority ? 1 + bestVerbatim[i] : 0, complete: !sameUnit(i - 1, i) && !sameUnit(last, last + 1) });
      }
    }
    return out;
  };

  // One segment's merge of detector spans and known matches (design §3 f–h):
  // union every overlapping group, then either reuse the exact known entry or
  // intern the union's text under the earliest contributor's category.
  // `probe`: only report whether anything would be masked and the first
  // group's category, creating nothing (a JSON number leaf is then masked
  // whole by maskJson).
  const applySegment = (value: string, spans: LocalSpan[], ceiling = MASK_MAX_SCAN_CHARS,
    exact = false, probe = false): { text: string; changed: boolean; firstCategory?: MaskCategory } => {
    const tokenRanges = tokens(value);
    // Validate normalization bounds even when the session has no folded forms.
    const view = buildMatchView(value, tokenRanges, tick);
    let candidates = rawLevels.length ? knownMatches(value, rawLevels, tokenRanges) : [];
    if (rawLevels.length && view.dropped?.length) {
      const stripped = strippedRawView(value, tokenRanges, view.dropped, tick);
      candidates = candidates.concat(knownMatches(stripped.text, rawLevels, [], stripped, true, true));
    }
    if (levels.length) {
      candidates = candidates.concat(knownMatches(view.text, levels, [], view));
    }
    if (compactLevels.length && view.dropped?.length) {
      const compact = compactMatchView(view, tick);
      candidates = candidates.concat(knownMatches(compact.text, compactLevels, [], compact, true));
    }
    if (separatorLevels.length) {
      // No dropped character is needed: separators are formatting for these
      // ids. In THIS pass only, a digit right next to the match in the view
      // means the known id is only part of a longer number: rejected. The
      // exact passes keep matching inside longer runs ("+15550100188" holds a
      // known phone, "012345678901" a known account): over-masking, accepted.
      const bare = compactMatchView(view, tick, isIdSeparatorUnit);
      const accept = (first: number, last: number): boolean =>
        !isAsciiDigit(view.text[bare.index[first] - 1]) && !isAsciiDigit(view.text[bare.index[last] + 1]);
      candidates = candidates.concat(knownMatches(bare.text, separatorLevels, [], bare, false, false, accept));
    }
    // At an equal range raw beats folded, then the verbatim first form wins,
    // then entry insertion order breaks the remaining tie.
    const byStart = new Map<number, typeof candidates[number]>();
    for (const match of candidates) {
      const prior = byStart.get(match.start);
      if (!prior || match.end > prior.end || (match.end === prior.end
        && (match.priority > prior.priority || (match.priority === prior.priority
          && entrySeq.get(match.entry)! < entrySeq.get(prior.entry)!)))) byStart.set(match.start, match);
    }
    const known = [...byStart.values()];
    type Interval = { start: number; end: number; category: MaskCategory; entry?: Entry; low?: boolean };
    const intervals: Interval[] = [
      ...spans.map(span => ({ start: span.start, end: span.end, category: span.category, low: span.confidence === "low" })),
      ...known.map(match => ({ start: match.start, end: match.end, category: match.entry.category,
        entry: match.complete ? match.entry : undefined })),
    ];
    // Earliest start first; on an exact tie the detector span's category wins.
    intervals.sort((a, b) => a.start - b.start || a.end - b.end || (a.entry ? 1 : 0) - (b.entry ? 1 : 0));
    const replacements: Replacement[] = [];
    let outputLength = value.length;
    let firstCategory: MaskCategory | undefined;
    let i = 0;
    while (i < intervals.length) {
      const start = intervals[i].start;
      let end = intervals[i].end;
      let j = i + 1;
      while (j < intervals.length && intervals[j].start < end) {
        if (intervals[j].end > end) end = intervals[j].end;
        j++;
        if ((j & (TICK_CHARS - 1)) === 0) tick();
      }
      let coveringKnown: Entry | undefined;
      let detectedCategory: MaskCategory | undefined;
      let touchesSecret = false;
      for (let k = i; k < j; k++) {
        const interval = intervals[k];
        // a LOW-confidence detection (a bare 9- or 10-digit
        // run) of exactly a known value's text never overrides that value's
        // category: "routing 012345672" then a bare "012345672" (read as
        // ssn.bare) is one number with one placeholder.
        if (!interval.entry && !interval.low && interval.start === start && interval.end === end) detectedCategory ??= interval.category;
        if (interval.entry && interval.start === start && interval.end === end) coveringKnown ??= interval.entry;
        if (!interval.entry && interval.category === "SECRET") touchesSecret = true;
        if ((k & (TICK_CHARS - 1)) === 0) tick();
      }
      const reuse = coveringKnown !== undefined && (detectedCategory === undefined || detectedCategory === coveringKnown.category);
      // A union that touches a detected secret is a secret (:
      // a whole secret-keyed JSON leaf must stay SECRET, whatever else matched
      // inside it, so the SECRET placeholder guards still see it).
      const unionCategory = touchesSecret ? "SECRET" : intervals[i].category;
      firstCategory ??= reuse ? coveringKnown!.category : unionCategory;
      if (probe) { replacements.push({ start, end, text: "" }); i = j; continue; }
      if (reuse) {
        replacements.push({ start, end, text: exact ? exactPlaceholder(coveringKnown!, value.slice(start, end)) : placeholder(coveringKnown!) });
      } else {
        const entry = intern(value.slice(start, end), unionCategory);
        replacements.push({ start, end, text: exact ? exactPlaceholder(entry, value.slice(start, end)) : placeholder(entry) });
      }
      outputLength += replacements[replacements.length - 1].text.length - (end - start);
      tick();
      i = j;
    }
    if (probe) return { text: value, changed: replacements.length > 0, firstCategory };
    if (outputLength > ceiling) throw new Refusal("too_large");
    return { text: replace(value, replacements, ceiling), changed: replacements.length > 0, firstCategory };
  };

  /** Placeholder-shaped tokens become opaque literal CUSTOM entries before anything is scanned. */
  const shield = (text: string): string => {
    const list = tokens(text);
    if (list.length === 0) return text;
    tick();
    return replace(text, list.map(token => ({ start: token.start, end: token.end,
      text: placeholder(intern(text.slice(token.start, token.end), "CUSTOM", true)) })), MASK_MAX_SCAN_CHARS);
  };

  // Long labels are context for scanning, never verbatim output keys. Keep
  // their original spelling opaque in bounded CUSTOM pieces so even a key
  // longer than MAX_VALUE can be filled back exactly in one pass.
  const maskLongKey = (text: string, ceiling: number): string => {
    const chunks: string[] = [];
    let length = 0;
    for (let i = 0; i < text.length; i += MAX_VALUE) {
      const token = placeholder(intern(text.slice(i, i + MAX_VALUE), "CUSTOM"));
      length += token.length;
      if (length > ceiling) throw new Refusal("too_large");
      chunks.push(token);
      tick();
    }
    return chunks.join("");
  };

  const validate = (result: unknown, doc: string): MaskSpan[] => {
    const returnedSpans = (result as BudgetedDetectResult | undefined)?.ok === true
      ? (result as { spans?: unknown }).spans : undefined;
    if (!Array.isArray(returnedSpans)) throw new Refusal("scan_failed");
    if (returnedSpans.length > MAX_INTERVALS) throw new Refusal("too_large");
    intervalCount = returnedSpans.length;
    const spans: MaskSpan[] = [];
    for (const candidate of returnedSpans) {
      if (typeof candidate !== "object" || candidate === null) throw new Refusal("scan_failed");
      // Snapshot before validation: an injected callback must not change offsets via getters.
      const span = { ...candidate } as Partial<MaskSpan>;
      if (!Number.isInteger(span.start) || !Number.isInteger(span.end)
        || span.start! < 0 || span.start! >= span.end! || span.end! > doc.length || !category(span.category)
        || (span.confidence !== "high" && span.confidence !== "low") || typeof span.rule !== "string") throw new Refusal("scan_failed");
      spans.push(span as MaskSpan);
    }
    spans.sort((a, b) => a.start - b.start);
    const protectedTokens = tokens(doc);
    let previousEnd = 0;
    let tokenIndex = 0;
    for (const span of spans) {
      while (tokenIndex < protectedTokens.length && protectedTokens[tokenIndex].end <= span.start) tokenIndex++;
      if (span.start < previousEnd || (tokenIndex < protectedTokens.length && protectedTokens[tokenIndex].start < span.end)) throw new Refusal("scan_failed");
      previousEnd = span.end;
      tick();
    }
    return spans;
  };

  const legacyLabel = (name: string): string => {
    const label = name.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
    // A single space preserves label gaps; punctuation here destroys them.
    // A keyword only in the omitted middle remains a documented limitation.
    return label.length > 200 ? `${label.slice(0, 80)} ${label.slice(-115)}` : label;
  };
  const sanitizeLabel = (name: string): string => legacyLabel(name.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/[_.\-]+/g, " "));
  // Every detector span value is learned through here. An id span may carry
  // its label ("Account number 12345678901"); its trailing digit run is
  // remembered too, in the same category, so a later label-free mention of
  // the same number is still a known value.
  // `numeric`: the value is a whole JSON number leaf (a NEW entry then fills
  // back as a number).
  const learnValue = (value: string, cat: MaskCategory, numeric = false): void => {
    intern(value, cat, false, numeric);
    if (!DIGIT_RUN_CATEGORIES.has(cat)) return;
    const run = trailingDigitRun(value);
    if (run !== undefined && run !== value) intern(run, cat);
  };
  // `numberRanges`: "start:end" of every JSON number leaf's value in the document.
  const learnSpans = (doc: string, spans: MaskSpan[], numberRanges?: Set<string>): void => {
    for (const span of spans) {
      const value = doc.slice(span.start, span.end);
      // a low-confidence detection of a value the session
      // already knows under any category is that value (applySegment reuses
      // its placeholder); learning it again made a second entry for one number.
      if (alreadyKnownLowId(span, value)) { tick(); continue; }
      learnValue(value, span.category, numberRanges?.has(`${span.start}:${span.end}`) === true);
      tick();
    }
  };
  // Only a LOW-confidence id span (a bare digit run) is checked, with one
  // folding pass and a fixed handful of lookups: the id keys (separator-blind
  // and whitespace-blind), the folded and the exact spelling.
  const ID_KEY_CATEGORIES: readonly MaskCategory[] = ["SSN", "CARD", "BANK_ROUTING", "PHONE"];
  const ACCOUNT_KEY_CATEGORIES: readonly MaskCategory[] = ["BANK_ACCOUNT", "GOV_ID", "MEDICAL_ID", "POLICY_ID"];
  const alreadyKnownLowId = (span: { confidence?: string; category: MaskCategory }, value: string): boolean => {
    if (span.confidence !== "low" || !DIGIT_RUN_CATEGORIES.has(span.category) || !value || value.length > MAX_VALUE) return false;
    const folded = foldChars(value);
    const idKey = folded.replace(ID_SEPARATOR_RE, "").toUpperCase();
    const accountKey = folded.replace(/\s+/g, "").toUpperCase();
    return ID_KEY_CATEGORIES.some((cat) => byKey.has(key(cat, idKey, false)))
      || ACCOUNT_KEY_CATEGORIES.some((cat) => byKey.has(key(cat, accountKey, false)))
      || (["EMAIL", "DOB", "IP_ADDRESS"] as const).some((cat) => byKey.has(key(cat, folded, false)))
      || (["CUSTOM", "SECRET", "URL", "HEALTH"] as const).some((cat) => byKey.has(key(cat, value, false)));
  };
  const learnProjections = (doc: string, spans: MaskSpan[], marks: { valueStart: number; segEnd: number }[],
    numberRanges?: Set<string>): LocalSpan[][] => {
    let spanIndex = 0;
    return marks.map(({ valueStart, segEnd }) => {
      const local: LocalSpan[] = [];
      while (spanIndex < spans.length && spans[spanIndex].end <= valueStart) spanIndex++;
      for (let index = spanIndex; index < spans.length && spans[index].start < segEnd; index++) {
        if (valueStart === segEnd) break;
        const span = spans[index];
        const start = Math.max(span.start, valueStart);
        const end = Math.min(span.end, segEnd);
        // Unclipped spans were already interned by learnSpans.
        if ((start !== span.start || end !== span.end) && !alreadyKnownLowId(span, doc.slice(start, end))) {
          learnValue(doc.slice(start, end), span.category, numberRanges?.has(`${start}:${end}`) === true);
        }
        local.push({ start: start - valueStart, end: end - valueStart, category: span.category, confidence: span.confidence });
        tick();
      }
      tick();
      return local;
    });
  };

  // Plan without concatenating: both fill paths must refuse expansion before
  // allocating any filled strings. JSON also preflights the cumulative total.
  const planFill = (text: string): { replacements: Replacement[]; unknown: UnknownPlaceholder[]; length: number } => {
    if (typeof text !== "string" || text.length > MASK_MAX_SCAN_CHARS) throw new Error("mask_session_invalid_input");
    const missing: UnknownPlaceholder[] = [];
    const replacements: Replacement[] = [];
    let length = text.length;
    for (const token of tokens(text)) {
      const record = owner(token);
      if (record) {
        const form = record.entry.forms[record.form];
        replacements.push({ start: token.start, end: token.end, text: form, numeric: record.numeric });
        length += form.length - (token.end - token.start);
      } else missing.push(unknown(token));
    }
    if (length > MAX_FILL_CHARS) throw new Error("mask_session_invalid_input");
    return { replacements, unknown: missing, length };
  };

  const session: MaskSession = {
    get size() { return entries.length; },
    get id() { return sessionId; },
    async mask(text, scan, maskOpts) {
      const exact = maskOpts?.exact === true;
      if (journal !== null) return { ok: false, reason: "invalid_input" };
      if (typeof text !== "string") return { ok: false, reason: "invalid_input" };
      if (text.length > MASK_MAX_SCAN_CHARS) return { ok: false, reason: "too_large" };
      try {
        begin();
        tick();
        // Order (§3): shield, THEN scan the shielded text, then merge detector
        // spans with known matches. Scanning after a swap destroyed the
        // detector's context ("Margaret Whitfield Jones" with "Margaret
        // Whitfield" known leaked "Jones"); scanning the shielded original
        // keeps every label rule and name run intact.
        const doc = shield(text);
        if (doc.length > MASK_MAX_SCAN_CHARS) throw new Refusal("too_large");
        lap();
        const result = await scan(doc);
        resume();
        const spans = validate(result, doc);
        learnSpans(doc, spans);
        // In one string each projection is the full, already learned span.
        const masked = applySegment(doc, spans, MASK_MAX_SCAN_CHARS, exact);
        if (masked.text.length > MASK_MAX_SCAN_CHARS) throw new Refusal("too_large");
        commit();
        return { ok: true, text: masked.text };
      } catch (error) {
        rollback();
        return { ok: false, reason: error instanceof Refusal ? error.reason : "scan_failed" };
      }
    },
    async maskJson(value, scan, maskOpts) {
      const exact = maskOpts?.exact === true;
      if (journal !== null) return { ok: false, reason: "invalid_input" };
      try {
        begin();
        const copy = jsonCopy(value, tick);
        // One document, one scan (§2): a KEY segment per property (the key text
        // alone, so a sensitive key is itself masked), then a VALUE segment
        // "<label>: <value>" whose label is the nearest enclosing property
        // name — that is what makes the detector's label rules fire inside
        // JSON. Segments are joined with "\n"; none of a value's spans can
        // leak into another leaf.
        type Slot = { kind: "key" | "string" | "number"; text?: string; number?: number; label: string; legacy: string };
        const slots: Slot[] = [];
        const collect = (item: unknown, label: string, legacy: string): void => {
          if (typeof item === "string") { slots.push({ kind: "string", text: item, label, legacy }); tick(); return; }
          if (typeof item === "number") { slots.push({ kind: "number", number: item, label, legacy }); tick(); return; }
          if (item === null || typeof item !== "object") return;
          if (Array.isArray(item)) { for (const child of item) collect(child, label, legacy); return; }
          for (const k of Object.keys(item)) {
            slots.push({ kind: "key", text: k, label, legacy });
            collect((item as Record<string, unknown>)[k], sanitizeLabel(k), legacyLabel(k));
          }
        };
        collect(copy, "", "");
        const chunks: string[] = [];
        const marks: { valueStart: number; segEnd: number }[] = [];
        const slotMarks: number[][] = [];
        // End offsets of legacy copies cut short (LEGACY_VALUE_PREFIX): a span
        // reaching one may be a value cut in half, so it is not learned.
        const cutEnds = new Set<number>();
        // "start:end" of each JSON number leaf's value: a value learned exactly
        // there fills back as a number.
        const numberRanges = new Set<string>();
        let docLength = 0;
        for (let s = 0; s < slots.length; s++) {
          const slot = slots[s];
          const raw = slot.kind === "number" ? String(slot.number) : slot.text!;
          if (raw.length > MASK_MAX_SCAN_CHARS) throw new Refusal("too_large");
          const shielded = shield(raw);
          const labels = slot.kind !== "key" && slot.legacy && slot.legacy !== slot.label
            ? [slot.label, slot.legacy] : [slot.label];
          const indices: number[] = [];
          for (let l = 0; l < labels.length; l++) {
            const label = labels[l];
            const prefix = slot.kind === "key" || !label ? "" : `${shield(label)}: `;
            // the second (legacy) label carries only a
            // bounded prefix of the value, so a large value is scanned once.
            const body = l === 0 ? shielded : legacyPrefix(shielded);
            const segment = prefix + body;
            if (chunks.length > 0) { chunks.push("\n"); docLength += 1; }
            indices.push(marks.length);
            marks.push({ valueStart: docLength + prefix.length, segEnd: docLength + segment.length });
            if (body.length < shielded.length) cutEnds.add(docLength + segment.length);
            if (slot.kind === "number") numberRanges.add(`${docLength + prefix.length}:${docLength + segment.length}`);
            chunks.push(segment);
            docLength += segment.length;
            if (docLength > MASK_MAX_SCAN_CHARS) throw new Refusal("too_large");
          }
          slotMarks.push(indices);
          if ((s & (TICK_CHARS - 1)) === 0) tick();
        }
        const doc = chunks.join("");
        if (doc.length > MASK_MAX_SCAN_CHARS) throw new Refusal("too_large");
        lap();
        let result: BudgetedDetectResult;
        try { result = await scan(doc); } catch { throw new Refusal("scan_failed"); }
        resume();
        const validated = validate(result, doc);
        const spans = cutEnds.size ? validated.filter((span) => !cutEnds.has(span.end)) : validated;
        learnSpans(doc, spans, numberRanges);
        // Learn every clipped value before matching ANY slot, including earlier duplicates.
        const projections = learnProjections(doc, spans, marks, numberRanges);
        // a string leaf whose key NAMES a secret ("password",
        // "pass_phrase", "api_key", "client_secret") is a secret as a whole —
        // every word and line of it, whatever its length — not only what the
        // detector's label rule reads. Learned before any slot is matched.
        const secretLeaves = new Map<number, LocalSpan[]>();
        for (let s = 0; s < slots.length; s++) {
          const slot = slots[s];
          if (slot.kind !== "string" || !(isSecretKeyLabel(slot.label) || isSecretKeyLabel(slot.legacy))) continue;
          const mark = marks[slotMarks[s][0]];
          const leaf = doc.slice(mark.valueStart, mark.segEnd);
          const pieces = secretPieces(leaf);
          for (const piece of pieces) { learnValue(leaf.slice(piece.start, piece.end), "SECRET"); tick(); }
          if (pieces.length) secretLeaves.set(s, pieces);
        }
        // Unsafe or exponential numbers cannot be trusted to retain the digit
        // shape the detector expects. Keep their complete JS spelling opaque.
        const unsafeNumbers = new Map<number, Entry>();
        for (let s = 0; s < slots.length; s++) {
          const slot = slots[s];
          if (slot.kind === "number" && ((Number.isInteger(slot.number) && !Number.isSafeInteger(slot.number))
            || /e/i.test(String(slot.number)))) unsafeNumbers.set(s, intern(String(slot.number), "CUSTOM", false, true));
        }
        // a JSON number leaf is masked WHOLE or not at all,
        // so unmaskJson can give it back as a number (it came back as a string).
        const numberPlaceholder = (entry: Entry, spelling: string): string =>
          exact ? spellingPlaceholder(entry, entry.forms.indexOf(spelling), true) : placeholder(entry);
        const texts: string[] = [];
        const changed: boolean[] = [];
        let outputLength = 0;
        for (let s = 0; s < slots.length; s++) {
          const valueStart = marks[slotMarks[s][0]].valueStart;
          const valueEnd = marks[slotMarks[s][0]].segEnd;
          const value = doc.slice(valueStart, valueEnd);
          const local = secretLeaves.get(s) ?? slotMarks[s].flatMap(index => projections[index]);
          const unsafe = unsafeNumbers.get(s);
          const remaining = MASK_MAX_SCAN_CHARS - outputLength;
          const slot = slots[s];
          const longKey = slot.kind === "key" && slot.text!.length > 200;
          // Check the whole key before splitting: a mark run or an expanding
          // normalized view must not evade the bounds at a piece boundary.
          if (longKey) buildMatchView(value, tokens(value), tick);
          let applied: { text: string; changed: boolean };
          if (longKey) applied = { text: maskLongKey(slot.text!, remaining), changed: true };
          else if (unsafe) applied = { text: numberPlaceholder(unsafe, String(slot.number)), changed: true };
          else if (slot.kind === "number") {
            const probe = applySegment(value, local, remaining, exact, true);
            // A sign, decimal point or exponent is part of the number: an id
            // key would drop it as a separator ("-41…" and "41…" one entry),
            // so such a number is its own exact CUSTOM value.
            const cat = /^[0-9]+$/.test(value) ? probe.firstCategory ?? "CUSTOM" : "CUSTOM";
            applied = probe.changed
              ? { text: numberPlaceholder(intern(value, cat, false, true), value), changed: true }
              : { text: value, changed: false };
          } else applied = applySegment(value, local, remaining, exact);
          if (applied.text.length > remaining) throw new Refusal("too_large");
          texts.push(applied.text);
          changed.push(applied.changed);
          outputLength += applied.text.length;
          if (outputLength > MASK_MAX_SCAN_CHARS) throw new Refusal("too_large");
          tick();
        }
        let at = 0;
        const rebuild = (item: unknown): unknown => {
          tick();
          if (typeof item === "string") return texts[at++];
          if (typeof item === "number") { const index = at++; return changed[index] ? texts[index] : item; }
          if (item === null || typeof item !== "object") return item;
          if (Array.isArray(item)) return item.map(child => rebuild(child));
          const out: Record<string, unknown> = Object.create(null);
          for (const k of Object.keys(item)) {
            const maskedKey = texts[at++];
            if (Object.hasOwn(out, maskedKey)) throw new Refusal("invalid_input");
            out[maskedKey] = rebuild((item as Record<string, unknown>)[k]);
          }
          return out;
        };
        const out = rebuild(copy);
        commit();
        return { ok: true, value: out };
      } catch (error) {
        rollback();
        return { ok: false, reason: error instanceof Refusal ? error.reason : "invalid_input" };
      }
    },
    unmask(text) {
      const plan = planFill(text);
      // Exactly one pass: a restored pasted token is never interpreted as another mapping.
      return { text: replace(text, plan.replacements), unknown: plan.unknown };
    },
    unmaskJson(value) {
      try {
        const copy = jsonCopy(value);
        const plans: ReturnType<typeof planFill>[] = [];
        let length = 0;
        const measure = (text: string): void => {
          const plan = planFill(text);
          length += plan.length;
          if (length > MAX_FILL_CHARS) throw 0;
          plans.push(plan);
        };
        const preflight = (item: unknown): void => {
          if (typeof item === "string") { measure(item); return; }
          if (item === null || typeof item !== "object") {
            length += String(item).length;
            if (length > MAX_FILL_CHARS) throw 0;
            return;
          }
          if (Array.isArray(item)) { for (const child of item) preflight(child); return; }
          for (const [k, child] of Object.entries(item)) { measure(k); preflight(child); }
        };
        preflight(copy);
        const missing: UnknownPlaceholder[] = [];
        let at = 0;
        const fill = (text: string): string => {
          const plan = plans[at++];
          for (const token of plan.unknown) missing.push(token);
          return replace(text, plan.replacements);
        };
        const visit = (item: unknown): unknown => {
          if (typeof item === "string") {
            // a leaf that is exactly one placeholder of a
            // number spelling (a JSON number masked whole) fills back as that
            // number, not as a string. Keys stay strings.
            const plan = plans[at];
            const only = plan.replacements.length === 1 && plan.unknown.length === 0 ? plan.replacements[0] : undefined;
            if (only?.numeric && only.start === 0 && only.end === item.length && isNumberSpelling(only.text)) {
              at++;
              return Number(only.text);
            }
            return fill(item);
          }
          if (item === null || typeof item !== "object") return item;
          if (Array.isArray(item)) return item.map(visit);
          const out = Object.create(null) as Record<string, unknown>;
          for (const [k, child] of Object.entries(item)) {
            const filledKey = fill(k);
            if (Object.hasOwn(out, filledKey)) throw 0;
            out[filledKey] = visit(child);
          }
          return out;
        };
        return { value: visit(copy), unknown: missing };
      } catch { throw new Error("mask_session_invalid_input"); }
    },
    findUnknownPlaceholders(text) {
      const sentinel = (): UnknownPlaceholder[] =>
        [{ category: "", index: 0, length: typeof text === "string" ? text.length : 0 }];
      // Same scan ceiling as mask(): the token scan is linear but never free, and a
      // fill path must not become the place a giant payload gets decoded.
      if (typeof text !== "string" || text.length > MASK_MAX_SCAN_CHARS) return sentinel();
      try {
        const shapedTokens = tokens(text);
        const hits: { start: number; end: number; category: string }[] =
          shapedTokens.filter(token => !owner(token))
            .map(token => ({ start: token.start, end: token.end, category: token.category }));
        // Damaged spellings of THIS session's own placeholders (§9): forms unmask
        // does not fill. Recognized only when the category AND tag match one
        // entry — a bare "SSN_value" whose tag belongs to nobody is ordinary
        // text. unmask leaves every one of them untouched by design. A spelling
        // inside a placeholder-shaped run is never damaged: that run is already
        // filled (owned) or reported (not owned) as a whole.
        const consider = (start: number, end: number, categoryName: string, tagName: string): void => {
          const entry = byTag.get(tagName.toLowerCase())?.entry;
          if (!entry || entry.category.length !== categoryName.length || entry.category !== categoryName.toUpperCase()) return;
          let lo = 0;
          let hi = shapedTokens.length;
          while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            if (shapedTokens[mid].start <= start) lo = mid + 1;
            else hi = mid;
          }
          if (lo > 0 && end <= shapedTokens[lo - 1].end) return;
          hits.push({ start, end, category: entry.category });
        };
        for (const m of text.matchAll(/%257B%257B([A-Za-z][A-Za-z0-9_]*?)_([a-z2-9]{5})%257D(?:%257D|%25D)/gi)) {
          consider(m.index, m.index + m[0].length, m[1], m[2]);
        }
        for (const m of text.matchAll(/\{\{([A-Za-z][A-Za-z0-9_]*?)-([a-z2-9]{5})\}\}/gi)) {
          consider(m.index, m.index + m[0].length, m[1], m[2]);
        }
        for (const m of text.matchAll(/<([A-Za-z][A-Za-z0-9_]*?)_([a-z2-9]{5})>/gi)) {
          consider(m.index, m.index + m[0].length, m[1], m[2]);
        }
        for (const m of text.matchAll(/(?:^|[^A-Za-z0-9_])([A-Za-z][A-Za-z0-9_]*?)_([a-z2-9]{5})(?![A-Za-z0-9_])/gi)) {
          const bare = `${m[1]}_${m[2]}`;
          consider(m.index + m[0].length - bare.length, m.index + m[0].length, m[1], m[2]);
        }
        // Longest-first at equal start; drop anything inside an already-reported hit.
        hits.sort((a, b) => a.start - b.start || b.end - a.end);
        const out: UnknownPlaceholder[] = [];
        let cover = -1;
        for (const hit of hits) {
          if (hit.start < cover) continue;
          cover = hit.end;
          out.push({ category: hit.category, index: hit.start, length: hit.end - hit.start });
        }
        return out;
      } catch { return sentinel(); }
    },
    serialize() {
      return JSON.stringify({ version: 3, id: sessionId, entries: entries.map((entry) => ({ category: entry.category, tag: entry.tag,
        canonical: entry.canonical, forms: entry.forms, literal: entry.literal, numeric: entry.numeric, alt: entry.alt })) });
    },
  };
  return session;
}

export function findUnknownPlaceholders(text: string, session: MaskSession): UnknownPlaceholder[];
export function findUnknownPlaceholders(session: MaskSession, text: string): UnknownPlaceholder[];
export function findUnknownPlaceholders(first: string | MaskSession, second: string | MaskSession): UnknownPlaceholder[] {
  const text = typeof first === "string" ? first : second;
  const session = typeof first === "string" ? second : first;
  try { return (session as MaskSession).findUnknownPlaceholders(text as string); }
  catch { return [{ category: "", index: 0, length: typeof text === "string" ? text.length : 0 }]; }
}
