// Files in the shape Word, Excel, PowerPoint, Google and LibreOffice save them.
// Written by hand from how those programs write, not saved by them.

import { describe, expect, it } from "vitest";
import { detectSensitive } from "../../src/mask/detector.js";
import { readOffice } from "../../src/readers/index.js";
import { makeZip, officeSpecs, relsXml, type OfficeKind } from "./make-zip.js";

type Parts = Record<string, string>;
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n';
const NS = "http://schemas.openxmlformats.org/";
const R = `xmlns:r="${NS}officeDocument/2006/relationships"`;

/** The strict kind uses other addresses for the same things. */
const strict = (xml: string) =>
  xml
    .replaceAll(`${NS}officeDocument/2006/relationships`, "http://purl.oclc.org/ooxml/officeDocument/relationships")
    .replace(/http:\/\/schemas\.openxmlformats\.org\/(wordprocessingml|spreadsheetml|presentationml|drawingml)\/2006\/main/g, "http://purl.oclc.org/ooxml/$1/main");
function file(kind: OfficeKind, parts: Parts, isStrict = false): Buffer {
  const specs = officeSpecs(kind, parts);
  return makeZip(isStrict ? specs.map((s) => ({ ...s, data: strict(String(s.data)) })) : specs);
}
/** What an AI would see of the text, with every private piece cut out. */
function shown(text: string): string {
  let out = text;
  for (const s of detectSensitive(text).sort((a, b) => b.start - a.start)) out = out.slice(0, s.start) + "#" + out.slice(s.end);
  return out;
}

// ─── Word ───────────────────────────────────────────────────────────────────

