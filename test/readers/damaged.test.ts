import { describe, expect, it } from "vitest";
import { readOffice } from "../../src/readers/index.js";
import { ReadError, SENTENCES } from "../../src/readers/xml.js";
import { makeOffice, relsXml } from "./make-zip.js";
import type { OfficeKind } from "./make-zip.js";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const S =
  'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const P =
  'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" ' +
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

const p = (text: string, props = "") => `<w:p><w:r>${props}<w:t>${text}</w:t></w:r></w:p>`;

const docxBody =
  p("Quarterly report") +
  `<w:tbl><w:tr><w:tc>${p("Item")}</w:tc><w:tc>${p("Total")}</w:tc></w:tr></w:tbl>` +
  p("Quiet", "<w:rPr><w:vanish/></w:rPr>") +
  '<w:p><w:del w:id="1"><w:r><w:delText>Removed</w:delText></w:r></w:del></w:p>' +
  "<w:p><w:r><mc:AlternateContent>" +
  `<mc:Choice Requires="wps"><w:txbxContent>${p("Boxed")}</w:txbxContent></mc:Choice>` +
  `<mc:Fallback><w:txbxContent>${p("Boxed")}</w:txbxContent></mc:Fallback>` +
  "</mc:AlternateContent></w:r></w:p>";

const samples: { kind: OfficeKind; parts: Record<string, string>; expected: string[] }[] = [
  {
    kind: "docx",
    parts: {
      "word/document.xml": `<w:document ${W}><w:body>${docxBody}</w:body></w:document>`,
      "word/header1.xml": `<w:hdr ${W}>${p("Header text")}</w:hdr>`,
      "word/comments.xml": `<w:comments ${W}><w:comment w:id="0">${p("A comment")}</w:comment></w:comments>`,
      "word/styles.xml": `<w:styles ${W}><w:style w:styleId="X"><w:rPr><w:vanish/></w:rPr></w:style></w:styles>`,
      "word/_rels/document.xml.rels": relsXml([
        ["rId1", "header", "header1.xml"],
        ["rId2", "comments", "comments.xml"],
        ["rId3", "styles", "styles.xml"],
      ]),
    },
    expected: ["Quarterly report", "Item | Total", "[hidden] Quiet", "[hidden] Removed", "Boxed", "Header text", "A comment"],
  },
  {
    kind: "xlsx",
    parts: {
      "xl/workbook.xml":
        `<workbook ${S}><workbookPr date1904="0"/><sheets>` +
        '<sheet name="Sales" sheetId="1" r:id="rId1"/><sheet name="Old" sheetId="2" state="hidden" r:id="rId2"/>' +
        "</sheets></workbook>",
      "xl/_rels/workbook.xml.rels": relsXml([
        ["rId1", "worksheet", "worksheets/sheet1.xml"],
        ["rId2", "worksheet", "worksheets/sheet2.xml"],
        ["rId3", "sharedStrings", "sharedStrings.xml"],
        ["rId4", "styles", "styles.xml"],
      ]),
      "xl/sharedStrings.xml": `<sst ${S}><si><t>Region</t></si><si><r><t>Nor</t></r><r><t>th</t></r></si></sst>`,
      "xl/styles.xml": `<styleSheet ${S}><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>`,
      "xl/worksheets/sheet1.xml":
        `<worksheet ${S}><sheetData><row><c t="s"><v>0</v></c><c t="s"><v>1</v></c>` +
        '<c s="1"><v>45366</v></c><c><v>1.5E+3</v></c><c t="b"><v>1</v></c></row></sheetData></worksheet>',
      "xl/worksheets/sheet2.xml": `<worksheet ${S}><sheetData><row><c t="inlineStr"><is><t>old</t></is></c></row></sheetData></worksheet>`,
    },
    expected: ["Region | North | 2024-03-15 | 1500 | TRUE", "Sheet: Old [hidden sheet]"],
  },
  {
    kind: "pptx",
    parts: {
      "ppt/presentation.xml": `<p:presentation ${P}><p:sldIdLst><p:sldId id="256" r:id="rId1"/><p:sldId id="257" r:id="rId2"/></p:sldIdLst></p:presentation>`,
      "ppt/_rels/presentation.xml.rels": relsXml([
        ["rId1", "slide", "slides/slide1.xml"],
        ["rId2", "slide", "slides/slide2.xml"],
      ]),
      "ppt/slides/slide1.xml": `<p:sld ${P}><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Opening</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
      "ppt/slides/slide2.xml": `<p:sld ${P} show="0"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Closing</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
      "ppt/slides/_rels/slide1.xml.rels": relsXml([["rId1", "notesSlide", "../notesSlides/notesSlide1.xml"]]),
      "ppt/notesSlides/notesSlide1.xml": `<p:notes ${P}><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Say hello</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:notes>`,
    },
    expected: ["Slide 1", "Opening", "Speaker notes:", "Say hello", "Slide 2 [hidden slide]", "Closing"],
  },
];

