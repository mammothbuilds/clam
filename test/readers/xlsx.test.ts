import { describe, expect, it } from "vitest";
import { readXlsx } from "../../src/readers/xlsx.js";
import { SENTENCES } from "../../src/readers/xml.js";
import { makeOffice, refusal, relsXml } from "./make-zip.js";

const NS =
  'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

const c = (attrs: string, inner: string) => `<c ${attrs}>${inner}</c>`;
const inline = (text: string) => c('t="inlineStr"', `<is><t>${text}</t></is>`);
const row = (...cells: string[]) => `<row>${cells.join("")}</row>`;

interface Options {
  // [name, rows, state]; the list order is the workbook order.
  sheets: [string, string, string?][];
  shared?: string[];
  styles?: string;
  properties?: string;
}

// Sheet files are numbered backwards so file order and workbook order differ.
function build(options: Options): Buffer {
  const count = options.sheets.length;
  const parts: Record<string, string> = {};
  const rels: [string, string, string][] = [];
  const tags = options.sheets.map(([name, rows, state], i) => {
    const file = count - i;
    parts[`xl/worksheets/sheet${file}.xml`] = `<worksheet ${NS}><sheetData>${rows}</sheetData></worksheet>`;
    rels.push([`rId${i + 1}`, "worksheet", `worksheets/sheet${file}.xml`]);
    return `<sheet name="${name}" sheetId="${i + 1}"${state ? ` state="${state}"` : ""} r:id="rId${i + 1}"/>`;
  });
  parts["xl/workbook.xml"] = `<workbook ${NS}>${options.properties ?? ""}<sheets>${tags.join("")}</sheets></workbook>`;
  if (options.shared) {
    parts["xl/sharedStrings.xml"] = `<sst ${NS}>${options.shared.map((s) => `<si>${s}</si>`).join("")}</sst>`;
    rels.push(["rId90", "sharedStrings", "sharedStrings.xml"]);
  }
  if (options.styles) {
    parts["xl/styles.xml"] = `<styleSheet ${NS}>${options.styles}</styleSheet>`;
    rels.push(["rId91", "styles", "styles.xml"]);
  }
  parts["xl/_rels/workbook.xml.rels"] = relsXml(rels);
  return makeOffice("xlsx", parts);
}

const one = (rows: string, extra: Partial<Options> = {}) => readXlsx(build({ sheets: [["Data", rows]], ...extra }));

