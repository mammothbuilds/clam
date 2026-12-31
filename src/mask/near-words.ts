// Finds private values by the word near them: "the gate code is 4821", a "dob"
// column, <td>Passport</td><td>..., "pasword", "fecha de nacimiento".
//
// The main rules know exact labels. This one is broad on purpose: hiding a bit too
// much is a nuisance, showing a private detail is a failure. Every look ahead is
// bounded, so the work grows in line with the text.

import type { ExtraCatch } from "./extra-catches.js";

type Kind = "secret" | "code" | "id" | "birth";
/** A column of addresses is known by its name alone. */
type Column = Kind | "place";

const fold = (word: string): string =>
  word.normalize("NFD").replace(/\p{M}+/gu, "").replace(/ß/g, "ss").toLowerCase();
const words = (list: string): string[] => list.trim().split(/\s+/);

const KINDS = new Map<string, Kind>([
  ...words("password passwords passcode passwd pwd pw passphrase secret token contrasena clave senha passe kennwort newpass userpass mypass wifipass requirepass").map((w) => [w, "secret"] as const),
  ...words("code codes cdoe codigo pin cvv cvc cvn combo combination keypad lockbox otp").map((w) => [w, "code"] as const),
  ...words(`id ids passport passports pasaporte passeport passaporte license licence licencia permis carteira
    policy poliza apolice insurance assurance seguro medicare medicaid mrn patient student member loan lease loyalty
    flyer traveler traveller badge employee certificate registry immunization account acct cuenta compte konto conta iban
    routing ruta booking confirmation prescription claim dossier clinica prontuario contrat dl
    juror client chart checking microchip rewards permit cert plate renters homeowners`).map((w) => [w, "id"] as const),
  ...words("dob birth birthday birthdate born nacimiento nacido nacida naissance ne nee geboren geburtstag nascimento nascido nascida").map((w) => [w, "birth"] as const),
]);
/** German joins words, so its labels are known by a part. */
const PARTS: [RegExp, Kind][] = [
  [/passwort|kennwort/, "secret"],
  [/(?:tur|zugangs|sicherheits)code$/, "code"],
  [/geburts/, "birth"],
  [/(?:konto|patienten|versicherungs|fuhrerschein|ausweis|reisepass|kunden|mitglieds)(?:nummer|nr)?$/, "id"],
];
/** Words people often mistype. Compared with one or two letters of slack. */
const MISTYPED = words("password birth passport account license licence security birthday insurance routing policy medical")
  .map((w) => [w, w === "security" ? "code" : w === "medical" ? "id" : KINDS.get(w)!] as [string, Kind]);
const NOT_MISTYPED = new Set(words("police polite politics passable passage accounts accent counting routine securely medically pottery"));

/** Letters added, dropped, changed or swapped, counted up to `most`. */
function apart(a: string, b: string, most: number): boolean {
  if (Math.abs(a.length - b.length) > most) return false;
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      let n = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) n = Math.min(n, before[j - 2]! + 1);
      row.push(n);
    }
    before = last;
    last = row;
  }
  return last[b.length]! <= most;
}

function kindOf(word: string): Kind | null {
  if (word.length > 40) return null;
  const w = fold(word);
  const known = KINDS.get(w);
  if (known) return known;
  for (const [part, kind] of PARTS) if (part.test(w)) return kind;
  if (w.length < 5 || w.length > 11 || NOT_MISTYPED.has(w)) return null;
  for (const [right, kind] of MISTYPED) {
    if ((w[0] === right[0] || w[1] === right[1]) && w !== "security" && w !== "medical" && apart(w, right, right.length >= 8 ? 2 : 1)) return kind;
  }
  return null;
}

// ─── What a value looks like ────────────────────────────────────────────────

