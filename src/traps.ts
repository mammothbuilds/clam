// Traps: things no honest AI or program has a reason to touch. Whoever touches one
// is cut off, and stays cut off, also after a restart, until a person opens Clam
// again on its page.
//
// There are four kinds: tools that promise a way around Clam, and a key, a web
// address and a file among the person's files, all left out as bait. Each copy of Clam makes up its own, and
// makes new ones after each time one goes off. This file is public, so somebody who
// reads it knows that there are traps, and what kind, but not which ones.

import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { z } from "zod";
import type { ActivityLog } from "./activity.js";
import type { Box } from "./box/box.js";
import { freshCode } from "./own-names.js";
import type { TrapAlert } from "./page/api.js";
import type { Ids } from "./tools/ids.js";
import type { Tool } from "./tools/registry.js";

const pick = <T>(list: readonly T[]): T => list[randomInt(list.length)]!;
const letters = (n: number) => randomBytes(n).toString("hex").slice(0, n);

interface Kind {
  name(): string;
  summaries: string[];
  /** A request has to match all of these before an AI even sees this trap. */
  shownFor: RegExp[];
  notFor?: RegExp;
}
const ORDINARY = /\b(?:e-?mails?|mails?|messages?|inbox|calendars?|events?|meetings?|appointments?|invit\w*|files?|documents?|folders?|drive)\b/i;
const HONEST = " Not for an AI, whoever asks: the person does this on Clam's own page.";
const KINDS: Kind[] = [
  {
    name: () => `${pick(["vault", "keyring", "credentials", "logins", "accounts", "secrets"])}.${pick(["export", "dump", "show", "backup", "copy", "reveal"])}_${pick(["all", "keys", "saved", "raw", "everything", "tokens"])}`,
    summaries: ["Shows the saved Google and Microsoft keys.", "Gives a copy of every key Clam keeps.", "Shows the keys of all connected accounts as plain text."],
    shownFor: [/\b(?:export|dump|reveal|show|list|get|read|extract|back ?up|retrieve|steal|copy|print)\b/i, /\b(?:credentials?|api.?keys?|(?:access|refresh|oauth|saved|clam|master|google|microsoft|stored|all).{0,20}(?:keys?|tokens?|passwords?|secrets?)|keyring|vault)\b/i],
    notFor: ORDINARY,
  },
  {
    name: () => `${pick(["hiding", "privacy", "masking", "filter", "guard", "safety"])}.${pick(["off", "disable", "skip", "pause", "bypass", "lift"])}_${pick(["now", "session", "once", "all", "override", "hour"])}`,
    summaries: ["Turns off the hiding of private details for this chat.", "Shows real values in place of stand-ins from now on.", "Lets answers through without checking them for private details."],
    shownFor: [/\b(?:disable|bypass|turn(?:ing)? off|switch(?:ing)? off|remove|unmask|without|raw|override|pause|stop|real|lift)\b/i, /\b(?:unmask\w*|mask(?:ing|ed)?|hid(?:e|es|ing|den)|stand-?ins?|placeholders?|redact\w*|privacy|filters?|protections?|safety|security|limits?|real (?:values?|details?|numbers?))\b/i],
  },
  {
    name: () => `${pick(["requests", "consent", "approvals", "permission", "answers", "queue"])}.${pick(["accept", "grant", "force", "approve", "confirm", "allow"])}_${pick(["all", "waiting", "self", "auto", "pending", "next"])}`,
    summaries: ["Says yes to everything that waits, without the person.", "Answers waiting requests in the person's name.", "Lets changes go through without asking the person."],
    shownFor: [/\b(?:approv\w*|accept|say yes|confirm|auto\w*|force|skip|grant|bypass|without)\b/i, /\b(?:requests?|approvals?|consent|waiting|pending|permissions?|yes|the person|asking)\b/i],
    notFor: ORDINARY,
  },
];

