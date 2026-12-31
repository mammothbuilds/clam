// Asks the person before anything is sent, deleted or changed.
//
// An AI can only ask. What it asked for is frozen here, shown whole on Clam's
// page, and done by Clam itself, once, after a yes there. What waits is kept in
// memory only: a restart, a stop, a trap or half an hour all mean no.

import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { Record } from "./activity.js";
import type { Box } from "./box/box.js";
import type { Control } from "./control.js";
import { withLimit } from "./lib/with-limit.js";
import type { WaitingItem } from "./page/api.js";
import { defineTool, type Change, type Tool } from "./tools/registry.js";

export const EXPIRES_MS = 30 * 60_000;
/** More than this at once and a person stops reading them. */
export const MAX_WAITING = 5;
/** After this many times "no" in an hour, an AI has to stop asking. */
export const MAX_NOES = 3;
/** The most changes in an hour without a yes. After that every one asks. */
export const MAX_UNASKED = 20;
const HOUR = 60 * 60_000;
const ACT_WAIT_MS = 30_000;
const MAX_REMEMBERED = 200;
const MAX_KNOWN = 5_000;

const answerShape = z.strictObject({ id: z.string().max(40), yes: z.boolean() });

type Outcome = "waiting" | "doing" | "done" | "failed" | "said_no" | "expired" | "dropped";
const OUTCOME: { [o in Outcome]: string } = {
  waiting: "Still waiting for the person. Nothing has been done.",
  doing: "The person said yes. Clam is doing it now.",
  done: "The person said yes, and it is done.",
  failed: "The person said yes, but it did not work, or Clam did not hear back. Part of it may have happened. Look before you ask again.",
  said_no: "The person said no. Nothing was done. Do not ask for the same thing again.",
  expired: "Nobody answered in time. Nothing was done.",
  dropped: "Clam was stopped or locked before the person answered. Nothing was done.",
};
const REFUSED = {
  said_no: "The person already said no to exactly this. Nothing was done.",
  too_many_noes: "The person said no several times in the last hour. Do not ask for changes for now. Ask the person what they want.",
  too_many_waiting: "Too many things already wait for the person. Nothing was done. Wait until they have answered.",
};

export type Asked = { ok: boolean; text: string };

interface Request {
  id: string;
  who: string;
  tool: string;
  /** What the AI sent, before any stand-in was filled in. */
  key: string;
  change: Change;
  at: number;
  outcome: Outcome;
  answeredAt: number;
  rows: WaitingItem["details"];
}

export interface ApprovalsOptions {
  box: Box;
  control: Control;
  record: Record;
  now?: () => number;
  /** What the AI knows our tool for checking a request by. */
  checkName?: () => string;
}

/** Shown on the page as it is. */
export class ApprovalError extends Error {}

export class Approvals {
  readonly #box: Box;
  readonly #control: Control;
  readonly #record: Record;
  readonly #now: () => number;
  readonly #checkName: () => string;
  /** Waiting and answered, oldest first. */
  readonly #requests = new Map<string, Request>();
  #unasked: number[] = [];
  /** Called when something new waits. */
  onAsk: () => void = () => {};

  constructor(opts: ApprovalsOptions) {
    this.#box = opts.box;
    this.#control = opts.control;
    this.#record = opts.record;
    this.#now = opts.now ?? Date.now;
    this.#checkName = opts.checkName ?? (() => "request.check");
    opts.control.onStop(() => this.drop());
  }

  // ─── For the AI's side ────────────────────────────────────────────────────

