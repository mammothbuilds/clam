/**
 * unit tests for the new sensitive-value detector
 * (`src/lib/mask/detector.ts`), plus the corpus comparison against the
 * phi-guard baseline.
 *
 * EVERY VALUE HERE IS FAKE, exactly like the corpus: SSNs only
 * from the SSA advertising range 987-65-4320..987-65-4329, cards only from
 * PUBLISHED_TEST_CARDS, invented ABA-checksum routing numbers, the published
 * IBAN examples, example.com mailboxes, 555-01xx phones, TEST-NET IPs,
 * invented names. Secret-shaped values are ASSEMBLED AT RUNTIME from short
 * pieces so no secret-looking literal ever appears in this file (CI runs a
 * secret scanner over every file).
 */

import { describe, it, expect } from "vitest";
import {
  MASK_CATEGORIES,
  ALWAYS_CATEGORIES,
  PER_COMPANY_CATEGORIES,
  MASK_DETECTOR_VERSION,
  MASK_MAX_SCAN_CHARS,
  detectSensitive,
  type MaskCategory,
  type MaskSpan,
} from "../../src/mask/detector.js";
import { MASK_CORPUS, MASK_EVAL_CATEGORIES, PUBLISHED_TEST_CARDS } from "./fixtures/corpus.js";
// TYPE-ONLY (erased at runtime): keeps this pure-detector test file free of
// custom-patterns.ts's prisma import. See the describe below.
import type { CompiledPattern } from "../../src/mask/extra-patterns.js";
import {
  evaluateDetector,
  formatReport,
} from "./eval.js";

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** The span of `category` that fully covers `value` in `text`, if any. */
function findCovering(text: string, category: MaskCategory, value: string): MaskSpan | undefined {
  const at = text.indexOf(value);
  if (at < 0) throw new Error(`test bug: value not present in text (${category})`);
  return detectSensitive(text).find(
    (s) => s.category === category && s.start <= at && s.end >= at + value.length,
  );
}

function expectCovered(text: string, category: MaskCategory, value: string): MaskSpan {
  const span = findCovering(text, category, value);
  expect(span, `${category} span covering the expected value`).toBeDefined();
  return span as MaskSpan;
}

function expectNoCategory(text: string, category: MaskCategory): void {
  const found = detectSensitive(text).filter((s) => s.category === category);
  expect(found, `"${category}" spans in: <text>`).toEqual([]);
}

// Runtime-assembled fake secrets (same approach as the corpus file; never a
// literal secret-shaped string in this source).
const fakeSkKey = ["s", "k-", "1234567890abcdef".repeat(2)].join("");
const fakeAwsId = ["AK", "IA", "0123456789ABCDEF".slice(0, 16)].join("");
const fakeGhToken = ["g", "h", "p_", "0123456789abcdef".repeat(3).slice(0, 36)].join("");
const fakeSlackToken = ["x", "o", "x", "b-", "0123456789abcdef"].join("");
const fakeJwt = [
  ["ey", "JhbGciOiJIUzI1NiJ9"].join(""),
  "c3ViIjoxMjM0NTY3ODkwIn0",
  "0123456789abcdefghijklmnop".slice(0, 20),
].join(".");
const fakePem = [
  ["-----BEG", "IN TEST PRIV", "ATE KEY-----"].join(""),
  "MIIC" + "FAKEDATA0123456789",
].join("\n");

// ─── Exports and tiers ───────────────────────────────────────────────────────

describe("exports and category tiers", () => {
  it("exports the category vocabulary, tiers and version", () => {
    expect(MASK_CATEGORIES.length).toBe(17);
    expect(MASK_CATEGORIES).toContain("CUSTOM");
    expect(ALWAYS_CATEGORIES.length).toBe(9);
    expect(PER_COMPANY_CATEGORIES.length).toBe(8);
    const all = [...ALWAYS_CATEGORIES, ...PER_COMPANY_CATEGORIES];
    expect(new Set(all).size).toBe(MASK_CATEGORIES.length);
    for (const c of all) expect(MASK_CATEGORIES).toContain(c);
    expect(MASK_DETECTOR_VERSION).toBe("mask-detector/1");
  });
});

// ─── Rule 1: SSN ─────────────────────────────────────────────────────────────

describe("rule ssn", () => {
  it("finds dashed, spaced, dotted and line-broken SSNs (ssn.sep, high)", () => {
    expectCovered("file has 987-65-4320 on it", "SSN", "987-65-4320");
    expectCovered("the number is 987 65 4321 here", "SSN", "987 65 4321");
    expectCovered("older system wrote 987.65.4329", "SSN", "987.65.4329");
    const split = expectCovered("records list 987-65-\n4328 for this client", "SSN", "987-65-\n4328");
    expect(split.confidence).toBe("high");
    expect(split.rule).toBe("ssn.sep");
  });

  it("finds labelled SSNs with and without separators (ssn.label, high)", () => {
    const s = expectCovered("SSN 987654323", "SSN", "987654323");
    expect(s.confidence).toBe("high");
    expect(s.rule).toBe("ssn.label");
    expectCovered("SS#: 987-65-4322", "SSN", "987-65-4322");
    expectCovered("social security number 987654324", "SSN", "987654324");
    expectCovered("ITIN: 987-65-4325", "SSN", "987-65-4325");
  });

  it("claims a bare 9-digit run at low confidence (ssn.bare, fail closed)", () => {
    const s = expectCovered("ref 987654329 on the form", "SSN", "987654329");
    expect(s.confidence).toBe("low");
    expect(s.rule).toBe("ssn.bare");
  });

  it("does not match shorter or longer digit shapes", () => {
    expectNoCategory("case 123-45-678 closed", "SSN");
    expectNoCategory("tracking 1234567890123 shipped", "SSN");
  });
});

// ─── Rule 2: CARD ────────────────────────────────────────────────────────────