const W = `xmlns:w="${NS}wordprocessingml/2006/main" ${R} xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"`;
const doc = (body: string) => `${HEAD}<w:document ${W} mc:Ignorable="w14 w15"><w:body>${body}<w:sectPr w:rsidR="00A1"><w:pgSz w:w="12240" w:h="15840"/></w:sectPr></w:body></w:document>`;
const word = (body: string, parts: Parts = {}, isStrict = false) => readOffice(file("docx", { "word/document.xml": doc(body), ...parts }, isStrict));
const run = (text: string, props = "") => `<w:r w:rsidRPr="00B2"><w:rPr><w:rFonts w:ascii="Calibri" w:cs="Calibri"/>${props}<w:lang w:val="en-US"/></w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;
const para = (inside: string) => `<w:p w14:paraId="1A2B" w:rsidR="00A1" w:rsidRDefault="00A1"><w:pPr><w:pStyle w:val="Normal"/><w:spacing w:after="0"/></w:pPr>${inside}</w:p>`;
const cell = (inside: string, props = "") => `<w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/>${props}</w:tcPr>${inside}</w:tc>`;
const row = (...cells: string[]) => `<w:tr w:rsidR="00C3"><w:trPr><w:trHeight w:val="300"/></w:trPr>${cells.join("")}</w:tr>`;
const table = (...rows: string[]) => `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/></w:tblGrid>${rows.join("")}</w:tbl>`;
const say = (text: string) => para(run(text));

describe.each([["usual", false], ["strict", true]])("Word, %s kind", (_, isStrict) => {
  const read = (body: string, parts: Parts = {}) => word(body, parts, isStrict);
  it.each([
    ["a number cut up by the spelling checker", para(`${run("SSN 987")}<w:proofErr w:type="spellStart"/>${run("-65-")}<w:proofErr w:type="spellEnd"/><w:bookmarkStart w:id="0" w:name="_GoBack"/><w:bookmarkEnd w:id="0"/>${run("4321")}`), "SSN 987-65-4321"],
    ["a smart tag", para(`${run("Call ")}<w:smartTag w:uri="urn:schemas-microsoft-com:office:smarttags" w:element="phone"><w:smartTagPr/>${run("555-0142")}</w:smartTag>`), "Call 555-0142"],
    ["a content control in a line", para(`${run("Name: ")}<w:sdt><w:sdtPr><w:alias w:val="Full name"/><w:tag w:val="n"/></w:sdtPr><w:sdtContent>${run("Ana Example")}</w:sdtContent></w:sdt>`), "Name: Ana Example"],
    ["a content control around lines", `<w:sdt><w:sdtPr/><w:sdtContent>${say("One")}${say("Two")}</w:sdtContent></w:sdt>`, "One\nTwo"],
    ["a link", para(`${run("See ")}<w:hyperlink r:id="rId9" w:history="1">${run("our page", '<w:rStyle w:val="Hyperlink"/>')}</w:hyperlink>`), "See our page"],
    ["a field, showing its result only", para(`<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> DATE \\@ "M/d" </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${run("12/27")}<w:r><w:fldChar w:fldCharType="end"/></w:r>`), "12/27"],
    ["a simple field", para(`<w:fldSimple w:instr=" AUTHOR ">${run("Ana Example")}</w:fldSimple>`), "Ana Example"],
    ["added and removed text", para(`${run("Pay ")}<w:del w:id="1" w:author="A" w:date="2026-01-01T00:00:00Z"><w:r><w:delText>$10</w:delText></w:r></w:del><w:ins w:id="2" w:author="A">${run("$20")}</w:ins>`), "Pay \n[hidden] $10\n$20"],
    ["a special dash inside a number", para(`<w:r><w:t>555</w:t></w:r><w:r><w:noBreakHyphen/><w:t>0142</w:t></w:r>`), "555-0142"],
    ["a table with a control in a cell", table(row(cell(say("Code")), cell(`<w:sdt><w:sdtContent>${say("4471")}</w:sdtContent></w:sdt>`))), "Code | 4471"],
    ["a cell across two columns", table(row(cell(say("Guest"), '<w:gridSpan w:val="2"/>'), cell(say("PIN"))), row(cell(say("Ana")), cell(say("Room 4")), cell(say("4471")))), "Guest |  | PIN\nAna | Room 4 | 4471"],
    ["a cell across two rows", table(row(cell(say("A"), '<w:vMerge w:val="restart"/>'), cell(say("1"))), row(cell("<w:p/>", "<w:vMerge/>"), cell(say("2")))), "A | 1\n | 2"],
    ["a row that starts one column in", table(`<w:tr><w:trPr><w:gridBefore w:val="1"/></w:trPr>${cell(say("4471"))}</w:tr>`), " | 4471"],
  ])("reads %s", (_name, body, want) => expect(read(body)).toBe(want));

  it("reads a letterhead, footnote and comment", () => {
    const text = read(say("Dear Ana,"), {
      "word/_rels/document.xml.rels": relsXml([["rId1", "header", "header1.xml"], ["rId2", "footnotes", "footnotes.xml"], ["rId3", "comments", "comments.xml"]]),
      "word/header1.xml": `${HEAD}<w:hdr ${W}>${say("Example Clinic, 555-0199")}</w:hdr>`,
      "word/footnotes.xml": `${HEAD}<w:footnotes ${W}><w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:id="1">${say("See page 2")}</w:footnote></w:footnotes>`,
      "word/comments.xml": `${HEAD}<w:comments ${W}><w:comment w:id="0" w:author="Ana" w:initials="A">${say("Is this right?")}</w:comment></w:comments>`,
    });
    expect(text).toBe("Dear Ana,\nExample Clinic, 555-0199\nSee page 2\nIs this right?");
  });
});

it("reads a file from Google Docs", () => {
  const g = (t: string) => `<w:p w:rsidR="00000000" w:rsidDel="00000000" w:rsidP="00000000" w:rsidRDefault="00000000" w:rsidRPr="00000000" w14:paraId="00000001"><w:pPr><w:rPr/></w:pPr><w:r w:rsidDel="00000000" w:rsidR="00000000" w:rsidRPr="00000000"><w:rPr><w:rtl w:val="0"/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
  expect(word(g("Door code: 4471#") + "<w:p><w:r><w:rPr><w:rtl w:val=\"0\"/></w:rPr></w:r></w:p>" + g("Thanks"))).toBe("Door code: 4471#\nThanks");
});
it("reads a file from LibreOffice", () => {
  const l = (t: string) => `<w:p><w:pPr><w:pStyle w:val="Normal"/><w:bidi w:val="0"/><w:jc w:val="left"/><w:rPr></w:rPr></w:pPr><w:r><w:rPr></w:rPr><w:t>${t}</w:t></w:r></w:p>`;
  expect(word(l("Wifi password: blue-otter-19") + l("&quot;Bye&quot; &amp; thanks"))).toBe('Wifi password: blue-otter-19\n"Bye" & thanks');
});