const MONTHS = new Set(words("jan feb mar apr may jun jul aug sep oct nov dec ene abr ago dic fev avr mai jui aou mrz okt dez set out"));
const DATE_RE = new RegExp(
  [
    String.raw`(?<![\w/.-])\d{1,4}[/.-]\d{1,2}[/.-]\d{2,4}(?![\w/-])`,
    String.raw`(?<![\w/.-])\d{1,2}(?:st|nd|rd|th|er|º|ª|\.)?[ -](?:(?:of|de)[ ])?(\p{L}{3,10})\.?,?[ -](?:de[ ]|of[ ])?\d{2,4}(?![\w])`,
    String.raw`(?<!\p{L})(\p{L}{3,10})\.?[ ]\d{1,2}(?:st|nd|rd|th)?,?[ ]\d{4}(?!\w)`,
  ].join("|"),
  "giu",
);
const CODE_RE = /(?<![\w.,:$€£#/-])(?:\d(?:[ -]\d){2,9}|\d{1,2}(?: ?- ?\d{1,2}){2}|\d{3,8})(?!\w|%|[:.,/-]\d)[#*]?/g;
const ID_RE =
  /(?<![\w$€£.,/-])(?:[A-Z]{2}\d{2}(?: ?[A-Z0-9]{2,4}){3,8}|(?:[A-Z]{1,5}[- ]?)?\d[A-Z0-9]*(?:[- ][A-Z0-9]*\d[A-Z0-9]*){0,12}|[A-Z0-9]{1,6}(?:-[A-Z0-9]{1,10}){1,5})(?!\w|%|[:/]\d|[.,]\d)/g;
const SECRET_RE = /(?<![^\s"'(:=>|])(?=[^\s"'<>,;|)]*\d)(?=[^\s"'<>,;|)]*\p{L})[^\s"'<>,;|)]{6,80}/gu;

const VALUES: Record<Kind, { re: RegExp; gap: number; category: ExtraCatch["category"] }> = {
  secret: { re: SECRET_RE, gap: 45, category: "SECRET" },
  code: { re: CODE_RE, gap: 45, category: "SECRET" },
  id: { re: ID_RE, gap: 45, category: "POLICY_ID" },
  birth: { re: DATE_RE, gap: 70, category: "DOB" },
};
const LONGEST = 80;
/** What stands between two values of one list. A date of birth is often said twice, with more words between. */
const NEXT_RE = /^[\s?!"'\]]{0,6}(?:[,/|;&]|and|or|y|et|und|e)[\s"'[]{0,6}$/i;

/** What stands right before the value says "this is it". */
const LINK_RE = /(?:\b(?:id|is|to|no|nr|num|number|numero|nummer|es|est|ist)\b\.?|[:=#("|>é])[\s"'(>|]*$/i;
/** "discount code", "order id": numbers nobody needs to hide. */
const HARMLESS_BEFORE = new Set(words(`discount promo promotion coupon voucher zip postal post area country error status exit source dress bar qr
  product item color colour fare response http airport referral offer gift sale order ticket build issue sku transaction event bug
  run job process case part model version commit unit style catalog tracking`));

function fits(kind: Kind, value: string, gap: string, after: string): boolean {
  if (kind === "birth") {
    const month = /\p{L}{3,10}(?=\.?,?[ -]*(?:de |of )?\d)/giu.exec(value.replace(/^\d+(?:st|nd|rd|th|er|º|ª|\.)?[ -](?:(?:of|de) )?/i, ""));
    return !month || MONTHS.has(fold(month[0]).slice(0, 3));
  }
  if (kind === "secret") return !/^https?:/i.test(value) && !/^[\w.+-]+@/.test(value);
  if (/[.!?]\s+\p{Lu}/u.test(gap) && !/\n/.test(gap) && !/\b(?:is|it['’]?s)\s+$/i.test(gap)) return false;
  const year = /^(?:19|20)\d\d$/.test(value);
  if (kind === "code") {
    if (/^.{0,25}(?:%|\boff\b|discount)/is.test(after)) return false;
    return year ? LINK_RE.test(gap) : true;
  }
  const digits = value.replace(/\D/g, "").length;
  if (digits < 3 || (digits < 4 && value.length < 6)) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value) || /^(?:19|20)\d\d(?: \d{1,2})*$/.test(value)) return false;
  return digits >= 7 || /[A-Z-]/.test(value) || LINK_RE.test(gap);
}

/** The text with page tags, quote marks and extra spaces taken out, and where each letter came from. */
function plainView(text: string): { text: string; at: Int32Array } {
  const at = new Int32Array(text.length + 1);
  const parts: string[] = [];
  let n = 0;
  const pieces = /<\/?[a-zA-Z][^<>]{0,300}>|(?<=\n|^)[ \t]*>[> \t]*|[ \t\u00a0]+/g;
  let from = 0;
  const copy = (to: number): void => {
    parts.push(text.slice(from, to));
    for (let i = from; i < to; i++) at[n++] = i;
  };
  for (const m of text.matchAll(pieces)) {
    copy(m.index);
    if (n > 0) {
      parts.push(" ");
      at[n++] = m.index;
    }
    from = m.index + m[0].length;
  }
  copy(text.length);
  at[n] = text.length;
  return { text: parts.join(""), at: at.subarray(0, n + 1) };
}

function scanWords(text: string, add: (kind: Kind, start: number, end: number) => void): void {
  const cache = new Map<string, Kind | null>();
  let before = "";
  for (const m of text.matchAll(/\p{L}+/gu)) {
    const word = m[0];
    let kind = cache.get(word);
    if (kind === undefined) {
      kind = kindOf(word);
      if (cache.size < 5_000) cache.set(word, kind);
    }
    const previous = before;
    before = fold(word.slice(0, 20));
    const end = m.index + word.length;
    if (kind === null) {
      // SMTP_PASS=... or "the wifi pass is", but not "she will pass".
      if (before !== "pass") continue;
      if (!/^\s?[:=]/.test(text.slice(end, end + 2)) && !/wi-?fi|log-?in|password|portal|guest/i.test(text.slice(Math.max(0, m.index - 30), end + 40))) continue;
      kind = "secret";
    }
    if (HARMLESS_BEFORE.has(previous)) continue;
    const { re, gap } = VALUES[kind];
    const window = text.slice(end, end + gap + LONGEST);
    let last = -1;
    for (const v of window.matchAll(re)) {
      const between = window.slice(Math.max(last, 0), v.index);
      // The first value, and others listed straight after it.
      if (last < 0 ? v.index > gap : kind === "birth" ? between.length > 40 : !NEXT_RE.test(between)) break;
      const stop = v.index + v[0].length;
      const value = v[0].replace(/[.!?]+$/, "");
      if (!fits(kind, value, (/^ids?$/i.test(word) ? "#" : "") + window.slice(0, v.index), window.slice(stop, stop + 40))) {
        if (last < 0) continue;
        break;
      }
      add(kind, end + v.index, end + v.index + value.length);
      last = stop;
    }
  }
}

// ─── Tables: the word is at the top of the column ───────────────────────────

function cells(line: string, mark: string): { start: number; end: number }[] {
  const found: { start: number; end: number }[] = [];
  let start = 0;
  let quoted = false;
  for (let i = 0; i <= line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    if (i < line.length && (quoted || line[i] !== mark)) continue;
    let [a, b] = [start, i];
    while (a < b && /[\s"']/.test(line[a]!)) a++;
    while (b > a && /[\s"']/.test(line[b - 1]!)) b--;
    found.push({ start: a, end: b });
    start = i + 1;
  }
  return found;
}

function columnKind(name: string): Column | null {
  const named = name.match(/\p{L}+/gu) ?? [];
  if (named.length > 4 || named.some((w) => HARMLESS_BEFORE.has(fold(w)))) return null;
  for (const w of named) {
    const kind = /^(?:keys?|pass)$/i.test(w) ? "secret" : kindOf(w);
    if (kind) return kind;
  }
  return named.some((w) => /^(?:address|addr|street|direccion|adresse|endereco)$/.test(fold(w))) ? "place" : null;
}

/** INSERT INTO people (id, name, dob) VALUES (1, 'Ann', '1980-01-02'), ... */
function scanInserts(text: string, add: (kind: Column, start: number, end: number) => void): void {
  for (const m of text.matchAll(/\(([^()]{3,400})\)\s{0,20}VALUES\b/gi)) {
    const kinds = m[1]!.split(",").map(columnKind);
    if (!kinds.some(Boolean)) continue;
    const row = /\s{0,20},?\s{0,20}\(([^()]{1,2000})\)/y;
    row.lastIndex = m.index + m[0].length;
    for (let r = row.exec(text); r; r = row.exec(text)) {
      const start = r.index + r[0].indexOf("(") + 1;
      cells(r[1]!, ",").forEach((cell, i) => {
        const kind = kinds[i];
        if (kind && /\d/.test(r![1]!.slice(cell.start, cell.end))) add(kind, start + cell.start, start + cell.end);
      });
    }
  }
}

function scanTables(text: string, add: (kind: Column, start: number, end: number) => void): void {
  let columns: { mark: string; count: number; kinds: (Column | null)[] } | null = null;
  let at = 0;
  for (const line of text.split("\n")) {
    const start = at;
    at += line.length + 1;
    if (columns) {
      const row = cells(line, columns.mark);
      if (row.length === columns.count) {
        row.forEach((cell, i) => {
          const kind = columns!.kinds[i];
          const value = line.slice(cell.start, cell.end);
          if (!kind || value.length < 3 || /^[-: ]+$/.test(value) || (kind !== "secret" && !/\d/.test(value))) return;
          add(kind, start + cell.start, start + cell.end);
        });
        continue;
      }
      columns = null;
    }
    if (line.length > 2_000) continue;
    const mark = ["|", "\t", ";", ","].find((c) => line.includes(c));
    if (!mark || /\d{3}/.test(line)) continue;
    const top = cells(line, mark);
    if (top.some((c) => c.end - c.start > 40)) continue;
    const kinds = top.map((c) => columnKind(line.slice(c.start, c.end)));
    if (kinds.some(Boolean)) columns = { mark, count: top.length, kinds };
  }
}

// ─── Shapes that need no word ───────────────────────────────────────────────

/** A scanned page often comes back with a space between every letter. */
const SPREAD_RE = /(?<![A-Za-z0-9])(?:[A-Za-z0-9./()@#:-][ ]{1,3}){7,200}[A-Za-z0-9#]{1,2}(?![A-Za-z0-9])/g;
const WIDE_SSN_RE = /(?<!\d)\d{3} ?[-–] ?\d{2} ?[-–] ?\d{4}(?!\d)/g;
const KEY_SHAPE_RE = /(?<![A-Za-z0-9_])[a-z]{2,8}_(?=\w*[A-Z])(?=\w*[a-z])(?=\w*\d\w*\d)\w{10,200}/g;
const STATE_ZIP_RE = /,[ \t]*[A-Z]{2},?[ \t]{1,4}\d{5}(?!\d)/g;
const HOUSE_RE = /(?<![\w.-])\d{1,6}[ \t]{1,3}(?=[A-Z0-9])/;
const STREET_END_RE =
  /(?<![\w.$-]|\d,)\d{1,5}[ \t]{1,3}(?:[A-Z][a-z'’]+[ \t]{1,3}){1,3}(?:Row|Cove|Bend|Hollow|Close|Walk|Crest|Hill|Ridge|Trace|Glen|Loop|Path|Street|Road|Avenue|Lane|Drive|Court|Alley|Pass|Terrace|Gardens|Plaza|Way|Bank|Square|Trail|Flat|Place|Circle|Parkway|Crescent|Grove|Mews|Boulevard)(?!\w)(?:[ \t]*,?\s{0,3}(?:Apt|Unit|Suite)[ .]{1,4}\w{1,4}(?: [A-Z]\b)?)?/g;
const FOREIGN_STREET_RE =
  /(?:(?<!\d)\d{1,5},? )?(?<!\p{L})(?:calle|avenida|plaza|rua|rue|all[ée]e|\p{L}{2,20}(?:stra(?:ß|ss)e|weg|allee|platz))(?!\p{L})[^\n"|;]{0,60}?(?:(?<!\d)\d{5}(?:-\d{3})?(?!\d)(?: \p{Lu}\p{L}+)?|[A-Z]\d[A-Z] \d[A-Z]\d)/giu;

function scanShapes(text: string, out: ExtraCatch[]): void {
  const add = (category: ExtraCatch["category"], rule: string, start: number, end: number): void => {
    out.push({ category, confidence: "low", rule, start, end });
  };
  for (const m of text.matchAll(SPREAD_RE)) {
    if ((m[0].match(/\d/g)?.length ?? 0) >= 4 || m[0].includes("@")) add("POLICY_ID", "shape.spread", m.index, m.index + m[0].length);
  }
  for (const m of text.matchAll(WIDE_SSN_RE)) add("SSN", "shape.wide_ssn", m.index, m.index + m[0].length);
  for (const m of text.matchAll(KEY_SHAPE_RE)) add("SECRET", "shape.key", m.index, m.index + m[0].length);
  for (const m of text.matchAll(STATE_ZIP_RE)) {
    const from = Math.max(0, m.index - 100);
    const lines = text.slice(from, m.index).split("\n").slice(-3).join("\n");
    const house = HOUSE_RE.exec(lines);
    if (house) add("ADDRESS", "shape.address", m.index - lines.length + house.index, m.index + m[0].length);
  }
  for (const re of [STREET_END_RE, FOREIGN_STREET_RE]) {
    for (const m of text.matchAll(re)) add("ADDRESS", "shape.street", m.index, m.index + m[0].length);
  }
}

/** Passwords people make up: Walnut-Desk-3350, Blue$Heron900, Sunflower1999! */
const MADE_UP_PASSWORD_RE =
  /(?<![\w@./-])(?:\p{Lu}\p{Ll}{2,12}(?:-{1,2}\p{Lu}\p{Ll}{2,12}){1,3}-{1,2}\d{2,5}|\p{L}{3,20}[!$%&*]\p{L}{2,20}\d{2,6}|\p{Lu}\p{Ll}{3,14}\d{2,6}[!$*])(?![\w@-])/gu;
/** "admin / Tangerine-Owl-61", "ann@example.com / Blue..." */
const LOGIN_PAIR_RE =
  /(?:\b(?:log-?in|user(?:name)?|admin)\b[^\n/]{0,40}|@[\w-]{1,60}(?:\.[\w-]{1,30}){1,4}) ?\/ ?((?=[^\s/]{0,80}\d)[^\s/<>"']{6,80})(?!\S)/gdi;
const LONG_KEY_RE = /key["']?\s{0,3}[:=]\s{0,3}["']?((?=[\w-]{0,80}\d)[\w-]{16,200})/gdi;
/** Read out one by one: "5 5 2 9", "7-0-4-4". */
const ONE_BY_ONE_RE = /(?<![\w.,:$-]|\d )(?:\d(?: \d){3,11}|\d(?:-\d){3,11})(?![\w:%-]|[.,]\d| \w?\d)/g;
const POUND_CODE_RE = /(?<![\w.,$#*-])\d{4,8}[#*](?![\w#*])/g;
const SAFE_TURNS_RE = /\b(?:left|right) \d{1,2}[, ]{1,3}(?:then )?(?:left|right) \d{1,2}(?:[, ]{1,3}(?:then )?(?:left|right) \d{1,2})?/gi;
const WORD_CODE_RE = /\b(?:pick-?up|door|gate|entry|access|security|alarm) code\s{0,3}[:=]\s{0,3}([A-Z]{4,14})\b/gd;
const OPENS_WITH_RE = /\bopens? with\s(?:code\s)?(\d{3,8})(?!\w)/gdi;
const CAR_NUMBER_RE = /(?<![A-Za-z0-9])(?=[A-Z]{0,16}\d)(?=\d{0,16}[A-Z])[A-HJ-NPR-Z0-9]{17}(?![A-Za-z0-9])/g;
const WORLD_PHONE_RE = /(?<![\w+])\+\d{10,15}(?!\d)/g;
const SMALL_STREET_RE = /(?<![\w.,$-])\d{1,5} (?:[a-z]{3,15} ){1,2}(?:st|street|ave|avenue|rd|road|ln|lane|dr|drive|blvd|ct|court|way)(?![\w'])(?: (?:apt|unit|suite) ?\w{1,4}(?!\w))?/g;
const ADDRESS_LINE_RE =
  /\b(?:address|addr|mailing|billing(?: street| address)?|property|residence)\s?:\s{0,3}(\d[\w-]{0,6} \p{L}[^\n,|;"<>:]{2,50})/gdiu;

/** Keys that say what they are: sk_test_12345678, API-KEY-9F4D2C7A, live_abc123def456. */
const NAMED_KEY_RE = /(?<![\w-])(?:(?:sk|pk|rk|api[_-]?key|live)[_-](?=[\w-]{0,60}\d)[\w-]{8,100}|(?:SK|PK|AK)\d(?=[A-Z\d]{0,60}[A-Z])[A-Z\d]{11,60}|AIza[\w-]{12,60})(?![\w-])/gi;
/** "the key 8a2b3c4d5e6f7g8h9i", "Key 1: 1234567890abcdef". */
const KEY_THEN_RE = /\bkey(?: \d{1,2})?(?: is)?:? {1,3}((?=[a-z]{0,40}\d)(?=\d{0,40}[a-z])[a-z\d]{12,80})(?!\w)/gdi;
/** Four times four digits, also when it is not a real card number. */
const CARD_LOOK_RE = /(?<![\w-]|\d )\d{4}([ -])\d{4}\1\d{4}\1\d{4}(?![\w-]| \d)/g;
const PASS_WORD_RE = /(?<![\w@.])p(?:@ss?(?:w[o0]rd)?[\w!$#*]{0,20}|ass(?:w[o0]rd)?\d{2,6}[!$#*]?)(?![\w@])/gi;
/** The value first: "your AX5643210 passport", "the 6789 PIN". */
const VALUE_FIRST_RE = /(?<![\w-])(?:([A-Z]{1,3}\d{4,9})(?= (?:passport|licen[cs]e)\b)|(\d{4,8})(?= PIN\b))/gd;
const MEMBER_ID_RE = /(?<![\w-])(?:POL|MBR|MEM)-[A-Z\d-]{0,12}\d{4,12}(?:-[A-Z\d]{1,6})?(?![\w-])/g;
const MEMBERSHIP_RE = /\bmembership (?:number|id|no\.?)(?: is)?:? {1,3}((?=[A-Z-]{0,12}\d)[A-Z\d][A-Z\d-]{4,24})(?!\w)/gd;
const NUMBER_LAST_STREET_RE = /(?<!\p{L})(?:Avenida|Avda\.|Calle|Carrera|Paseo|Plaza)(?: \p{Lu}?\p{L}{1,15}){1,4},? \d{1,4}(?!\d)/gu;

const MORE_SHAPES: [RegExp, ExtraCatch["category"], string][] = [
  [NAMED_KEY_RE, "SECRET", "shape.named_key"],
  [KEY_THEN_RE, "SECRET", "shape.key_then"],
  [CARD_LOOK_RE, "CARD", "shape.card_look"],
  [PASS_WORD_RE, "SECRET", "shape.pass_word"],
  [VALUE_FIRST_RE, "SECRET", "shape.value_first"],
  [MEMBER_ID_RE, "POLICY_ID", "shape.member"],
  [MEMBERSHIP_RE, "POLICY_ID", "shape.membership"],
  [NUMBER_LAST_STREET_RE, "ADDRESS", "shape.number_last"],
  [MADE_UP_PASSWORD_RE, "SECRET", "shape.password"],
  [LOGIN_PAIR_RE, "SECRET", "shape.login"],
  [LONG_KEY_RE, "SECRET", "shape.long_key"],
  [ONE_BY_ONE_RE, "SECRET", "shape.one_by_one"],
  [POUND_CODE_RE, "SECRET", "shape.pound_code"],
  [SAFE_TURNS_RE, "SECRET", "shape.safe"],
  [WORD_CODE_RE, "SECRET", "shape.word_code"],
  [OPENS_WITH_RE, "SECRET", "shape.opens_with"],
  [CAR_NUMBER_RE, "POLICY_ID", "shape.car"],
  [WORLD_PHONE_RE, "PHONE", "shape.phone"],
  [SMALL_STREET_RE, "ADDRESS", "shape.small_street"],
  [ADDRESS_LINE_RE, "ADDRESS", "shape.address_line"],
];

/**
 * A scanned page mixes up letters and digits: "987-65-43l8", "D0B", "Passw0rd".
 * Puts them back, one letter for one letter, so every place stays the same.
 */
export function mendScan(text: string): string {
  return text.replace(/[A-Za-z0-9]{2,40}/g, (word) => {
    if (!/\d/.test(word) || !/[A-Za-z]/.test(word)) return word;
    if (/^[\dOoIlZ]+$/.test(word)) return word.replace(/[Oo]/g, "0").replace(/[Il]/g, "1").replace(/Z/g, "2");
    if (/^[\dOoIlZS]+$/.test(word)) return word.replace(/[Oo]/g, "0").replace(/[Il]/g, "1").replace(/Z/g, "2").replace(/S/g, "5");
    if (/^[A-Za-z01]+$/.test(word) && word.replace(/\d/g, "").length > word.length / 2) return word.replace(/0/g, "o").replace(/1/g, "i");
    return word;
  });
}

export function scanNearWords(text: string, out: ExtraCatch[]): void {
  const found = (map: (i: number) => number) => (kind: Column, start: number, end: number): void => {
    // The last letter is mapped on its own: a tag may follow it.
    out.push({ category: kind === "place" ? "ADDRESS" : VALUES[kind].category, confidence: "low", rule: `near.${kind}`, start: map(start), end: map(end - 1) + 1 });
  };
  const asIs = found((i) => i);
  const view = plainView(text);
  scanWords(view.text, found((i) => view.at[i]!));
  // Inside a tag: <input name="cvv" value="731">.
  if (text.includes("<")) scanWords(text, asIs);
  scanTables(text, asIs);
  if (/\bVALUES\b/i.test(text)) scanInserts(text, asIs);
  for (const [re, category, rule] of MORE_SHAPES) {
    for (const m of text.matchAll(re)) {
      const [start, end] = m.indices?.[1] ?? m.indices?.[2] ?? [m.index, m.index + m[0].length];
      out.push({ category, confidence: "low", rule, start, end });
    }
  }
  scanShapes(text, out);
}