describe("rule card", () => {
  it("finds published test cards spaced, dashed and run together (card.luhn, high)", () => {
    const spaced = expectCovered(`Card ${PUBLISHED_TEST_CARDS[0]} was charged`, "CARD", PUBLISHED_TEST_CARDS[0]);
    expect(spaced.rule).toBe("card.luhn");
    expect(spaced.confidence).toBe("high");
    const grouped = PUBLISHED_TEST_CARDS[1]!.replace(/(.{4})/g, "$1 ").trim();
    expectCovered(`card on file ${grouped} renews`, "CARD", grouped);
    const dashed = PUBLISHED_TEST_CARDS[3]!.replace(/(.{4})/g, "$1-").replace(/-$/, "");
    expectCovered(`card ${dashed} declined`, "CARD", dashed);
    expectCovered(`amex ${PUBLISHED_TEST_CARDS[5]} declined`, "CARD", PUBLISHED_TEST_CARDS[5]!);
  });

  it("rejects Luhn failures and longer digit runs", () => {
    expectNoCategory("Order 4111111111111112 failed the check", "CARD");
    expectNoCategory("ref 41111111111111112345 unused", "CARD");
  });
});

// ─── Rule 3: BANK_ROUTING ────────────────────────────────────────────────────

describe("rule routing", () => {
  it("finds labelled ABA-valid routing numbers (routing.label, high)", () => {
    const s = expectCovered("Routing number: 012345672 for the wire", "BANK_ROUTING", "012345672");
    expect(s.confidence).toBe("high");
    expect(s.rule).toBe("routing.label");
    expectCovered("ABA 123456780 is the code", "BANK_ROUTING", "123456780");
    expectCovered("RTN: 111118111 on the slip", "BANK_ROUTING", "111118111");
    expectCovered("bank RTN 102406803 for deposit", "BANK_ROUTING", "102406803");
  });

  it("still masks a labelled 9-digit run that fails the checksum (routing.label-bad, low)", () => {
    const s = expectCovered("routing 123456789 listed", "BANK_ROUTING", "123456789");
    expect(s.confidence).toBe("low");
    expect(s.rule).toBe("routing.label-bad");
  });

  it("claims a bare ABA-valid run near an account (routing.near-account, low)", () => {
    const text = "deposit 098765438 then account 000123456789";
    const s = findCovering(text, "BANK_ROUTING", "098765438");
    expect(s).toBeDefined();
    expect(s!.rule).toBe("routing.near-account");
    expect(s!.confidence).toBe("low");
  });

  it("leaves a bare failing 9-digit run to ssn.bare, not BANK_ROUTING", () => {
    expectNoCategory("tracking 728394465 in transit", "BANK_ROUTING");
  });
});

// ─── Rule 4: BANK_ACCOUNT ────────────────────────────────────────────────────

describe("rule account", () => {
  it("finds labelled account numbers (account.label, high)", () => {
    const s = expectCovered("Account number: 000123456789 at the bank", "BANK_ACCOUNT", "000123456789");
    expect(s.rule).toBe("account.label");
    expectCovered("Acct # 4455667788 for the utility", "BANK_ACCOUNT", "4455667788");
    expectCovered("a/c 998877665544 savings", "BANK_ACCOUNT", "998877665544");
  });

  it("finds published IBAN examples that pass mod-97 (account.iban, high)", () => {
    const s = expectCovered("IBAN GB82 WEST 1234 5698 7654 32 for the transfer", "BANK_ACCOUNT", "GB82 WEST 1234 5698 7654 32");
    expect(s.rule).toBe("account.iban");
    expectCovered("iban DE89 3704 0044 0532 0130 00 also works", "BANK_ACCOUNT", "DE89 3704 0044 0532 0130 00");
  });

  it("masks BOTH IBANs of a single-space-adjacent pair on one line (follow-up review)", () => {
    // The greedy class swallows both IBANs into one match; the old loop
    // resumed after the WHOLE match, so the second IBAN was never masked.
    const first = "DE44 5001 0517 5407 3249 31";
    const second = "GB29 NWBK 6016 1331 9268 19";
    const text = `${first} ${second}`;
    const spans = detectSensitive(text).filter((s) => s.rule === "account.iban");
    expect(spans).toHaveLength(2);
    expect(text.slice(spans[0]!.start, spans[0]!.end)).toBe(first);
    expect(text.slice(spans[1]!.start, spans[1]!.end)).toBe(second);
  });

  it("still masks a valid IBAN that starts INSIDE a failed longer greedy match", () => {
    // "XX90 …" swallows the valid DE IBAN into one greedy match; no prefix
    // from XX90 passes mod-97, so the loop must resume 4 past the match start
    // (past the country and check digits) and find the DE IBAN on the retry.
    const iban = "DE89 3704 0044 0532 0130 00";
    const text = `XX90 ${iban} end`;
    const span = detectSensitive(text).find((s) => s.rule === "account.iban");
    expect(span, "the valid IBAN inside the failed match").toBeDefined();
    expect(text.slice(span!.start, span!.end)).toBe(iban);
  });

  it("does not claim short values or non-IBAN shapes", () => {
    expectNoCategory("a/c 12345 only", "BANK_ACCOUNT");
    expectNoCategory("IBAN WEST 1234 5698 7654 32", "BANK_ACCOUNT");
  });
});

// ─── Rule 5: DOB ─────────────────────────────────────────────────────────────

describe("rule dob", () => {
  it("finds every accepted date format after a birth cue; span is the date only", () => {
    const cases: Array<[string, string]> = [
      ["DOB: 03/14/1985", "03/14/1985"],
      ["D.O.B. 3-14-85 per form", "3-14-85"],
      ["date of birth 1985-03-14", "1985-03-14"],
      ["born 14.03.1985 on the card", "14.03.1985"],
      ["born 14 March 1985 in town", "14 March 1985"],
      ["birthday: March 14, 1985", "March 14, 1985"],
      ["born on Mar 14 1985", "Mar 14 1985"],
      ["date of birth is 12 September 1978", "12 September 1978"],
    ];
    for (const [text, date] of cases) {
      const s = expectCovered(text, "DOB", date);
      expect(s.start, text).toBe(text.indexOf(date));
      expect(s.end, text).toBe(text.indexOf(date) + date.length);
      expect(s.rule).toBe("dob.label");
    }
  });

  it("produces no DOB for meeting dates and times (corpus negatives)", () => {
    const negIds = new Set(["neg-01", "neg-02", "neg-15", "neg-16"]);
    for (const c of MASK_CORPUS) {
      if (!negIds.has(c.id)) continue;
      expectNoCategory(c.text, "DOB");
    }
  });
});

