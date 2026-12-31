import { describe, expect, it } from "vitest";
import { readDocx } from "../../src/readers/docx.js";
import { SENTENCES } from "../../src/readers/xml.js";
import { makeOffice, refusal, relsXml } from "./make-zip.js";

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

const run = (text: string) => `<w:r><w:t>${text}</w:t></w:r>`;
const para = (...inner: string[]) => `<w:p>${inner.join("")}</w:p>`;
const doc = (body: string) => `<?xml version="1.0"?><w:document ${NS}><w:body>${body}</w:body></w:document>`;
const cell = (...paras: string[]) => `<w:tc><w:tcPr><w:tcW w:w="100"/></w:tcPr>${paras.join("")}</w:tc>`;
const row = (...cells: string[]) => `<w:tr>${cells.join("")}</w:tr>`;

function build(body: string, extra: Record<string, string> = {}, rels: [string, string, string][] = []): Buffer {
  const parts: Record<string, string> = { "word/document.xml": doc(body), ...extra };
  if (rels.length > 0) parts["word/_rels/document.xml.rels"] = relsXml(rels);
  return makeOffice("docx", parts);
}

describe("readDocx", () => {
  it("reads paragraphs in order", () => {
    const text = readDocx(build(para(run("Hello"), run(" world")) + para(run("Second"))));
    expect(text).toBe("Hello world\nSecond");
  });

  it("joins text split over five runs with nothing between", () => {
    const runs = ["4000", "1234", "5678", "9010", "1111"].map(run);
    expect(readDocx(build(para(...runs)))).toBe("40001234567890101111");
  });

  it("writes table cells split by ' | ', one row per line", () => {
    const table = `<w:tbl>${row(cell(para(run("A1"))), cell(para(run("B1"))))}${row(
      cell(para(run("A2"))),
      cell(para(run("x")), para(run("y"))),
    )}</w:tbl>`;
    expect(readDocx(build(para(run("Before")) + table + para(run("After"))))).toBe("Before\nA1 | B1\nA2 | x y\nAfter");
  });

  it("keeps a table nested in a cell on the cell's line", () => {
    const inner = `<w:tbl>${row(cell(para(run("i1"))), cell(para(run("i2"))))}</w:tbl>`;
    const outer = `<w:tbl>${row(cell(para(run("o1")) + inner + para(run("o2"))), cell(para(run("o3"))))}</w:tbl>`;
    expect(readDocx(build(outer))).toBe("o1 i1 | i2 o2 | o3");
  });

  it("reads headers, footers, footnotes, endnotes and comments after the body", () => {
    const part = (root: string, inner: string) => `<w:${root} ${NS}>${inner}</w:${root}>`;
    const text = readDocx(
      build(
        para(run("Body")),
        {
          "word/header1.xml": part("hdr", para(run("Header"))),
          "word/footer1.xml": part("ftr", para(run("Footer"))),
          "word/footnotes.xml": part("footnotes", `<w:footnote w:id="1">${para(run("Foot"))}</w:footnote>`),
          "word/endnotes.xml": part("endnotes", `<w:endnote w:id="1">${para(run("End"))}</w:endnote>`),
          "word/comments.xml": part(
            "comments",
            `<w:comment w:id="0" w:author="Pat Example">${para(run("Check this"))}</w:comment>`,
          ),
        },
        [
          ["rId5", "comments", "comments.xml"],
          ["rId4", "endnotes", "endnotes.xml"],
          ["rId3", "footnotes", "footnotes.xml"],
          ["rId2", "footer", "footer1.xml"],
          ["rId1", "header", "header1.xml"],
        ],
      ),
    );
    expect(text).toBe("Body\nHeader\nFooter\nFoot\nEnd\nCheck this");
  });

  it("reads a text box once, after the paragraph that holds it", () => {
    const box = (label: string) => `<w:txbxContent>${para(run(label))}</w:txbxContent>`;
    const anchored =
      "<w:r><mc:AlternateContent>" +
      `<mc:Choice Requires="wps"><w:drawing><wps:txbx>${box("Boxed")}</wps:txbx></w:drawing></mc:Choice>` +
      `<mc:Fallback><w:pict><v:textbox>${box("Boxed")}</v:textbox></w:pict></mc:Fallback>` +
      "</mc:AlternateContent></w:r>";
    expect(readDocx(build(para(run("Before"), anchored) + para(run("After"))))).toBe("Before\nBoxed\nAfter");
  });

  it("includes deleted text and marks it", () => {
    const deleted = `<w:del w:id="1"><w:r><w:delText>old</w:delText></w:r></w:del>`;
    const inserted = `<w:ins w:id="2">${run("20")}</w:ins>`;
    expect(readDocx(build(para(run("Price:"), deleted, inserted)))).toBe("Price:\n[hidden] old\n20");
  });

  it("includes hidden text and marks it", () => {
    const hidden = (val = "") => `<w:r><w:rPr><w:vanish${val}/></w:rPr><w:t>secret</w:t></w:r>`;
    expect(readDocx(build(para(hidden())))).toBe("[hidden] secret");
    expect(readDocx(build(para(hidden(' w:val="1"'))))).toBe("[hidden] secret");
    expect(readDocx(build(para(hidden(' w:val="0"'))))).toBe("secret");
  });

  it("marks text hidden by a character style or a paragraph style", () => {
    const styles =
      `<w:styles ${NS}>` +
      '<w:style w:type="character" w:styleId="Sneaky"><w:rPr><w:vanish/></w:rPr></w:style>' +
      '<w:style w:type="character" w:styleId="Child"><w:basedOn w:val="Sneaky"/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Quiet"><w:rPr><w:vanish/></w:rPr></w:style>' +
      '<w:style w:type="character" w:styleId="Loop"><w:basedOn w:val="Loop"/></w:style>' +
      "</w:styles>";
    const styled = (id: string) => `<w:r><w:rPr><w:rStyle w:val="${id}"/></w:rPr><w:t>text</w:t></w:r>`;
    const rels: [string, string, string][] = [["rId1", "styles", "styles.xml"]];
    const read = (body: string) => readDocx(build(body, { "word/styles.xml": styles }, rels));
    expect(read(para(styled("Sneaky")))).toBe("[hidden] text");
    expect(read(para(styled("Child")))).toBe("[hidden] text");
    expect(read(para(styled("Loop")))).toBe("text");
    expect(read(`<w:p><w:pPr><w:pStyle w:val="Quiet"/></w:pPr>${run("text")}</w:p>`)).toBe("[hidden] text");
  });

  it("marks only the hidden stretch of a mixed paragraph", () => {
    const hidden = "<w:r><w:rPr><w:vanish/></w:rPr><w:t>secret</w:t></w:r>";
    expect(readDocx(build(para(run("a"), hidden, run("b"))))).toBe("a\n[hidden] secret\nb");
  });

  it("turns tabs and breaks into characters but ignores tab stops", () => {
    const body =
      '<w:p><w:pPr><w:tabs><w:tab w:val="left" w:pos="720"/></w:tabs></w:pPr>' +
      "<w:r><w:t>a</w:t><w:tab/><w:t>b</w:t><w:br/><w:t>c</w:t></w:r></w:p>";
    expect(readDocx(build(body))).toBe("a\tb\nc");
  });

  it("decodes entities and CDATA in text", () => {
    const body = para("<w:r><w:t>R&amp;D &#x41;</w:t></w:r>", "<w:r><w:t><![CDATA[<raw>]]></w:t></w:r>");
    expect(readDocx(build(body))).toBe("R&D A<raw>");
  });

  it("refuses a file that is not a Word document", () => {
    const sheet = makeOffice("xlsx", { "xl/workbook.xml": "<workbook/>" });
    expect(refusal(() => readDocx(sheet))).toBe(SENTENCES.wrongKind);
  });

  it("refuses a document type declaration in a part", () => {
    const body = '<!DOCTYPE w [<!ENTITY x "y">]><w:document ' + NS + "><w:body/></w:document>";
    const zip = makeOffice("docx", { "word/document.xml": body });
    expect(refusal(() => readDocx(zip))).toBe(SENTENCES.xmlDoctype);
  });
});
