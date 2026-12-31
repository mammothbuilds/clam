import { describe, expect, it } from "vitest";
import { readPptx } from "../../src/readers/pptx.js";
import { SENTENCES } from "../../src/readers/xml.js";
import { makeOffice, refusal, relsXml } from "./make-zip.js";

const NS =
  'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" ' +
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

const run = (text: string) => `<a:r><a:t>${text}</a:t></a:r>`;
const para = (...inner: string[]) => `<a:p>${inner.join("")}</a:p>`;

function shape(inner: string, options: { hidden?: boolean; placeholder?: string } = {}): string {
  const hidden = options.hidden ? ' hidden="1"' : "";
  const ph = options.placeholder ? `<p:ph type="${options.placeholder}"/>` : "";
  return (
    `<p:sp><p:nvSpPr><p:cNvPr id="2" name="S"${hidden}/><p:cNvSpPr/><p:nvPr>${ph}</p:nvPr></p:nvSpPr>` +
    `<p:spPr/><p:txBody><a:bodyPr/>${inner}</p:txBody></p:sp>`
  );
}

const slideXml = (shapes: string, attrs = "") =>
  `<p:sld ${NS}${attrs}><p:cSld><p:spTree>${shapes}</p:spTree></p:cSld></p:sld>`;
const notesXml = (shapes: string) => `<p:notes ${NS}><p:cSld><p:spTree>${shapes}</p:spTree></p:cSld></p:notes>`;

interface Slide {
  xml: string;
  notes?: string;
}

// The list order is the presentation order; files are numbered backwards to differ from it.
function build(slides: Slide[]): Buffer {
  const count = slides.length;
  const parts: Record<string, string> = {};
  const rels: [string, string, string][] = [];
  const ids = slides.map((slide, i) => {
    const file = count - i;
    parts[`ppt/slides/slide${file}.xml`] = slide.xml;
    rels.push([`rId${i + 1}`, "slide", `slides/slide${file}.xml`]);
    if (slide.notes !== undefined) {
      parts[`ppt/notesSlides/notesSlide${file}.xml`] = slide.notes;
      parts[`ppt/slides/_rels/slide${file}.xml.rels`] = relsXml([
        ["rId1", "notesSlide", `../notesSlides/notesSlide${file}.xml`],
      ]);
    }
    return `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`;
  });
  parts["ppt/presentation.xml"] = `<p:presentation ${NS}><p:sldIdLst>${ids.join("")}</p:sldIdLst></p:presentation>`;
  parts["ppt/_rels/presentation.xml.rels"] = relsXml(rels);
  return makeOffice("pptx", parts);
}

const one = (shapes: string, attrs = "") => readPptx(build([{ xml: slideXml(shapes, attrs) }]));

describe("readPptx", () => {
  it("reads slides in presentation order with their speaker notes", () => {
    const notes = notesXml(
      shape(para(run("Remember the demo")), { placeholder: "body" }) +
        shape(para('<a:fld type="slidenum"><a:t>1</a:t></a:fld>'), { placeholder: "sldNum" }) +
        shape(para(run("Draft footer")), { placeholder: "ftr" }),
    );
    const text = readPptx(
      build([
        { xml: slideXml(shape(para(run("Alpha")))), notes },
        { xml: slideXml(shape(para(run("Beta")))) },
      ]),
    );
    expect(text).toBe("Slide 1\nAlpha\nSpeaker notes:\nRemember the demo\nSlide 2\nBeta");
  });

  it("marks hidden slides", () => {
    expect(one(shape(para(run("Text"))), ' show="0"')).toBe("Slide 1 [hidden slide]\nText");
    expect(one(shape(para(run("Text"))), ' show="1"')).toBe("Slide 1\nText");
  });

  it("marks text in hidden shapes and hidden groups", () => {
    const group =
      '<p:grpSp><p:nvGrpSpPr><p:cNvPr id="5" name="G" hidden="1"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>' +
      shape(para(run("Inner"))) +
      "</p:grpSp>";
    const shapes = shape(para(run("Secret")), { hidden: true }) + shape(para(run("Plain"))) + group;
    expect(one(shapes)).toBe("Slide 1\n[hidden] Secret\nPlain\n[hidden] Inner");
  });

  it("joins runs with nothing between, keeps line breaks, and skips slide number fields", () => {
    const body = para(run("12"), run("34")) + para(run("One"), "<a:br/>", run("Two")) + para(run("Page"), '<a:fld type="slidenum"><a:t>7</a:t></a:fld>');
    expect(one(shape(body))).toBe("Slide 1\n1234\nOne\nTwo\nPage");
  });

  it("writes table rows as cells split by ' | '", () => {
    const cell = (text: string) => `<a:tc><a:txBody><a:bodyPr/>${para(run(text))}</a:txBody></a:tc>`;
    const table =
      '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="4" name="T"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>' +
      `<a:graphic><a:graphicData><a:tbl><a:tr>${cell("A")}${cell("B")}</a:tr><a:tr>${cell("C")}${cell("D")}</a:tr></a:tbl></a:graphicData></a:graphic>` +
      "</p:graphicFrame>";
    expect(one(shape(para(run("Title"))) + table)).toBe("Slide 1\nTitle\nA | B\nC | D");
  });

  it("refuses a file that is not a PowerPoint presentation", () => {
    const zip = makeOffice("docx", { "word/document.xml": "<document/>" });
    expect(refusal(() => readPptx(zip))).toBe(SENTENCES.wrongKind);
  });

  it("refuses a document type declaration in a slide", () => {
    const xml = `<!DOCTYPE s [<!ENTITY x "y">]><p:sld ${NS}/>`;
    expect(refusal(() => readPptx(build([{ xml }])))).toBe(SENTENCES.xmlDoctype);
  });
});
