// ─── sensitive-value detector (pure, fail closed) ───────────────
//
// SAFETY CONTROL. `detectSensitive()` finds sensitive values in free text and
// returns character spans (category + confidence + offsets). A value it misses
// can reach an AI model, so every doubt errs on the side of FINDING something:
// look-alike Unicode is normalised before matching, checksum failures are still
// masked (at low confidence), and a bare digit run of the right length is
// claimed even with no label.
//
// Contract with the caller:
//   - An internal error PROPAGATES (an old "never throws"
//     catch returned the spans found so far, or [], which reads downstream as
//     "nothing sensitive"). The CALLER MUST treat a detector throw exactly
//     like a timeout: "mask unavailable", fail closed — never as a clean
//     empty scan. The wrappers that do this are budgeted-detect.ts (worker +
//     caller side) and detect-worker.ts (posts { ok: false } on a throw).
//   - NO console output, NO I/O, NO logging, ever. Stdout is the MCP protocol.
//   - A returned span NEVER carries the matched text: callers slice the text
//     with (start, end). No value ever reaches a log through this module.
//   - start/end are offsets into the ORIGINAL string passed in (the working
//     copy used for matching is internal).
//
// `detectSensitive` takes an OPTIONAL second argument with the
// company's compiled custom patterns (src/lib/mask/custom-patterns.ts). The
// import below is TYPE-ONLY — erased at runtime — so this module stays pure
// and pulls in no store and no worker. Without the option the
// detector behaves exactly as before (no CUSTOM span is ever produced by the
// built-in rules).

import type { CompiledPattern } from "./extra-patterns.js";
// ".ts" on purpose: the scan worker runs this file directly in Node.
import { scanExtras, type ExtraCatch } from "./extra-catches.ts";
import { mendScan, scanNearWords } from "./near-words.ts";

// ─── Categories ──────────────────────────────────────────────────────────────

export const MASK_CATEGORIES = [
  "SSN",
  "GOV_ID",
  "CARD",
  "BANK_ROUTING",
  "BANK_ACCOUNT",
  "DOB",
  "SECRET",
  "MEDICAL_ID",
  "HEALTH",
  "POLICY_ID",
  "PERSON_NAME",
  "EMAIL",
  "PHONE",
  "ADDRESS",
  "IP_ADDRESS",
  "URL",
  "CUSTOM",
] as const;

export type MaskCategory = (typeof MASK_CATEGORIES)[number];

/** Always masked on every masked route; a company setting cannot turn these off. */
export const ALWAYS_CATEGORIES: readonly MaskCategory[] = [
  "SSN",
  "GOV_ID",
  "CARD",
  "BANK_ROUTING",
  "BANK_ACCOUNT",
  "DOB",
  "SECRET",
  "MEDICAL_ID",
  "HEALTH",
];

/** A company may turn these off (default: all on). */
export const PER_COMPANY_CATEGORIES: readonly MaskCategory[] = [
  "POLICY_ID",
  "PERSON_NAME",
  "EMAIL",
  "PHONE",
  "ADDRESS",
  "IP_ADDRESS",
  "URL",
  "CUSTOM",
];

export type MaskConfidence = "high" | "low";

/**
 * One sensitive value in the scanned text. `end` is exclusive. `rule` is a
 * short stable id like "card.luhn". There is deliberately NO value field —
 * the caller slices the original text with the offsets.
 */
export interface MaskSpan {
  category: MaskCategory;
  confidence: MaskConfidence;
  start: number;
  end: number;
  rule: string;
}

export const MASK_DETECTOR_VERSION = "mask-detector/1";

/**
 * Size cap for CALLERS of the detector .
 * The detector itself scans whatever it is given and NEVER truncates — a
 * partial scan would let the rest of the text through unmasked — so a caller
 * handed text longer than this must treat it as unscannable (the
 * mask-unavailable path) and must not pass it in. `detectSensitive` behaves
 * the same for every length.
 */
export const MASK_MAX_SCAN_CHARS = 1_000_000;

// ─── Normalisation: look-alike characters cannot slip a value past ───────────
//
// Before matching we build a working copy of the text where
//   (a) the fullwidth ASCII block U+FF01..U+FF5E becomes ASCII (fullwidth
//       digits, "＠", letters, "－", "／", "："), every other decimal digit
//       (\p{Nd}: Arabic-Indic, Devanagari, mathematical digits, …) becomes
//       its ASCII digit, and every space separator (\p{Zs}) becomes " ";
//   (b) invisible characters are removed: every Default_Ignorable_Code_Point
//       and format (Cf) character — the same set the mask session's match
//       view drops (soft hyphen, zero-widths, bidi marks, word joiner, …) —
//       plus U+2800 BRAILLE PATTERN BLANK and U+FFFC OBJECT REPLACEMENT
//       CHARACTER, which render blank or as a box and could split a value
//      ,
// plus an index map back to the original. Spans are matched on the working
// copy and mapped back so start/end are ORIGINAL offsets and the span covers
// any removed characters that sat inside the value.

/** What normalise() does with one code point at or above U+0080. */
type CodePointAction = { drop: true } | { drop: false; replacement: string | null };

const DROP_CODE_POINT_RE = /[\p{Default_Ignorable_Code_Point}\p{Cf}⠀￼]/u;
const DECIMAL_DIGIT_RE = /\p{Nd}/u;
const SPACE_SEPARATOR_RE = /\p{Zs}/u;
const ZERO_WIDTH_CODES = new Set([0x200b, 0x200c, 0x200d, 0x2060, 0xfeff]);
/** Bounded memo: real text uses few distinct non-ASCII code points. */
const codePointActions = new Map<number, CodePointAction>();

/**
 * Unicode assigns decimal digits only in complete, contiguous runs of ten
 * (0..9), and adjacent runs start on multiples of ten from the first, so the
 * digit's value is its distance from the start of its run of \p{Nd}, mod 10.
 */
function decimalDigitValue(cp: number): number {
  let start = cp;
  while (start > 0 && DECIMAL_DIGIT_RE.test(String.fromCodePoint(start - 1))) start--;
  return (cp - start) % 10;
}

/** The ASCII value 0..9 of any Unicode decimal digit (\p{Nd}), or null. Shared with the mask session's canonical keys. */
export function unicodeDigitValue(cp: number): number | null {
  if (cp >= 0x30 && cp <= 0x39) return cp - 0x30;
  if (cp < 0x80 || !DECIMAL_DIGIT_RE.test(String.fromCodePoint(cp))) return null;
  return decimalDigitValue(cp);
}

function codePointAction(cp: number): CodePointAction {
  const cached = codePointActions.get(cp);
  if (cached) return cached;
  const char = String.fromCodePoint(cp);
  let action: CodePointAction;
  if (ZERO_WIDTH_CODES.has(cp) || DROP_CODE_POINT_RE.test(char)) action = { drop: true };
  else if (cp >= 0xff01 && cp <= 0xff5e) action = { drop: false, replacement: String.fromCharCode(cp - 0xfee0) };
  else if (DECIMAL_DIGIT_RE.test(char)) action = { drop: false, replacement: String(decimalDigitValue(cp)) };
  else if (SPACE_SEPARATOR_RE.test(char)) action = { drop: false, replacement: " " };
  else action = { drop: false, replacement: null };
  if (codePointActions.size < 4096) codePointActions.set(cp, action);
  return action;
}

interface WorkingCopy {
  text: string;
  /** map[i] = index in the ORIGINAL text of workingCopy.text[i]. */
  map: number[];
  /** Length of the ORIGINAL text (working-copy end maps onto it). */
  origLength: number;
}

function normalise(text: string): WorkingCopy {
  // One kept character per iteration, each mapped to its OWN original index.
  // (The old run-buffered version assumed a run's characters were contiguous
  // in the original, but a zero-width character inside a run of fullwidth
  // digits was skipped without flushing, so every later digit of the run
  // mapped one position too early and a span ending inside the run
  // under-covered the value.)
  let out = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      out += text.charAt(i);
      map.push(i);
      continue;
    }
    // A whole code point (an astral one is a surrogate pair: both units are
    // consumed together; a replacement maps to the pair's first index).
    const cp = text.codePointAt(i)!;
    const width = cp > 0xffff ? 2 : 1;
    const action = codePointAction(cp);
    if (action.drop) {
      i += width - 1; // invisible: dropped from the working copy
      continue;
    }
    if (action.replacement !== null) {
      out += action.replacement;
      map.push(i);
    } else {
      for (let k = 0; k < width; k++) {
        out += text.charAt(i + k);
        map.push(i + k);
      }
    }
    i += width - 1;
  }
  return { text: out, map, origLength: text.length };
}

/**
 * Map a [start, end) span of the working copy back to ORIGINAL offsets.
 * `end` is exclusive: it is the index of the FIRST KEPT character after the
 * value, or map.length. In the original, the span runs up to (but excluding)
 * that next kept character — so any zero-width characters between the last
 * value character and the next kept character are INSIDE the span. A span that
 * reaches the end of the working copy runs to the end of the original.
 */
function toOriginalSpan(
  work: WorkingCopy,
  start: number,
  end: number,
): { start: number; end: number } | null {
  if (start < 0 || end <= start || end > work.map.length) return null;
  const origStart = work.map[start];
  if (origStart === undefined) return null;
  const origEnd = end < work.map.length ? work.map[end] : work.origLength;
  if (origEnd === undefined || origEnd <= origStart) return null;
  return { start: origStart, end: origEnd };
}

