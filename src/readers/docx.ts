import { ReadError, SENTENCES, TextSink, onOff, oneLine, readXml } from "./xml.ts";
import { findMain, readZip, relatedParts, relsOf, wantXml } from "./zip.ts";

interface Run {
  vanish: boolean | undefined;
  style: string | undefined;
}

interface Seg {
  hidden: boolean;
  text: string;
}

// One open paragraph, table cell or table row. Text boxes sit inside a paragraph,
// so frames nest and a finished child hands its lines to the frame around it.
interface Frame {
  kind: "p" | "tc" | "tr";
  segs: Seg[];
  lines: string[];
  cells: string[];
  /** How many columns this cell covers. */
  span: number;
  style: string | undefined;
  run: Run | null;
}

interface Style {
  based: string | undefined;
  vanish: boolean | undefined;
}

function newFrame(kind: Frame["kind"]): Frame {
  return { kind, segs: [], lines: [], cells: [], span: 1, style: undefined, run: null };
}

/** A number that is half hidden stays in one piece. In two pieces Clam would not know it as private. */
function joinNumbers(segs: Seg[]): Seg[] {
  const out: Seg[] = [];
  for (const seg of segs) {
    const last = out.at(-1);
    if (last && /[\d-]\s?$/.test(last.text.slice(-2)) && /^\s?[\d-]/.test(seg.text)) {
      last.text += seg.text;
      last.hidden = true;
    } else out.push({ ...seg });
  }
  return out;
}

/** A table in Word has at most 63 columns. */
function columns(value: string | undefined): number {
  return /^[1-9]\d?$/.test(value ?? "") ? Math.min(Number(value), 63) : 1;
}

export function readDocx(bytes: Buffer): string {
  const parts = readZip(bytes, wantXml);
  const main = findMain(parts);
  if (main === null || main.kind !== "docx") throw new ReadError(SENTENCES.wrongKind);
  const body = parts.get(main.name);
  if (!body) throw new ReadError(SENTENCES.unreadable);

  const rels = relsOf(parts, main.name);
  const related = (suffix: string): Buffer[] => relatedParts(parts, main.name, rels, suffix);
  const stylesPart = related("styles")[0];
  const styles = stylesPart ? readStyles(stylesPart) : new Map<string, Style>();

  const sink = new TextSink();
  const order = [
    body,
    ...related("header"),
    ...related("footer"),
    ...related("footnotes"),
    ...related("endnotes"),
    ...related("comments"),
  ];
  for (const part of order) walk(part, styles, sink);
  return sink.toString();
}

function readStyles(xml: Buffer): Map<string, Style> {
  const map = new Map<string, Style>();
  const path: string[] = [];
  let cur: Style | null = null;
  for (const ev of readXml(xml)) {
    if (ev.type === "text") continue;
    if (ev.type === "close") {
      path.pop();
      if (ev.name === "style") cur = null;
      continue;
    }
    const parent = path[path.length - 1];
    if (ev.name === "style") {
      cur = { based: undefined, vanish: undefined };
      const id = ev.attrs.get("styleId");
      if (id !== undefined) map.set(id, cur);
    } else if (cur !== null && ev.name === "basedOn" && parent === "style") {
      cur.based = ev.attrs.get("val");
    } else if (cur !== null && ev.name === "vanish" && parent === "rPr" && path[path.length - 2] === "style") {
      cur.vanish = onOff(ev.attrs.get("val"));
    }
    path.push(ev.name);
  }
  return map;
}

// Follows "based on" a bounded number of steps so a loop in the file cannot hang us.
function styleVanish(styles: Map<string, Style>, id: string | undefined): boolean | undefined {
  let cur = id;
  for (let hop = 0; hop < 20 && cur !== undefined; hop++) {
    const style = styles.get(cur);
    if (!style) return undefined;
    if (style.vanish !== undefined) return style.vanish;
    cur = style.based;
  }
  return undefined;
}

function isHidden(frame: Frame, styles: Map<string, Style>): boolean {
  return (
    frame.run?.vanish ?? styleVanish(styles, frame.run?.style) ?? styleVanish(styles, frame.style) ?? false
  );
}

