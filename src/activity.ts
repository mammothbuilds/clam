// What the AIs did. Tool names, results and counts only: never what was asked
// for, never what came back, never a key.
//
// Every line is signed together with the line before it, and the newest line is
// signed again on its own. Changing, adding, removing or reordering a line breaks
// the chain. What it cannot see: someone putting back an older copy of the whole
// file.

import { createHmac, timingSafeEqual } from "node:crypto";
import type { Box } from "./box/box.js";

export interface Activity {
  at: string;
  who: string;
  tool: string;
  result: "done" | "refused" | "failed" | "waiting";
  /** A short fixed word for why, never free text. */
  why?: string;
  /** How many private details were hidden in the answer. */
  hidden?: number;
}

export type Record = (entry: Omit<Activity, "at">) => void;

/** How far back the quick check goes. The full check runs when Clam starts. */
const QUICK_CHECK = 2_000;

export class ActivityLog {
  readonly #box: Box;
  readonly #key: Buffer;

  constructor(box: Box) {
    this.#box = box;
    this.#key = box.keyFor("activity");
    box.db.exec(`
      CREATE TABLE IF NOT EXISTS activity (
        customer TEXT NOT NULL, id INTEGER NOT NULL, at TEXT NOT NULL,
        line TEXT NOT NULL, mark TEXT NOT NULL, PRIMARY KEY (customer, id)
      ) STRICT;
      CREATE INDEX IF NOT EXISTS activity_at ON activity (customer, at);
      CREATE TABLE IF NOT EXISTS activity_end (
        customer TEXT PRIMARY KEY, id INTEGER NOT NULL, mark TEXT NOT NULL, signed TEXT NOT NULL
      ) STRICT;
    `);
  }

  readonly record: Record = (entry) => {
    const { db, customer } = this.#box;
    const at = new Date().toISOString();
    const line = JSON.stringify({ at, ...entry });
    db.exec("BEGIN IMMEDIATE");
    try {
      const end = db.prepare("SELECT id, mark FROM activity_end WHERE customer = ?").get(customer);
      const id = Number(end?.id ?? 0) + 1;
      const mark = this.#sign("line", id, String(end?.mark ?? ""), line);
      db.prepare("INSERT INTO activity VALUES (?, ?, ?, ?, ?)").run(customer, id, at, line, mark);
      db.prepare("INSERT OR REPLACE INTO activity_end VALUES (?, ?, ?, ?)").run(customer, id, mark, this.#sign("end", id, mark, ""));
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  };

  /** Newest first. */
  recent(limit = 200): (Activity & { id: number })[] {
    return this.#box.db
      .prepare("SELECT id, line FROM activity WHERE customer = ? ORDER BY id DESC LIMIT ?")
      .all(this.#box.customer, limit)
      .flatMap((row) => {
        try {
          return [{ ...(JSON.parse(String(row.line)) as Activity), id: Number(row.id) }];
        } catch {
          return []; // A damaged line. intact() reports it.
        }
      });
  }

  /** Calls since a moment, leaving out the ones a speed limit already refused. */
  countSince(at: string): number {
    const row = this.#box.db
      .prepare(
        `SELECT count(*) AS n FROM activity WHERE customer = ? AND at >= ?
         AND line NOT LIKE '%"why":"too_fast"%' AND line NOT LIKE '%"why":"daily_limit"%'`,
      )
      .get(this.#box.customer, at);
    return Number(row?.n ?? 0);
  }

  /** True when a trap went off and no person has opened Clam again since. */
  lastTrapUnanswered(): boolean {
    const row = this.#box.db
      .prepare(
        `SELECT line FROM activity WHERE customer = ?
         AND (line LIKE '%"why":"trap"%' OR line LIKE '%"tool":"unlock"%') ORDER BY id DESC LIMIT 1`,
      )
      .get(this.#box.customer);
    return String(row?.line ?? "").includes('"why":"trap"');
  }

  /** False when anything but Clam touched the log. */
  intact(full = false): boolean {
    try {
      const { db, customer } = this.#box;
      const end = db.prepare("SELECT id, mark, signed FROM activity_end WHERE customer = ?").get(customer);
      const newest = Number(db.prepare("SELECT max(id) AS id FROM activity WHERE customer = ?").get(customer)?.id ?? 0);
      if (!end) return newest === 0;
      const last = Number(end.id);
      if (newest !== last || !same(String(end.signed), this.#sign("end", last, String(end.mark), ""))) return false;

      const first = full ? 1 : Math.max(1, last - QUICK_CHECK);
      let before = first === 1 ? "" : null;
      let expected = first;
      const rows = db
        .prepare("SELECT id, at, line, mark FROM activity WHERE customer = ? AND id >= ? ORDER BY id")
        .iterate(customer, first);
      for (const row of rows) {
        const line = String(row.line);
        if (Number(row.id) !== expected++) return false;
        if ((JSON.parse(line) as Activity).at !== row.at) return false;
        // On a quick check the first row only gives the mark the next one builds on.
        if (before !== null && !same(String(row.mark), this.#sign("line", Number(row.id), before, line))) return false;
        before = String(row.mark);
      }
      return expected === last + 1 && before === end.mark;
    } catch {
      return false;
    }
  }

  #sign(kind: "line" | "end", id: number, before: string, line: string): string {
    return createHmac("sha256", this.#key).update(JSON.stringify([kind, id, before, line])).digest("base64");
  }
}

function same(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}