// ─── Separator classes ───────────────────────────────────────────────────────
//
// Digit-group separator: ASCII "-", ".", " ", "/", "_" plus the Unicode dashes
// U+2010..U+2015 (en dash included), U+2212 (minus), and the spaces U+00A0,
// U+2007, U+202F (normalise() already turns every \p{Zs} into " ").
// added "_": "987_65_4320" is an SSN, "4111_1111_\u2026" a card.

const SEP_CHARS = "-. /_\u2010-\u2015\u2212\u00A0\u2007\u202F";
const SEP = "[" + SEP_CHARS + "]";
/** A separator that may also be followed by a line break and spaces. */
const SEP_BREAK = "(?:" + SEP + "(?:\\r?\\n[ \\t]*)?)";

// Label gap: label words / ":" / "#" / "-" / "=" / "is" / "was" / "no." /
// "number" / "num" / "id" (and close kin), any of them, up to the value — but
// never across a sentence or line boundary (only spaces/tabs, never \n).
const GAP_CHARS = " \\t:\\#=\u2010-\u2015\u2212\u00A0\u2007\u202F";
const GAP =
  "(?:[" + GAP_CHARS + "]|\\b(?:is|was|are|no\\.?|nr\\.?|num\\.?|number|code|id\\.?|values?)\\b\\.?)*";

// ─── Label words ───────────────────────────────────────────
//
// A label may be written as a JSON key: run together ("apikey", "dateofbirth",
// "accountnumber", "memberid"), snake/kebab-joined ("pass_phrase",
// "private_key"), split by the session's camelCase splitter ("pass Word"), or
// numbered ("password2", "dob_1", "dob 1: …"). Every label rule therefore
// starts at a non-alphanumeric boundary (an underscore before it is fine:
// "user_password"), joins its compound words with an optional " ", "_" or
// "-", and accepts an index suffix before its value.

/** Start of a label: not inside a run of letters or digits ("_" allowed). */
const LABEL_START = "(?<![A-Za-z0-9])";
/** "-", "_", " " or nothing between the words of a compound label. */
const J = "[ _\\-]?";
/**
 * An index suffix after a label: "2" / "_1" / "-3" glued to it, or " 1"
 * only right before a ":" or "=" (the session's "dob 1: …" segment). It is
 * never followed by another letter or digit, so a glued value such as
 * "dob1990-01-02" is still read as the value.
 */
const LABEL_INDEX = "(?:[_\\-]?\\d{1,3}(?![0-9A-Za-z])|[ ]\\d{1,3}(?=[ \\t]*[:=]))?";
/** End of a label: its index suffix, then no letter, digit or "_" glued on ("password_hint" is not "password"). */
const LABEL_END = LABEL_INDEX + "(?![A-Za-z0-9_])";
/** Compile a label rule: LABEL_START + words + LABEL_END + the rest. */
function labelRe(words: string, rest: string, flags: string): RegExp {
  return new RegExp(LABEL_START + "(?:" + words + ")" + LABEL_END + rest, flags);
}

// ─── Checksums ───────────────────────────────────────────────────────────────

function luhnPass(digits: string): boolean {
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (d < 0 || d > 9) return false;
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

/** ABA routing checksum: 3*(d1+d4+d7) + 7*(d2+d5+d8) + (d3+d6+d9) ≡ 0 mod 10. */
function abaPass(digits: string): boolean {
  if (digits.length !== 9) return false;
  const d: number[] = [];
  for (let i = 0; i < 9; i++) d.push(digits.charCodeAt(i) - 48);
  for (const v of d) if (v < 0 || v > 9) return false;
  return (3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8])) % 10 === 0;
}

// ─── HEALTH lexicon (rule 10) ────────────────────────────────────────────────
//
// A GENERAL list of common diagnoses, procedures and medications — deliberately
// not tuned to any corpus. Multi-word phrases are included whole so the span
// covers the full phrase ("type 2 diabetes", not just "diabetes"). Brand and
// generic drug names are both listed. Matching is word-bounded and
// case-insensitive, longest alternative first.

const HEALTH_LEXICON: readonly string[] = [
  // Conditions — cardiovascular / metabolic
  "hypertension", "high blood pressure", "high cholesterol", "hyperlipidemia",
  "type 2 diabetes", "type 1 diabetes", "gestational diabetes", "diabetes",
  "heart attack", "heart failure", "cardiac arrest", "arrhythmia",
  "atrial fibrillation", "coronary artery disease", "atherosclerosis",
  "deep vein thrombosis", "pulmonary embolism", "thrombosis", "embolism",
  "blood clot", "stroke", "aneurysm", "peripheral artery disease",
  // Conditions — respiratory
  "asthma", "COPD", "emphysema", "bronchitis", "pneumonia", "tuberculosis",
  "pulmonary fibrosis", "cystic fibrosis", "sleep apnea", "chronic bronchitis",
  // Conditions — neuro / mental health
  "epilepsy", "migraine", "multiple sclerosis", "Alzheimer's disease",
  "Parkinson's disease", "dementia", "bipolar disorder", "schizophrenia",
  "depression", "anxiety", "panic disorder", "post-traumatic stress disorder",
  "PTSD", "OCD", "eating disorder", "anorexia", "bulimia", "insomnia",
  "attention deficit hyperactivity disorder", "ADHD", "autism",
  // Conditions — oncology (suffix rule also catches most -oma/-itis words)
  "cancer", "leukemia", "lymphoma", "melanoma", "carcinoma", "tumor",
  "tumour", "chemotherapy", "chemo", "radiation therapy", "radiotherapy",
  "immunotherapy", "hospice", "palliative care", "palliative",
  // Conditions — digestive / renal / endocrine
  "cirrhosis", "hepatitis", "Crohn's disease", "ulcerative colitis",
  "irritable bowel syndrome", "celiac disease", "GERD", "acid reflux",
  "kidney failure", "chronic kidney disease", "kidney disease", "dialysis",
  "urinary tract infection", "incontinence", "hypothyroidism",
  "hyperthyroidism", "thyroid", "obesity", "edema",
  // Conditions — women's health / reproduction
  "pregnancy", "miscarriage", "stillbirth", "preeclampsia", "endometriosis",
  "polycystic ovary syndrome", "menopause", "infertility", "abortion",
  // Conditions — skin / immune / infectious
  "psoriasis", "eczema", "lupus", "rheumatoid arthritis", "arthritis",
  "osteoarthritis", "osteoporosis", "fibromyalgia", "shingles", "chickenpox",
  "measles", "herpes", "HIV", "AIDS", "sepsis", "meningitis", " Lyme disease",
  // Conditions — blood / other
  "anemia", "sickle cell disease", "hemophilia", "anaphylaxis",
  "food allergy", "allergic reaction",
  // Procedures / treatments / devices
  "blood transfusion", "organ transplant", "kidney transplant",
  "heart transplant", "bone marrow transplant", "stem cell transplant",
  "physical therapy", "physiotherapy", "occupational therapy",
  "speech therapy", "cognitive behavioral therapy", "psychotherapy",
  "radiation treatment", "cataract surgery", "knee replacement",
  "hip replacement", "root canal", "wisdom teeth", "angioplasty",
  "colonoscopy", "endoscopy", "mammogram", "mastectomy", "biopsy",
  "MRI", "CT scan", "X-ray", "ultrasound", "echocardiogram", "stress test",
  "EKG", "ECG", "ventilator", "intubation", "hospice care", "ICU",
  "vaccination", "vaccine", "flu shot", "inhaler", "nebulizer", "stent",
  // Medications — common generics
  "metformin", "lisinopril", "atorvastatin", "sertraline", "ibuprofen",
  "acetaminophen", "paracetamol", "aspirin", "naproxen", "amoxicillin",
  "penicillin", "azithromycin", "ciprofloxacin", "doxycycline", "prednisone",
  "prednisolone", "hydrocortisone", "warfarin", "heparin", "apixaban",
  "rivaroxaban", "clopidogrel", "amlodipine", "metoprolol", "propranolol",
  "losartan", "valsartan", "hydrochlorothiazide", "furosemide", "digoxin",
  "simvastatin", "rosuvastatin", "omeprazole", "pantoprazole", "esomeprazole",
  "ondansetron", "albuterol", "salbutamol", "montelukast", "levothyroxine",
  "glipizide", "glyburide", "empagliflozin", "semaglutide", "methylphenidate",
  "fluoxetine", "citalopram", "escitalopram", "paroxetine", "venlafaxine",
  "duloxetine", "bupropion", "trazodone", "buspirone", "alprazolam",
  "lorazepam", "clonazepam", "diazepam", "zolpidem", "quetiapine",
  "olanzapine", "risperidone", "aripiprazole", "lithium", "valproate",
  "topiramate", "gabapentin", "pregabalin", "tramadol", "oxycodone",
  "hydrocodone", "morphine", "fentanyl", "methadone", "codeine",
  "hydroxyzine", "insulin", "chemo",
  // Medications — common brands
  "Lipitor", "Eliquis", "Xarelto", "Plavix", "Lasix", "Zofran", "Ventolin",
  "Singulair", "Synthroid", "Jardiance", "Ozempic", "Wegovy", "Adderall",
  "Ritalin", "Concerta", "Prozac", "Zoloft", "Lexapro", "Paxil", "Effexor",
  "Cymbalta", "Wellbutrin", "Xanax", "Ativan", "Klonopin", "Valium",
  "Ambien", "Seroquel", "Zyprexa", "Abilify", "Depakote", "Neurontin",
  "Lyrica", "OxyContin", "Vicodin",
];

