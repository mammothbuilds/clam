// the mask engine's known gaps ,
// one test group per gap. Every value here is synthetic: SSNs in the
// 987-65-43xx advertising range, published test card and IBAN examples,
// example.test e-mail addresses, and "fake-…-check-xxxx" secrets.

import { describe, expect, it } from "vitest";
import { detectSensitive, isSecretKeyLabel, type MaskCategory } from "../../src/mask/detector.js";
import { createMaskSession, type MaskResult, type ScanFn } from "../../src/mask/session.js";

const emptyScan: ScanFn = async () => ({ ok: true, spans: [] });
const realScan: ScanFn = async (t) => ({ ok: true, spans: detectSensitive(t) });
const PLACEHOLDER = /\{\{[A-Z_]+_[a-z2-9]{5}\}\}/g;

function masked(result: MaskResult): string {
  expect(result.ok).toBe(true);
  return result.ok ? result.text : "";
}

/** The spans the real detector finds, as [category, matched text]. */
function found(text: string): Array<[MaskCategory, string]> {
  return detectSensitive(text).map((s) => [s.category, text.slice(s.start, s.end)]);
}

/** No fragment survives outside placeholders (digits compared with separators removed). */
function expectNoLeak(output: unknown, fragments: string[]): void {
  const text = (typeof output === "string" ? output : JSON.stringify(output)).replace(PLACEHOLDER, " ");
  for (const fragment of fragments) {
    if (/^\d+$/.test(fragment)) expect(text.replace(/\D/g, "")).not.toContain(fragment);
    else expect(text).not.toContain(fragment);
  }
}

