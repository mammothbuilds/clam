import { describe, expect, it } from "vitest";
import { detectSensitive } from "../../src/mask/detector.js";
import { createMaskSession } from "../../src/mask/session.js";
import { MORE_HARMLESS } from "../samples/more-harmless.js";
import { FRESH_HARMLESS } from "../samples/fresh-harmless.js";
import { FRESH_SAMPLES } from "../samples/fresh-private-details.js";
import { UNSEEN_HARMLESS } from "../samples/unseen-harmless.js";
import { UNSEEN_SAMPLES } from "../samples/unseen-private-details.js";
import { MORE_SAMPLES } from "../samples/more-private-details.js";

/** Known misses. The list may only get shorter. */
const MISSED = [
  "travel-10: P0098415",
  "chat-10: Ellsworth",
  "json-15: 002219384455",
  "sig-06: 4410928",
  "ocr-14: S unny - Day - 4 1 0",
  "typo-14: Tillamook",
  "fr-02: 0418",
  "fp-087: 550192",
  "fp-151: HO-2230-6617",
  "fp-154: 987 65 43 l7",
  "fp-184: WO-2025-04417",
  "p11-1: 4242",
  // Dates since when somebody is a customer. The outside model marked them; Clam leaves them.
  "p11-4: 1990-02-15",
  "p11-8: 2005-08-20",
  "p11-10: 2010-01-01",
];

describe("the bigger set of texts", () => {
  it("hides all of it but the known misses", async () => {
    const missed: string[] = [];
    for (const s of [...MORE_SAMPLES, ...FRESH_SAMPLES, ...UNSEEN_SAMPLES]) {
      const out = await createMaskSession({ workBudgetMs: 60_000 }).mask(s.text, async (t) => ({ ok: true, spans: detectSensitive(t) }) as never);
      expect(out.ok, s.id).toBe(true);
      if (out.ok) missed.push(...s.mustHide.filter((m) => out.text.includes(m)).map((m) => `${s.id}: ${m}`));
    }
    expect(missed).toEqual(MISSED);
  }, 60_000);
  it("leaves most ordinary texts alone", () => {
    expect([...MORE_HARMLESS, ...FRESH_HARMLESS].filter((h) => detectSensitive(h.text).length > 0).length).toBeLessThanOrEqual(21);
  });
  it("touches the outside models' harmless texts no more than before", () => {
    expect(UNSEEN_HARMLESS.filter((h) => detectSensitive(h.text).length > 0).length).toBeLessThanOrEqual(45);
  });
  it("tells a heading from a name", () => {
    const names = (t: string) => detectSensitive(t).filter((s) => s.category === "PERSON_NAME").map((s) => t.slice(s.start, s.end));
    expect(names("Release Date and Unit Number")).toEqual([]);
    expect(names("Ellen Marsh Account").join()).toContain("Ellen Marsh");
  });
  it("does not hide small words that follow an address", () => {
    const text = "Address: 12 Rowan Lane is what the property 14 Elm Street is near.";
    for (const s of detectSensitive(text)) expect(text.slice(s.start, s.end).trim()).not.toMatch(/^\w{1,3}$/);
  });
  it.each(["password ", "code id birth ", "1 2 3 ", "a|b|c\n", "<td>dob</td>", "> ", "calle ", ", CA 9", "1 Aa Bb ", "pasword ", "id 1-", "ab_1A", "1 aaa ", "1 1 ", "Aa-", "a$a1", "address: 1 a", "login a", "@a.a", "(a) VALUES (1),", "(aaa", "key=1a", "0Ol1 ", "left 1 ", "sk_1", "key 1a", "1234-", "p@ss", "Calle Aa ", "POL-1", "AIza"])("stays quick on %j over and over", async (bit) => {
    const text = bit.repeat(Math.ceil(100_000 / bit.length));
    const start = performance.now();
    detectSensitive(text);
    expect(performance.now() - start).toBeLessThan(1_500);
  });
});
