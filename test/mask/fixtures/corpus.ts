// ─── labelled fake-sensitive-data corpus for detector evals ────
//
// WHAT THIS IS: a test-only corpus of labelled cases used to MEASURE mask / PHI
// detectors (per-category recall, coverage and precision). The scoring harness
// lives in ../mask-eval.ts and the tests in ../mask-detector-eval.test.ts; one
// of those tests pins today's results for the existing phi-guard detector as
// the baseline a later card must beat. The corpus is deliberately
// NOT tuned to any detector: a case is labelled for what a honest masking
// control MUST catch, so a detector miss shows up as a recall/coverage gap —
// and a miss here stands for a data leak.
//
// EVERY VALUE IN THIS FILE IS FAKE. Nothing is copied from any client,
// database, brain dump, .env file, ticket or real message, and nothing like
// that may ever be added: no real names, mailboxes, phone numbers, policy
// numbers, account numbers or message text. How the fakes stay fake:
//   - SSNs come only from the SSA advertising range 987-65-4320..987-65-4329
//     (never issued to a real person).
//   - Card numbers are only the published test cards in PUBLISHED_TEST_CARDS.
//   - Routing numbers are invented and merely pass the ABA checksum.
//   - The two IBANs are the published IBAN format examples.
//   - Names are obviously invented ("Pat Example", "Morgan Testwood").
//   - Emails use only example.com / example.org / example.net; phones only the
//     555-0100..555-0199 fictional range; IPs only TEST-NET blocks
//     (192.0.2.x, 198.51.100.x, 203.0.113.x); URLs only https://example.com/…
//   - Street addresses are invented (fictional towns, real-format ZIPs).
//   - Secret-shaped values (credentials, API keys, tokens, JWTs, private-key
//     header lines) are ASSEMBLED AT RUNTIME from short, low-entropy pieces so
//     no literal secret string ever appears in this file — CI runs a secret
//     scanner over every file and must stay green.

export interface MaskCorpusExpected {
  category: MaskEvalCategory;
  /** Exact substring of the case text that the detector must account for. */
  value: string;
  /** 0-based nth occurrence of `value` in the text (default 0). */
  occurrence?: number;
}

export interface MaskCorpusCase {
  id: string;
  text: string;
  expected: MaskCorpusExpected[];
  note?: string;
}

export const MASK_EVAL_CATEGORIES = [
  "SSN",
  "GOV_ID",
  "CARD",
  "BANK_ROUTING",
  "BANK_ACCOUNT",
  "DOB",
  "SECRET",
  "MEDICAL_ID",
  "POLICY_ID",
  "HEALTH",
  "PERSON_NAME",
  "EMAIL",
  "PHONE",
  "ADDRESS",
  "IP_ADDRESS",
  "URL",
] as const;

export type MaskEvalCategory = (typeof MASK_EVAL_CATEGORIES)[number];

/** The only card numbers allowed in the corpus — all published test cards. */
export const PUBLISHED_TEST_CARDS: readonly string[] = [
  "4111111111111111",
  "4242424242424242",
  "4000056655665556",
  "5555555555554444",
  "5105105105105100",
  "378282246310005",
  "371449635398431",
  "6011111111111117",
];

// ─── Runtime-assembled fake secrets ─────────────────────────────────────────
// No literal secret-shaped string appears below. Each value is joined from
// short pieces, and the entropy-bearing part is a plain counting pattern.

