import { describe, expect, it } from "vitest";
import { googleFiles } from "../../src/connections/google/files.js";
import { microsoftFiles } from "../../src/connections/microsoft/files.js";
import type { ApiRequest } from "../../src/connections/types.js";
import { MAX_OFFICE_BYTES, readOfficeSafely } from "../../src/readers/safe-read.js";
import { detectSensitive } from "../../src/mask/detector.js";
import { makeOffice, relsXml } from "./make-zip.js";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const P = 'xmlns:p="p" xmlns:a="a" xmlns:r="r"';
const word = (body: string) => makeOffice("docx", { "word/document.xml": `<w:document ${W}><w:body>${body}</w:body></w:document>` });

describe("reading an office file from a stranger", () => {
  it("reads a normal one", async () => {
    expect(await readOfficeSafely(word("<w:p><w:r><w:t>Hello</w:t></w:r></w:p>"))).toBe("Hello");
    expect(await readOfficeSafely(Buffer.from("not a zip"))).toBeNull();
  });
  it("stops one that would take hours, while Clam goes on", async () => {
    // Small file, huge work: the same big, empty slide shown 40,000 times.
    const slides = '<p:sldId id="1" r:id="rId1"/>'.repeat(40_000);
    const bytes = makeOffice("pptx", {
      "ppt/presentation.xml": `<p:presentation ${P}><p:sldIdLst>${slides}</p:sldIdLst></p:presentation>`,
      "ppt/_rels/presentation.xml.rels": relsXml([["rId1", "slide", "slides/slide1.xml"]]),
      "ppt/slides/slide1.xml": `<p:sld ${P}>${"<a:p></a:p>".repeat(300_000)}</p:sld>`,
    });
    expect(bytes.length).toBeLessThan(100_000);
    let beats = 0;
    const beat = setInterval(() => beats++, 20);
    await expect(readOfficeSafely(bytes, 1_000)).rejects.toThrow("This file took too long to read, so it was not read.");
    clearInterval(beat);
    expect(beats).toBeGreaterThan(20);
  });
  it("says a fixed sentence for a broken one and a huge one", async () => {
    const broken = word("<w:p>");
    await expect(readOfficeSafely(broken)).rejects.toThrow("A part of this file is not well-formed XML.");
    await expect(readOfficeSafely(Buffer.alloc(MAX_OFFICE_BYTES + 1))).rejects.toThrow("safe size limit");
  });
  it("keeps a half hidden number whole, so it is hidden from the AI", async () => {
    const text = await readOfficeSafely(
      word("<w:p><w:r><w:t>SSN 987-65-</w:t></w:r><w:r><w:rPr><w:vanish/></w:rPr><w:t>4321</w:t></w:r></w:p>"),
    );
    expect(text).toBe("[hidden] SSN 987-65-4321");
    expect(detectSensitive(text!).some((s) => s.category === "SSN")).toBe(true);
  });
  it("is used for the files of both providers", async () => {
    const bytes = word("<w:p><w:r><w:t>From Word</w:t></w:r></w:p>");
    const api: ApiRequest = async (_method, _path, options) =>
      options?.as === "bytes" ? bytes : { name: "a.docx", size: 900, mimeType: "application/octet-stream", file: { mimeType: "application/octet-stream" } };
    expect(await googleFiles(api).readText("x")).toBe("From Word");
    expect(await microsoftFiles(api).readText("x")).toBe("From Word");
  });
});