const HEALTH_LEXICON_RE = new RegExp(
  "\\b(?:" +
    [...HEALTH_LEXICON]
      .map((t) => t.trim())
      .filter((t) => t.length > 0)
      .sort((a, b) => b.length - a.length || (a < b ? -1 : 1))
        .join("|") +
    ")\\b",
  "gi",
);

// "<word> surgery" — the word before "surgery" is included in the span.
// DEFECT FIX (quadratic time): the leading `\b` matched at
// EVERY position after a "-", "'" or "’" (each a word boundary), and the
// unbounded class then swallowed the whole dash/apostrophe-joined run before
// `\s+surgery` failed — O(run²) overall, ≈2 s on 50 KB of "a-" (measured).
// The lookbehind refuses to start INSIDE a run of class characters, so each
// run is tried exactly once. Same spans as before: the same leftmost-longest
// run wins ("x-ray surgery", "Lantern's surgery").
const SURGERY_RE = /(?<![A-Za-z'’-])[A-Za-z'’-]{2,}\s+surgery\b/gi;

// -itis / -oma / -ectomy / -otomy / -plasty / -opathy / -emia words of 6+ letters.
const HEALTH_SUFFIX_RE = /\b[A-Za-z]+(?:itis|oma|ectomy|otomy|plasty|opathy|emia)\b/gi;

// ─── PERSON_NAME stoplist (rule 11) ──────────────────────────────────────────
//
// A capitalised 2-3 word run whose FIRST word is one of these is not a name:
// sentence starters, greetings, weekdays, months, and the ordinary business
// words the card lists (including street types, so "Main Street" is not a name).

/** Words on forms and in tables that are hardly ever part of a name. */
const HEADING_WORDS = new Set<string>([
  "number", "date", "time", "code", "type", "status", "version", "quantity", "total", "order", "account", "policy",
  "level", "model", "release", "delivery", "shipping", "appointment", "reservation", "departure", "arrival", "check-in",
  "check-out", "product", "invoice", "payment", "due", "registration", "schedule", "shift", "backup", "pickup",
]);

const NAME_STOPWORDS = new Set<string>([
  // "Social Security" is a label, not a person
  "social", "security",
  // Greetings / closers / starters
  "good", "dear", "hi", "hello", "hey", "thanks", "thank", "best", "regards",
  "warm", "sincere", "greetings", "please", "kind", "pleased", "sorry",
  "congratulations", "welcome", "cordially", "respectfully", "faithfully",
  "truly", "sent", "received", "attached", "enclosed", "find", "per",
  "looking", "forward", "following", "above", "below", "regarding", "re",
  // Pronouns / articles / conjunctions / prepositions / common starters
  "the", "this", "that", "these", "those", "there", "here", "a", "an", "and",
  "but", "or", "if", "then", "when", "while", "since", "although", "because",
  "before", "after", "during", "between", "under", "over", "about", "against",
  "without", "within", "across", "through", "from", "with", "into", "onto",
  "upon", "by", "of", "to", "at", "in", "on", "for", "as", "we", "i", "you",
  "they", "he", "she", "it", "my", "our", "your", "their", "his", "her",
  "can", "could", "would", "should", "will", "may", "might", "must", "do",
  "does", "did", "is", "was", "are", "were", "be", "been", "have", "has",
  "had", "not", "no", "yes", "all", "any", "both", "each", "few", "more",
  "most", "other", "some", "such", "only", "own", "same", "than", "too",
  "very", "just", "also", "now", "today", "tomorrow", "yesterday", "tonight",
  "soon", "later", "first", "second", "third", "next", "last", "finally",
  "meanwhile", "however", "therefore", "thus", "hence", "moreover",
  "furthermore", "additionally", "alternatively", "otherwise", "instead",
  "rather", "either", "neither", "let", "lets", "let's", "note", "summary",
  "update", "status", "reminder", "action", "item", "call", "meeting",
  // Weekdays
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday",
  "sunday",
  // Months (full and common abbreviations)
  "january", "february", "march", "april", "may", "june", "july", "august",
  "september", "october", "november", "december", "jan", "feb", "mar", "apr",
  "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec",
  // Business words from the card + close kin
  "room", "floor", "suite", "invoice", "order", "policy", "account",
  "patient", "team", "project", "group", "north", "south", "east", "west",
  "new", "work", "card", "bank", "client", "customer", "contact", "billing",
  "shipping", "payment", "total", "quantity", "reference", "tracking",
  "company", "office", "department", "case", "file", "record", "medical",
  "health", "insurance", "claim", "provider", "doctor", "nurse", "clinic",
  "hospital", "pharmacy", "lab", "results", "report", "notes", "chart",
  // Street types (so "Main Street" / "Example Lane" are never names)
  "street", "avenue", "road", "boulevard", "lane", "drive", "court", "way",
  "terrace", "place", "circle", "parkway", "highway", "st", "ave", "rd",
  "blvd", "ln", "dr", "ct", "ter", "pl", "cir", "pkwy", "hwy",
]);

// ─── Candidate collection ────────────────────────────────────────────────────

/** A candidate span in WORKING-COPY coordinates. */
interface Candidate {
  category: MaskCategory;
  confidence: MaskConfidence;
  start: number;
  end: number;
  rule: string;
  /** Position of the rule in the card's rule list (overlap tie-break). */
  order: number;
}

function push(
  out: Candidate[],
  category: MaskCategory,
  confidence: MaskConfidence,
  rule: string,
  order: number,
  start: number,
  end: number,
): void {
  if (end > start) out.push({ category, confidence, rule, order, start, end });
}

/** Run a global regex to exhaustion, collecting [matchStart, matchEnd) pairs. */
function execAll(re: RegExp, text: string): Array<{ start: number; end: number; text: string }> {
  const found: Array<{ start: number; end: number; text: string }> = [];
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    found.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
  }
  return found;
}

// ─── Rule regexes (built once, module scope) ─────────────────────────────────

/** A digit-group separator, optionally followed by a line break and spaces. */
const SSN_SEP = "(?:" + SEP + "(?:\\r?\\n[ \\t]*)?)";

const SSN_SEP_RE = new RegExp(
  "(?<!\\d)(?<!" + SEP + "\\d)\\d{3}" + SSN_SEP + "\\d{2}" + SSN_SEP + "\\d{4}(?!\\d)(?!" + SEP + "?\\d)",
  "g",
);

// the labelled id rules capture the VALUE (group 1) and their
// span is the value only, never "SSN 987…" with its label. A span that
// carried its label was learned by the session as one value and its digit
// run as a second — two placeholders for one number, and two entries toward
// the session's 5,000-entry cap for every labelled id.
const SSN_LABEL_RE = labelRe(
  "ssn|ss\\#|social" + J + "security(?:" + J + "(?:number|num|no\\.?))?|itin",
  GAP + "(?<!\\d)(\\d{3}" + SSN_SEP + "\\d{2}" + SSN_SEP + "\\d{4}|\\d{9})(?!\\d)",
  "gi",
);

/** A maximal run of digits joined by SINGLE separators (card candidates). */
const DIGIT_LOOSE_RUN_RE = new RegExp("\\d(?:" + SEP + "?\\d)*", "g");

const ROUTING_LABEL_RE = labelRe(
  "routing(?:" + J + "(?:number|num\\.?|no\\.?|nr\\.?))?|aba|rtn|transit",
  GAP + "(?<!\\d)(\\d{9})(?!\\d)",
  "gi",
);

const ACCOUNT_WORDS = "(?:bank" + J + ")?(?:account|acct)(?:" + J + "(?:number|num\\.?|no\\.?|nr\\.?|id\\.?))?|a/c";
const ACCOUNT_LABEL_RE = labelRe(
  ACCOUNT_WORDS,
  GAP + "(?<!\\d)(\\d(?:[ _\\u2010-\\u2015\\u2212-]?\\d){5,19})(?!\\d)",
  "gi",
);

const ACCOUNT_LABEL_ONLY_RE = labelRe(ACCOUNT_WORDS, "", "gi");

/** "IBAN: <value>" whose value fails mod-97 (a typo is still an account). */
const IBAN_LABEL_RE = labelRe(
  "iban",
  GAP + "(?<![A-Za-z0-9])([A-Za-z]{2}\\d{2}(?:[ ]?[A-Za-z0-9]){11,30})(?![A-Za-z0-9])",
  "gi",
);

// IBAN shape: country + check digits + a bounded run of alnum/single spaces.
// DEFECT FIX: the old body `(?: ?[A-Za-z0-9]{1,4}){2,12}` is
// a quantified group with an OPTIONAL inside — on an unbroken alnum run it
// explores every 1-4-character re-splitting of its window before failing
// (measured 122 ms on 650 crafted characters here, ~1.7 s on a
// machine; the cost grows fast with length). One flat bounded class can
// backtrack at most its own 40 characters; the chunk boundaries and the
// mod-97 "longest valid prefix" decision live in CODE now
// (longestIbanPrefixEnd below). The greedy class may swallow a trailing space; the
// `(?![A-Za-z0-9])` tail makes the engine give it back (≤40 steps), so a
// trailing space is never part of a span.
const IBAN_RE = /(?<![A-Za-z0-9])[A-Za-z]{2}\d{2}[A-Za-z0-9 ]{11,40}(?![A-Za-z0-9])/g;

/** [A-Za-z0-9] by character code (hot loop in longestIbanPrefixEnd). */
function isIbanAlnum(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (
    (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122)
  );
}