// ─── Rule 6: SECRET ──────────────────────────────────────────────────────────

describe("rule secret", () => {
  it("recognises key shapes with no label (secret.shape, high)", () => {
    const s = expectCovered(`key ${fakeSkKey} expired`, "SECRET", fakeSkKey);
    expect(s.rule).toBe("secret.shape");
    expectCovered(`access key id ${fakeAwsId} rotate`, "SECRET", fakeAwsId);
    expectCovered(`a token ${fakeGhToken} leaked`, "SECRET", fakeGhToken);
    expectCovered(`chat ${fakeSlackToken} found`, "SECRET", fakeSlackToken);
    expectCovered(`bearer ${fakeJwt} echoed`, "SECRET", fakeJwt);
    expectCovered(`pem ${fakePem} stored`, "SECRET", fakePem.split("\n")[0]!);
  });

  it("masks the value after a secret label (secret.label, high)", () => {
    const pw = ["Granite", "-Otter-", "92"].join("");
    const s = expectCovered(`portal password: ${pw} until Friday`, "SECRET", pw);
    expect(s.rule).toBe("secret.label");
    expectCovered("pwd=midnight-cactus-77 here", "SECRET", "midnight-cactus-77");
    const trailing = expectCovered("passphrase is blue-harbor-lantern, rotate", "SECRET", "blue-harbor-lantern");
    expect(trailing.end).toBe("passphrase is blue-harbor-lantern, rotate".indexOf(","));
  });

  it("masks the value after a token label (secret.label, high)", () => {
    const s = expectCovered("access token: velvet-comet-58", "SECRET", "velvet-comet-58");
    expect(s.rule).toBe("secret.label");
    expectCovered("token=amber-falcon-31 here", "SECRET", "amber-falcon-31");
    expectCovered("the auth token is quiet-meadow-42 now", "SECRET", "quiet-meadow-42");
  });

  it("ignores a too-short labelled value and unlabelled plurals", () => {
    // after "label:" the value is the rest of the line, so
    // the too-short case is now a short value that ENDS the line.
    expectNoCategory("password: ab\nonly", "SECRET");
    expectNoCategory("password is ab only", "SECRET");
    expectNoCategory("passwords should rotate monthly", "SECRET");
  });
});

// ─── Rule 7: MEDICAL_ID ──────────────────────────────────────────────────────

describe("rule medical id", () => {
  it("finds labelled medical record numbers (medical.label, high)", () => {
    const s = expectCovered("MRN: 4455667 on the wristband", "MEDICAL_ID", "4455667");
    expect(s.rule).toBe("medical.label");
    expectCovered("Medical Record Number 88776655 filed", "MEDICAL_ID", "88776655");
    expectCovered("medical record # 3344556 under intake", "MEDICAL_ID", "3344556");
    expectCovered("MRN-7788990 printed", "MEDICAL_ID", "7788990");
    expectCovered("patient id AB12345 here", "MEDICAL_ID", "AB12345");
  });

  it("requires a digit in the value", () => {
    expectNoCategory("MRN: abcde noted", "MEDICAL_ID");
  });
});

// ─── Rule 8: POLICY_ID ───────────────────────────────────────────────────────

describe("rule policy id", () => {
  it("finds labelled policy, member, group, subscriber and certificate numbers", () => {
    const s = expectCovered("Policy number: XY-123456 for dental", "POLICY_ID", "XY-123456");
    expect(s.rule).toBe("policy.label");
    expectCovered("Member ID MB-889900 on the card", "POLICY_ID", "MB-889900");
    expectCovered("Group # 77889 for vision", "POLICY_ID", "77889");
    expectCovered("Policy No. PN-445566 renews", "POLICY_ID", "PN-445566");
    expectCovered("subscriber number SB12345 active", "POLICY_ID", "SB12345");
    expectCovered("certificate id CF99887 valid", "POLICY_ID", "CF99887");
  });

  it("requires a digit in the value", () => {
    expectNoCategory("policy for dental work", "POLICY_ID");
  });
});

// ─── Rule 9: GOV_ID ──────────────────────────────────────────────────────────

describe("rule gov id", () => {
  it("finds passports, licences and EINs (high)", () => {
    const s = expectCovered("Passport No. X9874321 expires", "GOV_ID", "X9874321");
    expect(s.rule).toBe("gov.passport");
    const lic = expectCovered("Driver's licence D123-4567-8901 on file", "GOV_ID", "D123-4567-8901");
    expect(lic.rule).toBe("gov.license");
    expectCovered("IL driver license number D445-6678-9012", "GOV_ID", "D445-6678-9012");
    const ein = expectCovered("EIN 12-3456789 for the business", "GOV_ID", "12-3456789");
    expect(ein.rule).toBe("gov.ein");
    expectCovered("tax id 98-7654321 filed", "GOV_ID", "98-7654321");
  });

  it("claims a bare dd-ddddddd at low confidence", () => {
    const s = expectCovered("ref 12-3456789 only", "GOV_ID", "12-3456789");
    expect(s.confidence).toBe("low");
    expect(s.rule).toBe("gov.ein-bare");
  });

  it("does not claim short EIN-like values", () => {
    expectNoCategory("EIN 12-345678 listed", "GOV_ID");
  });
});

// ─── Rule 10: HEALTH ─────────────────────────────────────────────────────────

describe("rule health", () => {
  it("finds lexicon diagnoses, medications and treatments (low)", () => {
    const s = expectCovered("She starts chemotherapy on Monday.", "HEALTH", "chemotherapy");
    expect(s.confidence).toBe("low");
    expect(s.rule).toBe("health.lexicon");
    expectCovered("diagnosed with type 2 diabetes", "HEALTH", "type 2 diabetes");
    expectCovered("prescribed metformin twice daily", "HEALTH", "metformin");
    expectCovered("takes lisinopril for pressure", "HEALTH", "lisinopril");
    expectCovered("the biopsy came back benign", "HEALTH", "biopsy");
  });

  it("includes the word before surgery and catches medical suffixes", () => {
    expectCovered("recovering after knee surgery", "HEALTH", "knee surgery");
    expectCovered("scheduled for an appendectomy", "HEALTH", "appendectomy");
    expectCovered("manages her arthritis", "HEALTH", "arthritis");
  });

  it("does not claim ordinary short -oma words", () => {
    expectNoCategory("the aroma of coffee", "HEALTH");
    expectNoCategory("plain business text", "HEALTH");
  });
});