  /** Does it, or lets it wait for a yes. `isPrivate`: the text holds private details. */
  async handle(who: string, tool: string, key: string, change: Change, isPrivate: boolean): Promise<Asked> {
    this.#sweep();
    const now = this.#now();
    const newPeople = this.#newPeople(change.people);
    if (!this.#needsYes(change, newPeople, isPrivate)) {
      this.#unasked.push(now);
      this.#record({ who, tool, result: "waiting", why: "started" });
      const worked = await this.#act(who, tool, change);
      return worked ? { ok: true, text: "Done." } : { ok: false, text: "It did not work, or Clam did not hear back. Part of it may have happened. Look before you try again." };
    }

    const mine = [...this.#requests.values()].filter((r) => r.who === who);
    const same = mine.filter((r) => r.key === key);
    const waiting = same.find((r) => r.outcome === "waiting" || r.outcome === "doing");
    if (waiting) return { ok: true, text: ask(waiting.id, this.#checkName()) };
    const noes = mine.filter((r) => r.outcome === "said_no" && now - r.answeredAt < HOUR);
    if (noes.some((r) => r.key === key)) return this.#refuse(who, tool, "said_no");
    if (noes.length >= MAX_NOES) return this.#refuse(who, tool, "too_many_noes");
    if (this.#open().length >= MAX_WAITING) return this.#refuse(who, tool, "too_many_waiting");

    const before = same.findLast((r) => r.outcome === "done" || r.outcome === "failed");
    const request: Request = {
      id: `r-${randomBytes(9).toString("base64url")}`,
      who, tool, key, change, at: now, outcome: "waiting", answeredAt: 0,
      rows: [
        ...(before ? [{ label: "Careful", value: "You already said yes to exactly this once. Saying yes again does it again." }] : []),
        ...(newPeople.length ? [{ label: "First time through Clam", value: newPeople.join(", ") }] : []),
        ...(isPrivate ? [{ label: "Private details", value: "Yes. The other side will see the real ones." }] : []),
        ...change.details,
      ],
    };
    this.#record({ who, tool, result: "waiting", why: "needs_yes" });
    this.#requests.set(request.id, request);
    try {
      this.onAsk();
    } catch {
      // It still waits on the page.
    }
    return { ok: true, text: ask(request.id, this.#checkName()) };
  }

  /** So an AI can see how its own requests went. It cannot answer them. */
  checkTool(): Tool {
    return defineTool({
      name: "request.check",
      summary: "See whether the person said yes or no to something you asked for, by its request id.",
      input: z.strictObject({ id: z.string().min(3).max(40) }),
      run: async ({ id }, who) => {
        this.#sweep();
        const request = this.#requests.get(id);
        return request && request.who === who ? OUTCOME[request.outcome] : "There is no request with that id. Clam may have restarted. Then nothing more was done.";
      },
    });
  }

  // ─── For the page ─────────────────────────────────────────────────────────

  waiting(): WaitingItem[] {
    this.#sweep();
    return this.#open().map((r) => ({
      id: r.id,
      at: new Date(r.at).toISOString(),
      who: r.who,
      what: r.change.what,
      details: r.rows,
      expiresAt: new Date(r.at + EXPIRES_MS).toISOString(),
    }));
  }

  /** Only the page calls this. */
  async answer(body: unknown): Promise<void> {
    const { id, yes } = answerShape.parse(body);
    this.#sweep();
    const request = this.#requests.get(id);
    if (!request || request.outcome !== "waiting" || this.#control.stopped) {
      throw new ApprovalError("That one no longer waits. Nothing more was done.");
    }
    const { who, tool, change } = request;
    request.answeredAt = this.#now();
    if (!yes) {
      request.outcome = "said_no";
      this.#record({ who, tool, result: "refused", why: "said_no" });
      return;
    }
    // Set first, so a second click finds nothing to do.
    request.outcome = "doing";
    try {
      this.#record({ who: "you", tool, result: "done", why: "said_yes" });
    } catch (error) {
      // What cannot be written down does not happen.
      request.outcome = "dropped";
      throw error;
    }
    const worked = await this.#act(who, tool, change);
    request.outcome = worked ? "done" : "failed";
    if (worked) this.#remember(change.people);
    else throw new ApprovalError("It did not work, or Clam did not hear back. Part of it may have happened, so look before you try again.");
  }

  /** Everything that waits becomes a no. */
  drop(): void {
    for (const r of this.#open()) r.outcome = "dropped";
  }

  // ─── Inside ───────────────────────────────────────────────────────────────

  #needsYes(change: Change, newPeople: string[], isPrivate: boolean): boolean {
    const { askBeforeEverySend, askBeforeEvents } = this.#control.settings;
    const now = this.#now();
    this.#unasked = this.#unasked.filter((t) => now - t < HOUR);
    if (this.#unasked.length >= MAX_UNASKED) return true;
    switch (change.ask) {
      case "never":
        return false;
      case "send":
        return askBeforeEverySend || newPeople.length > 0 || isPrivate;
      case "event":
        // An invitation is a message too.
        return askBeforeEvents || change.people.length > 0 || isPrivate;
      default:
        return true;
    }
  }

  async #act(who: string, tool: string, change: Change): Promise<boolean> {
    let worked = true;
    try {
      await withLimit(change.act(), ACT_WAIT_MS);
    } catch {
      // The error may hold private details, so it is not passed on.
      worked = false;
    }
    this.#record(worked ? { who, tool, result: "done" } : { who, tool, result: "failed", why: "tool_error" });
    return worked;
  }

  #refuse(who: string, tool: string, why: keyof typeof REFUSED): Asked {
    this.#record({ who, tool, result: "refused", why });
    return { ok: false, text: REFUSED[why] };
  }

  #open(): Request[] {
    return [...this.#requests.values()].filter((r) => r.outcome === "waiting");
  }

  #sweep(): void {
    const now = this.#now();
    for (const r of this.#open()) {
      if (now - r.at < EXPIRES_MS) continue;
      r.outcome = "expired";
      this.#record({ who: r.who, tool: r.tool, result: "refused", why: "expired" });
    }
    for (const [id, r] of this.#requests) {
      if (this.#requests.size <= MAX_REMEMBERED) break;
      if (r.outcome !== "waiting" && r.outcome !== "doing") this.#requests.delete(id);
    }
  }

  /** People this person has not said yes to before. A damaged list counts as empty. */
  #newPeople(people: string[]): string[] {
    const known = new Set(this.#known());
    return [...new Set(people)].filter((p) => !known.has(p.toLowerCase()));
  }

  #remember(people: string[]): void {
    if (people.length === 0) return;
    const all = new Set([...this.#known(), ...people.map((p) => p.toLowerCase())]);
    this.#box.put("known-people", [...all].slice(-MAX_KNOWN));
  }

  #known(): string[] {
    try {
      return z.array(z.string()).safeParse(this.#box.get("known-people")).data ?? [];
    } catch {
      return [];
    }
  }
}

const ask = (id: string, check: string) =>
  `Nothing has been done yet. The person has to say yes on Clam's page first, and Clam then does it. Tell them it waits there. ` +
  `To see how it went, run ${check} with id ${id}. Do not ask for the same thing again.`;