function walk(xml: Buffer, styles: Map<string, Style>, sink: TextSink): void {
  const path: string[] = [];
  const stack: Frame[] = [];
  let skip = 0;
  let delDepth = 0;
  let collect: string | null = null;
  let buf = "";

  const top = (): Frame | undefined => stack[stack.length - 1];

  const emit = (line: string): void => {
    const f = top();
    if (f) f.lines.push(line);
    else sink.line(line);
  };

  // Text and hidden text go in separate segments so each hidden stretch can be marked.
  const add = (text: string, deleted: boolean): void => {
    if (text === "") return;
    const f = top();
    const p = f && f.kind === "p" ? f : undefined;
    const hidden = deleted || delDepth > 0 || (p !== undefined && isHidden(p, styles));
    if (!p) {
      emit(hidden ? "[hidden] " + text : text);
      return;
    }
    const last = p.segs[p.segs.length - 1];
    if (last && last.hidden === hidden) last.text += text;
    else p.segs.push({ hidden, text });
  };

  for (const ev of readXml(xml)) {
    if (ev.type === "text") {
      if (collect !== null && skip === 0) buf += ev.text;
      continue;
    }

    if (ev.type === "open") {
      if (skip > 0) {
        skip++;
        continue;
      }
      // Word writes text boxes twice, once for new readers and once as a fallback.
      if (ev.name === "Fallback" && path[path.length - 1] === "AlternateContent") {
        skip = 1;
        continue;
      }
      const f = top();
      const p = f && f.kind === "p" ? f : undefined;
      const parent = path[path.length - 1];
      switch (ev.name) {
        case "p":
          stack.push(newFrame("p"));
          break;
        case "tc":
          stack.push(newFrame("tc"));
          break;
        case "tr":
          stack.push(newFrame("tr"));
          break;
        // Empty cells keep what follows under its own heading. Clam hides whole columns by their heading.
        case "gridSpan":
          if (f?.kind === "tc" && parent === "tcPr") f.span = columns(ev.attrs.get("val"));
          break;
        case "gridBefore":
          if (f?.kind === "tr" && parent === "trPr") f.cells.push(...Array<string>(columns(ev.attrs.get("val"))).fill(""));
          break;
        case "pStyle":
          if (p && parent === "pPr") p.style = ev.attrs.get("val");
          break;
        case "r":
          if (p) p.run = { vanish: undefined, style: undefined };
          break;
        case "vanish":
          if (p && p.run && parent === "rPr" && path[path.length - 2] === "r") {
            p.run.vanish = onOff(ev.attrs.get("val"));
          }
          break;
        case "rStyle":
          if (p && p.run && parent === "rPr" && path[path.length - 2] === "r") {
            p.run.style = ev.attrs.get("val");
          }
          break;
        case "del":
        case "moveFrom":
          delDepth++;
          break;
        case "t":
        case "delText":
          collect = ev.name;
          buf = "";
          break;
        case "tab":
        case "ptab":
          if (parent === "r") add("\t", false);
          break;
        case "br":
        case "cr":
          if (parent === "r") add("\n", false);
          break;
        case "noBreakHyphen":
          if (parent === "r") add("-", false);
          break;
      }
      path.push(ev.name);
      continue;
    }

    if (skip > 0) {
      skip--;
      continue;
    }
    path.pop();
    switch (ev.name) {
      case "t":
      case "delText":
        if (collect === ev.name) {
          add(buf, ev.name === "delText");
          collect = null;
          buf = "";
        }
        break;
      case "r": {
        const f = top();
        if (f && f.kind === "p") f.run = null;
        break;
      }
      case "del":
      case "moveFrom":
        delDepth--;
        break;
      case "p": {
        const f = stack.pop();
        if (!f) break;
        const lines: string[] = [];
        for (const seg of joinNumbers(f.segs)) {
          if (seg.text.trim() === "") continue;
          lines.push(seg.hidden ? "[hidden] " + seg.text : seg.text);
        }
        for (const line of f.lines) lines.push(line);
        for (const line of lines) emit(line);
        break;
      }
      case "tc": {
        const f = stack.pop();
        if (!f) break;
        const cell = f.lines
          .map(oneLine)
          .filter((line) => line !== "")
          .join(" ");
        const parentFrame = top();
        if (parentFrame && parentFrame.kind === "tr") parentFrame.cells.push(cell, ...Array<string>(f.span - 1).fill(""));
        else if (cell !== "") emit(cell);
        break;
      }
      case "tr": {
        const f = stack.pop();
        if (!f) break;
        for (const line of f.lines) emit(line);
        if (f.cells.some((cell) => cell !== "")) emit(f.cells.join(" | "));
        break;
      }
    }
  }
}