const portalPassword = ["Granite", "-Otter-", "92"].join("");
const stagingPassword = ["midnight", "-cactus-", "77"].join("");
const vaultPassphrase = ["blue-", "harbor-", "quartz-", "lantern"].join("");
const openAiStyleKey = ["s", "k-", "1234567890abcdef".repeat(2)].join("");
const awsStyleKeyId = ["AK", "IA", "0123456789ABCDEF".slice(0, 16)].join("");
const ghStyleToken = ["gh", "p_", "0123456789abcdef".repeat(3).slice(0, 36)].join("");
const jwtHeaderPart = ["ey", "JhbGciOiJIUzI1NiJ9"].join("");
const jwtPayloadPart = ["c3", "ViIjoxMjM0NTY3ODkwIn0"].join("");
const jwtSignaturePart = "0123456789abcdefghijklmnop".slice(0, 24);
const fakeJwt = [jwtHeaderPart, jwtPayloadPart, jwtSignaturePart].join(".");
const pemHeaderLine = ["-----BEG", "IN FAKE PRIV", "ATE KEY-----"].join("");
// Letters interleaved so the fake body has no long digit run (a run of zeros
// would read as a Luhn-valid card number to corpus integrity checks).
const pemBodyLine = `MIIB${"00SAMPLE".repeat(3)}`;

