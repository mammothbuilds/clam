import { ReadError, SENTENCES, TextSink, onOff, oneLine, readXml } from "./xml.ts";
import { findMain, readZip, relatedParts, relsOf, resolveTarget, wantXml } from "./zip.ts";
import type { Rel } from "./zip.ts";

interface Line {
  text: string;
  hidden: boolean;
}

// An open shape, table row or table cell. Shapes can sit inside groups, so a
// finished child hands its lines to the frame around it.
interface Frame {
  kind: "shape" | "tr" | "tc";
  hidden: boolean;
  skip: boolean;
  lines: Line[];
  cells: string[];
  cellHidden: boolean;
}

// Notes pages repeat the slide picture, number, date and footers; none is a note.
const NOT_NOTES = new Set(["sldImg", "sldNum", "dt", "ftr", "hdr"]);

function newFrame(kind: Frame["kind"]): Frame {
  return { kind, hidden: false, skip: false, lines: [], cells: [], cellHidden: false };
}

export function readPptx(bytes: Buffer): string {
  const parts = readZip(bytes, wantXml);
  const main = findMain(parts);
  if (main === null || main.kind !== "pptx") throw new ReadError(SENTENCES.wrongKind);
  const presentation = parts.get(main.name);
  if (!presentation) throw new ReadError(SENTENCES.unreadable);

  const rels = relsOf(parts, main.name);
  const byId = new Map<string, Rel>();
  for (const rel of rels) {
    if (!byId.has(rel.id)) byId.set(rel.id, rel);
  }

  const sink = new TextSink();
  let number = 0;
  for (const rid of slideIds(presentation)) {
    number++;
    const rel = byId.get(rid);
    const name = rel && !rel.external ? resolveTarget(main.name, rel.target) : null;
    const data = name === null ? undefined : parts.get(name);
    const slide = data ? readShapes(data, false) : { hidden: false, lines: [] };
    sink.line("Slide " + number + (slide.hidden ? " [hidden slide]" : ""));
    for (const line of slide.lines) sink.line(line);
    if (data && name !== null) {
      const notesPart = relatedParts(parts, name, relsOf(parts, name), "notesSlide")[0];
      const notes = notesPart ? readShapes(notesPart, true).lines : [];
      if (notes.length > 0) {
        sink.line("Speaker notes:");
        for (const line of notes) sink.line(line);
      }
    }
  }
  return sink.toString();
}

function slideIds(xml: Buffer): string[] {
  const ids: string[] = [];
  const path: string[] = [];
  for (const ev of readXml(xml)) {
    if (ev.type === "text") continue;
    if (ev.type === "close") {
      path.pop();
      continue;
    }
    if (ev.name === "sldId" && path[path.length - 1] === "sldIdLst") ids.push(ev.attrs.get("id") ?? "");
    path.push(ev.name);
  }
  return ids;
}

function readShapes(xml: Buffer, notes: boolean): { hidden: boolean; lines: string[] } {
  const out: Line[] = [];
  const stack: Frame[] = [];
  let slideHidden = false;
  let paragraph: string | null = null;
  let inText = false;
  let inSlideNumber = false;
  let skip = 0;

  const top = (): Frame | undefined => stack[stack.length - 1];
  const push = (line: Line): void => {
    const f = top();
    if (f) f.lines.push(line);
    else out.push(line);
  };

  for (const ev of readXml(xml)) {
    if (ev.type === "text") {
      if (inText && paragraph !== null) paragraph += ev.text;
      continue;
    }

    // The same content a second time, for old programs.
    if (skip > 0 || (ev.type === "open" && ev.name === "Fallback")) {
      skip += ev.type === "open" ? 1 : -1;
      continue;
    }

    if (ev.type === "open") {
      const f = top();
      switch (ev.name) {
        case "sld": {
          const show = ev.attrs.get("show");
          slideHidden = show !== undefined && !onOff(show);
          break;
        }
        case "sp":
        case "graphicFrame":
        case "grpSp":
          stack.push(newFrame("shape"));
          break;
        case "tr":
          stack.push(newFrame("tr"));
          break;
        case "tc":
          stack.push(newFrame("tc"));
          break;
        case "cNvPr": {
          const hidden = ev.attrs.get("hidden");
          if (f && f.kind === "shape" && hidden !== undefined && onOff(hidden)) f.hidden = true;
          break;
        }
        case "ph":
          if (notes && f && f.kind === "shape" && NOT_NOTES.has(ev.attrs.get("type") ?? "")) f.skip = true;
          break;
        case "p":
          paragraph = "";
          break;
        case "t":
          inText = !inSlideNumber;
          break;
        case "br":
          if (paragraph !== null) paragraph += "\n";
          break;
        case "fld":
          inSlideNumber = (ev.attrs.get("type") ?? "").toLowerCase().startsWith("slidenum");
          break;
      }
      continue;
    }

    switch (ev.name) {
      case "t":
        inText = false;
        break;
      case "fld":
        inSlideNumber = false;
        break;
      case "p": {
        const text = paragraph;
        paragraph = null;
        if (text !== null && text.trim() !== "") push({ text, hidden: false });
        break;
      }
      case "tc": {
        const f = stack.pop();
        if (!f) break;
        const cell = f.lines
          .map((line) => oneLine(line.text))
          .filter((text) => text !== "")
          .join(" ");
        const hidden = f.lines.some((line) => line.hidden);
        const parent = top();
        if (parent && parent.kind === "tr") {
          parent.cells.push(cell);
          if (hidden) parent.cellHidden = true;
        } else if (cell !== "") {
          push({ text: cell, hidden });
        }
        break;
      }
      case "tr": {
        const f = stack.pop();
        if (!f) break;
        for (const line of f.lines) push(line);
        if (f.cells.some((cell) => cell !== "")) push({ text: f.cells.join(" | "), hidden: f.cellHidden });
        break;
      }
      case "sp":
      case "graphicFrame":
      case "grpSp": {
        const f = stack.pop();
        if (!f || f.skip) break;
        for (const line of f.lines) push({ text: line.text, hidden: line.hidden || f.hidden });
        break;
      }
    }
  }

  return { hidden: slideHidden, lines: out.map((line) => (line.hidden ? "[hidden] " + line.text : line.text)) };
}
