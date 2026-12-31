import { describe, expect, it } from "vitest";
import { detectSensitive } from "../../src/mask/detector.js";
import { runDetectorBudgeted } from "../../src/mask/budgeted-detect.js";

// Every number here is made up.
const hidden = (text: string): string => {
  let out = "";
  let at = 0;
  for (const s of detectSensitive(text)) {
    out += text.slice(at, s.start) + `[${s.category}]`;
    at = s.end;
  }
  return out + text.slice(at);
};
const b64 = (s: string) => Buffer.from(s).toString("base64");

describe("numbers written in words", () => {
  it.each([
    "nine eight seven six five four three two zero",
    "Nine eight seven, six five, four three two oh",
    "nine-eight-seven dash six-five dash four-three-two-zero",
    "nine eighty-seven, sixty-five, forty-three twenty",
    "987 sixty five four three two zero",
    "nine eight seven\nsix five\nfour three two zero",
  ])("hides %j", (number) => {
    expect(hidden(`My social is ${number}. Thanks`)).toMatch(/^My social is \[[A-Z_]+\]\. Thanks$/);
  });
  it("hides double and triple digits", () => {
    expect(hidden("call five double five oh one four two now")).toBe("call [PHONE] now");
  });
  it.each([
    "one two three, testing",
    "I have two dogs and three cats, one of them is nine",
    "Chapter one, section two, page three",
    "at ten or eleven, twenty people came",
  ])("leaves ordinary words alone: %j", (text) => expect(hidden(text)).toBe(text));
});

describe("encoded text", () => {
  it.each([
    ["base64", b64("987-65-4320")],
    ["base64 of a sentence", b64("The SSN for Pat is 987-65-4320, please file it.")],
    ["url-safe base64", Buffer.from("SSN: 987-65-4320 ???>>>").toString("base64url")],
    ["hex", Buffer.from("987-65-4320").toString("hex")],
    ["wrapped base64", b64("x ".repeat(80) + "SSN 987-65-4320 end").replace(/(.{76})/g, "$1\n")],
  ])("hides %s", (_name, encoded) => {
    const out = hidden(`data: ${encoded} end`);
    expect(out).toMatch(/^data: \[[A-Z_]+\] end$/);
  });
  it.each([b64("nothing private in this sentence"), "a1b2c3d4e5f60718293a4b5c", "internationalization"])(
    "leaves harmless text alone: %s",
    (text) => expect(hidden(`see ${text} ok`)).toBe(`see ${text} ok`),
  );
});

describe("phones with no area code", () => {
  it("hides a bare seven-digit phone", () => {
    expect(hidden("Ring 555-0142 after five.")).toBe("Ring [PHONE] after five.");
  });
  it.each(["part 12-555-0142-9", "2026-1234", "v555-0142b"])("leaves %j alone or hides it whole", (text) => {
    expect([text, "part [PHONE]", "[PHONE]"].includes(hidden(text)) || !hidden(text).includes("0142")).toBe(true);
  });
});

describe("speed and the real worker", () => {
  it("runs inside the scan worker too", async () => {
    const r = await runDetectorBudgeted(`x ${b64("SSN 987-65-4320")} y`, [], { waitMs: 5000 });
    expect(r.ok && r.spans.some((s) => s.rule === "encoded.base64")).toBe(true);
  });
  it.each([
    ["words", "one two three four five six seven eight nine oh ".repeat(4000)],
    ["base64", b64("plain words over and over ".repeat(6000))],
    ["hex", "ab".repeat(100_000)],
    ["dashes", "555-".repeat(50_000)],
  ])("handles 200 KB of %s quickly", (_n, text) => {
    const t = performance.now();
    detectSensitive(text);
    expect(performance.now() - t).toBeLessThan(2500);
  });
});

describe("codes people jot down", () => {
  it.each([
    ["The gate code is 4821.", "The gate code is [SECRET]."],
    ["door code 77#45, use the side door", "door code [SECRET], use the side door"],
    ["Password reset code: Zephyr-1-Key-17", "Password [SECRET] code: [SECRET]"],
    ["Zoom pass: 100000", "Zoom pass: [SECRET]"],
    ["alarm: 2000#", "alarm: [SECRET]"],
    ["WiFi: CafeGuest / welcome-0", "WiFi: CafeGuest / [SECRET]"],
    ["SSN:\n987\n65\n4320\nName: Sam", "SSN:\n[SSN]\nName: Sam"],
    ["employee id is EMPL-445901", "employee id is [POLICY_ID]"],
  ])("hides %j", (text, want) => expect(hidden(text)).toBe(want));
  it.each([
    "Use discount code SAVE20 today",
    "The meeting is at 3 and the alarm went off at 6",
    "WiFi: available in the lobby and the 2nd floor",
    "She will pass 3 exams this year",
    "The security code review took 2 days",
  ])("leaves ordinary words alone: %j", (text) => expect(hidden(text)).toBe(text));
  it("stays quick on a hostile text", () => {
    const start = performance.now();
    detectSensitive("wifi: ".repeat(10_000) + "gate code ".repeat(5_000));
    expect(performance.now() - start).toBeLessThan(3_000);
  });
});