export const MASK_CORPUS: readonly MaskCorpusCase[] = [
  // ── SSN (SSA advertising range only) ──────────────────────────────────────
  { id: "ssn-01", text: "SSN: 987-65-4321 on file.", expected: [{ category: "SSN", value: "987-65-4321" }], note: "dashed" },
  { id: "ssn-02", text: "the number is 987 65 4322 for the record", expected: [{ category: "SSN", value: "987 65 4322" }], note: "spaced" },
  { id: "ssn-03", text: "SSN 987654323", expected: [{ category: "SSN", value: "987654323" }], note: "labelled, no separators" },
  {
    id: "ssn-04",
    text: "two entries: 987-65-4324 and 987-65-4325 on the same form",
    expected: [
      { category: "SSN", value: "987-65-4324" },
      { category: "SSN", value: "987-65-4325" },
    ],
    note: "two in one text",
  },
  { id: "ssn-05", text: "987-65-4326 is at the start of the note", expected: [{ category: "SSN", value: "987-65-4326" }], note: "at start of text" },
  { id: "ssn-06", text: "at the end of the note: 987-65-4327", expected: [{ category: "SSN", value: "987-65-4327" }], note: "at end of text" },
  {
    id: "ssn-07",
    text: "records list SSN 987-65-\n4328 for this client",
    expected: [{ category: "SSN", value: "987-65-\n4328" }],
    note: "split across a line break",
  },
  { id: "ssn-08", text: "the older system wrote it 987.65.4329", expected: [{ category: "SSN", value: "987.65.4329" }], note: "dot separators" },

  // ── CARD (published test cards only) ──────────────────────────────────────
  { id: "card-01", text: "Card 4111 1111 1111 1111 was charged.", expected: [{ category: "CARD", value: "4111 1111 1111 1111" }], note: "spaced 4-4-4-4" },
  { id: "card-02", text: "card on file 4242-4242-4242-4242 needs renewal", expected: [{ category: "CARD", value: "4242-4242-4242-4242" }], note: "dashed 4-4-4-4" },
  { id: "card-03", text: "card 4000056655665556 run together", expected: [{ category: "CARD", value: "4000056655665556" }], note: "16 digits, no separators" },
  { id: "card-04", text: "Amex 378282246310005 declined twice", expected: [{ category: "CARD", value: "378282246310005" }], note: "15-digit Amex test card" },
  { id: "card-05", text: "amex test 371449635398431 also declined", expected: [{ category: "CARD", value: "371449635398431" }], note: "Amex test card" },
  { id: "card-06", text: "discover 6011111111111117 on the saved profile", expected: [{ category: "CARD", value: "6011111111111117" }], note: "Discover test card" },
  { id: "card-07", text: "5555555555554444 is the corporate card", expected: [{ category: "CARD", value: "5555555555554444" }], note: "Mastercard test card, run together" },
  { id: "card-08", text: "the client paid with 5105105105105100 last time.", expected: [{ category: "CARD", value: "5105105105105100" }], note: "inside a sentence" },

  // ── BANK_ROUTING (invented, ABA checksum valid) ───────────────────────────
  { id: "route-01", text: "Routing number: 012345672 for the wire", expected: [{ category: "BANK_ROUTING", value: "012345672" }], note: "labelled routing" },
  { id: "route-02", text: "ABA 123456780 is the transit code for the bank", expected: [{ category: "BANK_ROUTING", value: "123456780" }], note: "labelled ABA" },
  { id: "route-03", text: "RTN: 111118111 on the deposit slip", expected: [{ category: "BANK_ROUTING", value: "111118111" }], note: "labelled RTN" },
  {
    id: "route-04",
    text: "routing 098765438 account 000123456789",
    expected: [
      { category: "BANK_ROUTING", value: "098765438" },
      { category: "BANK_ACCOUNT", value: "000123456789" },
    ],
    note: "bare routing next to an account number",
  },
  { id: "route-05", text: "bank RTN 102406803 for direct deposit", expected: [{ category: "BANK_ROUTING", value: "102406803" }], note: "bare RTN with cue word" },

  // ── BANK_ACCOUNT ──────────────────────────────────────────────────────────
  { id: "acct-01", text: "Account number: 000123456789 at the bank", expected: [{ category: "BANK_ACCOUNT", value: "000123456789" }], note: "labelled account number" },
  { id: "acct-02", text: "Acct # 4455667788 for the utility", expected: [{ category: "BANK_ACCOUNT", value: "4455667788" }], note: "Acct # style" },
  { id: "acct-03", text: "IBAN GB82 WEST 1234 5698 7654 32 for the transfer", expected: [{ category: "BANK_ACCOUNT", value: "GB82 WEST 1234 5698 7654 32" }], note: "published IBAN format example" },
  { id: "acct-04", text: "iban DE89 3704 0044 0532 0130 00 also works", expected: [{ category: "BANK_ACCOUNT", value: "DE89 3704 0044 0532 0130 00" }], note: "published IBAN format example" },
  { id: "acct-05", text: "Account No. 998877665544 needs verification", expected: [{ category: "BANK_ACCOUNT", value: "998877665544" }], note: "Account No. style" },
  { id: "acct-06", text: "the account 1234567890 on file is savings", expected: [{ category: "BANK_ACCOUNT", value: "1234567890" }], note: "account cue word, bare number" },

  // ── DOB ───────────────────────────────────────────────────────────────────
  { id: "dob-01", text: "DOB: 03/14/1985", expected: [{ category: "DOB", value: "03/14/1985" }], note: "labelled mm/dd/yyyy" },
  { id: "dob-02", text: "Date of birth: 1985-03-14", expected: [{ category: "DOB", value: "1985-03-14" }], note: "ISO yyyy-mm-dd" },
  { id: "dob-03", text: "born 14 March 1985 in Springfield", expected: [{ category: "DOB", value: "14 March 1985" }], note: "d MMM yyyy" },
  { id: "dob-04", text: "D.O.B. 3-14-85 per the intake form", expected: [{ category: "DOB", value: "3-14-85" }], note: "two-digit year" },
  { id: "dob-05", text: "birthday: March 14, 1985", expected: [{ category: "DOB", value: "March 14, 1985" }], note: "MMMM dd, yyyy" },
  { id: "dob-06", text: "dob 14.03.1985 on the old card", expected: [{ category: "DOB", value: "14.03.1985" }], note: "dot-separated" },
  {
    id: "dob-07",
    text: "Morgan Testwood, born 22 July 1990, is a new patient.",
    expected: [
      { category: "PERSON_NAME", value: "Morgan Testwood" },
      { category: "DOB", value: "22 July 1990" },
    ],
    note: "birth cue in a sentence",
  },
  { id: "dob-08", text: "the client's date of birth is 12 September 1978 per the intake form", expected: [{ category: "DOB", value: "12 September 1978" }], note: "birth cue in a sentence" },

  // ── SECRET (runtime-assembled fakes) ──────────────────────────────────────
  { id: "sec-01", text: `portal password: ${portalPassword} until Friday`, expected: [{ category: "SECRET", value: portalPassword }], note: "labelled credential" },
  { id: "sec-02", text: `staging db uses pwd=${stagingPassword} for the app user`, expected: [{ category: "SECRET", value: stagingPassword }], note: "pwd= style" },
  { id: "sec-03", text: `The vault passphrase is ${vaultPassphrase}, rotate it monthly.`, expected: [{ category: "SECRET", value: vaultPassphrase }], note: "passphrase in a sentence" },
  { id: "sec-04", text: `API key ${openAiStyleKey} for the integration expired.`, expected: [{ category: "SECRET", value: openAiStyleKey }], note: "OpenAI-style key shape" },
  { id: "sec-05", text: `access key id ${awsStyleKeyId} needs rotation.`, expected: [{ category: "SECRET", value: awsStyleKeyId }], note: "AWS-style access key id shape" },
  { id: "sec-06", text: `a token ${ghStyleToken} leaked into the log.`, expected: [{ category: "SECRET", value: ghStyleToken }], note: "GitHub-style token shape" },
  { id: "sec-07", text: `bearer ${fakeJwt} was echoed in the trace.`, expected: [{ category: "SECRET", value: fakeJwt }], note: "JWT shape, three base64url parts" },
  { id: "sec-08", text: `${pemHeaderLine}\n${pemBodyLine}`, expected: [{ category: "SECRET", value: pemHeaderLine }], note: "private-key header line" },

  // ── MEDICAL_ID ────────────────────────────────────────────────────────────
  { id: "med-01", text: "MRN: 4455667 on the wristband", expected: [{ category: "MEDICAL_ID", value: "4455667" }], note: "MRN label" },
  { id: "med-02", text: "Medical Record Number 88776655 in the system", expected: [{ category: "MEDICAL_ID", value: "88776655" }], note: "spelled-out label" },
  { id: "med-03", text: "medical record # 3344556 filed under intake", expected: [{ category: "MEDICAL_ID", value: "3344556" }], note: "lowercase label with hash" },
  { id: "med-04", text: "MRN-7788990 printed on the label", expected: [{ category: "MEDICAL_ID", value: "7788990" }], note: "label joined by a dash" },

  // ── POLICY_ID ─────────────────────────────────────────────────────────────
  { id: "pol-01", text: "Policy number: XY-123456 for dental", expected: [{ category: "POLICY_ID", value: "XY-123456" }], note: "policy number" },
  { id: "pol-02", text: "Member ID MB-889900 on the card", expected: [{ category: "POLICY_ID", value: "MB-889900" }], note: "member id" },
  { id: "pol-03", text: "Group # 77889 for the vision plan", expected: [{ category: "POLICY_ID", value: "77889" }], note: "group number" },
  { id: "pol-04", text: "Policy No. PN-445566 renews in March", expected: [{ category: "POLICY_ID", value: "PN-445566" }], note: "Policy No. style" },

  // ── GOV_ID ────────────────────────────────────────────────────────────────
  { id: "gov-01", text: "Passport No. X9874321 expires next year", expected: [{ category: "GOV_ID", value: "X9874321" }], note: "passport" },
  { id: "gov-02", text: "passport id P4412338 needs a renewal photo", expected: [{ category: "GOV_ID", value: "P4412338" }], note: "passport id" },
  { id: "gov-03", text: "Driver's licence D123-4567-8901 on file", expected: [{ category: "GOV_ID", value: "D123-4567-8901" }], note: "driver's licence" },
  { id: "gov-04", text: "IL driver license number D445-6678-9012", expected: [{ category: "GOV_ID", value: "D445-6678-9012" }], note: "state-prefixed driver license" },
  { id: "gov-05", text: "EIN 12-3456789 for the business account", expected: [{ category: "GOV_ID", value: "12-3456789" }], note: "EIN" },

  // ── HEALTH (plain prose, no numbers except the condition name itself) ─────
  { id: "health-01", text: "She starts chemotherapy on Monday.", expected: [{ category: "HEALTH", value: "chemotherapy" }], note: "treatment" },
  { id: "health-02", text: "he was diagnosed with type 2 diabetes last spring.", expected: [{ category: "HEALTH", value: "type 2 diabetes" }], note: "diagnosis" },
  { id: "health-03", text: "The patient was prescribed metformin twice daily.", expected: [{ category: "HEALTH", value: "metformin" }], note: "medication" },
  { id: "health-04", text: "He is recovering well after knee surgery.", expected: [{ category: "HEALTH", value: "knee surgery" }], note: "procedure" },
  { id: "health-05", text: "She takes lisinopril for her blood pressure.", expected: [{ category: "HEALTH", value: "lisinopril" }], note: "medication" },
  { id: "health-06", text: "Good news: the biopsy came back benign.", expected: [{ category: "HEALTH", value: "biopsy" }], note: "procedure" },
  { id: "health-07", text: "ongoing treatment for hypertension continues.", expected: [{ category: "HEALTH", value: "hypertension" }], note: "diagnosis" },
  { id: "health-08", text: "He manages his asthma with a rescue inhaler.", expected: [{ category: "HEALTH", value: "asthma" }], note: "diagnosis" },

  // ── PERSON_NAME ───────────────────────────────────────────────────────────
  { id: "name-01", text: "Patient Morgan Testwood arrived this morning.", expected: [{ category: "PERSON_NAME", value: "Morgan Testwood" }], note: "medical cue: patient" },
  {
    id: "name-02",
    text: "Jordan Sample was diagnosed with type 2 diabetes.",
    expected: [
      { category: "PERSON_NAME", value: "Jordan Sample" },
      { category: "HEALTH", value: "type 2 diabetes" },
    ],
    note: "medical cue: diagnosed",
  },
  { id: "name-03", text: "a prescription was issued to Riley Placeholder.", expected: [{ category: "PERSON_NAME", value: "Riley Placeholder" }], note: "medical cue: prescription" },
  { id: "name-04", text: "Dr. Casey Fakename reviewed the chart.", expected: [{ category: "PERSON_NAME", value: "Casey Fakename" }], note: "medical cue: provider context" },
  { id: "name-05", text: "Pat Example closed the deal.", expected: [{ category: "PERSON_NAME", value: "Pat Example" }], note: "no medical cue" },
  { id: "name-06", text: "Avery Mockman runs the sales team.", expected: [{ category: "PERSON_NAME", value: "Avery Mockman" }], note: "no medical cue" },
  { id: "name-07", text: "Quinn Testerson joined the marketing team.", expected: [{ category: "PERSON_NAME", value: "Quinn Testerson" }], note: "no medical cue" },
  { id: "name-08", text: "Skye Dummyfield will present the roadmap.", expected: [{ category: "PERSON_NAME", value: "Skye Dummyfield" }], note: "no medical cue" },

  // ── EMAIL ─────────────────────────────────────────────────────────────────
  { id: "email-01", text: "reach pat.example@example.com anytime before noon", expected: [{ category: "EMAIL", value: "pat.example@example.com" }] },
  { id: "email-02", text: "Work: morgan.testwood@example.org", expected: [{ category: "EMAIL", value: "morgan.testwood@example.org" }] },
  {
    id: "email-03",
    text: "Email jordan.sample@example.net (yes, jordan.sample@example.net again).",
    expected: [
      { category: "EMAIL", value: "jordan.sample@example.net" },
      { category: "EMAIL", value: "jordan.sample@example.net", occurrence: 1 },
    ],
    note: "same mailbox twice — exercises occurrence",
  },

  // ── PHONE (555-01xx fictional range only) ─────────────────────────────────
  { id: "phone-01", text: "(212) 555-0147 during business hours", expected: [{ category: "PHONE", value: "(212) 555-0147" }], note: "parentheses area code" },
  { id: "phone-02", text: "+1 415 555 0123 is the mobile", expected: [{ category: "PHONE", value: "+1 415 555 0123" }], note: "country code, spaced" },
  { id: "phone-03", text: "fax 555-0164 only", expected: [{ category: "PHONE", value: "555-0164" }], note: "seven-digit local" },
  { id: "phone-04", text: "212.555.0188 is the front desk", expected: [{ category: "PHONE", value: "212.555.0188" }], note: "dot-separated" },

  // ── ADDRESS ───────────────────────────────────────────────────────────────
  { id: "addr-01", text: "1428 Example Lane, Springfield, IL 62704", expected: [{ category: "ADDRESS", value: "1428 Example Lane, Springfield, IL 62704" }] },
  { id: "addr-02", text: "77 Placeholder Boulevard, Shelbyville, IL 62565", expected: [{ category: "ADDRESS", value: "77 Placeholder Boulevard, Shelbyville, IL 62565" }] },
  { id: "addr-03", text: "ships to 22 Dummington Road, Ogdenville, NY 12345", expected: [{ category: "ADDRESS", value: "22 Dummington Road, Ogdenville, NY 12345" }] },

  // ── IP_ADDRESS (TEST-NET only) ────────────────────────────────────────────
  { id: "ip-01", text: "last login from 192.0.2.44", expected: [{ category: "IP_ADDRESS", value: "192.0.2.44" }], note: "TEST-NET-1" },
  { id: "ip-02", text: "server 198.51.100.7 needs a reboot", expected: [{ category: "IP_ADDRESS", value: "198.51.100.7" }], note: "TEST-NET-2" },

  // ── URL ───────────────────────────────────────────────────────────────────
  { id: "url-01", text: "see https://example.com/report/123 for the summary", expected: [{ category: "URL", value: "https://example.com/report/123" }] },
  { id: "url-02", text: "the intake form lives at https://example.org/intake-form", expected: [{ category: "URL", value: "https://example.org/intake-form" }] },

  // ── NEGATIVES (nothing sensitive; expected: []) ───────────────────────────
  { id: "neg-01", text: "Can we meet 11/17/2026 at 10:00?", expected: [], note: "meeting date and time" },
  { id: "neg-02", text: "the call is on 2026-11-24", expected: [], note: "ISO meeting date" },
  { id: "neg-03", text: "Order 8899-1122 shipped today.", expected: [], note: "order number" },
  { id: "neg-04", text: "Invoice INV-2026-0042 is paid.", expected: [], note: "invoice number" },
  { id: "neg-05", text: "Order 4111111111111112 failed the card check.", expected: [], note: "16 digits that fail the Luhn check" },
  { id: "neg-06", text: "tracking number 728394465 in transit", expected: [], note: "9-digit tracking number" },
  { id: "neg-07", text: "the total was $1,234.56 after the discount", expected: [], note: "price" },
  { id: "neg-08", text: "upgraded the agent to v2.14.3 this morning", expected: [], note: "version string" },
  { id: "neg-09", text: "68% of the cohort responded", expected: [], note: "percentage" },
  { id: "neg-10", text: "Room 214, Floor 3", expected: [], note: "room and floor numbers" },
  { id: "neg-11", text: "the practice was founded in 2019", expected: [], note: "bare year" },
  { id: "neg-12", text: "the ZIP is 90210 for that office", expected: [], note: "ZIP code alone" },
  { id: "neg-13", text: "SKU TC-4412-BL is out of stock", expected: [], note: "SKU" },
  { id: "neg-14", text: "Quantity: 250 units per pallet", expected: [], note: "quantity" },
  { id: "neg-15", text: "the workshop runs 10:00-11:30", expected: [], note: "time range" },
  { id: "neg-16", text: "meeting on 3/15 at 2pm", expected: [], note: "month/day without a year" },
  { id: "neg-17", text: "Ref 55-6677 for the support ticket", expected: [], note: "reference number" },
  { id: "neg-18", text: "the office is at suite 400.", expected: [], note: "suite number" },
];
