// What a person decides on Clam's page: stop, start and the limits. Only the page
// can call these. Nothing an AI can reach leads here.

import { z } from "zod";
import type { ActivityLog } from "./activity.js";
import type { Box } from "./box/box.js";
import type { Settings } from "./page/api.js";

const DEFAULTS: Settings = { perMinute: 30, perDay: 1_000, askBeforeEverySend: true, askBeforeEvents: true };
const LOG_CHECK_MS = 10_000;

const settingsShape = z.strictObject({
  perMinute: z.int().min(1).max(120),
  perDay: z.int().min(1).max(10_000),
  askBeforeEverySend: z.boolean(),
  askBeforeEvents: z.boolean(),
});
const stopShape = z.strictObject({ stopped: z.boolean() });

export type Refusal = "stopped" | "too_fast" | "daily_limit";

export class Control {
  readonly #box: Box;
  readonly #log: ActivityLog;
  readonly #now: () => number;
  #stopped = true;
  #settings: Settings;
  #logIntact: boolean;
  #logCheckedAt: number;
  #recent: number[] = [];
  #day = "";
  #today = 0;
  readonly #onStop: (() => void)[] = [];
  /** So a runaway AI cannot fill the log with its own refusals. */
  #lastNoted = new Map<Refusal, number>();

  /** `surprise` means the box is new although Clam ran here before. */
  constructor(box: Box, log: ActivityLog, opts: { surprise?: boolean; now?: () => number } = {}) {
    this.#box = box;
    this.#log = log;
    this.#now = opts.now ?? Date.now;
    this.#logIntact = log.intact(true);
    this.#logCheckedAt = this.#now();

    if (box.fresh) {
      box.put("settings", DEFAULTS);
      box.put("stop", { stopped: opts.surprise === true || !this.#logIntact });
    }
    // Missing or changed from outside: stay stopped, with the careful limits.
    this.#settings = read(box, "settings", settingsShape) ?? { ...DEFAULTS };
    this.#stopped = read(box, "stop", stopShape)?.stopped ?? true;
    if (!this.#logIntact) this.stop();
  }

  get stopped(): boolean {
    return this.#stopped;
  }

  get settings(): Settings {
    return { ...this.#settings };
  }

  /** `tell` runs at every stop. It must not throw. */
  onStop(tell: () => void): void {
    this.#onStop.push(tell);
  }

  stop(): void {
    // Memory first: it has to work even if the disk does not.
    this.#stopped = true;
    for (const tell of this.#onStop) tell();
    this.#box.put("stop", { stopped: true });
  }

  start(): void {
    // Disk first: if this fails, Clam stays stopped.
    this.#box.put("stop", { stopped: false });
    this.#stopped = false;
  }

  /** Throws when the values are out of range. */
  saveSettings(value: unknown): void {
    const next = settingsShape.parse(value);
    this.#box.put("settings", next);
    this.#settings = next;
  }

  /** Looks again every few seconds. The first time the log looks wrong, Clam stops itself. */
  logIntact(): boolean {
    if (this.#now() - this.#logCheckedAt >= LOG_CHECK_MS) {
      this.#logCheckedAt = this.#now();
      const intact = this.#log.intact();
      if (!intact && this.#logIntact) {
        this.#logIntact = false;
        this.stop();
      }
    }
    return this.#logIntact;
  }

  /** Counts one tool call, or says why not. `note` is false when it was already written down lately. */
  admit(): { ok: true } | { ok: false; why: Refusal; note: boolean } {
    this.logIntact();
    if (this.#stopped) return this.#no("stopped");

    const now = this.#now();
    this.#recent = this.#recent.filter((t) => now - t < 60_000);
    if (this.#recent.length >= this.#settings.perMinute) return this.#no("too_fast");

    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    const day = midnight.toISOString();
    if (day !== this.#day) {
      // From the log, so a restart does not reset the count.
      this.#today = this.#log.countSince(day);
      this.#day = day;
    }
    if (this.#today >= this.#settings.perDay) return this.#no("daily_limit");

    this.#recent.push(now);
    this.#today++;
    return { ok: true };
  }

  #no(why: Refusal): { ok: false; why: Refusal; note: boolean } {
    const now = this.#now();
    const note = now - (this.#lastNoted.get(why) ?? -Infinity) >= 60_000;
    if (note) this.#lastNoted.set(why, now);
    return { ok: false, why, note };
  }
}

function read<T>(box: Box, name: string, shape: z.ZodType<T>): T | undefined {
  try {
    return shape.parse(box.get(name));
  } catch {
    return undefined;
  }
}
