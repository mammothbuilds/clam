// The locked box: everything Clam has to remember, in one SQLite file.
//
// Every customer has their own random key, and that key is itself locked with
// the master key. Every value is tied to its customer and its name, so a value
// moved to another customer or another name does not open.

import { createHmac, hkdfSync, randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { openWith, sealWith } from "../lib/encryption.js";

export class Box {
  readonly customer: string;
  /** True when this customer was added just now. */
  readonly fresh: boolean;
  readonly db: DatabaseSync;
  readonly #key: Buffer;
  readonly #nameKey: Buffer;

  constructor(file: string, master: Buffer, customer = "me") {
    if (master.length !== 32) throw new Error("The master key must be 32 bytes.");
    if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
    this.customer = customer;
    this.db = new DatabaseSync(file);
    try {
      [this.#key, this.fresh] = this.#unlock(master);
      this.#nameKey = this.keyFor("names");
      this.#hideNames();
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  #unlock(master: Buffer): [key: Buffer, fresh: boolean] {
    const { customer } = this;
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA secure_delete = ON;
      PRAGMA busy_timeout = 3000;
      CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY, locked_key TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS things (
        customer TEXT NOT NULL, name TEXT NOT NULL, sealed TEXT NOT NULL,
        PRIMARY KEY (customer, name)
      ) STRICT;
    `);
    const context = `customer-key:${customer}`;
    const row = this.db.prepare("SELECT locked_key FROM customers WHERE id = ?").get(customer);
    let key: Buffer;
    if (row) {
      key = Buffer.from(openWith(master, String(row.locked_key), context), "base64");
    } else {
      key = randomBytes(32);
      this.db
        .prepare("INSERT INTO customers (id, locked_key) VALUES (?, ?)")
        .run(customer, sealWith(master, key.toString("base64"), context));
    }
    return [key, !row];
  }

  /** A first version wrote the names as they are. Done once per box. */
  #hideNames(): void {
    const { user_version } = this.db.prepare("PRAGMA user_version").get() as { user_version: number };
    if (user_version >= 1) return;
    const rows = this.db.prepare("SELECT name FROM things WHERE customer = ?").all(this.customer);
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const rename = this.db.prepare("UPDATE OR IGNORE things SET name = ? WHERE customer = ? AND name = ?");
      for (const { name } of rows) rename.run(this.nameInFile(String(name)), this.customer, String(name));
      this.db.exec("PRAGMA user_version = 1; COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  /** What a value is called in the file: different in every copy, and says nothing to whoever reads it. */
  nameInFile(name: string): string {
    return createHmac("sha256", this.#nameKey).update(name).digest("base64url");
  }

  /** A separate key for one job, such as signing the log. */
  keyFor(job: string): Buffer {
    return Buffer.from(hkdfSync("sha256", this.#key, Buffer.alloc(0), `clam:${this.customer}:${job}`, 32));
  }

  put(name: string, value: unknown): void {
    this.db
      .prepare("INSERT INTO things VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET sealed = excluded.sealed")
      .run(this.customer, this.nameInFile(name), sealWith(this.keyFor("things"), JSON.stringify(value), this.#context(name)));
  }

  /** Undefined when there is no such value. Throws when it was changed from outside. */
  get(name: string): unknown {
    const row = this.db.prepare("SELECT sealed FROM things WHERE customer = ? AND name = ?").get(this.customer, this.nameInFile(name));
    return row ? JSON.parse(openWith(this.keyFor("things"), String(row.sealed), this.#context(name))) : undefined;
  }

  remove(name: string): void {
    this.db.prepare("DELETE FROM things WHERE customer = ? AND name = ?").run(this.customer, this.nameInFile(name));
  }

  close(): void {
    this.db.close();
  }

  #context(name: string): string {
    return JSON.stringify(["thing", this.customer, name]);
  }
}