// ─── Excel ──────────────────────────────────────────────────────────────────

const S = `xmlns="${NS}spreadsheetml/2006/main" ${R}`;
const STYLES = `${HEAD}<styleSheet ${S}><numFmts count="5"><numFmt numFmtId="164" formatCode="000\\-00\\-0000"/><numFmt numFmtId="165" formatCode="[&lt;=9999999]###\\-####;\\(###\\)\\ ###\\-####"/><numFmt numFmtId="166" formatCode="&quot;$&quot;#,##0.00"/><numFmt numFmtId="167" formatCode="m/d/yyyy"/><numFmt numFmtId="168" formatCode="00000\\-0000"/></numFmts><cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0"/><xf numFmtId="164"/><xf numFmtId="165"/><xf numFmtId="166"/><xf numFmtId="167"/><xf numFmtId="168"/><xf numFmtId="4"/></cellXfs></styleSheet>`;
function excel(sheet: string, opts: { shared?: string[]; isStrict?: boolean; before?: string } = {}) {
  return readOffice(file("xlsx", {
    "xl/workbook.xml": `${HEAD}<workbook ${S}><fileVersion appName="xl"/><workbookPr defaultThemeVersion="166925"/><sheets><sheet name="Staff" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": relsXml([["rId1", "worksheet", "worksheets/sheet1.xml"], ["rId2", "styles", "styles.xml"], ["rId3", "sharedStrings", "sharedStrings.xml"]]),
    "xl/styles.xml": STYLES,
    "xl/sharedStrings.xml": `${HEAD}<sst ${S} count="9">${(opts.shared ?? []).map((t) => `<si><t xml:space="preserve">${t}</t></si>`).join("")}</sst>`,
    "xl/worksheets/sheet1.xml": `${HEAD}<worksheet ${S}><dimension ref="A1:D9"/>${opts.before ?? ""}<sheetData>${sheet}</sheetData><mergeCells count="1"><mergeCell ref="A1:B1"/></mergeCells></worksheet>`,
  }, opts.isStrict));
}
const cells = (n: number, list: string) => `<row r="${n}" spans="1:4" x14ac:dyDescent="0.25">${list}</row>`;

describe.each([["usual", false], ["strict", true]])("Excel, %s kind", (_, isStrict) => {
  it.each([
    ["shared text", cells(1, '<c r="A1" t="s"><v>1</v></c><c r="B1" t="s"><v>0</v></c>'), "Phone | Name"],
    ["text in the cell", cells(1, '<c r="A1" s="1" t="inlineStr"><is><t>Ana</t></is></c>'), "Ana"],
    ["a formula's saved text", cells(1, '<c r="A1" t="str"><f>A2&amp;B2</f><v>Ana B</v></c>'), "Ana B"],
    ["a formula without a saved result", cells(1, '<c r="A1"><f>SUM(A2:A3)</f></c><c r="B1"><v>5</v></c>'), " | 5"],
    ["an empty cell between two", cells(1, '<c r="A1"><v>1</v></c><c r="B1" s="2"/><c r="C1"><v>3</v></c>'), "1 |  | 3"],
    ["a cell left out of the file", cells(1, '<c r="A1"><v>1</v></c><c r="D1"><v>4</v></c>'), "1 |  |  | 4"],
    ["a row without cell names", '<row><c><v>1</v></c><c><v>2</v></c></row>', "1 | 2"],
    ["a merged heading", cells(1, '<c r="A1" t="s"><v>0</v></c><c r="B1"/><c r="C1" t="s"><v>1</v></c>'), "Name |  | Phone"],
    ["a Social Security number held as a number", cells(1, '<c r="A1" s="1"><v>987654321</v></c>'), "987-65-4321"],
    ["one that lost its first zeros", cells(1, '<c r="A1" s="1"><v>12345678</v></c>'), "012-34-5678"],
    ["a phone number held as a number", cells(1, '<c r="A1" s="2"><v>2025550142</v></c>'), "(202) 555-0142"],
    ["a long postal code", cells(1, '<c r="A1" s="5"><v>12345678</v></c>'), "01234-5678"],
    ["money", cells(1, '<c r="A1" s="3"><v>1234.5</v></c><c r="B1" s="6"><v>99</v></c>'), "1234.5 | 99"],
    ["a date", cells(1, '<c r="A1" s="4"><v>46383</v></c>'), "2026-12-27"],
    ["a card number held as a number", cells(1, '<c r="A1"><v>4.111111111111111E+15</v></c>'), "4111111111111111"],
    ["a hidden row", '<row r="1" hidden="1"><c r="A1"><v>7</v></c></row>', "[hidden] 7"],
  ])("reads %s", (_name, sheet, want) => expect(excel(sheet, { isStrict, shared: ["Name", "Phone"] })).toBe(`Sheet: Staff\n${want}`));
});

it("keeps a password under its own heading when the cell before it is empty", () => {
  const text = excel(
    cells(1, '<c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c>') +
    cells(2, '<c r="A2" t="s"><v>3</v></c><c r="C2" t="s"><v>4</v></c>'),
    { shared: ["Name", "Room", "Password", "Ana", "tulipbread"], before: '<cols><col min="3" max="3" hidden="1"/></cols>' },
  )!;
  expect(text).toContain("Ana |  | tulipbread");
  expect(shown(text)).not.toContain("tulipbread");
});
it("hides a Social Security number that only the cell's format gives away", () => {
  expect(shown(excel(cells(1, '<c r="A1" t="s"><v>0</v></c><c r="B1" s="1"><v>987654321</v></c>'), { shared: ["Ana"] })!)).not.toMatch(/\d{3}/);
});
it("keeps a password under its heading in Word too, behind a wide cell", () => {
  const text = word(table(
    row(cell(say("Guest"), '<w:gridSpan w:val="2"/>'), cell(say("Password"))),
    row(cell(say("Ana")), cell(say("Room 4")), cell(say("tulipbread"))),
  ))!;
  expect(shown(text)).not.toContain("tulipbread");
});
it("does not grow without end when a file puts one cell in the last column of every row", () => {
  const sheet = Array.from({ length: 3000 }, (_, i) => cells(i + 1, `<c r="XFD${i + 1}"><v>1</v></c>`)).join("");
  expect(() => excel(sheet)).toThrow("more than 2,000,000 characters");
});

// ─── PowerPoint ─────────────────────────────────────────────────────────────

const P = `xmlns:p="${NS}presentationml/2006/main" xmlns:a="${NS}drawingml/2006/main" ${R}`;
const words = (t: string) => `<a:p><a:pPr marL="0" lvl="0"/><a:r><a:rPr lang="en-US" dirty="0" err="1"/><a:t>${t}</a:t></a:r><a:endParaRPr lang="en-US"/></a:p>`;
const shape = (body: string, ph = "") => `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1" descr=""/><p:cNvSpPr/><p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${body}</p:txBody></p:sp>`;
const slide = (shapes: string, attrs = "") => `${HEAD}<p:sld ${P}${attrs}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/></p:nvGrpSpPr>${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
function deck(xml: string, isStrict = false, notes?: string) {
  return readOffice(file("pptx", {
    "ppt/presentation.xml": `${HEAD}<p:presentation ${P}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst></p:presentation>`,
    "ppt/_rels/presentation.xml.rels": relsXml([["rId1", "slideMaster", "slideMasters/slideMaster1.xml"], ["rId2", "slide", "slides/slide1.xml"]]),
    "ppt/slides/slide1.xml": xml,
    ...(notes ? { "ppt/slides/_rels/slide1.xml.rels": relsXml([["rId1", "notesSlide", "../notesSlides/notesSlide1.xml"]]), "ppt/notesSlides/notesSlide1.xml": notes } : {}),
  }, isStrict));
}
describe.each([["usual", false], ["strict", true]])("PowerPoint, %s kind", (_, isStrict) => {
  const tableOf = (...rows: string[][]) => `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="4" name="Table"/></p:nvGraphicFramePr><a:graphic><a:graphicData uri="t"><a:tbl><a:tblPr firstRow="1"/>${rows.map((r) => `<a:tr h="1">${r.map((c) => `<a:tc${c === "~" ? ' hMerge="1"' : ""}><a:txBody><a:bodyPr/>${c === "~" ? "<a:p/>" : words(c)}</a:txBody></a:tc>`).join("")}</a:tr>`).join("")}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
  it.each([
    ["a title and a number cut in two", shape(`<a:p><a:r><a:rPr/><a:t>PIN 44</a:t></a:r><a:r><a:rPr b="1"/><a:t>71</a:t></a:r></a:p>`), "PIN 4471"],
    ["shapes in a group", `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="3" name="G"/></p:nvGrpSpPr>${shape(words("One"))}<p:grpSp>${shape(words("Two"))}</p:grpSp></p:grpSp>`, "One\nTwo"],
    ["a table with a joined cell", tableOf(["Guest", "~", "PIN"], ["Ana", "4", "4471"]), "Guest |  | PIN\nAna | 4 | 4471"],
    ["content that is saved twice", `<mc:AlternateContent xmlns:mc="m"><mc:Choice Requires="p14">${shape(words("Once"))}</mc:Choice><mc:Fallback>${shape(words("Once"))}</mc:Fallback></mc:AlternateContent>${shape(words("After"))}`, "Once\nAfter"],
  ])("reads %s", (_name, shapes, want) => expect(deck(slide(shapes), isStrict)).toBe(`Slide 1\n${want}`));
  it("reads a hidden slide and its notes, without the page number", () => {
    const notes = `${HEAD}<p:notes ${P}><p:cSld><p:spTree>${shape(words("Say the code"), '<p:ph type="body" idx="1"/>')}${shape(words("1"), '<p:ph type="sldNum" sz="quarter"/>')}</p:spTree></p:cSld></p:notes>`;
    expect(deck(slide(shape(words("Hi")), ' show="0"'), isStrict, notes)).toBe("Slide 1 [hidden slide]\nHi\nSpeaker notes:\nSay the code");
  });
});
it("reads a Google Slides shape", () => {
  const g = `<p:sp><p:nvSpPr><p:cNvPr id="54" name="Google Shape;54;p13"/><p:cNvSpPr txBox="1"/><p:nvPr type="ctrTitle"/></p:nvSpPr><p:txBody><a:bodyPr spcFirstLastPara="1"/><a:p><a:pPr indent="0"/><a:r><a:rPr lang="en"/><a:t>Alarm 4471</a:t></a:r><a:endParaRPr/></a:p></p:txBody></p:sp>`;
  expect(deck(slide(g))).toBe("Slide 1\nAlarm 4471");
});