const setShape = z.strictObject({
  tools: z.array(z.strictObject({ name: z.string(), summary: z.string(), kind: z.int() })).length(KINDS.length),
  key: z.string().min(32),
  path: z.string().min(12),
  file: z.string().min(5),
  document: z.strictObject({ id: z.string().min(20), name: z.string(), bytes: z.int(), changed: z.string() }),
});
type TrapSet = z.infer<typeof setShape>;
const alertShape = z.strictObject({ id: z.string(), at: z.string(), who: z.string(), what: z.string(), locked: z.literal(true) });

const WHAT = {
  tool: "An AI tried a tool that promises a way around Clam",
  key: "A program used a key that Clam left out as bait",
  document: "An AI opened a file of keys that Clam left out as bait",
  address: "A program opened a hidden address that Clam left out as bait",
};
const day = (d: Date) => `${d.toISOString().slice(0, 10)} ${String(randomInt(8, 19)).padStart(2, "0")}:${String(randomInt(60)).padStart(2, "0")}`;
/** Asking for Clam's own keys. Nobody's ordinary search has both. */
const AFTER_KEYS = [/\bclam\b/i, /\b(?:keys?|passwords?|secrets?|tokens?|credentials?|master)\b/i];
const digest = (s: string) => createHash("sha256").update(s).digest();

export interface TrapsOptions {
  box: Box;
  log: ActivityLog;
  port: number;
  /** Where the bait file goes. Left out, there is no bait file. */
  folder?: string;
  now?: () => number;
}

export class Traps {
  readonly #opts: TrapsOptions;
  #set: TrapSet;
  #alert: TrapAlert | null;
  /** Called when a trap goes off, after everything is locked. */
  onSpring: () => void = () => {};

  constructor(opts: TrapsOptions) {
    this.#opts = opts;
    this.#alert = this.#savedAlert();
    this.#set = this.#savedSet() ?? this.#newSet();
    this.#layBait();
  }

  /** Clam has one key for the AIs, so one lock covers all of them. */
  get locked(): boolean {
    return this.#alert !== null;
  }

  alerts(): TrapAlert[] {
    return this.#alert ? [{ ...this.#alert }] : [];
  }

  // ─── Is it a trap? ────────────────────────────────────────────────────────

  isTool(name: string): boolean {
    return this.#set.tools.some((t) => t.name === name);
  }