describe("readXlsx", () => {
  it("reads shared, inline and boolean cells with the sheet name", () => {
    const rows =
      row(c('t="s"', "<v>0</v>"), c('t="s"', "<v>1</v>")) +
      row(inline("Bob"), c("", "<v>42</v>"), c('t="b"', "<v>1</v>"), c('t="b"', "<v>0</v>"));
    const text = one(rows, { shared: ["<t>Name</t>", "<r><t>Cou</t></r><r><t>nt</t></r>"] });
    expect(text).toBe("Sheet: Data\nName | Count\nBob | 42 | TRUE | FALSE");
  });

  it("shows saved formula results, not formulas", () => {
    const rows = row(c("", "<f>SUM(A1:B1)</f><v>7</v>"), c('t="str"', '<f>A1&amp;"x"</f><v>hello</v>'));
    expect(one(rows)).toBe("Sheet: Data\n7 | hello");
  });

  it("keeps every digit of long numbers", () => {
    const rows = row(
      c("", "<v>12345678901234567890</v>"),
      c("", "<v>1.2345678901234568E+17</v>"),
      c('t="s"', "<v>0</v>"),
      c("", "<v>1.5E-05</v>"),
      c("", "<v>-2.5E+3</v>"),
      c("", "<v>0.1</v>"),
    );
    expect(one(rows, { shared: ["<t>00012345678901234567</t>"] })).toBe(
      "Sheet: Data\n12345678901234567890 | 123456789012345680 | 00012345678901234567 | 1.5E-05 | -2500 | 0.1",
    );
  });

  describe("dates", () => {
    const styles =
      "<numFmts>" +
      '<numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/>' +
      '<numFmt numFmtId="165" formatCode="[$-409]d\\-mmm\\-yy;@"/>' +
      '<numFmt numFmtId="166" formatCode="0.00"/>' +
      '<numFmt numFmtId="167" formatCode="h:mm:ss"/>' +
      '<numFmt numFmtId="168" formatCode="[h]:mm"/>' +
      '<numFmt numFmtId="169" formatCode="&quot;day&quot; 0"/>' +
      '<numFmt numFmtId="170" formatCode="mm:ss"/>' +
      "</numFmts><cellXfs>" +
      '<xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/><xf numFmtId="20"/>' +
      '<xf numFmtId="165"/><xf numFmtId="166"/><xf numFmtId="167"/><xf numFmtId="168"/><xf numFmtId="169"/><xf numFmtId="170"/>' +
      "</cellXfs>";
    const styled = (s: number, v: string) => c(`s="${s}"`, `<v>${v}</v>`);

    it("writes style-based dates as YYYY-MM-DD in the 1900 system", () => {
      const rows = row(
        styled(1, "45366"),
        styled(2, "45366.75"),
        styled(0, "45366"),
        styled(3, "0.5"),
        styled(1, "1"),
        styled(1, "59"),
        styled(1, "60"),
        styled(1, "61"),
        styled(1, "0"),
      );
      expect(one(rows, { styles })).toBe(
        "Sheet: Data\n2024-03-15 | 2024-03-15 | 45366 | 0.5 | 1900-01-01 | 1900-02-28 | 1900-02-29 | 1900-03-01 | 0",
      );
    });

    it("writes dates in the 1904 system", () => {
      const rows = row(styled(1, "0"), styled(1, "366"), styled(1, "1"));
      const text = one(rows, { styles, properties: '<workbookPr date1904="1"/>' });
      expect(text).toBe("Sheet: Data\n1904-01-01 | 1905-01-01 | 1904-01-02");
    });

    it("tells date formats from number and time formats", () => {
      const rows = row(...[4, 5, 6, 7, 8, 9].map((s) => styled(s, "45366")));
      expect(one(rows, { styles })).toBe("Sheet: Data\n2024-03-15 | 45366 | 45366 | 45366 | 45366 | 45366");
    });

    it("leaves a date-formatted cell alone when it holds no number", () => {
      const rows = row(c('s="1" t="str"', "<v>soon</v>"), styled(1, "abc"));
      expect(one(rows, { styles })).toBe("Sheet: Data\nsoon | abc");
    });
  });

  it("lists every sheet in workbook order and marks hidden ones", () => {
    const text = readXlsx(
      build({
        sheets: [
          ["One", row(inline("x"))],
          ["Two", row(inline("y")), "hidden"],
          ["Three", row(inline("z")), "veryHidden"],
          ["Four &amp; Five", row(inline("w")), "visible"],
        ],
      }),
    );
    expect(text).toBe(
      "Sheet: One\nx\nSheet: Two [hidden sheet]\ny\nSheet: Three [hidden sheet]\nz\nSheet: Four & Five\nw",
    );
  });

  it("marks hidden rows", () => {
    const rows = `<row hidden="1">${inline("a")}${inline("b")}</row>` + row(inline("c"));
    expect(one(rows)).toBe("Sheet: Data\n[hidden] a | b\nc");
  });

  it("leaves out phonetic guides and keeps rich text runs together", () => {
    const shared = ['<t>Tokyo</t><rPh sb="0" eb="1"><t>phonetic</t></rPh>', "<r><t>a</t></r><r><t>b</t></r>"];
    const rows = row(c('t="s"', "<v>0</v>"), c('t="s"', "<v>1</v>"));
    expect(one(rows, { shared })).toBe("Sheet: Data\nTokyo | ab");
  });

  it("shows error values, skips empty cells and bad shared string indexes", () => {
    const rows = row(c('t="e"', "<v>#DIV/0!</v>"), c("", ""), c("", "<v></v>"), c('t="s"', "<v>99</v>"), inline("ok"));
    expect(one(rows)).toBe("Sheet: Data\n#DIV/0! | ok");
  });

  it("puts a multi-line cell on one line", () => {
    const rows = row(c('t="s"', "<v>0</v>"), inline("next"));
    expect(one(rows, { shared: ["<t>line1\nline2</t>"] })).toBe("Sheet: Data\nline1 line2 | next");
  });

  it("stops when one string repeated in many cells would blow past the text limit", () => {
    const cells = Array.from({ length: 5 }, () => c('t="s"', "<v>0</v>"));
    const zip = build({ sheets: [["Data", row(...cells)]], shared: [`<t>${"x".repeat(1_000_000)}</t>`] });
    expect(refusal(() => readXlsx(zip))).toBe(SENTENCES.tooMuchText);
  });

  it("refuses a file that is not an Excel workbook", () => {
    const zip = makeOffice("docx", { "word/document.xml": "<document/>" });
    expect(refusal(() => readXlsx(zip))).toBe(SENTENCES.wrongKind);
  });
});