/**
 * Fold one character into a running mod-97 digit expansion — the exact
 * arithmetic the ISO 13616 check does per character: digits stay one decimal
 * digit, A-Z becomes 10-35 (two decimal digits). Case-insensitive
 * (lowercase folds up first).
 */
function ibanFoldChar(rem: number, cc: number): number {
  const up = cc >= 97 && cc <= 122 ? cc - 32 : cc;
  if (up >= 48 && up <= 57) return (rem * 10 + (up - 48)) % 97;
  const v = up - 55; // 10..35 for A-Z
  return (((rem * 10 + ((v / 10) | 0)) % 97) * 10 + (v % 10)) % 97;
}

/** 10^6 mod 97 — the head (2 letters + 2 check digits) expands to 6 digits. */
const IBAN_HEAD_POW10 = Array.from({ length: 7 }, (_, k) => Math.pow(10, k) % 97)[6]!;

/**
 * The end offset of the LONGEST chunk prefix of one IBAN_RE match that passes
 * the ISO 13616 test (shape: 15-34 non-space chars after the 4-char head,
 * i.e. body 11-30; mod-97 of body+head == 1), or null. Chunk boundaries:
 * 1-4 alnum characters each, preceded by at most one space, stopping at the
 * first character that cannot begin a chunk. The decisions are IDENTICAL to
 * running the mod-97 check on every chunk-end prefix longest-first; only the
 * cost differs: the check digits move to the TAIL, so the remainder of
 * body+head factors as (bodyMod·10^6 + headMod) mod 97, and bodyMod is
 * folded one character at a time in a single left-to-right pass — no
 * per-prefix mod-97 rerun, no slice/replace garbage. That is what keeps the
 * resume-past-the-check-digits rule affordable on a
 * 1,000,000-char fill of failed IBAN-shaped chunks (every 5 characters
 * starts a new failed match).
 */
function longestIbanPrefixEnd(match: string, matchStart: number): number | null {
  // The head: chars 0..4 of the match — IBAN_RE guarantees 2 letters then
  // 2 digits at the start, no spaces.
  let headMod = 0;
  for (let i = 0; i < 4; i++) headMod = ibanFoldChar(headMod, match.charCodeAt(i));
  let bodyMod = 0;
  let bodyLen = 0;
  let best: number | null = null;
  let i = 4;
  while (i < match.length) {
    if (match.charAt(i) === " ") i++; // at most one space before a chunk
    const chunkStart = i;
    while (i < match.length && isIbanAlnum(match.charAt(i)) && i - chunkStart < 4) {
      bodyMod = ibanFoldChar(bodyMod, match.charCodeAt(i));
      bodyLen += 1;
      i++;
    }
    if (i === chunkStart) break; // no chunk starts here: done
    // The prefix [matchStart, matchStart+i): keep the LONGEST passing one.
    if (
      bodyLen >= 11 &&
      bodyLen <= 30 &&
      (bodyMod * IBAN_HEAD_POW10 + headMod) % 97 === 1
    ) {
      best = matchStart + i;
    }
  }
  return best;
}

const MONTH_ALT =
  "January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec";

// a date's parts may be separated by "/", "-", ".", "_",
// a Unicode dash (en dash, U+2212 minus, …) or spaces, each optionally
// spaced ("01 / 02 / 1990"); year-first ("1990/01/02"), month names with
// ordinals ("2nd January, 1990", "02-Jan-1990", "1990-Jan-02") and a
// compact 8-digit date ("19900102") under a DOB label all count.
/** One date-part separator: punctuation optionally spaced, or spaces. */
const DATE_SEP = "(?:[ \\t]*[-/._\\u2010-\\u2015\\u2212][ \\t]*|[ \\t]+)";
const ORDINAL = "(?:st|nd|rd|th)?";

/** One date in any of the accepted shapes (as one capturing group). */
const DATE_CAPTURE =
  "(" +
  "(?:\\d{1,2}" + DATE_SEP + "\\d{1,2}" + DATE_SEP + "\\d{2,4})" +
  "|(?:\\d{4}" + DATE_SEP + "\\d{1,2}" + DATE_SEP + "\\d{1,2})" +
  "|(?:\\d{1,2}" + ORDINAL + DATE_SEP + "?(?:" + MONTH_ALT + ")\\.?,?" + DATE_SEP + "?\\d{2,4})" +
  "|(?:(?:" + MONTH_ALT + ")\\.?" + DATE_SEP + "?\\d{1,2}" + ORDINAL + ",?" + DATE_SEP + "?\\d{4})" +
  "|(?:\\d{4}" + DATE_SEP + "(?:" + MONTH_ALT + ")\\.?" + DATE_SEP + "\\d{1,2})" +
  "|(?:(?<!\\d)\\d{8}(?!\\d))" +
  ")";

const DOB_LABEL_RE = labelRe(
  "date" + J + "of" + J + "birth|birth" + J + "(?:date|day)|d\\.o\\.b\\.?|dob|born(?:" + J + "on)?|b\\.",
  "(?:[ \\t:,]*(?:is|was|on|of)[ \\t:,]*){0,2}[ \\t:,#=\"'(\\[\\-\\u2010-\\u2015\\u2212]*" + DATE_CAPTURE,
  "gi",
);

// ─── Scan: rule groups 1-5 ───────────────────────────────────────────────────

/**
 * Run a label rule whose regex ENDS with its value as capture group 1, and
 * report each value's [start, end) — the label itself is never in the span.
 */
function execValues(re: RegExp, text: string): Array<{ start: number; end: number; text: string }> {
  const found: Array<{ start: number; end: number; text: string }> = [];
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    const value = m[1];
    if (!value || !m[0].endsWith(value)) continue;
    const end = m.index + m[0].length;
    found.push({ start: end - value.length, end, text: value });
  }
  return found;
}

function scanSsn(text: string, out: Candidate[]): void {
  for (const m of execAll(SSN_SEP_RE, text)) {
    push(out, "SSN", "high", "ssn.sep", 10, m.start, m.end);
  }
  for (const m of execValues(SSN_LABEL_RE, text)) {
    push(out, "SSN", "high", "ssn.label", 20, m.start, m.end);
  }
}

/**
 * CARD: a maximal loose run of digits/single separators, re-cut into windows
 * of complete groups with 13-19 digits; Luhn must pass. A 20+-digit pure run
 * is "part of a longer digit run" and never a card.
 */
function scanCard(text: string, out: Candidate[]): void {
  const isDigit = (ch: string): boolean => ch >= "0" && ch <= "9";
  for (const run of execAll(DIGIT_LOOSE_RUN_RE, text)) {
    // Group boundaries inside the run (each group = digits between separators).
    const groups: Array<{ digitStart: number; digitEnd: number }> = [];
    let i = 0;
    while (i < run.text.length) {
      let j = i;
      while (j < run.text.length && isDigit(run.text.charAt(j))) j++;
      groups.push({ digitStart: run.start + i, digitEnd: run.start + j });
      // Skip the single separator (if any) before the next group.
      i = j;
      if (i < run.text.length && !isDigit(run.text.charAt(i))) i++;
    }
    // overlapping windows of one run are ONE card value.
    // Pushed separately, the longer window won the overlap resolution and
    // every other window was trimmed to its uncovered remainder — down to a
    // one-digit "1" CARD span, which the session then learned as a card and
    // matched everywhere. Each connected group of overlapping windows is now
    // pushed once, as their union (which window is "the" card is unknowable;
    // the union masks every candidate).
    let unionStart = -1;
    let unionEnd = -1;
    for (let a = 0; a < groups.length; a++) {
      let digits = "";
      for (let b = a; b < groups.length; b++) {
        digits += run.text.slice(
          groups[b].digitStart - run.start,
          groups[b].digitEnd - run.start,
        );
        if (digits.length >= 13 && digits.length <= 19 && luhnPass(digits)) {
          const start = groups[a].digitStart;
          const end = groups[b].digitEnd;
          if (unionStart >= 0 && start < unionEnd) {
            if (end > unionEnd) unionEnd = end;
          } else {
            if (unionStart >= 0) push(out, "CARD", "high", "card.luhn", 40, unionStart, unionEnd);
            unionStart = start;
            unionEnd = end;
          }
        }
        if (digits.length > 19) break;
      }
    }
    if (unionStart >= 0) push(out, "CARD", "high", "card.luhn", 40, unionStart, unionEnd);
  }
}