// A small fixed-seed generator so a failure can be replayed.
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PUNCTUATION = Buffer.from('<>&"\'/=;[]');

function damage(input: Buffer, rand: () => number): Buffer {
  let b = Buffer.from(input);
  const steps = 1 + Math.floor(rand() * 3);
  for (let step = 0; step < steps && b.length > 0; step++) {
    const at = Math.floor(rand() * b.length);
    const kind = Math.floor(rand() * 6);
    if (kind === 0) {
      const flips = 1 + Math.floor(rand() * 8);
      for (let k = 0; k < flips; k++) b[Math.floor(rand() * b.length)] = Math.floor(rand() * 256);
    } else if (kind === 1) {
      b = b.subarray(0, at);
    } else if (kind === 2) {
      b = Buffer.concat([b.subarray(0, at), b.subarray(at + 1 + Math.floor(rand() * 50))]);
    } else if (kind === 3) {
      const chunk = Buffer.from(Array.from({ length: 1 + Math.floor(rand() * 20) }, () => Math.floor(rand() * 256)));
      b = Buffer.concat([b.subarray(0, at), chunk, b.subarray(at)]);
    } else if (kind === 4) {
      b.fill(0, at, Math.min(b.length, at + 1 + Math.floor(rand() * 20)));
    } else {
      b[at] = PUNCTUATION[Math.floor(rand() * PUNCTUATION.length)];
    }
  }
  return b;
}

const known = new Set<string>(Object.values(SENTENCES));

describe("damaged files", () => {
  it("every sample reads cleanly before it is damaged", () => {
    for (const sample of samples) {
      const out = readOffice(makeOffice(sample.kind, sample.parts));
      expect(out).not.toBeNull();
      for (const piece of sample.expected) expect(out).toContain(piece);
    }
  });

  it("500 randomly damaged files each give text or a fixed sentence within a second", () => {
    const rand = random(20260101);
    let texts = 0;
    let refusals = 0;
    for (let i = 0; i < 500; i++) {
      const sample = samples[i % samples.length];
      let bytes: Buffer;
      if (i < 250) {
        // Damage the whole zip: headers, directory, compressed data.
        bytes = damage(makeOffice(sample.kind, sample.parts), rand);
      } else {
        // Damage one XML part, then zip it correctly, so the XML reader and the
        // format readers see the broken content.
        const names = Object.keys(sample.parts);
        const name = names[Math.floor(rand() * names.length)];
        const broken = damage(Buffer.from(sample.parts[name]), rand);
        bytes = makeOffice(sample.kind, { ...sample.parts, [name]: broken });
      }

      const start = performance.now();
      let out: string | null = null;
      let error: unknown;
      try {
        out = readOffice(bytes);
      } catch (err) {
        error = err;
      }
      expect(performance.now() - start).toBeLessThan(1000);

      if (error !== undefined) {
        expect(error).toBeInstanceOf(ReadError);
        expect(known.has((error as ReadError).message)).toBe(true);
        refusals++;
      } else if (out === null) {
        // Only damage to the first bytes can make a zip stop looking like one.
        const magic = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4;
        expect(magic).toBe(false);
      } else {
        expect(typeof out).toBe("string");
        texts++;
      }
    }
    expect(texts).toBeGreaterThan(0);
    expect(refusals).toBeGreaterThan(0);
  }, 60_000);
});
