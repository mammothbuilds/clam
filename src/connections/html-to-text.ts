// Turns an HTML email into plain text in one pass. Hidden text is kept on
// purpose: Clam has to see it to scan it.

const NAMED: { [name: string]: string } = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©", reg: "®", trade: "™",
  hellip: "…", mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bull: "•",
  middot: "·", pound: "£", euro: "€", cent: "¢", yen: "¥", sect: "§", deg: "°", times: "×",
};
const LINE = new Set(["br", "p", "div", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6", "table", "ul", "ol", "blockquote", "hr"]);
const CELL = new Set(["td", "th"]);
const NOT_TEXT = new Set(["script", "style", "title"]);
const isSpace = (c: string) => c === " " || c === "\n" || c === "\t" || c === "\r" || c === "\f";

export function htmlToText(html: string): string {
  const out: string[] = [];
  const lower = html.toLowerCase();
  let link: { href: string; from: number } | null = null;
  let i = 0;

  while (i < html.length) {
    const open = html.indexOf("<", i);
    if (open === -1) {
      out.push(decodeEntities(html.slice(i)));
      break;
    }
    if (open > i) out.push(decodeEntities(html.slice(i, open)));

    if (html.startsWith("<!--", open)) {
      const end = html.indexOf("-->", open + 4);
      i = end === -1 ? html.length : end + 3;
      continue;
    }
    const closing = html[open + 1] === "/";
    const nameAt = open + (closing ? 2 : 1);
    if (!/[a-z!?]/.test(lower[nameAt] ?? "")) {
      out.push("<"); // Just a sign, as in "3 < 5".
      i = open + 1;
      continue;
    }

    const tag = readTag(html, nameAt);
    i = tag.end;
    if (!closing && NOT_TEXT.has(tag.name)) {
      const end = lower.indexOf(`</${tag.name}`, i);
      i = end === -1 ? html.length : end;
    } else if (LINE.has(tag.name)) {
      out.push("\n");
    } else if (CELL.has(tag.name)) {
      out.push(" ");
    } else if (tag.name === "a" && !closing) {
      link = tag.href ? { href: decodeEntities(tag.href).trim(), from: out.length } : null;
    } else if (tag.name === "a" && link) {
      const text = out.slice(link.from).join("").trim();
      if (/^(https?|mailto):/i.test(link.href) && link.href !== text) out.push(` (${link.href})`);
      link = null;
    }
  }

  return out
    .join("")
    .replaceAll("\r", "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line, n, all) => line !== "" || (n > 0 && all[n - 1] !== ""))
    .join("\n")
    .trim();
}

/** Reads one tag. A ">" inside a quoted value does not end it. */
function readTag(html: string, start: number): { name: string; href: string; end: number } {
  let i = start;
  while (i < html.length && !isSpace(html[i]!) && html[i] !== ">" && html[i] !== "/") i++;
  const name = html.slice(start, i).toLowerCase();
  let href = "";
  while (i < html.length && html[i] !== ">") {
    if (isSpace(html[i]!) || html[i] === "/") {
      i++;
      continue;
    }
    const at = i;
    i++; // Always moves on, even for a stray "=".
    while (i < html.length && !isSpace(html[i]!) && html[i] !== "=" && html[i] !== ">" && html[i] !== "/") i++;
    const attribute = html.slice(at, i).toLowerCase();
    if (html[i] !== "=") continue;
    i++;
    let value: string;
    const quote = html[i];
    if (quote === '"' || quote === "'") {
      const end = html.indexOf(quote, i + 1);
      // A quote that never closes: end the tag at the next ">", so no text is lost.
      if (end === -1) {
        const stop = html.indexOf(">", i);
        return { name, href, end: stop === -1 ? html.length : stop + 1 };
      }
      value = html.slice(i + 1, end);
      i = end + 1;
    } else {
      const from = i;
      while (i < html.length && !isSpace(html[i]!) && html[i] !== ">") i++;
      value = html.slice(from, i);
    }
    if (attribute === "href") href = value;
  }
  return { name, href, end: Math.min(i + 1, html.length) };
}

function decodeEntities(text: string): string {
  return text.replace(/&(?:#x([0-9a-f]{1,6})|#([0-9]{1,7})|([a-z]{2,8}));?/gi, (whole, hex, dec, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? whole;
    const code = hex ? Number.parseInt(hex, 16) : Number(dec);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : whole;
  });
}