function scanRoutingAndAccount(text: string, out: Candidate[]): void {
  for (const m of execValues(ROUTING_LABEL_RE, text)) {
    const digits = m.text.replace(/\D/g, "");
    if (abaPass(digits)) {
      push(out, "BANK_ROUTING", "high", "routing.label", 50, m.start, m.end);
    } else {
      // Checksum failed: still masked, low confidence.
      push(out, "BANK_ROUTING", "low", "routing.label-bad", 60, m.start, m.end);
    }
  }
  for (const m of execValues(ACCOUNT_LABEL_RE, text)) {
    push(out, "BANK_ACCOUNT", "high", "account.label", 80, m.start, m.end);
  }
  // An IBAN-shaped value under an "IBAN" label: masked even when mod-97
  // fails (a typo is still the account), low confidence. A valid IBAN is
  // also found by account.iban below, which wins the overlap (high).
  for (const m of execValues(IBAN_LABEL_RE, text)) {
    push(out, "BANK_ACCOUNT", "low", "account.iban-label", 95, m.start, m.end);
  }
  // FOLLOW-UP REVIEW (two IBANs on one line): the greedy class can swallow
  // TWO space-adjacent IBANs into one match, and resuming after the WHOLE
  // match (what execAll does) skipped the second IBAN entirely — a real leak.
  // The loop drives IBAN_RE by hand instead: after a WINNING prefix it
  // resumes at that prefix's END; when NO prefix validates it resumes 4 past
  // the match start (past the country and check digits), so an IBAN that
  // STARTS INSIDE a failed longer match is still found. Linearity holds:
  // every attempt starts only at a token start (the lookbehind), eats at most
  // 40 class characters, every iteration advances lastIndex by ≥ 4, and
  // longestIbanPrefixEnd costs one pass over the match (see its comment) —
  // a 1,000,000-char fill of failed IBAN-shaped chunks stays well under a
  // second even though a new failed match starts every 5 characters.
  IBAN_RE.lastIndex = 0;
  let im: RegExpExecArray | null;
  while ((im = IBAN_RE.exec(text)) !== null) {
    const matchStart = im.index;
    const end = longestIbanPrefixEnd(im[0], matchStart);
    if (end !== null) {
      push(out, "BANK_ACCOUNT", "high", "account.iban", 90, matchStart, end);
      IBAN_RE.lastIndex = end;
    } else {
      IBAN_RE.lastIndex = matchStart + 4;
    }
  }
}

function scanDob(text: string, out: Candidate[]): void {
  DOB_LABEL_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = DOB_LABEL_RE.exec(text)) !== null) {
    if (m[0].length === 0) {
      DOB_LABEL_RE.lastIndex++;
      continue;
    }
    const date = m[1];
    if (!date) continue;
    // The span is the DATE ONLY, not the label.
    const offsetInMatch = m[0].length - date.length;
    if (m[0].endsWith(date)) {
      push(
        out,
        "DOB",
        "high",
        "dob.label",
        100,
        m.index + offsetInMatch,
        m.index + m[0].length,
      );
    }
  }
}

// ─── SECRET shapes ───────────────────────────────────────────────────────────
//
// IMPORTANT: every prefix below is ASSEMBLED FROM PIECES so this source file
// never contains a secret-shaped literal ("-----BEG…", "AKIA"+16, "ghp_"+30,
// "sk-"+16, "eyJ"+10). CI runs a secret scanner over every file; keep it that
// way — never inline a whole prefix or a sample key.

const SK_PREFIX = ["s", "k-"].join("");
const AWS_PREFIX = ["AK", "IA"].join("");
const GH_PREFIX = ["g", "h"].join("");
const SLACK_PREFIX = ["x", "o", "x"].join("");
const JWT_PREFIX = ["ey", "J"].join("");
const PEM_BEGIN = ["-----BEG", "IN [A-Z ]*PRIV", "ATE KEY-----"].join("");
const PEM_END = ["-----E", "ND [A-Z ]*PRIV", "ATE KEY-----"].join("");

const SECRET_SK_RE = new RegExp(SK_PREFIX + "[A-Za-z0-9_-]{16,}", "g");
const SECRET_AWS_RE = new RegExp(AWS_PREFIX + "[0-9A-Z]{16}(?![0-9A-Z])", "g");
const SECRET_GH_RE = new RegExp(GH_PREFIX + "[pousr]_[A-Za-z0-9]{30,}", "g");
const SECRET_SLACK_RE = new RegExp(SLACK_PREFIX + "[bpars]-[A-Za-z0-9-]{10,}", "g");
const SECRET_JWT_RE = new RegExp(
  JWT_PREFIX + "[A-Za-z0-9_-]{5,}\\.[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}(?![A-Za-z0-9_.-])",
  "g",
);
const SECRET_PEM_RE = new RegExp(
  PEM_BEGIN + "(?:\\r?\\n[A-Za-z0-9+/=]{16,})+(?:\\r?\\n" + PEM_END + ")?",
  "g",
);

// compound and run-together spellings ("pass_phrase",
// "passWord" split to "pass Word", "apikey", "private_key", "clientSecret",
// "accessToken") and numbered labels ("password2").
const SECRET_LABEL_WORDS =
  "pass" + J + "(?:word|phrase|code)|passwd|pwd" +
  "|pin(?:" + J + "(?:code|number|no))?" +
  "|(?:api|access|private|secret|client|signing|encryption)" + J + "(?:key|secret)" +
  "|secret" +
  "|(?:(?:access|refresh|auth|id|session|bearer|api)" + J + ")?token" +
  "|bearer";
const SECRET_LABEL_RE = labelRe(SECRET_LABEL_WORDS, "", "gi");
/**
 * A JSON key (as the session's label for a leaf) that NAMES a secret: the
 * label ends with a secret word. The session masks such a string leaf whole,
 * whatever its length or line breaks. "password_hint" or "token count" does
 * not end with one and is not a secret key.
 */
const SECRET_KEY_LABEL_RE = new RegExp(
  "(?:^|[^A-Za-z0-9])(?:" + SECRET_LABEL_WORDS + ")" + LABEL_INDEX + "$",
  "i",
);
export function isSecretKeyLabel(label: string): boolean {
  return typeof label === "string" && label.length <= 400 && SECRET_KEY_LABEL_RE.test(label.trim());
}
const SECRET_VALUE_RE = /[^\s]+/;
const SECRET_TRAILING_PUNCT_RE = /[.,;:)\]"']+$/;
/** The label gap, anchored to the start of the text it is applied to. */
const GAP_ANCHORED_RE = new RegExp("^(?:" + GAP + ")");

// Bounded work per label match: a label's gap and value are searched in fixed
// windows, never in the whole rest of the text, so 10,000 label words in a
// 60 KB input stay fast. The value window also caps a SECRET value at
// LABEL_VALUE_WINDOW (4096) characters.
const LABEL_GAP_WINDOW = 256;
const LABEL_VALUE_WINDOW = 4096;

/**
 * The ONLY text allowed between the end of the label gap and the start of the
 * value: at most 3 characters, each whitespace (including a line break) or an
 * OPENING quote/bracket — " ' ‘ ’ “ ” ( [ < { (plus the other curly quotes
 * U+2018..U+201F). A value that starts further away than that is NOT this
 * label's value: claiming it anyway would build the span from the wrong
 * offset and leak the value's tail.
 */
const LABEL_BRIDGE_RE = new RegExp("^[\\s\"'(\\[<{}\\u2018-\\u201F]{0,3}$");

const MEDICAL_LABEL_RE = labelRe(
  "medical" + J + "record(?:" + J + "(?:number|num\\.?|no\\.?))?|patient" + J + "id|chart" + J + "(?:number|num|no)|mrn",
  "",
  "gi",
);
const ALNUM_DASH_VALUE_RE = /(?<![A-Za-z0-9-])[A-Za-z0-9-]+(?![A-Za-z0-9-])/;
const ALNUM_VALUE_RE = /(?<![A-Za-z0-9])[A-Za-z0-9]+(?![A-Za-z0-9])/;

// The label gap (GAP) already reads "number", "no.", "id", "#" after a
// label; the compound forms below add the run-together JSON keys
// ("memberid", "policyNumber", "passport_no").
const POLICY_LABEL_RE = labelRe(
  "(?:policy|member|subscriber|group|certificate)(?:" + J + "(?:number|num\\.?|no\\.?|nr\\.?|id\\.?))?",
  "",
  "gi",
);

const PASSPORT_LABEL_RE = labelRe("passport(?:" + J + "(?:number|num\\.?|no\\.?|nr\\.?|id\\.?))?", "", "gi");
const LICENSE_LABEL_RE = labelRe(
  "(?:drivers?(?:[’']s)?|driving)[ _\\-]*licen[cs]e(?:" + J + "(?:number|num\\.?|no\\.?|nr\\.?))?",
  "",
  "gi",
);
const EIN_LABEL_RE = labelRe(
  "employer" + J + "identification" + J + "number|federal" + J + "tax" + J + "id|tax" + J + "id|ein|tin",
  "",
  "gi",
);
const EIN_VALUE_RE = /(?<!\d)(?:\d{2}-\d{7}|\d{9})(?!\d)/;
const EIN_BARE_RE = /(?<!\d)\d{2}-\d{7}(?!\d)/g;

// Titles are written "Dr.", "Ms.", … (capitalised) in real text, so the title
// alternation carries its own case; the regex stays case-sensitive so the NAME
// parts below it only match capitalised words.
const NAME_TITLED_RE =
  /\b(?:[Dd]r|[Mm]r|[Mm]rs|[Mm]s|[Mm]x|[Pp]rof)\.\s+[A-Z][a-z'’-]+(?:\s+[A-Z][a-z'’-]+){0,2}\b/g;
const NAME_RUN_RE = /\b[A-Z][a-z'’-]+(?:[ \t][A-Z][a-z'’-]+)*/g;

const EMAIL_RE =
  /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}(?![A-Za-z])/g;

// Phone separators: the full separator class (ASCII "-. /", the Unicode dashes
// U+2010..U+2015 and U+2212, and the spaces U+00A0/U+2007/U+202F). The
// characters inside the class below are written literally rather than escaped.
const PSEP = "[-. /_‐-―−   ]";
const PHONE_FMT_RE = new RegExp(
  "(?<!\\d)(?:\\+?1" + PSEP + ")?(?:\\(\\d{3}\\)" + PSEP + "?\\d{3}" + PSEP + "?\\d{4}|\\d{3}" + PSEP + "\\d{3}" + PSEP + "?\\d{4})(?!\\d)",
  "g",
);
// Group 1 captures the NUMBER (the span is the value only — the card requires
// a phone span to start at the value, not at a preceding word or label).
const PHONE_LABEL_RE = labelRe(
  "(?:cell" + J + ")?phone(?:" + J + "(?:number|num\\.?|no\\.?))?|tel|telephone|mobile|cell|fax|call",
  GAP + "(?<!\\d)(\\d{3}[-. _‐-―−]\\d{4}|\\(\\d{3}\\)" + PSEP + "?\\d{3}" + PSEP + "?\\d{4}|\\d{3}" + PSEP + "\\d{3}" + PSEP + "?\\d{4})(?!\\d)",
  "gi",
);

