import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { readOffice } from "../../src/readers/index.js";
import { SENTENCES } from "../../src/readers/xml.js";
import { makeOffice, makeZip, officeSpecs, refusal, relsXml } from "./make-zip.js";
import type { Spec } from "./make-zip.js";

const MB = 1024 * 1024;
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const S =
  'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const P =
  'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" ' +
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

const para = (text: string) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;
const docParts = (body: string) => ({
  "word/document.xml": `<w:document ${W}><w:body>${body}</w:body></w:document>`,
});
const docx = (body: string, extra: Spec[] = []) => makeOffice("docx", docParts(body), extra);

const xlsx = () =>
  makeOffice("xlsx", {
    "xl/workbook.xml": `<workbook ${S}><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": relsXml([["rId1", "worksheet", "worksheets/sheet1.xml"]]),
    "xl/worksheets/sheet1.xml": `<worksheet ${S}><sheetData><row><c t="inlineStr"><is><t>cell</t></is></c></row></sheetData></worksheet>`,
  });

const pptx = () =>
  makeOffice("pptx", {
    "ppt/presentation.xml": `<p:presentation ${P}><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst></p:presentation>`,
    "ppt/_rels/presentation.xml.rels": relsXml([["rId1", "slide", "slides/slide1.xml"]]),
    "ppt/slides/slide1.xml": `<p:sld ${P}><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Hello</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
  });

