import { readDocx } from "./docx.ts";
import { readPptx } from "./pptx.ts";
import { readXlsx } from "./xlsx.ts";
import { MAX_TEXT, ReadError, SENTENCES } from "./xml.ts";
import { CONTENT_TYPES, ROOT_RELS, findMain, readZip } from "./zip.ts";

const READERS = { docx: readDocx, xlsx: readXlsx, pptx: readPptx };

const IMAGE_EXTENSIONS = new Set([
  "png", "jpg", "jpeg", "jpe", "jfif", "gif", "bmp", "tif", "tiff", "emf", "wmf", "svg", "webp", "heic", "ico", "wdp", "jxr",
]);

/** Decides by content. Call it through safe-read.ts, which limits time and memory. */
export function readOffice(bytes: Buffer): string | null {
  // Every zip starts with a local header; anything else is not one of ours.
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 3 || bytes[3] !== 4) {
    return null;
  }
  try {
    const names: string[] = [];
    const head = readZip(bytes, (name) => {
      names.push(name);
      return name === CONTENT_TYPES || name === ROOT_RELS;
    });
    const main = findMain(head);
    if (main === null) return null;

    const text = READERS[main.kind](bytes);
    const note = notRead(names);
    const full = note === "" ? text : text === "" ? note : text + "\n" + note;
    if (full.length > MAX_TEXT) throw new ReadError(SENTENCES.tooMuchText);
    return full;
  } catch (err) {
    if (err instanceof ReadError) throw err;
    // A bug or a limit inside a library must not leak its own message.
    throw new ReadError(SENTENCES.unreadable);
  }
}

// Says what the file holds that this reader did not turn into text.
function notRead(names: string[]): string {
  let pictures = 0;
  let media = 0;
  let embedded = 0;
  let macros = 0;
  let charts = 0;
  let drawings = 0;
  let comments = 0;
  for (const raw of names) {
    if (raw.endsWith("/")) continue;
    const path = "/" + raw.toLowerCase();
    const base = path.slice(path.lastIndexOf("/") + 1);
    if (path.includes("/media/")) {
      if (IMAGE_EXTENSIONS.has(base.slice(base.lastIndexOf(".") + 1))) pictures++;
      else media++;
    } else if (path.includes("/embeddings/")) {
      embedded++;
    } else if (base === "vbaproject.bin") {
      macros++;
    } else if (path.includes("/charts/") && base.startsWith("chart") && base.endsWith(".xml")) {
      charts++;
    } else if (path.startsWith("/xl/drawings/drawing") || path.includes("/diagrams/data")) {
      drawings++;
    } else if (!path.startsWith("/word/") && /\/(?:threaded|modern)?comments?\d*(?:_[^/]*)?\.xml$|\/(?:threaded)?comments\/[^/]+\.xml$/.test(path)) {
      comments++;
    }
  }
  const items: string[] = [];
  const count = (n: number, one: string, many: string): void => {
    if (n > 0) items.push(n + " " + (n === 1 ? one : many));
  };
  count(pictures, "picture", "pictures");
  count(media, "media file", "media files");
  count(embedded, "embedded file", "embedded files");
  count(macros, "macro project", "macro projects");
  count(charts, "chart", "charts");
  count(drawings, "drawing", "drawings");
  count(comments, "set of comments", "sets of comments");
  return items.length > 0 ? "[Not read: " + items.join(", ") + ".]" : "";
}
