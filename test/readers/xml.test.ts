import { describe, expect, it } from "vitest";
import { SENTENCES, readXml } from "../../src/readers/xml.js";
import type { XmlEvent } from "../../src/readers/xml.js";
import { refusal } from "./make-zip.js";

function events(xml: string | Buffer): XmlEvent[] {
  return [...readXml(typeof xml === "string" ? Buffer.from(xml) : xml)];
}

function shape(xml: string | Buffer): string[] {
  return events(xml).map((ev) => (ev.type === "text" ? JSON.stringify(ev.text) : (ev.type === "open" ? "<" : "/") + ev.name));
}

function textOf(xml: string | Buffer): string {
  return events(xml)
    .map((ev) => (ev.type === "text" ? ev.text : ""))
    .join("");
}

function elapsedMs(run: () => unknown): number {
  const start = performance.now();
  try {
    run();
  } catch {
    // Refusing is fine here; only the time matters.
  }
  return performance.now() - start;
}

describe("readXml", () => {
  it("gives open, close and text events in order", () => {
    expect(shape('<a><b x="1">hi</b><c/></a>')).toEqual(["<a", "<b", '"hi"', "/b", "<c", "/c", "/a"]);
  });

  it("compares local names and keeps attributes by local name", () => {
    const [open, child] = events('<w:p xmlns:w="urn:x"><w:r w:val="1" a="2"/></w:p>');
    expect(open).toMatchObject({ type: "open", name: "p" });
    expect(child).toMatchObject({ type: "open", name: "r" });
    expect(child.type === "open" && child.attrs.get("val")).toBe("1");
    expect(child.type === "open" && child.attrs.get("a")).toBe("2");
    expect(child.type === "open" && child.attrs.has("w")).toBe(false);
  });

  it("lets a prefixed attribute win over a bare one, in either order", () => {
    for (const xml of ['<x id="1" r:id="2"/>', '<x r:id="2" id="1"/>']) {
      const [open] = events(xml);
      expect(open.type === "open" && open.attrs.get("id")).toBe("2");
    }
  });

  it("decodes the five standard entities and valid numeric ones", () => {
    expect(textOf("<a>&lt;&gt;&amp;&quot;&apos;&#65;&#x42;&#x1F600;</a>")).toBe("<>&\"'AB\u{1F600}");
    expect(textOf('<a b="&lt;&amp;">x</a>')).toBe("x");
    const [open] = events('<a b="&lt;&amp;&#67;"/>');
    expect(open.type === "open" && open.attrs.get("b")).toBe("<&C");
  });

  it("leaves everything else exactly as typed", () => {
    const odd = "a&#0;b&nbsp;c&#xD800;d&#;e&#x;f&#1114112;g&amp";
    expect(textOf(`<a>${odd}</a>`)).toBe(odd);
  });

  it("does not decode twice", () => {
    expect(textOf("<a>&amp;lt;</a>")).toBe("&lt;");
  });

  it("handles CDATA without decoding it", () => {
    expect(textOf("<a>x<![CDATA[<b>&amp;]]>y</a>")).toBe("x<b>&amp;y");
  });

  it("skips comments and processing instructions", () => {
    expect(textOf('<?xml version="1.0"?><a>x<!-- <b> -->y<?pi data?>z</a>')).toBe("xyz");
  });

  it("refuses DOCTYPE and ENTITY declarations", () => {
    expect(refusal(() => events("<!DOCTYPE a><a/>"))).toBe(SENTENCES.xmlDoctype);
    expect(refusal(() => events('<?xml version="1.0"?><!DOCTYPE a [<!ENTITY x "y">]><a>&x;</a>'))).toBe(
      SENTENCES.xmlDoctype,
    );
    expect(refusal(() => events('<a><!ENTITY x "y"></a>'))).toBe(SENTENCES.xmlDoctype);
    expect(refusal(() => events("<!doctype a><a/>"))).toBe(SENTENCES.xmlDoctype);
  });

  it("reads UTF-8 with and without a byte order mark", () => {
    const text = "<a>h\u00e9llo</a>";
    expect(textOf(Buffer.from(text))).toBe("h\u00e9llo");
    expect(textOf(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(text)]))).toBe("h\u00e9llo");
  });

  it("reads UTF-16 in both byte orders", () => {
    const text = "<a>h\u00e9llo</a>";
    const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")]);
    const be = Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(text, "utf16le").swap16()]);
    expect(textOf(le)).toBe("h\u00e9llo");
    expect(textOf(be)).toBe("h\u00e9llo");
  });

  it("refuses markup that is not well formed", () => {
    for (const xml of [
      "<a><b></a>",
      "<a>",
      "</a>",
      "<a/><b/>",
      "x<a/>",
      "<a/>x",
      "",
      "   ",
      "<a b=1/>",
      '<a b="1"c="2"/>',
      '<a b="<"/>',
      "<a><!-- never closed</a>",
      "<a><![CDATA[never closed</a>",
      "<![CDATA[x]]><a/>",
      "<a",
      "<",
      "<a></b>",
    ]) {
      expect(refusal(() => events(xml))).toBe(SENTENCES.xmlBad);
    }
  });

  it("refuses nesting that is too deep, and takes ordinary nesting", () => {
    const nest = (n: number) => "<a>".repeat(n) + "</a>".repeat(n);
    expect(events(nest(100)).length).toBe(200);
    expect(refusal(() => events(nest(300)))).toBe(SENTENCES.xmlDeep);
  });

  describe("on hostile input", () => {
    it("finishes 1 MB of '<' in under a second", () => {
      const hostile = "<<<<".repeat(250_000);
      expect(hostile.length).toBe(1_000_000);
      let sentence = "";
      const took = elapsedMs(() => {
        sentence = refusal(() => events(hostile));
      });
      expect(sentence).toBe(SENTENCES.xmlBad);
      expect(took).toBeLessThan(1000);
    });

    it.each([
      ["a run of ampersands", "<a>" + "&".repeat(1_000_000) + "</a>"],
      ["half-open comments", "<a>" + "<!--".repeat(250_000) + "</a>"],
      ["open tags without an end", "<a " + "b ".repeat(500_000)],
      ["a quote that never closes", '<a b="' + "x".repeat(1_000_000)],
      ["entities without a semicolon", "<a>" + "&amp".repeat(250_000) + "</a>"],
      ["deep nesting", "<a>".repeat(333_333)],
      ["half-open CDATA", "<a>" + "<![CDATA[".repeat(100_000)],
      ["many empty elements", "<r>" + "<a/>".repeat(100_000) + "</r>"],
      ["many attributes", "<a " + 'b="1" '.repeat(100_000) + "/>"],
      ["long plain text", "<a>" + "x".repeat(1_000_000) + "</a>"],
    ])("stays fast on %s", (_label, xml) => {
      const took = elapsedMs(() => events(xml));
      expect(took).toBeLessThan(1000);
    });

    it("keeps every ampersand in a long run", () => {
      expect(textOf("<a>" + "&".repeat(100_000) + "</a>")).toBe("&".repeat(100_000));
    });
  });
});
