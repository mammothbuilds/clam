import { describe, expect, it } from "vitest";
import { detectSensitive } from "../../src/mask/detector.js";
import { HARMLESS, KNOWN_MISSES, SAMPLES } from "../samples/private-details.js";

const left = (text: string) => {
  let out = "";
  let at = 0;
  for (const s of detectSensitive(text)) {
    out += text.slice(at, s.start) + "[hidden]";
    at = s.end;
  }
  return out + text.slice(at);
};
const WORDS = "zero one two three four five six seven eight nine".split(" ");
/** The samples write numbers with spaces, dots, line breaks, words and other digits. Compare what they say, not how. */
const plain = (text: string) =>
  text
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966))
    .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x9e6))
    .replace(new RegExp(`\\b(${WORDS.join("|")})\\b`, "g"), (w) => String(WORDS.indexOf(w)))
    .replace(/\bdash\b/g, "")
    .replace(/[^A-Za-z0-9#[\]]/g, "")
    .toLowerCase();

describe("everyday texts", () => {
  const cases = SAMPLES.flatMap((s) => s.mustHide.map((m) => ({ id: s.id, m, text: s.text })));
  it("holds only samples that really contain the detail", () => {
    expect(cases.filter((c) => !plain(c.text).includes(plain(c.m))).map((c) => `${c.id}: ${c.m}`)).toEqual([]);
  });
  it("hides every private detail in the samples", () => {
    expect(cases.filter((c) => plain(left(c.text)).includes(plain(c.m))).map((c) => `${c.id}: ${c.m}`)).toEqual([]);
  });
  it.fails.each(KNOWN_MISSES)("does not catch yet: $mustHide", ({ text, mustHide }) => {
    expect(plain(left(text))).not.toContain(plain(mustHide));
  });
  it("leaves the harmless ones as they are", () => {
    expect(HARMLESS.filter((h) => left(h.text) !== h.text).map((h) => h.id)).toEqual([]);
  });
});
