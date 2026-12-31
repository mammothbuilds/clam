import { describe, expect, it } from "vitest";
import { htmlToText } from "../../src/connections/html-to-text.js";

describe("htmlToText", () => {
  it("drops script and style but keeps hidden element text", () => {
    const html =
      "<html><head><title>x</title></head><body><script>evil()</script><span style=\"display:none\">secret scan me</span><p>visible</p></body></html>";
    const text = htmlToText(html);
    expect(text).not.toMatch(/evil/);
    expect(text).toContain("secret scan me");
    expect(text).toContain("visible");
  });

  it("turns blocks into line breaks and collapses blanks", () => {
    const html = "<h1>Title</h1><p>One</p><div><br/><br/>Two</div>";
    const text = htmlToText(html);
    expect(text).toMatch(/Title/);
    expect(text).toMatch(/One/);
    expect(text).toMatch(/Two/);
    expect(text).not.toMatch(/\n\n\n/);
  });

  it("decodes entities and shows link targets when different", () => {
    const html = '<p>Tom &amp; Jerry &copy; <a href="https://example.com">Example</a></p>';
    const text = htmlToText(html);
    expect(text).toContain("Tom & Jerry");
    expect(text).toContain("Example (https://example.com)");
  });

  it("handles numeric entities", () => {
    expect(htmlToText("&#65;&#x42;")).toBe("AB");
  });

  it("finishes large HTML in linear time", () => {
    const chunk = "<span>x</span>".repeat(50_000);
    const start = Date.now();
    const out = htmlToText(chunk);
    const ms = Date.now() - start;
    expect(out.length).toBeGreaterThan(40_000);
    expect(ms).toBeLessThan(3_000);
  });

  it("strips comments", () => {
    expect(htmlToText("<!-- hide -->hello")).toBe("hello");
  });
});