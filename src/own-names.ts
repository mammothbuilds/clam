// Every copy of Clam has its own names for its tools and its own address, made up
// on this computer. An attack written against one copy then misses on the next.
//
// This is only an extra layer. An AI with the key can ask find_tool for the names,
// because it has to be able to use them. What keeps Clam safe is the random keys.

import { createHmac, randomBytes, randomInt } from "node:crypto";
import { z } from "zod";
import type { Box } from "./box/box.js";

/** Each word means the same to an AI, so it can still tell what a tool does. */
const WORDS: { [word: string]: readonly string[] } = {
  mail: ["mail", "email", "post", "letters"],
  calendar: ["calendar", "agenda", "planner", "diary"],
  files: ["files", "documents", "papers", "drive"],
  request: ["request", "question", "asked"],
  list: ["list", "show", "overview"],
  search: ["search", "find", "lookup"],
  read: ["read", "open", "view"],
  draft: ["draft", "prepare", "write"],
  send: ["send", "deliver", "dispatch"],
  trash: ["trash", "bin", "discard"],
  free: ["free", "gaps", "available"],
  add: ["add", "plan", "create"],
  remove: ["remove", "delete", "cancel"],
  check: ["check", "status", "result"],
};
// No vowels, so it never spells a word, and no digits, so it is never taken for a number.
const LETTERS = "bcdfghjkmnpqrstvwxz";
const code = (bytes: Buffer) => [...bytes.subarray(0, 5)].map((b) => LETTERS[b % LETTERS.length]).join("");
/** The ending every tool name in every copy has, the traps too. */
export const freshCode = (): string => code(randomBytes(5));

const shape = z.strictObject({
  seed: z.string().min(40),
  door: z.string().regex(/^\/[\w-]{20,}$/),
  at: z.string(),
});
type Saved = z.infer<typeof shape>;

export class OwnNames {
  readonly #box: Box;
  #saved: Saved;
  #real = new Map<string, string>();
  #own = new Map<string, string>();

  constructor(box: Box) {
    this.#box = box;
    this.#saved = this.#read() ?? this.#make();
  }

  /** Where the AI's requests come in. */
  get door(): string {
    return this.#saved.door;
  }

  get madeAt(): string {
    return this.#saved.at;
  }

  /** The name an AI sees for one of our tools. */
  own(real: string): string {
    let own = this.#own.get(real);
    if (!own) {
      const pick = createHmac("sha256", this.#saved.seed).update(real).digest();
      const words = real.split(".").map((word, i) => {
        const same = WORDS[word] ?? [word];
        return same[pick[i]! % same.length];
      });
      own = `${words.join(".")}_${code(pick.subarray(8))}`;
      this.#own.set(real, own);
      this.#real.set(own, real);
    }
    return own;
  }

  /** Our tool behind a name, if it is one of `tools`. The names in our public code do not work. */
  real(own: string, tools: Iterable<string>): string | undefined {
    for (const tool of tools) this.own(tool);
    return this.#real.get(own);
  }

  /** The old names and the old address stop working at once. */
  renew(): void {
    this.#saved = this.#make();
    this.#own = new Map();
    this.#real = new Map();
  }

  #make(): Saved {
    const saved = { seed: randomBytes(32).toString("base64url"), door: `/${LETTERS[randomInt(LETTERS.length)]}${randomBytes(18).toString("base64url")}`, at: new Date().toISOString() };
    this.#box.put("own-names", saved);
    return saved;
  }

  #read(): Saved | null {
    try {
      return shape.safeParse(this.#box.get("own-names")).data ?? null;
    } catch {
      return null;
    }
  }
}