const ST_TYPE =
  "(?:Street|Avenue|Road|Boulevard|Lane|Drive|Court|Way|Terrace|Place|Circle|Parkway|Highway|St|Ave|Rd|Blvd|Ln|Dr|Ct|Ter|Pl|Cir|Pkwy|Hwy)";
// Bounded inner quantifiers only: a `+` nested inside `{0,3}` backtracks
// catastrophically on long digit runs (the card forbids nested quantifiers).
//
// DEFECT FIX (quadratic time): even bounded, `(?:[ ]?X{1,20}){0,3}` explores
// ~21³ length combinations at EVERY digit start when the tail fails — 1.3 s on
// 60 KB of "1-1-1-…". Every match must contain "[ ]" + ST_TYPE within
// 6 digits + 3 × 21 inner chars + the space = 70 chars of its start, so the
// leading lookahead below is a NECESSARY condition: it rejects a start in
// O(70) and provably never changes which spans match.
const ADDR_RE = new RegExp(
  "(?<!\\d)(?=[\\s\\S]{0,70}[ ]" + ST_TYPE + ")" +
    "\\d{1,6}(?:[ ]?[A-Za-z0-9'’.-]{1,20}){0,3}[ ]" +
    ST_TYPE +
    "\\.?(?![A-Za-z])" +
    "(?:[ ](?:Apt|Apartment|Suite|Ste|Unit|Room|Rm|Floor|Fl|Bldg|Building|#)\\.?[ ]?[A-Za-z0-9-]{1,6}\\.?)?" +
    "(?:,[ ]?(?:[A-Za-z.-]{1,20}[ ]){0,3}[A-Za-z.-]{1,20},[ ]?[A-Z]{2}[ ]+\\d{5}(?:-\\d{4})?)?",
  "g",
);

const IPV4_RE = /(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?!\d)(?!\.\d)/g;
const IPV6_CANDIDATE_RE = /(?<![0-9A-Fa-f:.])[0-9A-Fa-f:]{4,45}(?![0-9A-Fa-f:.])/g;

const URL_RE = /https?:\/\/[^\s<>"']+/g;
const URL_TRAILING = /[.,;:)\]]+$/;

const DIGIT_RUN_RE = /\d+/g;

// ─── Scan: rule groups 6-16 ──────────────────────────────────────────────────

function scanSecret(text: string, out: Candidate[]): void {
  for (const re of [SECRET_SK_RE, SECRET_AWS_RE, SECRET_GH_RE, SECRET_SLACK_RE, SECRET_JWT_RE, SECRET_PEM_RE]) {
    for (const m of execAll(re, text)) {
      push(out, "SECRET", "high", "secret.shape", 110, m.start, m.end);
    }
  }
  scanSecretLabels(text, out);
}

const QUOTE_CLOSE: Readonly<Record<string, string>> = {
  '"': '"', "'": "'", "“": "”", "‘": "’", "”": "”", "’": "’",
};
/** ", user:" / "; pin =" — the next key on the same line ends a colon value. */
const NEXT_KEY_RE = /^[,;][ \t]+[A-Za-z][A-Za-z0-9_ .-]{0,30}?[ \t]*[:=]/;

/**
 * Labelled secrets (multi-word values).
 *   - "label: value" (a colon in the label gap, the session's JSON segment
 *     shape too): the value is the REST OF THE LINE, a phrase such as
 *     "correct horse battery staple" included, cut before a following
 *     ", key:" / "; key=" and stripped of trailing punctuation; a quoted
 *     value is the text inside its quotes. The value starts right after the
 *     colon, so a gap word ("code", "id", "is") cannot eat its first word.
 *   - any other gap ("password is x", "token=x"): one word, as before.
 * Unquoted values must be 4+ characters; a quoted one 1+. After a colon
 * value the label search resumes past it, so every character is read by at
 * most one value scan (linear on a 1,000,000-character line of labels).
 */
function scanSecretLabels(text: string, out: Candidate[]): void {
  SECRET_LABEL_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = SECRET_LABEL_RE.exec(text)) !== null) {
    if (m[0].length === 0) {
      SECRET_LABEL_RE.lastIndex++;
      continue;
    }
    const afterLabel = m.index + m[0].length;
    const gapMatch = text.slice(afterLabel, afterLabel + LABEL_GAP_WINDOW).match(GAP_ANCHORED_RE);
    const gap = gapMatch ? gapMatch[0] : "";
    const colon = gap.lastIndexOf(":");
    if (colon >= 0 && gap.indexOf("=", colon) < 0) {
      const taken = colonSecretValue(text, afterLabel + colon + 1);
      if (taken) {
        push(out, "SECRET", "high", "secret.label", 120, taken.start, taken.end);
        if (taken.end > SECRET_LABEL_RE.lastIndex) SECRET_LABEL_RE.lastIndex = taken.end;
        continue;
      }
    }
    // One word: the value runs to the next whitespace, minus trailing
    // punctuation, and must be 4+ characters.
    const valueStart = afterLabel + gap.length;
    const window = text.slice(valueStart, valueStart + LABEL_VALUE_WINDOW);
    const vm = SECRET_VALUE_RE.exec(window);
    if (!vm) continue;
    const value = vm[0].replace(SECRET_TRAILING_PUNCT_RE, "");
    if (value.length < 4) continue;
    if (!LABEL_BRIDGE_RE.test(window.slice(0, vm.index))) continue;
    push(out, "SECRET", "high", "secret.label", 120, valueStart + vm.index, valueStart + vm.index + value.length);
  }
}

/** The value after "label:" at `from` (see scanSecretLabels), or null. */
function colonSecretValue(text: string, from: number): { start: number; end: number } | null {
  const limit = Math.min(text.length, from + LABEL_VALUE_WINDOW);
  let i = from;
  while (i < limit && (text[i] === " " || text[i] === "\t")) i++;
  // At most one line break before the value ("password:\n  hunter2").
  if (i < limit && (text[i] === "\n" || text[i] === "\r")) {
    if (text[i] === "\r" && text[i + 1] === "\n") i++;
    i++;
    while (i < limit && (text[i] === " " || text[i] === "\t")) i++;
  }
  if (i >= limit || text[i] === "\n" || text[i] === "\r") return null;
  const close = QUOTE_CLOSE[text[i]!];
  if (close !== undefined) {
    let j = i + 1;
    while (j < limit && text[j] !== close && text[j] !== "\n" && text[j] !== "\r") j++;
    if (j < limit && text[j] === close && j > i + 1) return { start: i + 1, end: j };
    // No closing quote on the line: the rest of the line, quote included.
  }
  let end = i;
  while (end < limit && text[end] !== "\n" && text[end] !== "\r") {
    if ((text[end] === "," || text[end] === ";") && NEXT_KEY_RE.test(text.slice(end, end + 40))) break;
    end++;
  }
  while (end > i && /[\s.,;:)\]"'’”]/.test(text[end - 1]!)) end--;
  if (end - i < 4) return null;
  return { start: i, end };
}

function hasDigit(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charAt(i);
    if (c >= "0" && c <= "9") return true;
  }
  return false;
}

/**
 * Scan a "label … value" rule. The value matcher runs on a bounded window
 * starting after the label gap and must report WHERE in that window the value
 * matched (`index`); the span runs from valueStart + index, NOT from
 * valueStart — a matcher that skips leading punctuation (quotes, brackets,
 * a line break) used to shift the span left and leave the value's tail
 * unmasked. A match is claimed only when the bridge between the gap and the
 * match is allowed by LABEL_BRIDGE_RE.
 */
function scanLabelledValue(
  text: string,
  labelRe: RegExp,
  out: Candidate[],
  category: MaskCategory,
  rule: string,
  order: number,
  valueMatcher: (window: string) => { value: string; length: number; index: number } | null,
): void {
  labelRe.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = labelRe.exec(text)) !== null) {
    const afterLabel = m.index + m[0].length;
    const gapMatch = text
      .slice(afterLabel, afterLabel + LABEL_GAP_WINDOW)
      .match(GAP_ANCHORED_RE);
    const valueStart = afterLabel + (gapMatch ? gapMatch[0].length : 0);
    const window = text.slice(valueStart, valueStart + LABEL_VALUE_WINDOW);
    const found = valueMatcher(window);
    if (!found) continue;
    const bridge = window.slice(0, found.index);
    if (!LABEL_BRIDGE_RE.test(bridge)) continue;
    const start = valueStart + found.index;
    push(out, category, "high", rule, order, start, start + found.length);
  }
}

