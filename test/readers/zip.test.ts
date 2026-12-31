import { describe, expect, it } from "vitest";
import { SENTENCES } from "../../src/readers/xml.js";
import { MAX_ENTRIES, MAX_PART_BYTES, MAX_TOTAL_BYTES, readZip } from "../../src/readers/zip.js";
import { localRecord, makeZip, refusal } from "./make-zip.js";

const all = (): boolean => true;
const MB = 1024 * 1024;

describe("readZip", () => {
  it("reads stored and deflated entries", () => {
    const zip = makeZip([
      { name: "a.txt", data: "hello", method: 0 },
      { name: "b.txt", data: "world".repeat(100) },
    ]);
    const got = readZip(zip, all);
    expect([...got.keys()]).toEqual(["a.txt", "b.txt"]);
    expect(got.get("a.txt")?.toString()).toBe("hello");
    expect(got.get("b.txt")?.toString()).toBe("world".repeat(100));
  });

  it("asks about every entry once and returns only the wanted ones", () => {
    const zip = makeZip([
      { name: "a.txt", data: "one" },
      { name: "b.txt", data: "two" },
      // Bad data in an entry nobody wants is never touched.
      { name: "junk.bin", data: "x", packed: Buffer.from([1, 2, 3]) },
    ]);
    const asked: string[] = [];
    const got = readZip(zip, (name) => {
      asked.push(name);
      return name === "b.txt";
    });
    expect(asked).toEqual(["a.txt", "b.txt", "junk.bin"]);
    expect([...got.keys()]).toEqual(["b.txt"]);
  });

  it("accepts a zip comment", () => {
    const zip = makeZip([{ name: "a.txt", data: "hi" }], { comment: Buffer.from("a note") });
    expect(readZip(zip, all).get("a.txt")?.toString()).toBe("hi");
  });

  it("refuses bytes that are not a zip, and cut-off zips", () => {
    expect(refusal(() => readZip(Buffer.from("this is not a zip file at all"), all))).toBe(SENTENCES.zipDamaged);
    expect(refusal(() => readZip(Buffer.alloc(10), all))).toBe(SENTENCES.zipDamaged);
    const zip = makeZip([{ name: "a.txt", data: "hi" }]);
    expect(refusal(() => readZip(zip.subarray(0, zip.length - 3), all))).toBe(SENTENCES.zipDamaged);
  });

  it("refuses two end records that both fit", () => {
    const fake = Buffer.alloc(22);
    fake.writeUInt32LE(0x06054b50);
    const zip = makeZip([{ name: "a.txt", data: "hi" }], { comment: fake });
    expect(refusal(() => readZip(zip, all))).toBe(SENTENCES.zipDamaged);
  });

  describe("limits", () => {
    it("allows 2000 entries and refuses 2001", () => {
      const make = (n: number) => makeZip(Array.from({ length: n }, (_, i) => ({ name: `p${i}`, data: "", method: 0 })));
      expect(MAX_ENTRIES).toBe(2000);
      expect(readZip(make(2000), all).size).toBe(2000);
      expect(refusal(() => readZip(make(2001), all))).toBe(SENTENCES.zipEntries);
    });

    it("allows a part of exactly 5 MB and refuses one byte more", () => {
      expect(MAX_PART_BYTES).toBe(5 * MB);
      const exact = makeZip([{ name: "a.bin", data: Buffer.alloc(5 * MB), method: 0 }]);
      expect(readZip(exact, all).get("a.bin")?.length).toBe(5 * MB);
      const over = makeZip([{ name: "a.bin", data: Buffer.alloc(5 * MB + 1) }]);
      expect(refusal(() => readZip(over, all))).toBe(SENTENCES.zipSize);
      const overStored = makeZip([{ name: "a.bin", data: Buffer.alloc(5 * MB + 1), method: 0 }]);
      expect(refusal(() => readZip(overStored, all))).toBe(SENTENCES.zipSize);
    });

    it("refuses more than 20 MB in all, counting only wanted parts", () => {
      expect(MAX_TOTAL_BYTES).toBe(20 * MB);
      const part = Buffer.alloc(4 * MB + MB / 2);
      const zip = makeZip([1, 2, 3, 4, 5].map((i) => ({ name: `p${i}.bin`, data: part })));
      expect(refusal(() => readZip(zip, all))).toBe(SENTENCES.zipSize);
      const four = readZip(zip, (name) => name !== "p5.bin");
      expect(four.size).toBe(4);
    });

    it("stops a zip bomb that lies about its size", () => {
      const zip = makeZip([{ name: "bomb.bin", data: Buffer.alloc(64 * MB), size: 10 }]);
      expect(zip.length).toBeLessThan(MB);
      expect(refusal(() => readZip(zip, all))).toBe(SENTENCES.zipSize);
    });

    it("refuses a small claim that does not match what comes out", () => {
      const zip = makeZip([{ name: "a.txt", data: "hello world", size: 3 }]);
      expect(refusal(() => readZip(zip, all))).toBe(SENTENCES.zipDamaged);
    });
  });

  describe("refusals", () => {
    it("refuses encrypted parts", () => {
      const zip = makeZip([{ name: "a.xml", data: "x", flags: 1 }]);
      expect(refusal(() => readZip(zip, all))).toBe(SENTENCES.zipEncrypted);
      const strong = makeZip([{ name: "a.xml", data: "x", flags: 64 }]);
      expect(refusal(() => readZip(strong, () => false))).toBe(SENTENCES.zipEncrypted);
    });

    it("refuses zip64 in every form", () => {
      const locator = makeZip([{ name: "a.xml", data: "x" }], { locator64: true });
      expect(refusal(() => readZip(locator, all))).toBe(SENTENCES.zipZip64);
      const extra = makeZip([{ name: "a.xml", data: "x", centralExtra: Buffer.from([1, 0, 0, 0]) }]);
      expect(refusal(() => readZip(extra, all))).toBe(SENTENCES.zipZip64);
      const size = makeZip([{ name: "a.xml", data: "x", size: 0xffffffff }]);
      expect(refusal(() => readZip(size, all))).toBe(SENTENCES.zipZip64);
    });

    it("refuses two entries with one name", () => {
      const same = makeZip([
        { name: "a.xml", data: "1" },
        { name: "a.xml", data: "2" },
      ]);
      expect(refusal(() => readZip(same, all))).toBe(SENTENCES.zipDuplicate);
      const cased = makeZip([
        { name: "a.xml", data: "1" },
        { name: "A.XML", data: "2" },
      ]);
      expect(refusal(() => readZip(cased, all))).toBe(SENTENCES.zipDuplicate);
    });

    it("refuses overlapping entries", () => {
      // The first entry stores a whole second entry, and the directory points into it.
      const hidden = localRecord({ name: "b.bin", data: "zz" });
      const zip = makeZip([
        { name: "a.bin", data: hidden, method: 0 },
        { name: "b.bin", data: "zz", offset: 30 + "a.bin".length },
      ]);
      expect(refusal(() => readZip(zip, all))).toBe(SENTENCES.zipOverlap);
    });

    it("refuses offsets outside the file", () => {
      const offset = makeZip([{ name: "a.xml", data: "x", offset: 5000 }]);
      expect(refusal(() => readZip(offset, all))).toBe(SENTENCES.zipOutside);
      const length = makeZip([{ name: "a.xml", data: "x", packedSize: 100000 }]);
      expect(refusal(() => readZip(length, all))).toBe(SENTENCES.zipOutside);
      const directory = makeZip([{ name: "a.xml", data: "x" }], { cdOffset: 100000 });
      expect(refusal(() => readZip(directory, all))).toBe(SENTENCES.zipOutside);
    });

    it("refuses a wrong CRC", () => {
      const deflated = makeZip([{ name: "a.xml", data: "hello", crc: 1 }]);
      expect(refusal(() => readZip(deflated, all))).toBe(SENTENCES.zipCrc);
      const stored = makeZip([{ name: "a.xml", data: "hello", method: 0, crc: 1 }]);
      expect(refusal(() => readZip(stored, all))).toBe(SENTENCES.zipCrc);
    });

    it("refuses a name that differs from the local header", () => {
      const zip = makeZip([{ name: "a.txt", data: "x", localName: "evil.txt" }]);
      expect(refusal(() => readZip(zip, all))).toBe(SENTENCES.zipName);
      const sameLength = makeZip([{ name: "a.txt", data: "x", localName: "b.txt" }]);
      expect(refusal(() => readZip(sameLength, all))).toBe(SENTENCES.zipName);
    });

    it("refuses methods other than 0 and 8, but only for wanted parts", () => {
      const zip = makeZip([{ name: "a.bin", data: "x", method: 12, packed: Buffer.from("x") }]);
      expect(refusal(() => readZip(zip, all))).toBe(SENTENCES.zipMethod);
      expect(readZip(zip, () => false).size).toBe(0);
    });

    it("refuses deflate data that is damaged", () => {
      const zip = makeZip([{ name: "a.bin", data: "hello", packed: Buffer.from([0xff, 0xff, 0xff, 0xff]) }]);
      expect(refusal(() => readZip(zip, all))).toBe(SENTENCES.zipDamaged);
    });
  });
});