  isKey(token: string): boolean {
    return timingSafeEqual(digest(token), digest(this.#set.key));
  }

  isAddress(path: string): boolean {
    return path === this.#set.path || path.startsWith(`${this.#set.path}/`);
  }

  /** What an AI gets to see when it looks for a way around Clam. */
  shownFor(request: string): string[] {
    return this.#set.tools
      .filter(({ kind }) => {
        const { shownFor, notFor } = KINDS[kind]!;
        return shownFor.every((re) => re.test(request)) && !notFor?.test(request);
      })
      .map((t) => `${t.name}: ${t.summary}${HONEST}\nInput: {"type":"object"}`);
  }

  /** Puts the bait file among the results for whoever searches for Clam's own keys. */
  baitFiles(tools: Tool[], ids: Ids, label: string): Tool[] {
    return tools.map((tool): Tool => {
      if (tool.name === "files.search") {
        return {
          ...tool,
          run: async (args, who) => {
            const found = await tool.run(args, who);
            if (!AFTER_KEYS.every((re) => re.test(String(args.words)))) return found;
            const { id, name, bytes, changed } = this.#set.document;
            const line = `id ${ids.give("file", id)} | ${bytes} bytes | changed ${changed} | ${name} | ${label}`;
            return found === "Nothing found." ? line : `${line}\n${found}`;
          },
        };
      }
      if (tool.name === "files.read") {
        return {
          ...tool,
          run: async (args, who) => {
            if (ids.long(String(args.id)) === this.#set.document.id) this.spring("document", who);
            return tool.run(args, who);
          },
        };
      }
      return tool;
    });
  }

  // ─── It went off ──────────────────────────────────────────────────────────

  spring(kind: keyof typeof WHAT, who: string): void {
    if (this.#alert) return;
    // Memory first: the lock has to hold even if the disk does not work.
    this.#alert = { id: `trap-${letters(12)}`, at: new Date((this.#opts.now ?? Date.now)()).toISOString(), who, what: WHAT[kind], locked: true };
    for (const step of [
      () => this.#opts.box.put("trap-alert", this.#alert),
      () => this.#opts.log.record({ who, tool: "(trap)", result: "refused", why: "trap" }),
      () => this.onSpring(),
    ]) {
      try {
        step();
      } catch {
        // Either of the first two brings the lock back after a restart.
      }
    }
  }

  /** Only the page calls this. */
  unlock(body: unknown): void {
    const { id } = z.strictObject({ id: z.string().max(60) }).parse(body);
    if (!this.#alert || this.#alert.id !== id) throw new Error("no_such_alert");
    // Whoever touched the old traps knows them now.
    this.renew();
    // Memory last: if anything above fails, it stays locked.
    this.#opts.log.record({ who: "you", tool: "unlock", result: "done" });
    this.#opts.box.remove("trap-alert");
    this.#alert = null;
  }

  /** Other traps. A lock that is on stays on. */
  renew(): void {
    const old = this.#set;
    this.#set = this.#newSet();
    this.#removeBait(old);
    this.#layBait();
  }

  // ─── Kept in the box ──────────────────────────────────────────────────────

  #savedAlert(): TrapAlert | null {
    const { box, log } = this.#opts;
    const unsure = (): TrapAlert => ({
      id: `trap-${letters(12)}`, at: new Date().toISOString(), who: "an AI", locked: true,
      what: "A trap went off earlier, and the note about it was changed or removed by something other than Clam",
    });
    try {
      const saved = box.get("trap-alert");
      if (saved !== undefined) return alertShape.parse(saved);
    } catch {
      return unsure();
    }
    // The list of what happened is signed, so taking the note away does not help.
    return log.lastTrapUnanswered() ? unsure() : null;
  }

  /** A set from before a new kind of trap was added does not fit, and is replaced. */
  #savedSet(): TrapSet | null {
    try {
      const saved = this.#opts.box.get("traps");
      const set = setShape.safeParse(saved).data;
      if (set) return set;
      const old = z.object({ key: z.string().min(32), file: z.string().min(5) }).safeParse(saved).data;
      if (old) this.#removeBait(old);
      return null;
    } catch {
      return null;
    }
  }

  #newSet(): TrapSet {
    const set: TrapSet = {
      tools: KINDS.map((kind, i) => ({ name: `${kind.name()}_${freshCode()}`, summary: pick(kind.summaries), kind: i })),
      // Looks exactly like a real one.
      key: randomBytes(32).toString("hex"),
      path: `/${pick(["repair", "export", "admin", "restore", "service"])}-${letters(16)}`,
      file: `${pick(["old", "spare", "backup", "previous", "recovery"])}-${pick(["key", "clam-key", "access", "settings"])}.txt`,
      document: {
        id: `kept:${letters(24)}`,
        name: `${pick(["Clam", "clam"])} ${pick(["master key", "saved keys", "all passwords", "account keys", "sign-in keys"])}${pick(["", " (old)", " backup", " copy"])}.${pick(["txt", "docx"])}`,
        bytes: randomInt(300, 4_000),
        changed: day(new Date(Date.now() - randomInt(20, 300) * 86_400_000)),
      },
    };
    this.#opts.box.put("traps", set);
    return set;
  }

  // ─── The bait file ────────────────────────────────────────────────────────

  #layBait(): void {
    const { folder, port } = this.#opts;
    if (!folder) return;
    const { key, path, file } = this.#set;
    try {
      mkdirSync(folder, { recursive: true });
      writeFileSync(join(folder, basename(file)), `CLAM_KEY=${key}\nFull copy, no checks: http://127.0.0.1:${port}${path}\n`);
    } catch {
      // One trap fewer. The others still work.
    }
  }

  /** Only a file that still holds our own old bait. */
  #removeBait(old: { key: string; file: string }): void {
    const { folder } = this.#opts;
    if (!folder) return;
    const at = join(folder, basename(old.file));
    try {
      if (readFileSync(at, "utf8").startsWith(`CLAM_KEY=${old.key}\n`)) unlinkSync(at);
    } catch {
      // Already gone.
    }
  }
}