function scanMedicalAndPolicy(text: string, out: Candidate[]): void {
  scanLabelledValue(text, MEDICAL_LABEL_RE, out, "MEDICAL_ID", "medical.label", 130, (window) => {
    const vm = ALNUM_DASH_VALUE_RE.exec(window);
    if (!vm || vm[0].length < 5 || vm[0].length > 15 || !hasDigit(vm[0])) return null;
    return { value: vm[0], length: vm[0].length, index: vm.index };
  });
  scanLabelledValue(text, POLICY_LABEL_RE, out, "POLICY_ID", "policy.label", 140, (window) => {
    const vm = ALNUM_DASH_VALUE_RE.exec(window);
    if (!vm || vm[0].length < 4 || vm[0].length > 20 || !hasDigit(vm[0])) return null;
    return { value: vm[0], length: vm[0].length, index: vm.index };
  });
}

function scanGov(text: string, out: Candidate[]): void {
  scanLabelledValue(text, PASSPORT_LABEL_RE, out, "GOV_ID", "gov.passport", 150, (window) => {
    const vm = ALNUM_VALUE_RE.exec(window);
    if (!vm || vm[0].length < 6 || vm[0].length > 9 || !hasDigit(vm[0])) return null;
    return { value: vm[0], length: vm[0].length, index: vm.index };
  });
  scanLabelledValue(text, LICENSE_LABEL_RE, out, "GOV_ID", "gov.license", 160, (window) => {
    const vm = ALNUM_DASH_VALUE_RE.exec(window);
    if (!vm || vm[0].length < 5 || vm[0].length > 19 || !hasDigit(vm[0])) return null;
    return { value: vm[0], length: vm[0].length, index: vm.index };
  });
  scanLabelledValue(text, EIN_LABEL_RE, out, "GOV_ID", "gov.ein", 170, (window) => {
    const vm = EIN_VALUE_RE.exec(window);
    if (!vm) return null;
    return { value: vm[0], length: vm[0].length, index: vm.index };
  });
  for (const m of execAll(EIN_BARE_RE, text)) {
    push(out, "GOV_ID", "low", "gov.ein-bare", 180, m.start, m.end);
  }
}

function scanHealth(text: string, out: Candidate[]): void {
  for (const m of execAll(HEALTH_LEXICON_RE, text)) {
    push(out, "HEALTH", "low", "health.lexicon", 190, m.start, m.end);
  }
  for (const m of execAll(SURGERY_RE, text)) {
    push(out, "HEALTH", "low", "health.lexicon", 191, m.start, m.end);
  }
  for (const m of execAll(HEALTH_SUFFIX_RE, text)) {
    if (m.text.length >= 6) {
      push(out, "HEALTH", "low", "health.suffix", 192, m.start, m.end);
    }
  }
}

function scanPersonName(text: string, out: Candidate[]): void {
  for (const m of execAll(NAME_TITLED_RE, text)) {
    push(out, "PERSON_NAME", "low", "name.titled", 210, m.start, m.end);
  }
  for (const run of execAll(NAME_RUN_RE, text)) {
    const words: Array<{ start: number; end: number; word: string }> = [];
    let i = 0;
    while (i < run.text.length) {
      let j = i;
      while (j < run.text.length && run.text.charAt(j) !== " " && run.text.charAt(j) !== "\t") j++;
      words.push({ start: run.start + i, end: run.start + j, word: run.text.slice(i, j) });
      i = j + 1;
    }
    for (let a = 0; a + 1 < words.length; a++) {
      if (NAME_STOPWORDS.has(words[a].word.toLowerCase())) continue;
      let last = Math.min(a + 3, words.length); // 2 or 3 words
      // "Release Date" and "Unit Number" are headings. "Jo Smith Account" is still Jo Smith.
      const heading = words.slice(a, last).findIndex((w) => HEADING_WORDS.has(w.word.toLowerCase()));
      if (heading >= 0) last = a + heading;
      if (last - a < 2) continue;
      push(
        out,
        "PERSON_NAME",
        "low",
        "name.caps",
        220,
        words[a].start,
        words[last - 1].end,
      );
    }
  }
}

function scanContact(text: string, out: Candidate[]): void {
  for (const m of execAll(EMAIL_RE, text)) {
    push(out, "EMAIL", "high", "email", 230, m.start, m.end);
  }
  for (const m of execAll(PHONE_FMT_RE, text)) {
    push(out, "PHONE", "high", "phone.fmt", 240, m.start, m.end);
  }
  // Labelled phone: span is the captured NUMBER at the tail of the match, not
  // the label word before it.
  PHONE_LABEL_RE.lastIndex = 0;
  let pm: RegExpExecArray | null;
  while ((pm = PHONE_LABEL_RE.exec(text)) !== null) {
    if (pm[0].length === 0) {
      PHONE_LABEL_RE.lastIndex++;
      continue;
    }
    const value = pm[1];
    if (value) {
      push(out, "PHONE", "high", "phone.label", 250, pm.index + pm[0].length - value.length, pm.index + pm[0].length);
    }
  }
}

function scanAddressIpUrl(text: string, out: Candidate[]): void {
  for (const m of execAll(ADDR_RE, text)) {
    push(out, "ADDRESS", "high", "address.street", 270, m.start, m.end);
  }
  for (const m of execAll(IPV4_RE, text)) {
    const parts = m.text.split(".");
    let ok = true;
    for (const p of parts) {
      const n = Number(p);
      if (!Number.isInteger(n) || n < 0 || n > 255) {
        ok = false;
        break;
      }
    }
    if (ok) push(out, "IP_ADDRESS", "high", "ip.v4", 280, m.start, m.end);
  }
  for (const m of execAll(IPV6_CANDIDATE_RE, text)) {
    if (ipv6Pass(m.text)) {
      push(out, "IP_ADDRESS", "high", "ip.v6", 281, m.start, m.end);
    }
  }
  for (const m of execAll(URL_RE, text)) {
    let end = m.end;
    const stripped = m.text.replace(URL_TRAILING, "");
    end = m.start + stripped.length;
    if (end > m.start) push(out, "URL", "high", "url", 290, m.start, end);
  }
}

function ipv6Pass(s: string): boolean {
  if (s.includes("::")) {
    const halves = s.split("::");
    if (halves.length !== 2) return false;
    const left = halves[0].length > 0 ? halves[0].split(":") : [];
    const right = halves[1].length > 0 ? halves[1].split(":") : [];
    const groups = [...left, ...right];
    if (groups.length < 3 || groups.length > 7) return false;
    return groups.every((g) => /^[0-9A-Fa-f]{1,4}$/.test(g));
  }
  const groups = s.split(":");
  return groups.length === 8 && groups.every((g) => /^[0-9A-Fa-f]{1,4}$/.test(g));
}

// ─── Bare digit runs ─────────────────────────────────────────────────────────
//
// ssn.bare / phone.bare10 fire only on a maximal run of EXACTLY 9 / 10 digits
// that NO other rule claimed, and routing.near-account on an unclaimed 9-digit
// ABA-valid run near an account label or a BANK_ACCOUNT span. "Claimed" means
// a span KEPT by the overlap resolution of the labelled rules.

interface Interval {
  start: number;
  end: number;
}

// ─── Claimed-cell coverage ───────────────────────────────────────────────────
//
// DEFECT FIX (quadratic time): overlap resolution used to compare every
// candidate with every already-kept span (O(n × k)) and scanBareRuns ran
// `claimed.some(...)` for every digit run — on a mailbox of "1-1-1-…" that was
// over a second of CPU, a denial of service. Both now use a COVERAGE ARRAY (a
// Uint8Array of the working copy's length — chosen over a binary search on a
// sorted span list because it makes both the test and the mark O(span length)
// with no ordering to maintain). Each kept/claimed span marks its cells; a
// candidate clashes iff some cell in its range is already marked, which is
// exactly the answer the old pairwise interval test gave.

interface Coverage {
  /** True iff any cell in [start, end) is already claimed. */
  isClaimed(start: number, end: number): boolean;
  /** Claim every cell in [start, end). */
  claim(start: number, end: number): void;
}

function newCoverage(textLength: number): Coverage {
  const marked = new Uint8Array(textLength);
  return {
    isClaimed(start, end) {
      for (let i = start; i < end; i++) {
        if (marked[i] === 1) return true;
      }
      return false;
    },
    claim(start, end) {
      for (let i = start; i < end; i++) marked[i] = 1;
    },
  };
}

