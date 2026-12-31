// "Lock my Clam": makes everything that sets this copy apart from every other one
// anew. The first time is by itself, when Clam first starts.

import { randomBytes } from "node:crypto";
import type { Record } from "./activity.js";
import type { SaveKey } from "./ai-key.js";
import type { Approvals } from "./approvals.js";
import type { Gate } from "./gate.js";
import type { OwnNames } from "./own-names.js";
import type { LockState } from "./page/api.js";
import type { Traps } from "./traps.js";

export interface LockOptions {
  /** The key the AIs use now. */
  key: string;
  names: OwnNames;
  traps: Traps;
  approvals: Approvals;
  gate: Gate;
  record: Record;
  /** Left out, the key is kept somewhere Clam cannot reach, and stays the same. */
  saveKey?: SaveKey;
  /** Tells the AI app the new address. False when the person has to do it. */
  tellApp?: (door: string) => boolean;
}

/** Shown on the page as it is. */
export class LockError extends Error {}

export class Lock {
  readonly #opts: LockOptions;
  #key: string;
  #busy = false;
  #appKnows = true;

  constructor(opts: LockOptions) {
    this.#opts = opts;
    this.#key = opts.key;
    this.#tellApp();
  }

  get key(): string {
    return this.#key;
  }

  get door(): string {
    return this.#opts.names.door;
  }

  state(): LockState {
    return { at: this.#opts.names.madeAt, newKey: this.#opts.saveKey !== undefined, appKnows: this.#appKnows };
  }

  /** Only the page calls this. */
  async renew(): Promise<void> {
    if (this.#busy) throw new LockError("Clam is already doing that.");
    this.#busy = true;
    const { names, traps, approvals, gate, record, saveKey } = this.#opts;
    try {
      // What cannot be written down does not happen.
      record({ who: "you", tool: "lock", result: "waiting", why: "started" });
      if (saveKey) {
        const key = randomBytes(32).toString("hex");
        try {
          await saveKey(key);
        } catch {
          record({ who: "you", tool: "lock", result: "failed" });
          throw new LockError("The new key could not be saved, so Clam may not have changed. Try again.");
        }
        this.#key = key;
      }
      // From here on nobody holds a working key, so the rest is safe in any order.
      approvals.drop();
      gate.forget();
      names.renew();
      traps.renew();
      this.#tellApp();
      record({ who: "you", tool: "lock", result: "done" });
    } finally {
      this.#busy = false;
    }
  }

  #tellApp(): void {
    this.#appKnows = this.#opts.tellApp?.(this.door) ?? true;
  }
}