describe("gap: the detector's label word list (JSON keys)", () => {
  it.each([
    ["pass_phrase", "fake-phrase-check-xxxx", "SECRET"],
    ["passWord", "fake-word-check-xxxx", "SECRET"],
    ["password2", "fake-second-check-xxxx", "SECRET"],
    ["apikey", "fake-api-check-xxxx", "SECRET"],
    ["private_key", "fake-private-check-xxxx", "SECRET"],
    ["clientSecret", "fake-client-check-xxxx", "SECRET"],
    ["accessToken", "fake-token-check-xxxx", "SECRET"],
    ["dob_1", "1990-01-02", "DOB"],
    ["dateofbirth", "01/02/1990", "DOB"],
    ["birthDay", "1990-01-02", "DOB"],
    ["accountnumber", "000123456789", "BANK_ACCOUNT"],
    ["memberid", "MB-889900", "POLICY_ID"],
    ["policy_no", "PN-445566", "POLICY_ID"],
    ["passport_number", "X9874321", "GOV_ID"],
    ["iban", "GB82 WEST 1234 5698 7654 33", "BANK_ACCOUNT"],
  ])("masks the value under %s", async (key, value, category) => {
    const session = createMaskSession();
    const result = await session.maskJson({ [key]: value }, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const leaf = Object.values(result.value as Record<string, string>)[0]!;
    expect(leaf).toMatch(new RegExp(`^\\{\\{${category}_[a-z2-9]{5}\\}\\}$`));
    expect(session.unmaskJson(result.value)).toEqual({ value: { [key]: value }, unknown: [] });
  });

  it("reads the same words in free text, with an index suffix or run together", () => {
    expect(found("pass_phrase: fake-phrase-check-xxxx")).toEqual([["SECRET", "fake-phrase-check-xxxx"]]);
    expect(found("password2: fake-second-check-xxxx")).toEqual([["SECRET", "fake-second-check-xxxx"]]);
    expect(found("dob 1: 1990-01-02")).toEqual([["DOB", "1990-01-02"]]);
    expect(found("accountnumber 000123456789")).toEqual([["BANK_ACCOUNT", "000123456789"]]);
    expect(found("user_password: fake-user-check-xxxx")).toEqual([["SECRET", "fake-user-check-xxxx"]]);
  });

  it("does not read look-alike words as labels", () => {
    expect(found("password_hint: blue sky").filter(([c]) => c === "SECRET")).toEqual([]);
    expect(found("accounting 12345678 units").filter(([c]) => c === "BANK_ACCOUNT")).toEqual([]);
    for (const label of ["password_hint", "token count", "secretary", "spinner"]) expect(isSecretKeyLabel(label)).toBe(false);
    for (const label of ["password", "pass phrase", "pass_phrase", "api key", "client secret", "access token", "password2", "pin"]) {
      expect(isSecretKeyLabel(label)).toBe(true);
    }
  });
});

describe("gap: multi-word secrets keep their later words", () => {
  it("masks the rest of the line after 'label:' in text, stopping at the next key", () => {
    expect(found("password: correct horse battery staple")).toEqual([["SECRET", "correct horse battery staple"]]);
    expect(found("api_key: two words, user: someone")).toEqual([["SECRET", "two words"]]);
    expect(found("secret: \"quoted two words\" more")).toEqual([["SECRET", "quoted two words"]]);
    // A gap word right after the colon is part of the value, not skipped.
    expect(found("password: code red alpha")).toEqual([["SECRET", "code red alpha"]]);
    // Without a colon the value stays one word, as before.
    expect(found("the password is hunter-two-check now")).toEqual([["SECRET", "hunter-two-check"]]);
  });

  it("masks a secret-named JSON leaf whole: every word, every line, any length", async () => {
    const session = createMaskSession();
    const input = { password: "correct horse battery staple", api_key: "line one\nline two", secret: "ab", user: "someone" };
    const result = await session.maskJson(input, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectNoLeak(result.value, ["correct", "horse", "battery", "staple", "line one", "line two"]);
    // A key the detector flags may itself be masked (a documented
    // limitation), so the leaves are read in order.
    const [password, apiKey, secret, user] = Object.values(result.value as Record<string, string>);
    expect(password).toMatch(/^\{\{SECRET_[a-z2-9]{5}\}\}$/);
    expect(apiKey).toMatch(/^\{\{SECRET_[a-z2-9]{5}\}\}$/); // both lines, one value
    expect(secret).toMatch(/^\{\{SECRET_[a-z2-9]{5}\}\}$/);
    expect(user).toBe("someone");
    expect(session.unmaskJson(result.value)).toEqual({ value: input, unknown: [] });
  });

  it("keeps a secret leaf SECRET even when another value matched inside it", async () => {
    const session = createMaskSession();
    const result = await session.maskJson({ password: "jo.smith@example.test fake-pass-check-xxxx" }, realScan);
    expect(result.ok).toBe(true);
    if (result.ok) expect(Object.values(result.value as Record<string, string>)[0]).toMatch(/^\{\{SECRET_[a-z2-9]{5}\}\}$/);
  });
});

describe("gap: date of birth spellings and separators", () => {
  it.each([
    "DOB 1990/01/02", "DOB: 1990.01.02", "DOB 1990–01–02", "DOB 1990−01−02", "DOB 1990_01_02",
    "DOB 01 / 02 / 1990", "DOB 19900102", "born on 2nd January, 1990", "DOB - 02-Jan-1990", "D.O.B. 1990-Jan-02",
    "date of birth = 01-02-1990",
  ])("the detector finds the date in %j", (text) => {
    const spans = found(text);
    expect(spans).toHaveLength(1);
    expect(spans[0]![0]).toBe("DOB");
    expect(spans[0]![1]).toMatch(/1990/);
  });

  it("a known date of birth is masked in its other spellings, with no label, as the same value", async () => {
    const session = createMaskSession();
    const first = masked(await session.mask("DOB: 1990-01-02", realScan)).slice("DOB: ".length);
    expect(first).toMatch(/^\{\{DOB_[a-z2-9]{5}\}\}$/);
    for (const spelling of ["1990/01/02", "01/02/1990", "1/2/1990", "January 2, 1990", "2 Jan 1990", "Jan 2nd 1990", "01-02-90"]) {
      const output = masked(await session.mask(`seen ${spelling} again`, emptyScan));
      expect(output).toBe(`seen ${first} again`);
    }
    // A different date, and the same digits inside a longer number, are not this value.
    expect(masked(await session.mask("seen 1990/01/03 again", emptyScan))).toBe("seen 1990/01/03 again");
    expect(masked(await session.mask("order 1199001022", emptyScan))).toBe("order 1199001022");
  });
});

describe("gap: fullwidth @ and digits, other digit scripts", () => {
  it("the detector finds a fullwidth e-mail and fullwidth or Arabic-Indic SSN digits", () => {
    expect(found("mail jo.smith＠example.test now")).toEqual([["EMAIL", "jo.smith＠example.test"]]);
    expect(found("ref ９８７-６５-４３２０")[0]![0]).toBe("SSN");
    expect(found("ref ٩٨٧-٦٥-٤٣٢٠")[0]![0]).toBe("SSN");
  });

  it("one placeholder for a known e-mail or SSN however its characters are written", async () => {
    const session = createMaskSession();
    const mail = masked(await session.mask("jo.smith@example.test", realScan));
    expect(masked(await session.mask("jo.smith＠example.test", realScan))).toBe(mail);
    const ssn = masked(await session.mask("987-65-4320", realScan));
    expect(masked(await session.mask("９８７-６５-４３２０", realScan))).toBe(ssn);
    expect(masked(await session.mask("٩٨٧-٦٥-٤٣٢٠", realScan))).toBe(ssn);
    expect(session.size).toBe(2);
  });
});

describe("gap: U+2212, en dash and underscore as id separators", () => {
  it.each(["987−65−4320", "987–65–4320", "987_65_4320"])("%j is an SSN, and the known SSN's own placeholder", async (spelling) => {
    expect(found(`ref ${spelling} ok`)).toEqual([["SSN", spelling]]);
    const session = createMaskSession();
    const token = masked(await session.mask("987-65-4320", realScan));
    expect(masked(await session.mask(`ref ${spelling} ok`, emptyScan))).toBe(`ref ${token} ok`);
    expect(masked(await session.mask(`ref ${spelling} ok`, realScan))).toBe(`ref ${token} ok`);
    expect(session.size).toBe(1);
  });

  it("an underscore-joined card is a card", () => {
    expect(found("card 4111_1111_1111_1111 on file")).toEqual([["CARD", "4111_1111_1111_1111"]]);
  });
});

describe("gap: U+2800 and U+FFFC inside values", () => {
  it.each(["⠀", "￼"])("%j inside a value cannot split it", async (blank) => {
    const spelling = `987${blank}65${blank}4320`;
    const spans = detectSensitive(`ref ${spelling} ok`);
    expect(spans).toHaveLength(1);
    expect(`ref ${spelling} ok`.slice(spans[0]!.start, spans[0]!.end)).toBe(spelling);
    const session = createMaskSession();
    const token = masked(await session.mask("SSN 987-65-4320", realScan)).slice(4);
    expect(masked(await session.mask(`ref ${spelling} ok`, emptyScan))).toBe(`ref ${token} ok`);
    const name = masked(await session.mask("Patient Margaret Whitfield", realScan)).slice(8);
    expect(masked(await session.mask(`Mar${blank}garet Whitfield`, emptyScan))).toBe(name);
  });
});

describe("gap: fill restores the spelling that was in the text", () => {
  it("exact mode: every spelling gets its own placeholder and the round trip is exact", async () => {
    const session = createMaskSession();
    await session.mask("Patient Margaret Whitfield, SSN 987-65-4320", realScan);
    const text = "MARGARET WHITFIELD / Mar​garet Whitfield / 987 65 4320 / 987654320 / Margaret Whitfield";
    const output = masked(await session.mask(text, emptyScan, { exact: true }));
    expectNoLeak(output, ["MARGARET", "Margaret", "Whitfield", "987654320"]);
    expect(new Set(output.match(PLACEHOLDER)).size).toBe(5);
    expect(session.unmask(output)).toEqual({ text, unknown: [] });
    // The same spelling reuses its spelling placeholder.
    expect(masked(await session.mask("MARGARET WHITFIELD", emptyScan, { exact: true }))).toBe(output.split(" / ")[0]);
  });

  it("the wire (default) keeps one placeholder per value", async () => {
    const session = createMaskSession();
    const token = masked(await session.mask("Patient Margaret Whitfield", realScan)).slice(8);
    expect(masked(await session.mask("MARGARET WHITFIELD", emptyScan))).toBe(token);
    expect(session.unmask(token).text).toBe("Margaret Whitfield");
  });

  it("spelling tags survive serialize and restore (version 3)", async () => {
    const session = createMaskSession();
    await session.mask("Patient Margaret Whitfield", realScan);
    const output = masked(await session.mask("MARGARET WHITFIELD", emptyScan, { exact: true }));
    const restored = createMaskSession({ restore: session.serialize(), expectedId: session.id });
    expect(restored.unmask(output).text).toBe("MARGARET WHITFIELD");
    expect(restored.serialize()).toBe(session.serialize());
  });

  it("a version 2 mapping still restores and fills", async () => {
    const session = createMaskSession();
    const token = masked(await session.mask("SSN 987-65-4320", realScan)).slice(4);
    const v3 = JSON.parse(session.serialize()) as { entries: Array<Record<string, unknown>> };
    const v2 = JSON.stringify({ ...v3, version: 2, entries: v3.entries.map(({ numeric: _n, alt: _a, ...rest }) => rest) });
    expect(createMaskSession({ restore: v2 }).unmask(token).text).toBe("987-65-4320");
  });
});

describe("gap: one placeholder per number (a labelled span and its digit run)", () => {
  it.each([
    ["Account number 12345678901 is overdrawn.", "Please wire to 12345678901 today.", "BANK_ACCOUNT"],
    ["SSN 987654320 on file", "the number 987654320 again", "SSN"],
    ["routing number 012345672 for the wire", "use 012345672 again", "BANK_ROUTING"],
  ])("%j then %j share one placeholder and one entry", async (labelled, bare, category) => {
    const spans = detectSensitive(labelled);
    expect(spans).toHaveLength(1);
    expect(labelled.slice(spans[0]!.start, spans[0]!.end)).toMatch(/^\d+$/); // the value only, never its label
    const session = createMaskSession();
    const first = masked(await session.mask(labelled, realScan));
    const second = masked(await session.mask(bare, realScan));
    const a = first.match(PLACEHOLDER);
    const b = second.match(PLACEHOLDER);
    expect(a).toHaveLength(1);
    expect(b).toEqual(a);
    expect(a![0]).toMatch(new RegExp(`^\\{\\{${category}_`));
    expect(session.size).toBe(1);
  });
});

describe("gap: a one-digit CARD span", () => {
  it("overlapping card windows are one CARD span, never a short remainder", () => {
    const text = "ssn 84/4-4246208286 26260";
    const cards = detectSensitive(text).filter((s) => s.category === "CARD");
    expect(cards).toHaveLength(1);
    expect(text.slice(cards[0]!.start, cards[0]!.end)).toBe("84/4-4246208286 26260");
  });

  it("a learned value of under four digits is masked where found but never matched elsewhere", async () => {
    const session = createMaskSession();
    const scan: ScanFn = async (t) => ({ ok: true, spans: [{ start: t.indexOf("1"), end: t.indexOf("1") + 1, category: "CARD", confidence: "high", rule: "synthetic" }] });
    expect(masked(await session.mask("x 1 y", scan))).toMatch(/^x \{\{CARD_[a-z2-9]{5}\}\} y$/);
    expect(masked(await session.mask("room 1, floor 21, 2021", emptyScan))).toBe("room 1, floor 21, 2021");
  });
});

describe("gap: the 5,000-entry cap is not reached twice as fast", () => {
  it("200 labelled account numbers make 200 entries, not 400", async () => {
    const session = createMaskSession({ workBudgetMs: 20_000 });
    const lines = Array.from({ length: 200 }, (_, i) => `account ${String(100_000_000 + i * 7919)}`);
    const output = masked(await session.mask(lines.join("\n"), realScan));
    expect(output.match(PLACEHOLDER)).toHaveLength(200);
    expect(session.size).toBe(200);
  });
});

describe("gap: masked JSON numbers come back as numbers", () => {
  it("default mode: number leaves fill back as numbers", async () => {
    const session = createMaskSession();
    const input = { ssn: 987654320, phone: 5550100188, card: 4111111111111111, negative: -4111111111111111, safe: 7, nested: [987654320] };
    const result = await session.maskJson(input, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectNoLeak(result.value, ["987654320", "5550100188", "4111111111111111"]);
    expect(session.unmaskJson(result.value)).toEqual({ value: input, unknown: [] });
  });

  it("exact mode: the same digits as a string and as a number keep their own types", async () => {
    const session = createMaskSession();
    const input = { asText: "987654320", asNumber: 987654320 };
    const result = await session.maskJson(input, realScan, { exact: true });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const out = result.value as Record<string, string>;
    expect(out.asText).not.toBe(out.asNumber);
    expect(session.unmaskJson(result.value)).toEqual({ value: input, unknown: [] });
  });

  it("a key is never turned into a number; exact mode keeps the leaf's number type", async () => {
    const session = createMaskSession();
    const result = await session.maskJson({ 987654320: "x", n: 987654320 }, realScan, { exact: true });
    expect(result.ok).toBe(true);
    if (result.ok) expect(session.unmaskJson(result.value).value).toEqual({ 987654320: "x", n: 987654320 });
  });

  it("default mode: a value first seen as text keeps one placeholder and fills as text", async () => {
    // The wire's one-placeholder-per-value rule wins over the type here; the
    // journal's exact copy (above) keeps the type.
    const session = createMaskSession();
    const result = await session.maskJson({ 987654320: "x", n: 987654320 }, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [maskedKey] = Object.keys(result.value as object);
    expect((result.value as Record<string, string>).n).toBe(maskedKey);
    expect(session.unmaskJson(result.value).value).toEqual({ 987654320: "x", n: "987654320" });
  });
});

describe("gap: the doubled scan document", () => {
  it("a camelCase key's second label carries a bounded prefix of the value", async () => {
    const session = createMaskSession();
    const value = "y ".repeat(300_000);
    let doc = "";
    const scan: ScanFn = async (t) => { doc = t; return { ok: true, spans: [] }; };
    expect(await session.maskJson({ bodyText: value }, scan)).toEqual({ ok: true, value: { bodyText: value } });
    expect(doc.length).toBeLessThan(value.length + 8_300);
  });

  it("a label only the legacy spelling carries still fires on a large value", async () => {
    const session = createMaskSession();
    const value = `1990-01-02 ${"z ".repeat(20_000)}`;
    const result = await session.maskJson({ "D.O.B.": value }, realScan);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectNoLeak(result.value, ["1990-01-02"]);
    expect(session.unmaskJson(result.value).value).toEqual({ "D.O.B.": value });
  });
});
