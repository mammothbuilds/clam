// How a person gets onto Clam's page. Clam opens the browser with a link that
// works once and for one minute. The browser then gets a cookie. The key the AIs
// use opens nothing here.

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const LINK_MS = 60_000;
const SESSION_MS = 12 * 60 * 60_000;
const MAX_SESSIONS = 10;

/** Its own name, so other programs on this computer's other ports never get the cookie. */
export const PAGE_HOST = "clam.localhost";
export const COOKIE = "clam_page";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const sign = (key: Buffer, body: string) => createHmac("sha256", key).update(`page-link:${body}`).digest("base64url");

/** `where` is the port on a person's own computer, or the whole https address of a hosted Clam. */
export function makePageLink(key: Buffer, where: number | string, now = Date.now()): string {
  const body = `${now + LINK_MS}.${randomBytes(16).toString("base64url")}`;
  return `${typeof where === "number" ? `http://${PAGE_HOST}:${where}` : where}/open?pass=${body}.${sign(key, body)}`;
}

export interface PageSession {
  /** Sent back with every change, on top of the cookie. */
  token: string;
  until: number;
}

export class PagePasses {
  readonly #key: Buffer;
  readonly #now: () => number;
  readonly #used = new Map<string, number>();
  /** By the cookie's fingerprint, so memory never holds a usable cookie. */
  readonly #sessions = new Map<string, PageSession>();

  constructor(key: Buffer, now: () => number = Date.now) {
    this.#key = key;
    this.#now = now;
  }

  /** Swaps a link's pass for a cookie value. Null when it is wrong, late or used. */
  enter(pass: string, alreadyIn = false): string | null {
    const now = this.#now();
    const match = /^(\d{13}\.[\w-]{22})\.([\w-]{43})$/.exec(pass);
    if (!match) return null;
    const [, body = "", given = ""] = match;
    if (!timingSafeEqual(Buffer.from(given), Buffer.from(sign(this.#key, body)))) return null;
    const until = Number(body.slice(0, 13));
    if (until < now || until > now + LINK_MS || this.#used.has(body)) return null;

    for (const [old, end] of this.#used) if (end < now) this.#used.delete(old);
    this.#used.set(body, until);

    // Somebody who is already in keeps their place: a new link cannot push them out.
    if (alreadyIn) return null;
    return this.letIn();
  }

  /** A new cookie value, for somebody who has just shown they may come in. */
  letIn(): string {
    const cookie = randomBytes(32).toString("base64url");
    this.#sessions.set(sha(cookie), { token: randomBytes(32).toString("base64url"), until: this.#now() + SESSION_MS });
    const oldest = this.#sessions.keys().next().value;
    if (this.#sessions.size > MAX_SESSIONS && oldest) this.#sessions.delete(oldest);
    return cookie;
  }

  /** Ends the session of this cookie. */
  leave(cookieHeader: string | undefined): void {
    const value = /(?:^|;\s*)clam_page=([\w-]{43})(?:;|$)/.exec(cookieHeader ?? "")?.[1];
    if (value) this.#sessions.delete(sha(value));
  }

  check(cookieHeader: string | undefined): PageSession | null {
    const value = /(?:^|;\s*)clam_page=([\w-]{43})(?:;|$)/.exec(cookieHeader ?? "")?.[1];
    if (!value) return null;
    const session = this.#sessions.get(sha(value));
    if (!session) return null;
    if (session.until < this.#now()) {
      this.#sessions.delete(sha(value));
      return null;
    }
    return session;
  }
}

export function sameText(a: string, b: string): boolean {
  return timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
}