// ─── Rule 11: PERSON_NAME ────────────────────────────────────────────────────

describe("rule person name", () => {
  it("finds titled names including the title (name.titled, low)", () => {
    const s = expectCovered("Dr. Casey Fakename reviewed the chart.", "PERSON_NAME", "Casey Fakename");
    expect(s.rule).toBe("name.titled");
    expect(s.start).toBe("Dr. Casey Fakename reviewed the chart.".indexOf("Dr."));
    expectCovered("ask Ms. Morgan Testwood", "PERSON_NAME", "Morgan Testwood");
  });

  it("finds capitalised pairs, skipping stoplisted first words (name.caps, low)", () => {
    const s = expectCovered("Pat Example closed the deal.", "PERSON_NAME", "Pat Example");
    expect(s.rule).toBe("name.caps");
    expect(s.confidence).toBe("low");
    expectCovered("Patient Morgan Testwood arrived.", "PERSON_NAME", "Morgan Testwood");
  });

  it("does not claim greetings, weekdays or room labels", () => {
    expectNoCategory("Good morning from the team", "PERSON_NAME");
    expectNoCategory("Monday Standup notes", "PERSON_NAME");
    expectNoCategory("Room 214, Floor 3", "PERSON_NAME");
  });
});

// ─── Rule 12: EMAIL ──────────────────────────────────────────────────────────

describe("rule email", () => {
  it("finds example.com mailboxes (high)", () => {
    const s = expectCovered("reach pat.example@example.com anytime", "EMAIL", "pat.example@example.com");
    expect(s.confidence).toBe("high");
    expect(s.rule).toBe("email");
    expectCovered("Work: morgan.testwood@example.org", "EMAIL", "morgan.testwood@example.org");
  });

  it("does not claim prose", () => {
    expectNoCategory("write to support at example dot com", "EMAIL");
  });
});

// ─── Rule 13: PHONE ──────────────────────────────────────────────────────────

describe("rule phone", () => {
  it("starts the span AT the parenthesis or plus (phone.fmt, high)", () => {
    const text = "call (212) 555-0147 during hours";
    const s = expectCovered(text, "PHONE", "(212) 555-0147");
    expect(s.start).toBe(text.indexOf("("));
    expect(s.rule).toBe("phone.fmt");
    const plus = expectCovered("+1 415 555 0123 is the mobile", "PHONE", "+1 415 555 0123");
    expect(plus.start).toBe(0);
    expectCovered("front desk 212.555.0188 today", "PHONE", "212.555.0188");
  });

  it("finds labelled 7-digit and formatted numbers (phone.label, high)", () => {
    const s = expectCovered("fax 555-0164 only", "PHONE", "555-0164");
    expect(s.rule).toBe("phone.label");
    expectCovered("mobile 415-555-0122 today", "PHONE", "415-555-0122");
  });

  it("claims a bare 10-digit run at low confidence (phone.bare10)", () => {
    const s = expectCovered("seen 5550123456 noted", "PHONE", "5550123456");
    expect(s.confidence).toBe("low");
    expect(s.rule).toBe("phone.bare10");
  });

  it("does not claim short numbers or times", () => {
    expectNoCategory("dial 12345 first", "PHONE");
    expectNoCategory("runs 10:00-11:30 daily", "PHONE");
  });
});

// ─── Rule 14: ADDRESS ────────────────────────────────────────────────────────

describe("rule address", () => {
  it("finds street addresses through the ZIP (address.street, high)", () => {
    const a = "1428 Example Lane, Springfield, IL 62704";
    const s = expectCovered(`client at ${a} today`, "ADDRESS", a);
    expect(s.rule).toBe("address.street");
    expect(s.end).toBe(("client at " + a + " today").indexOf(" today"));
    expectCovered("77 Placeholder Boulevard on file", "ADDRESS", "77 Placeholder Boulevard");
    expectCovered("ships to 22 Dummington Road Apt 4 now", "ADDRESS", "22 Dummington Road Apt 4");
  });

  it("does not claim suite-only or room references", () => {
    expectNoCategory("the office is at suite 400.", "ADDRESS");
    expectNoCategory("Room 214, Floor 3", "ADDRESS");
  });
});

// ─── Rule 15: IP_ADDRESS ─────────────────────────────────────────────────────

describe("rule ip", () => {
  it("finds TEST-NET IPv4 and compressed IPv6 (high)", () => {
    const s = expectCovered("login from 192.0.2.44 noted", "IP_ADDRESS", "192.0.2.44");
    expect(s.rule).toBe("ip.v4");
    const v6 = expectCovered("host 2001:db8::5 reached", "IP_ADDRESS", "2001:db8::5");
    expect(v6.rule).toBe("ip.v6");
  });

  it("rejects version strings and oversized octets", () => {
    expectNoCategory("upgraded to v2.14.3.1 today", "IP_ADDRESS");
    expectNoCategory("server 999.1.1.1 down", "IP_ADDRESS");
  });
});

// ─── Rule 16: URL ────────────────────────────────────────────────────────────

describe("rule url", () => {
  it("finds http(s) URLs without trailing punctuation (high)", () => {
    const s = expectCovered("see https://example.com/report/123 now", "URL", "https://example.com/report/123");
    expect(s.rule).toBe("url");
    const punct = expectCovered("link https://example.org/x.", "URL", "https://example.org/x");
    expect(punct.end).toBe("link https://example.org/x.".length - 1);
  });

  it("does not claim bare domains in prose", () => {
    expectNoCategory("visit example dot com", "URL");
  });
});

// ─── Cross-cutting behaviour ─────────────────────────────────────────────────