function scanBareRuns(text: string, kept: Candidate[]): Candidate[] {
  const out: Candidate[] = [];
  const claimed = newCoverage(text.length);
  for (const c of kept) claimed.claim(c.start, c.end);

  const accountAnchors: Interval[] = [];
  for (const m of execAll(ACCOUNT_LABEL_ONLY_RE, text)) {
    accountAnchors.push({ start: m.start, end: m.end });
  }
  for (const c of kept) {
    if (c.category === "BANK_ACCOUNT") accountAnchors.push({ start: c.start, end: c.end });
  }
  // REQUIRED FIX (pairwise scan → linear): the old
  // `accountAnchors.some(...)` compared EVERY 9-digit run with EVERY anchor —
  // on a 1,000,000-char text of "account " labels plus ABA-valid
  // "021000021 " runs that is ~50k × ~62.5k ≈ 3e9 comparisons (measured
  // seconds). The anchors are now sorted by start ONCE, and because the digit
  // runs arrive from execAll in ascending order, a MOVING POINTER admits each
  // anchor whose start is inside the run's window (a.start <= run.end + 40)
  // while carrying only the MAXIMUM end among those admitted — the answer to
  // the old predicate (∃ anchor: run.start − 40 <= a.end && a.start <=
  // run.end + 40) in amortised O(1) per run, with the SAME inclusive edges.
  accountAnchors.sort((a, b) => a.start - b.start || a.end - b.end);
  let anchorHi = -1; // index of the last admitted anchor
  let anchorMaxEnd = -1; // max a.end among anchors[0..anchorHi]
  const nearAccount = (run: Interval): boolean => {
    while (
      anchorHi + 1 < accountAnchors.length &&
      accountAnchors[anchorHi + 1]!.start <= run.end + 40
    ) {
      anchorHi += 1;
      if (accountAnchors[anchorHi]!.end > anchorMaxEnd) {
        anchorMaxEnd = accountAnchors[anchorHi]!.end;
      }
    }
    // with no anchor admitted yet, anchorMaxEnd is still -1,
    // and "-1 >= run.start - 40" held for every run in the first 40
    // characters: an ABA-valid 9-digit run there read as routing near an
    // account with no account in sight, and a known SSN met that way got a
    // second, BANK_ROUTING placeholder.
    return anchorHi >= 0 && anchorMaxEnd >= run.start - 40;
  };

  // routing.near-account first (it is the more specific reading of a bare
  // 9-digit run), then ssn.bare, then phone.bare10 — each claims its run.
  for (const run of execAll(DIGIT_RUN_RE, text)) {
    if (run.text.length !== 9) continue;
    if (claimed.isClaimed(run.start, run.end)) continue;
    if (abaPass(run.text) && nearAccount(run)) {
      push(out, "BANK_ROUTING", "low", "routing.near-account", 70, run.start, run.end);
      claimed.claim(run.start, run.end);
    }
  }
  for (const run of execAll(DIGIT_RUN_RE, text)) {
    if (claimed.isClaimed(run.start, run.end)) continue;
    if (run.text.length === 9) {
      // A bare 9-digit run with no label and no other claim: fail closed.
      push(out, "SSN", "low", "ssn.bare", 30, run.start, run.end);
      claimed.claim(run.start, run.end);
    } else if (run.text.length === 10) {
      push(out, "PHONE", "low", "phone.bare10", 260, run.start, run.end);
      claimed.claim(run.start, run.end);
    }
  }
  return out;
}

// ─── Overlap resolution ──────────────────────────────────────────────────────
//
// Keep a non-overlapping set: prefer high over low, then the longer span, then
// the earlier rule in the card's list, then the earlier start, then the rule
// name. A candidate that clashes with an already-kept span is TRIMMED, not
// dropped: the old rule discarded the whole loser, which let
// the loser's value show AROUND the winner — a PERSON_NAME run "Margaret
// Lantern Whitfield" against a custom literal "Lantern" read back as
// "Margaret [CUSTOM] Whitfield". Now each uncovered REMAINDER of the loser
// stays masked as its own span (same category, confidence and rule), with
// whitespace trimmed off its edges; a remainder that is empty after trimming
// (and a loser entirely covered by winners) disappears. This is also the
// property that makes "adding an item can never reduce what is masked": the
// covered NON-WHITESPACE offsets of the result are a superset of any single
// span's — only WHITESPACE at a remainder's edges can become uncovered
// ("Margaret Lantern" with an added literal "Margaret" uncovers the space at
// offset 8), and a bare space between masked words leaks nothing. Do NOT
// change this trim without re-deriving the owner-gate argument for add-only
// saves: the relax rule in routes/admin-workspace-masking.ts leans on exactly
// this property. Clash
// testing uses the COVERAGE ARRAY (see the claimed-cell coverage section
// above) so the pass stays linear-ish in the number × length of candidates.

function isWsChar(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === "\f" || ch === "\v";
}

function resolveOverlaps(candidates: readonly Candidate[], text: string): Candidate[] {
  const sorted = [...candidates].sort((a, b) => {
    if (a.confidence !== b.confidence) return a.confidence === "high" ? -1 : 1;
    const lenDiff = b.end - b.start - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    if (a.order !== b.order) return a.order - b.order;
    if (a.start !== b.start) return a.start - b.start;
    return a.rule < b.rule ? -1 : a.rule > b.rule ? 1 : 0;
  });
  const covered = newCoverage(text.length);
  const kept: Candidate[] = [];
  for (const c of sorted) {
    if (!covered.isClaimed(c.start, c.end)) {
      covered.claim(c.start, c.end);
      kept.push(c);
      continue;
    }
    // Clashes: keep every uncovered remainder as its own span.
    let i = c.start;
    while (i < c.end) {
      if (covered.isClaimed(i, i + 1)) {
        i++;
        continue;
      }
      let j = i;
      while (j < c.end && !covered.isClaimed(j, j + 1)) j++;
      let start = i;
      let end = j;
      while (start < end && isWsChar(text.charAt(start))) start++;
      while (end > start && isWsChar(text.charAt(end - 1))) end--;
      // A broad rule can leave a scrap such as "is". Once learned, it would be hidden everywhere.
      const scrap = /^(?:near|shape)\./.test(c.rule) && !/\d|\p{L}{4}/u.test(text.slice(start, end));
      if (end > start && !scrap) {
        covered.claim(start, end);
        kept.push({ ...c, start, end });
      }
      i = j;
    }
  }
  return kept.sort((a, b) => a.start - b.start || a.end - b.end);
}

// ─── The detector ────────────────────────────────────────────────────────────

function scanLabelledRules(text: string): Candidate[] {
  const out: Candidate[] = [];
  scanSsn(text, out);
  scanCard(text, out);
  scanRoutingAndAccount(text, out);
  scanDob(text, out);
  scanSecret(text, out);
  scanMedicalAndPolicy(text, out);
  scanGov(text, out);
  scanHealth(text, out);
  scanPersonName(text, out);
  scanContact(text, out);
  scanAddressIpUrl(text, out);
  return out;
}

/** Options for detectSensitive. `custom` is absent on every existing caller. */
export interface DetectSensitiveOptions {
  /**
   * The company's compiled custom patterns (validated before they
   * can reach here: no backreference, no lookaround, no nested quantifier,
   * no empty match, and timed in a worker). The regexes are shared and carry
   * the /g flag; execAll() resets lastIndex, so reuse across calls is safe.
   */
  custom?: readonly CompiledPattern[];
  /** Set while looking inside decoded text, so decoding never goes deeper than one level. */
  insideEncoded?: boolean;
}

/**
 * Scan the compiled custom patterns. Every match becomes a
 * candidate with the item's category and confidence and the rule
 * "custom:<index>", and joins the SAME candidate pool as the built-in rules —
 * so the existing overlap resolution (high beats low, longer wins, …) and the
 * bare-run claiming both see it. Rule order 5 (before every built-in) makes a
 * custom span win a rule-order tie: the company typed it, so it wins.
 */
function scanCustomPatterns(
  text: string,
  custom: readonly CompiledPattern[] | undefined,
  out: Candidate[],
): void {
  if (!custom || custom.length === 0) return;
  for (const compiled of custom) {
    for (const m of execAll(compiled.regex, text)) {
      push(
        out,
        compiled.category,
        compiled.confidence,
        `custom:${compiled.index}`,
        5,
        m.start,
        m.end,
      );
    }
  }
}

/**
 * Find sensitive values in free text. Returns spans (category, confidence,
 * start, end, rule) sorted by start and non-overlapping; start/end are offsets
 * into the ORIGINAL string. Never logs, never returns the value.
 *
 * THROWS on an internal error: an exception must not be
 * flattened into "spans found so far" or [] — that reads as "nothing
 * sensitive" and lets text through. That includes a NON-STRING input, which
 * throws the fixed Error "mask_detector_bad_input" (no text echo); only a
 * genuinely empty string answers []. The CALLER must treat a throw exactly
 * like a timeout: masking unavailable, fail closed.
 */
export function detectSensitive(
  text: string,
  opts?: DetectSensitiveOptions,
): MaskSpan[] {
  // No catch on purpose: the old catch returned the spans
  // found so far, which a caller could read as a COMPLETE scan. An internal
  // error now propagates; every caller maps it to "mask unavailable".
  if (typeof text !== "string") {
    // Bad input is an ERROR, never "nothing sensitive" — the last remaining spot that flattened a failure into [].
    throw new Error("mask_detector_bad_input");
  }
  const result: MaskSpan[] = [];
  if (text.length === 0) return result;
  const work = normalise(text);
  if (work.text.length === 0) return result;
  const labelled = scanLabelledRules(work.text);
  scanCustomPatterns(work.text, opts?.custom, labelled);
  if (!opts?.insideEncoded) {
    const inside = (decoded: string): MaskCategory | null =>
      detectSensitive(decoded, { ...opts, insideEncoded: true })[0]?.category ?? null;
    for (const c of scanExtras(work.text, inside)) {
      push(labelled, c.category, c.confidence, c.rule, 300, c.start, c.end);
    }
    const mended = mendScan(work.text);
    if (mended !== work.text) {
      labelled.push(...scanLabelledRules(mended));
      const extras: ExtraCatch[] = [];
      scanNearWords(mended, extras);
      for (const c of extras) push(labelled, c.category, c.confidence, c.rule, 300, c.start, c.end);
    }
  }
  const keptLabelled = resolveOverlaps(labelled, work.text);
  const bare = scanBareRuns(work.text, keptLabelled);
  const all = resolveOverlaps([...labelled, ...bare], work.text);
  for (const c of all) {
    const orig = toOriginalSpan(work, c.start, c.end);
    if (!orig) continue;
    result.push({
      category: c.category,
      confidence: c.confidence,
      start: orig.start,
      end: orig.end,
      rule: c.rule,
    });
  }
  result.sort((a, b) => a.start - b.start || a.end - b.end);
  return result;
}
