// Clam on a server on the internet instead of on one computer. It is only this
// when CLAM_HOSTED=1. Nothing here trusts the network: the owner has a secret of
// their own, made before Clam first starts, so there is never a moment when a
// stranger could claim a new Clam.

export interface Hosted {
  /** https://name, with no slash at the end. Everything Clam shows or checks uses it. */
  origin: string;
  /** The name alone, as a browser sends it. */
  host: string;
  /** What the owner types to open Clam's page. Never shown, logged or sent back. */
  ownerSecret: string;
  port: number;
}

export const MIN_SECRET_LENGTH = 32;

/** Undefined on a person's own computer. Throws, in plain words, when a hosted Clam is not set up safely. */
export function readHosted(env: NodeJS.ProcessEnv = process.env): Hosted | undefined {
  if (env.CLAM_HOSTED !== "1") return undefined;
  const ownerSecret = env.CLAM_OWNER_SECRET ?? "";
  delete env.CLAM_OWNER_SECRET;
  const name = (env.CLAM_PUBLIC_HOST ?? env.RAILWAY_PUBLIC_DOMAIN ?? "").trim().toLowerCase();
  if (!/^(?=.{4,253}$)[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(name)) {
    throw new Error("A hosted Clam needs its public name (CLAM_PUBLIC_HOST), such as clam.example.com, with no https:// and no path.");
  }
  if (ownerSecret.length < MIN_SECRET_LENGTH) throw new Error(`A hosted Clam needs CLAM_OWNER_SECRET, at least ${MIN_SECRET_LENGTH} characters, made by chance.`);
  if (ownerSecret === (env.CLAM_KEY ?? "") || ownerSecret.toLowerCase() === (env.CLAM_MASTER_KEY ?? "").toLowerCase()) {
    throw new Error("CLAM_OWNER_SECRET must not be the same as the AI's key or the master key.");
  }
  const port = Number(env.PORT ?? env.CLAM_PORT ?? 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error("PORT is not a port number.");
  return { origin: `https://${name}`, host: name, ownerSecret, port };
}

const WINDOW_MS = 15 * 60_000;
const MAX_SOURCES = 5_000;

/** Counts wrong tries, by where they come from. After too many, that source waits. */
export class Tries {
  readonly #most: number;
  readonly #now: () => number;
  readonly #wrong = new Map<string, number[]>();

  constructor(most: number, now: () => number = Date.now) {
    this.#most = most;
    this.#now = now;
  }

  /** True while this source has to wait. */
  blocked(source: string): boolean {
    const since = this.#now() - WINDOW_MS;
    const times = (this.#wrong.get(source) ?? []).filter((t) => t > since);
    if (times.length === 0) this.#wrong.delete(source);
    else this.#wrong.set(source, times);
    return times.length >= this.#most;
  }

  wrong(source: string): void {
    const times = this.#wrong.get(source) ?? [];
    times.push(this.#now());
    this.#wrong.delete(source);
    this.#wrong.set(source, times.slice(-this.#most));
    // Never grows without end: the oldest source is forgotten first.
    const oldest = this.#wrong.keys().next().value;
    if (this.#wrong.size > MAX_SOURCES && oldest !== undefined) this.#wrong.delete(oldest);
  }
}

/**
 * Where a request came from, as the host in front of Clam reports it. A caller can
 * add made-up entries of its own, but not after the last one, which the host adds.
 */
export function sourceOf(headers: { [name: string]: string | string[] | undefined }, fallback: string | undefined): string {
  const real = headers["x-real-ip"];
  if (typeof real === "string" && real.length <= 64 && real) return real.trim();
  const chain = headers["x-forwarded-for"];
  const last = (Array.isArray(chain) ? chain.join(",") : chain ?? "").split(",").pop()?.trim();
  return last && last.length <= 64 ? last : fallback ?? "unknown";
}

/** True when the request reached the host in front of Clam over https. */
export function cameOverHttps(headers: { [name: string]: string | string[] | undefined }): boolean {
  return headers["x-forwarded-proto"] === "https";
}