describe("cannot be slipped past (normalisation)", () => {
  const EN = "–"; // en dash
  const EM = "—"; // em dash
  const NBSP = " ";
  const ZWSP = "​";
  const FW = (ascii: string): string =>
    ascii.replace(/\d/g, (d) => String.fromCharCode(0xff10 + Number(d)));

  it("finds an SSN written with look-alike characters and covers the whole value", () => {
    const variants = [
      `987${EN}65${EN}4320 on file`,
      `987${EM}65${EM}4321 on file`,
      `987${NBSP}65${NBSP}4322 on file`,
      `${FW("987-65-4323")} on file`,
      `987-65-${ZWSP}4328 on file`,
    ];
    for (const text of variants) {
      const value = text.slice(0, text.indexOf(" on file"));
      const s = findCovering(text, "SSN", value);
      expect(s, `SSN slip variant (len ${value.length})`).toBeDefined();
      const span = s as MaskSpan;
      expect(span.start).toBe(0);
      expect(span.end).toBe(value.length); // covers the WHOLE value incl. hidden chars
    }
  });

  it("finds a card written with look-alike characters and covers the whole value", () => {
    const card = PUBLISHED_TEST_CARDS[0]!;
    const spaced = card.replace(/(.{4})/g, "$1 ").trim();
    const variants = [
      spaced.replace(/ /g, EN),
      spaced.replace(/ /g, NBSP),
      FW(spaced),
      spaced.slice(0, 1) + ZWSP + spaced.slice(1), // zero-width INSIDE a digit group
    ];
    for (const value of variants) {
      const text = `${value} on file`;
      const s = findCovering(text, "CARD", value);
      expect(s, `card slip variant (len ${value.length})`).toBeDefined();
      const span = s as MaskSpan;
      expect(span.start).toBe(0);
      expect(span.end).toBe(value.length); // covers the WHOLE value incl. hidden chars
    }
  });
});

describe("never returns the value", () => {
  it("returns spans with exactly category, confidence, start, end, rule", () => {
    const texts = [
      "SSN 987-65-4320 and email a.b@example.com plus 192.0.2.44",
      "password: Granite-Otter-92 on file",
      "see https://example.com/x and Dr. Casey Fakename",
    ];
    for (const text of texts) {
      for (const span of detectSensitive(text)) {
        expect(Object.keys(span).sort()).toEqual(["category", "confidence", "end", "rule", "start"]);
        expect(typeof span.start).toBe("number");
        expect(typeof span.end).toBe("number");
        // Offsets slice the original text correctly (end exclusive).
        expect(span.end).toBeGreaterThan(span.start);
        expect(span.start).toBeGreaterThanOrEqual(0);
        expect(span.end).toBeLessThanOrEqual(text.length);
      }
    }
  });

  it("returns spans sorted by start and non-overlapping", () => {
    const text =
      "Morgan Testwood, SSN 987-65-4320, email morgan.testwood@example.com, phone (212) 555-0147, ip 192.0.2.44";
    const spans = detectSensitive(text);
    expect(spans.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < spans.length; i++) {
      expect(spans[i]!.start).toBeGreaterThanOrEqual(spans[i - 1]!.end);
    }
  });

  it("never emits CUSTOM (that is )", () => {
    for (const c of MASK_CORPUS) {
      expect(detectSensitive(c.text).some((s) => s.category === "CUSTOM"), c.id).toBe(false);
    }
  });
});

describe("made-up sample set", () => {
  it("finds every sample in every category", () => {
    const report = evaluateDetector((t) => detectSensitive(t), MASK_CORPUS);
    for (const category of MASK_EVAL_CATEGORIES) {
      expect(report.byCategory[category]!.missedCaseIds, category).toEqual([]);
    }
  });
});

