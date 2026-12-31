// Short names for emails, events and files: "file-12". Google's and Microsoft's own
// ids look so much like account numbers that the hiding would swallow them, and an
// AI has no need to see them.

import { splitId, type Account } from "../connections/together.js";

const MAX = 20_000;

export class Ids {
  readonly #short = new Map<string, string>();
  readonly #long = new Map<string, string>();
  #next = 1;

  give(kind: "mail" | "event" | "file", long: string): string {
    const key = `${kind} ${long}`;
    let short = this.#short.get(key);
    if (!short) {
      short = `${kind}-${this.#next++}`;
      this.#short.set(key, short);
      this.#long.set(short, long);
      if (this.#short.size > MAX) {
        const [oldKey, oldShort] = this.#short.entries().next().value!;
        this.#short.delete(oldKey);
        this.#long.delete(oldShort);
      }
    }
    return short;
  }

  long(id: string): string | undefined {
    return this.#long.get(id);
  }

  /** Which account it is in, and what it is called there. Null after a restart: the AI has to look again. */
  find(id: string, accounts: readonly Account[]): { account: Account; id: string } | null {
    return splitId(this.#long.get(id) ?? id, accounts);
  }
}