describe("readOffice", () => {
  it("returns null for anything that is not Word, Excel or PowerPoint", () => {
    expect(readOffice(Buffer.from("just some text"))).toBeNull();
    expect(readOffice(Buffer.alloc(0))).toBeNull();
    expect(readOffice(randomBytes(1000))).toBeNull();
    expect(readOffice(makeZip([{ name: "a.txt", data: "hello" }]))).toBeNull();
    expect(readOffice(Buffer.from("%PDF-1.7\n"))).toBeNull();
  });

  it("returns null for a package whose main part is not one of the three", () => {
    const specs = officeSpecs("docx", docParts(para("x")));
    const types = String(specs[0].data).replace(/application\/vnd[^"]*main\+xml/, "text/plain");
    specs[0] = { name: "[Content_Types].xml", data: types };
    expect(readOffice(makeZip(specs))).toBeNull();
  });

  it("decides by content, not by name", () => {
    expect(readOffice(docx(para("Hello")))).toBe("Hello");
    expect(readOffice(xlsx())).toBe("Sheet: S\ncell");
    expect(readOffice(pptx())).toBe("Slide 1\nHello");
    expect(readOffice(xlsx())).toBe("Sheet: S\ncell");
  });

  it("accepts macro-enabled types", () => {
    const specs = officeSpecs("docx", docParts(para("Hello")));
    const types = String(specs[0].data).replace(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
      "application/vnd.ms-word.document.macroEnabled.main+xml",
    );
    specs[0] = { name: "[Content_Types].xml", data: types };
    expect(readOffice(makeZip(specs))).toBe("Hello");
  });

  describe("the not-read line", () => {
    it("counts pictures, media, embedded files, macros and charts", () => {
      const extra: Spec[] = [
        { name: "word/media/image1.png", data: "x" },
        { name: "word/media/image2.jpeg", data: "x" },
        { name: "word/media/clip.mp4", data: "x" },
        { name: "word/embeddings/oleObject1.bin", data: "x" },
        { name: "word/vbaProject.bin", data: "x" },
        { name: "word/charts/chart1.xml", data: "x" },
        { name: "word/charts/style1.xml", data: "x" },
        { name: "word/charts/_rels/chart1.xml.rels", data: "x" },
        { name: "docProps/thumbnail.jpeg", data: "x" },
      ];
      expect(readOffice(docx(para("Hello"), extra))).toBe(
        "Hello\n[Not read: 2 pictures, 1 media file, 1 embedded file, 1 macro project, 1 chart.]",
      );
    });

    it("uses singular and plural", () => {
      const one: Spec[] = [{ name: "word/media/a.png", data: "x" }];
      expect(readOffice(docx(para("Hi"), one))).toBe("Hi\n[Not read: 1 picture.]");
      const two: Spec[] = [
        { name: "word/embeddings/a.bin", data: "x" },
        { name: "word/embeddings/b.bin", data: "x" },
      ];
      expect(readOffice(docx(para("Hi"), two))).toBe("Hi\n[Not read: 2 embedded files.]");
    });

    it("stands alone when the file has no text, and is absent when nothing was left out", () => {
      expect(readOffice(docx("", [{ name: "word/media/a.png", data: "x" }]))).toBe("[Not read: 1 picture.]");
      expect(readOffice(docx(para("Hi")))).toBe("Hi");
      expect(readOffice(docx(""))).toBe("");
    });

    it("works for Excel too", () => {
      const specs = officeSpecs("xlsx", {
        "xl/workbook.xml": `<workbook ${S}><sheets/></workbook>`,
      });
      const withMedia = makeZip([...specs, { name: "xl/media/a.png", data: "x" }]);
      expect(readOffice(withMedia)).toBe("[Not read: 1 picture.]");
    });
  });

  describe("the text limit", () => {
    it("allows exactly 2,000,000 characters", () => {
      const out = readOffice(docx(para("a".repeat(1_000_000)) + para("b".repeat(999_999))));
      expect(out?.length).toBe(2_000_000);
    });

    it("stops with a fixed sentence above it, instead of cutting text off", () => {
      const body = para("a".repeat(1_000_000)) + para("b".repeat(1_000_000));
      expect(refusal(() => readOffice(docx(body)))).toBe(SENTENCES.tooMuchText);
    });

    it("counts the not-read line too", () => {
      const body = para("a".repeat(1_000_000)) + para("b".repeat(999_999));
      const zip = docx(body, [{ name: "word/media/a.png", data: "x" }]);
      expect(refusal(() => readOffice(zip))).toBe(SENTENCES.tooMuchText);
    });
  });

  describe("hostile files give a fixed sentence", () => {
    it("refuses a zip that is cut off or damaged", () => {
      const head = Buffer.from([0x50, 0x4b, 3, 4]);
      expect(refusal(() => readOffice(Buffer.concat([head, Buffer.alloc(100)])))).toBe(SENTENCES.zipDamaged);
      const good = docx(para("x"));
      expect(refusal(() => readOffice(good.subarray(0, good.length - 10)))).toBe(SENTENCES.zipDamaged);
    });

    it("refuses a part that expands past the limit", () => {
      const zip = makeOffice("docx", { "word/document.xml": Buffer.alloc(6 * MB) });
      expect(refusal(() => readOffice(zip))).toBe(SENTENCES.zipSize);
    });

    it("refuses encrypted parts anywhere in the zip", () => {
      const zip = docx(para("x"), [{ name: "word/media/a.png", data: "x", flags: 1 }]);
      expect(refusal(() => readOffice(zip))).toBe(SENTENCES.zipEncrypted);
    });

    it("refuses a document type declaration in the content types", () => {
      const specs = officeSpecs("docx", docParts(para("x")));
      specs[0] = { name: "[Content_Types].xml", data: '<!DOCTYPE t [<!ENTITY x "y">]><Types/>' };
      expect(refusal(() => readOffice(makeZip(specs)))).toBe(SENTENCES.xmlDoctype);
    });

    it("refuses a document type declaration in the main part", () => {
      const zip = makeOffice("docx", { "word/document.xml": `<!DOCTYPE d [<!ENTITY x "y">]><w:document ${W}/>` });
      expect(refusal(() => readOffice(zip))).toBe(SENTENCES.xmlDoctype);
    });

    it("refuses markup that is not well formed", () => {
      const zip = makeOffice("docx", { "word/document.xml": `<w:document ${W}><w:body>` });
      expect(refusal(() => readOffice(zip))).toBe(SENTENCES.xmlBad);
    });
  });
});