describe("fast and propagates internal errors", () => {
  it("scans 50 KB of repeated corpus text in under 250 ms", () => {
    const chunk = MASK_CORPUS.map((c) => c.text).join(" \n ");
    let big = "";
    while (big.length < 51_200) big += ` ${chunk}`;
    const started = Date.now();
    const spans = detectSensitive(big);
    const elapsed = Date.now() - started;
    expect(Array.isArray(spans)).toBe(true);
    expect(spans.length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(250);
  });

  it("returns an array for hostile inputs (never throws)", () => {
    const inputs = [
      "",
      "1".repeat(100_000),
      "\uD800", // lone high surrogate
      "\uDC00\uD800", // surrogates in the wrong order
      "----------",
      "​‌‍⁠﻿",
      "-".repeat(10_000) + "9".repeat(10_000),
      "áé", // decomposed accents
      "{}[]()<>#=:",
    ];
    for (const input of inputs) {
      const spans = detectSensitive(input);
      expect(Array.isArray(spans), `input of length ${input.length}`).toBe(true);
    }
  });

  it("an internal error PROPAGATES instead of returning partial spans", () => {
    // The old catch-all turned a detector error into "the spans found so
    // far", which every caller read as a COMPLETE clean scan. Now the throw
    // reaches the caller, whose contract is to answer "masking unavailable"
    // (budgeted-detect inline/worker paths, detect-worker posts { ok: false }).
    class ThrowingRegex extends RegExp {
      override exec(): RegExpExecArray | null {
        throw new Error("detector-boom");
      }
    }
    const custom: CompiledPattern[] = [
      { index: 0, category: "CUSTOM", confidence: "high", regex: new ThrowingRegex("lantern", "g") },
    ];
    expect(() => detectSensitive("SSN 987-65-4320 and project blue lantern", { custom })).toThrow(
      "detector-boom",
    );
  });

  it("a non-string input THROWS mask_detector_bad_input; an empty string still answers []", () => {
    // The last remaining "error read as nothing sensitive": a non-string used
    // to return []. Now it throws a FIXED message (no text echo) and every
    // caller maps it to "masking unavailable".
    for (const bad of [undefined, null, 42, {}, ["text"]]) {
      expect(() => detectSensitive(bad as unknown as string)).toThrow(
        "mask_detector_bad_input",
      );
    }
    expect(detectSensitive("")).toEqual([]);
  });
});

// ─── Fix pass (2026-11-12): span anchoring, index map, speed, size cap ───────

describe("labelled value spans are anchored at the value (defect 1)", () => {
  it("covers the whole MRN value inside brackets", () => {
    const text = "Patient chart: MRN (A1234567) end";
    const value = "A1234567";
    const s = findCovering(text, "MEDICAL_ID", value);
    expect(s, "MEDICAL_ID span covering the bracketed value").toBeDefined();
    const span = s as MaskSpan;
    // Sliced from the ORIGINAL text the span must contain the whole value: it
    // may include the opening bracket, but it must never END before the last
    // character of the value (the old span stopped one character early).
    expect(text.slice(span.start, span.end)).toContain(value);
  });

  it("covers the whole MRN value inside quotes", () => {
    const text = 'MRN "7788990" end';
    const value = "7788990";
    const s = findCovering(text, "MEDICAL_ID", value);
    expect(s, "MEDICAL_ID span covering the quoted value").toBeDefined();
    const span = s as MaskSpan;
    expect(text.slice(span.start, span.end)).toContain(value);
  });

  it("slices a secret value after a line break to exactly the value", () => {
    const text = ["password:", "hunter2xyz"].join("\n");
    const s = findCovering(text, "SECRET", "hunter2xyz");
    expect(s, "SECRET span covering the value after the break").toBeDefined();
    const span = s as MaskSpan;
    expect(text.slice(span.start, span.end)).toBe("hunter2xyz");
  });

  it("does not claim prose after an EIN label (gov.ein-bare still finds the number)", () => {
    const text = "EIN is not on file. See the invoice 12-3456789 later";
    const spans = detectSensitive(text);
    // The label rule must NOT fire: its value matcher found the number only
    // far past the label, and the old code masked "not on fil" instead.
    expect(spans.filter((s) => s.rule === "gov.ein")).toEqual([]);
    const gov = spans.filter((s) => s.category === "GOV_ID");
    expect(gov.length).toBe(1);
    expect(gov[0]!.rule).toBe("gov.ein-bare");
    // Nothing marks the prose between the label and the real number.
    const numberAt = text.indexOf("12-3456789");
    for (const s of spans) {
      expect(s.start, "no span may start before the real number").toBeGreaterThanOrEqual(numberAt);
    }
  });
});

describe("fullwidth and zero-width index map (defect 2)", () => {
  const FW = (ascii: string): string =>
    ascii.replace(/\d/g, (d) => String.fromCharCode(0xff10 + Number(d)));
  const ZWSP = "​";

  it("covers a fullwidth SSN including its last digit", () => {
    const value = FW("987-65-4321");
    const text = `${value} on file`;
    const s = findCovering(text, "SSN", value);
    expect(s, "SSN span covering the fullwidth value").toBeDefined();
    const span = s as MaskSpan;
    expect(text.slice(span.start, span.end)).toBe(value);
  });

  it("covers the last digit of a fullwidth run broken by a zero-width space", () => {
    const value = FW("98765") + ZWSP + FW("4321"); // 9 working digits → ssn.bare
    const text = `${value} noted`;
    const s = findCovering(text, "SSN", FW("4321"));
    expect(s, "SSN span covering the digits after the zero-width space").toBeDefined();
    const span = s as MaskSpan;
    const sliced = text.slice(span.start, span.end);
    expect(sliced).toContain(FW("4321"));
    // The span must run through the FINAL digit of the value.
    expect(sliced.endsWith(FW("1"))).toBe(true);
  });
});

describe("scans adversarial repetitive inputs in bounded time (defect 3)", () => {
  // The two digit runs are the slowest here: idle 45 ms (dash) and 35 ms (dot),
  // linear in length; a loaded CI runner took 327 ms on the dot run (hp-1, main
  // 300863330). Their bound is 500 ms. The blow-up they guard, the address
  // regex without its leading lookahead (DEFECT FIX at ADDR_RE: ~21^3 tries at
  // every digit start), takes ~900 ms (dash) and ~770 ms (dot) even idle, so
  // 500 ms still fails it. The rest run in 3-6 ms and keep 300 ms.
  const cases: Array<[string, string, number]> = [
    ["30k dash-separated digits", "1-".repeat(30_000), 500],
    ["25k dot-separated digits", "1.".repeat(25_000), 500],
    ["2.5k health-word rounds", "diabetes cancer insulin ".repeat(2_500), 300],
    ["10k secret-label words", "token ".repeat(10_000), 300],
    ["5k secret-label colons", "password: ".repeat(5_000), 300],
    ["1.2k digit+letter chunks", ("1" + "a".repeat(40) + " ").repeat(1_200), 300],
    ["3k capitalised triples", "Alpha Beta Gamma ".repeat(3_000), 300],
  ];
  for (const [name, input, bound] of cases) {
    it(`scans ${name} (${input.length} chars) in under ${bound} ms`, () => {
      const started = Date.now();
      const spans = detectSensitive(input);
      const elapsed = Date.now() - started;
      expect(Array.isArray(spans)).toBe(true);
      expect(elapsed, `took ${elapsed} ms`).toBeLessThan(bound);
    });
  }
});

// ─── Many-span scans stay linear (coverage map) ──────────────────────────────
//
// Health words and secret-label words each yield one span per word, so these
// fills reach 120k-160k spans. The overlap check is a per-character map; a
// pairwise interval list gives byte-identical spans but is quadratic in the
// span count. At these sizes the real code takes ~90-150 ms idle and the
// pairwise version ~18 s (health) and ~37 s (token). The 4,500 ms ceiling is
// 30x the slowest idle run (loaded runners have shown ~20x slowdowns) and
// still at least 3.9x under the pairwise version.
describe("scans many-span inputs in linear time (coverage map)", () => {
  const cases: Array<[string, string]> = [
    ["40k health-word rounds", "diabetes cancer insulin ".repeat(40_000)],
    ["160k secret-label words", "token ".repeat(160_000)],
  ];
  for (const [name, input] of cases) {
    it(`scans ${name} (${input.length} chars) in under 4500 ms`, { timeout: 120_000 }, () => {
      const started = Date.now();
      const spans = detectSensitive(input);
      const elapsed = Date.now() - started;
      expect(spans.length).toBeGreaterThan(100_000);
      expect(elapsed, `took ${elapsed} ms`).toBeLessThan(4500);
    });
  }
});

// ─── Rule corpus performance ────────────────────────────
//
// Rule-agnostic by design: each corpus text is run through the WHOLE detector
// (every built-in rule) and only the wall time is asserted. The two crafted
// inputs are the review's regressions: a 650-character IBAN-shaped string
// (country + check digits + 1-4 char chunks with a bad tail) took ~1.7 s with
// the nested-optional IBAN regex, and 45 KB word-run + " surgeryX" took ~2.9 s
// with the `\b`-led surgery regex. The flat fills cover the shape families the
// review asked to sweep: a quantified group with an optional/alternation
// inside, and `\b` followed by an unbounded class then a literal.
describe("scans the rule-corpus performance inputs in bounded time", () => {
  const cases: Array<[string, string, number]> = [
    ["650-char IBAN-shaped string, spaced chunks + bad tail", "GB82 " + "AB12 ".repeat(128) + "X9!", 400],
    ["650-char IBAN-shaped string, unspaced chunk run", "GB82" + "AB12".repeat(160) + "!", 400],
    ["45k letter run + ' surgeryX'", "a".repeat(45_000) + " surgeryX", 400],
    ["45k 'a-' run + ' surgery'", "a-".repeat(22_500) + " surgery", 400],
    ["45k 'a ' run", "a ".repeat(22_500), 400],
    ["50k letter run", "a".repeat(50_000), 300],
    ["50k digit run", "9".repeat(50_000), 300],
    ["50k 'a-' repeated", "a-".repeat(25_000), 300],
    ["50k '1 ' repeated", "1 ".repeat(25_000), 300],
    ["50k 'A1 ' repeated", "A1 ".repeat(16_666), 300],
    ["50k space/tab run", " \t".repeat(25_000), 300],
    ["40k '0' run + letter", "0".repeat(40_000) + "x", 300],
    // Follow-up review: nearAccount was a pairwise scan (every 9-digit run ×
    // every account anchor) — on this exact-1M text of account labels plus
    // ABA-valid 9-digit runs (~50k × ~62.5k ≈ 3e9 comparisons) the old code
    // needed seconds to tens of seconds.
    [
      "1M-char 'account ' labels + ABA-valid '021000021 ' runs",
      "account ".repeat(62_500) + "021000021 ".repeat(50_000),
      1500,
    ],
    // Follow-up review: the IBAN loop's resume rule — a 1M fill of IBAN-shaped
    // chunks must stay well under a second however the resume moves.
    // the bound was 900 ms and flaked at 982 ms on a loaded
    // CI runner; it takes ~240 ms unloaded. 2,700 ms (over 10× that) still
    // fails a quadratic resume, which needs many seconds on 1M characters.
    ["1M-char 'AB12 ' repeated", "AB12 ".repeat(200_000), 2700],
  ];
  for (const [name, input, bound] of cases) {
    it(`scans ${name} (${input.length} chars) in under ${bound} ms`, { timeout: 120_000 }, () => {
      const started = Date.now();
      const spans = detectSensitive(input);
      const elapsed = Date.now() - started;
      expect(Array.isArray(spans)).toBe(true);
      expect(elapsed, `took ${elapsed} ms`).toBeLessThan(bound);
    });
  }
});

describe("exports the caller-side scan size cap (defect 4)", () => {
  it("MASK_MAX_SCAN_CHARS is exactly 1,000,000", () => {
    expect(MASK_MAX_SCAN_CHARS).toBe(1_000_000);
  });
});

// ─── custom pattern spans ────────────────────────────────────────
//
// The CompiledPattern type is imported type-only at the top of this
// file (erased at runtime), so these tests pull in no store and no prisma;
// the objects are built inline. compileCustomPatterns itself is tested in
// mask-custom-patterns.test.ts.

function customLiteral(
  values: readonly string[],
  patch: Partial<CompiledPattern> = {},
): CompiledPattern[] {
  const escaped = values
    .slice()
    .sort((a, b) => b.length - a.length)
    .map((v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return [
    {
      index: 0,
      category: "CUSTOM",
      confidence: "high",
      regex: new RegExp("(?:" + escaped.join("|") + ")", "gui"),
      ...patch,
    },
  ];
}

describe("custom pattern spans ()", () => {
  it("finds an invented literal value with the item's category and rule custom:<index>", () => {
    const custom = customLiteral(["Project Blue Lantern"]);
    const text = "the codename is project blue lantern for now";
    const spans = detectSensitive(text, { custom });
    const span = spans.find((s) => s.rule === "custom:0");
    expect(span).toBeDefined();
    expect(span!.category).toBe("CUSTOM");
    expect(span!.confidence).toBe("high");
    expect(text.slice(span!.start, span!.end)).toBe("project blue lantern");
  });

  it("keeps every built-in span in the same scan", () => {
    const custom = customLiteral(["Project Blue Lantern"]);
    const text = "Morgan Testwood, SSN 987-65-4320, project blue lantern";
    const withCustom = detectSensitive(text, { custom });
    const without = detectSensitive(text);
    // Everything the plain detector found is still found...
    for (const span of without) {
      expect(
        withCustom.some(
          (s) =>
            s.category === span.category &&
            s.start === span.start &&
            s.end === span.end &&
            s.rule === span.rule,
        ),
        `${span.category}@${span.start}`,
      ).toBe(true);
    }
    // ...plus the custom span.
    expect(withCustom.some((s) => s.rule === "custom:0")).toBe(true);
  });

  it("takes part in the overlap rules: high custom beats low name.caps", () => {
    const custom = customLiteral(["Morgan Testwood"]);
    const spans = detectSensitive("Morgan Testwood arrived.", { custom });
    const covering = spans.filter((s) => s.start === 0 && s.end === 15);
    expect(covering).toEqual([
      { category: "CUSTOM", confidence: "high", start: 0, end: 15, rule: "custom:0" },
    ]);
  });

  it("maps a custom span back to original offsets around zero-width characters", () => {
    const custom = customLiteral(["Project Blue Lantern"]);
    const ZWSP = "​";
    // The hidden character sits INSIDE a word, so the working copy still
    // spells "project blue lantern" and the literal matches it.
    const text = `project blue lan${ZWSP}tern today`;
    const spans = detectSensitive(text, { custom });
    const span = spans.find((s) => s.rule === "custom:0");
    expect(span).toBeDefined();
    // The span covers the value INCLUDING the hidden character inside it.
    expect(span!.start).toBe(0);
    expect(span!.end).toBe("project blue lan".length + ZWSP.length + "tern".length);
  });

  it("behaves exactly as before without the option (the off path)", () => {
    const texts = [
      "the codename is project blue lantern for now",
      "SSN 987-65-4320 and email a.b@example.com",
      "Morgan Testwood arrived.",
    ];
    for (const text of texts) {
      expect(detectSensitive(text, { custom: [] })).toEqual(detectSensitive(text));
      expect(detectSensitive(text).some((s) => s.rule.startsWith("custom:"))).toBe(false);
      expect(detectSensitive(text).some((s) => s.category === "CUSTOM")).toBe(false);
    }
  });
});

// ─── Review point 3: a clashing loser is TRIMMED, not dropped ────────────────

describe("overlap trimming", () => {
  it("a custom span inside a name run keeps the name's ends masked", () => {
    // The review's example: the old rule dropped the whole PERSON_NAME run,
    // so the text masked as "Margaret [CUSTOM] Whitfield" — the ends of the
    // name leaked. The remainders must survive as spans in their own right.
    const text = "Notes on Margaret Lantern Whitfield today";
    const custom = customLiteral(["Lantern"]);
    const spans = detectSensitive(text, { custom });
    const masked = spans.map((s) => text.slice(s.start, s.end));
    expect(masked).toContain("Lantern");
    expect(masked).toContain("Margaret");
    expect(masked).toContain("Whitfield");
    // The trimmed remainders carry no surrounding whitespace and keep the
    // loser's category (PERSON_NAME), not the winner's.
    const name = spans.find((s) => text.slice(s.start, s.end) === "Margaret");
    expect(name?.category).toBe("PERSON_NAME");
    // Sorted and non-overlapping.
    const sorted = [...spans].sort((a, b) => a.start - b.start);
    let lastEnd = -1;
    for (const s of sorted) {
      expect(s.start).toBeGreaterThanOrEqual(lastEnd);
      lastEnd = s.end;
    }
  });

  it("a custom span over a built-in span's start or end keeps the far side", () => {
    const text = "Morgan Testwood arrived.";
    // "Morgan" covers the START of the name run, "Testwood" the END; the
    // uncovered remainder must stay masked under the loser's own category.
    const cases: Array<[string, string]> = [
      ["Morgan", "Testwood"],
      ["Testwood", "Morgan"],
    ];
    for (const [customWord, keptWord] of cases) {
      const spans = detectSensitive(text, { custom: customLiteral([customWord]) });
      const masked = spans.map((s) => text.slice(s.start, s.end));
      expect(masked, `custom "${customWord}"`).toContain(customWord);
      expect(masked, `custom "${customWord}"`).toContain(keptWord);
      const kept = spans.find((s) => text.slice(s.start, s.end) === keptWord);
      expect(kept?.category, `remainder after trimming by "${customWord}"`).toBe("PERSON_NAME");
      // Whitespace is trimmed off remainder edges: the kept word is exact.
      expect(kept && text.slice(kept.start, kept.end) === keptWord).toBe(true);
    }
    // Both words custom: the whole loser is covered, the whitespace-only
    // remainder is dropped after trimming, and nothing doubles up.
    const both = detectSensitive(text, { custom: customLiteral(["Morgan", "Testwood"]) });
    expect(both.some((s) => s.category === "PERSON_NAME")).toBe(false);
    expect(both.filter((s) => s.rule === "custom:0").map((s) => text.slice(s.start, s.end)).sort()).toEqual([
      "Morgan",
      "Testwood",
    ]);
  });

  it("PROPERTY: adding a custom item never reduces the masked offsets", () => {
    const texts = [
      "SSN 987-65-4320 on file",
      "card 4111 1111 1111 1111 expiry",
      "email ops@example.com wrote",
      "call (212) 555-0147 now",
      "Morgan Testwood arrived today",
      "IBAN GB82 WEST 1234 5698 7654 32 okay",
      "knee surgery next month",
      "token ghp_0123456789abcdef0123456789abcdef0123",
      "2400 Main Street, Springfield IL 62704",
      "ip 192.0.2.1 and http://example.com/x",
    ];
    // Coverage is compared over NON-WHITESPACE offsets only: the mandated
    // trim strips whitespace off remainder edges, so the space INSIDE a
    // split loser span ("Morgan| |Testwood") can become uncovered — and a
    // bare space between two masked words leaks nothing. Every character
    // that carries information must stay covered.
    const covered = (text: string, spans: MaskSpan[]): Set<number> => {
      const cells = new Set<number>();
      for (const s of spans) {
        for (let i = s.start; i < s.end; i++) {
          if (!/\s/.test(text.charAt(i))) cells.add(i);
        }
      }
      return cells;
    };
    const base = texts.map((t) => covered(t, detectSensitive(t)));
    // Sanity: every text has at least one built-in span to protect.
    expect(base.every((cells) => cells.size > 0)).toBe(true);
    // Overlap shapes: inside a built-in span, over its boundary, exactly
    // equal, a LOW custom over a HIGH built-in, and the reverse.
    const cases: Array<[string, "high" | "low"]> = [
      ["Testwood", "high"], // inside a name run
      ["SSN 987-65-4320", "high"], // over the run's boundary, past both ends
      ["987-65-4320", "high"], // exactly the built-in span
      ["4111 1111 1111 1111", "low"], // LOW custom over a HIGH card
      ["WEST 1234 5698 7654 32", "low"], // LOW custom over a HIGH IBAN tail
      ["(212) 555-0147", "low"], // LOW custom over a HIGH phone
      ["knee", "high"], // prefix of a HEALTH span
      ["Main Street", "high"], // middle of an ADDRESS span
      ["example.com", "high"], // tail of a URL span
      ["Testwood arrived", "high"], // across two adjacent spans
    ];
    for (const [value, confidence] of cases) {
      const custom = customLiteral([value], { confidence });
      for (let t = 0; t < texts.length; t++) {
        const after = covered(texts[t]!, detectSensitive(texts[t]!, { custom }));
        for (const cell of base[t]!) {
          expect(
            after.has(cell),
            `custom "${value}" (${confidence}) dropped offset ${cell} of text ${t}`,
          ).toBe(true);
        }
      }
    }
  });
});
