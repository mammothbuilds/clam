// Serves Clam's own page and does what the person asks for on it.

import { readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { ActivityLog } from "../activity.js";
import { ApprovalError, type Approvals } from "../approvals.js";
import type { Control } from "../control.js";
import type { Outside } from "../connections/outside.js";
import type { Services } from "../connections/services.js";
import { SignInError, type SignIn } from "../connections/sign-in.js";
import { LockError, type Lock } from "../lock.js";
import type { Traps } from "../traps.js";
import type { PageState } from "./api.js";
import { cameOverHttps, sourceOf, Tries, type Hosted } from "../hosted.js";
import { COOKIE, makePageLink, PAGE_HOST, sameText, type PagePasses } from "./pass.js";

const MAX_BODY_BYTES = 64 * 1024;
const FILES: { [path: string]: { file: string; type: string } } = {
  "/": { file: "index.html", type: "text/html; charset=utf-8" },
  "/clam.css": { file: "clam.css", type: "text/css; charset=utf-8" },
  "/clam.js": { file: "clam.js", type: "text/javascript; charset=utf-8" },
};
/** Only a hosted Clam has a door for its owner. */
const ENTER = { page: "enter.html", script: "/enter.js" };
const WRONG_SECRETS = 5;
const SAFE_HEADERS = {
  "content-security-policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; " +
    "form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-origin",
  "cache-control": "no-store",
};

export interface PageDoorOptions {
  port: number;
  passes: PagePasses;
  control: Control;
  log: ActivityLog;
  signIn?: SignIn;
  /** Everything in "Add connections" that is not Google or Microsoft. */
  services?: Services;
  /** The experimental part: services from the public lists. Off until the person switches it on. */
  outside?: Outside;
  approvals?: Approvals;
  traps?: Traps;
  lock?: Lock;
  /** Only in a practice copy: where its made-up services live, so the page lets a sign-in go there. */
  practiceSignIn?: string;
  /** Makes the way back in after a sign-in. */
  pageKey?: Buffer;
  /** Set when Clam runs on a server: its page is then on the public address and opens with the owner's secret. */
  hosted?: Hosted;
}

/** What it gives back is sent instead of the page state. */
type Action = (body: unknown) => unknown;

export class PageDoor {
  readonly #opts: PageDoorOptions;
  readonly #origin: string;
  readonly #actions: Map<string, Action>;
  readonly #wrongSecrets = new Tries(WRONG_SECRETS);
  #seenAt = 0;

  constructor(opts: PageDoorOptions) {
    this.#opts = opts;
    this.#origin = opts.hosted?.origin ?? `http://${PAGE_HOST}:${opts.port}`;
    const { control, signIn, services, outside, approvals, traps, lock } = opts;
    this.#actions = new Map<string, Action>([
      ["/api/stop", () => control.stop()],
      ["/api/start", () => control.start()],
      ["/api/settings", (body) => control.saveSettings(body)],
    ]);
    if (approvals) this.#actions.set("/api/approvals", (body) => approvals.answer(body));
    if (lock) this.#actions.set("/api/lock", () => lock.renew());
    if (traps) this.#actions.set("/api/unlock", (body) => traps.unlock(body));
    if (signIn) {
      this.#actions
        .set("/api/connections/add", (body) => signIn.add(body))
        .set("/api/connections/setup", (body) => signIn.setUp(body))
        .set("/api/connections/connect", (body) => (services?.has(idOf(body)) ? services.start({ id: idOf(body) }) : signIn.start(body)))
        .set("/api/connections/disconnect", (body) => (outside?.has(idOf(body)) ? outside.remove(body) : services?.has(idOf(body)) ? services.remove(body) : signIn.disconnect(body)));
    }
    if (services) {
      this.#actions
        .set("/api/services/key", (body) => services.addKey(body))
        .set("/api/services/setup", (body) => services.setUp(body))
        .set("/api/services/address", (body) => services.addAddress(body));
    }
    if (outside) {
      this.#actions
        .set("/api/experimental", (body) => outside.turn(body))
        .set("/api/experimental/search", (body) => outside.search(body))
        .set("/api/experimental/add", (body) => outside.add(body))
        .set("/api/experimental/key", (body) => outside.setKey(body));
    }
  }

  /** Milliseconds since somebody had the page open. */
  get unseenFor(): number {
    return Date.now() - this.#seenAt;
  }

  /** The browser coming back from Google or Microsoft. False when the request is something else. */
  async welcomeBack(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const { signIn, services, pageKey, port, hosted } = this.#opts;
    const url = new URL(req.url ?? "/", this.#origin);
    const provider = signIn?.returning(req.headers.host, url.pathname);
    const zoho = !provider && services?.returning(req.headers.host, url.pathname);
    if (!signIn || !pageKey || (!provider && !zoho) || req.method !== "GET") return false;
    for (const [name, value] of Object.entries(SAFE_HEADERS)) res.setHeader(name, value);
    if (provider ? await signIn.finish(provider, url.searchParams) : await services!.finish(url.searchParams)) {
      res.writeHead(303, { location: makePageLink(pageKey, hosted?.origin ?? port) }).end();
    } else {
      res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
      res.end("Clam did not start this sign-in, or it took too long. Open Clam's page and press Connect again.");
    }
    return true;
  }

  /** True when the request was meant for the page's own address. */
  owns(req: IncomingMessage): boolean {
    const { hosted } = this.#opts;
    if (!hosted) return req.headers.host?.toLowerCase() === `${PAGE_HOST}:${this.#opts.port}`;
    // A hosted Clam has one name for everything, so the page is told apart by its paths.
    const path = (req.url ?? "/").split("?")[0]!;
    return req.headers.host?.toLowerCase() === hosted.host && (path in FILES || path === "/open" || path === "/enter" || path === ENTER.script || path.startsWith("/api/"));
  }

  /** The owner of a hosted Clam typing their secret. */
  async #enter(req: IncomingMessage, res: ServerResponse, hosted: Hosted): Promise<void> {
    const source = sourceOf(req.headers, req.socket.remoteAddress);
    if (req.method !== "POST") return answer(res, 405, { error: "That is not allowed." });
    if (req.headers.origin !== this.#origin || !/^application\/json\b/i.test(req.headers["content-type"] ?? "")) {
      return answer(res, 403, { error: "That did not come from Clam's own page." });
    }
    if (this.#wrongSecrets.blocked(source)) return answer(res, 429, { error: "Too many wrong tries. Wait 15 minutes." });
    let given: unknown;
    try {
      given = (JSON.parse(await readBody(req)) as { secret?: unknown }).secret;
    } catch {
      given = undefined;
    }
    if (typeof given !== "string" || given.length > 400 || !sameText(given, hosted.ownerSecret)) {
      this.#wrongSecrets.wrong(source);
      try {
        this.#opts.log.record({ who: "somebody", tool: "page", result: "refused", why: "wrong_owner_secret" });
      } catch {
        // The log is broken, which stops Clam by itself. The answer stays the same.
      }
      // The same answer, as slowly, whatever was wrong with it.
      await new Promise((r) => setTimeout(r, 400));
      return answer(res, 401, { error: "That is not the owner's secret." });
    }
    res.setHeader("set-cookie", `${COOKIE}=${this.#opts.passes.letIn()}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`);
    answer(res, 200, { ok: true });
  }

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    for (const [name, value] of Object.entries(SAFE_HEADERS)) res.setHeader(name, value);
    const { hosted } = this.#opts;
    const url = new URL(req.url ?? "/", this.#origin);
    const path = url.pathname;
    if (hosted) {
      if (!cameOverHttps(req.headers)) return answer(res, 400, { error: "Clam's page opens over https only." });
      res.setHeader("strict-transport-security", "max-age=31536000");
      res.setHeader("x-robots-tag", "noindex, nofollow");
      if (path === "/enter") return this.#enter(req, res, hosted);
    }

    if (req.method === "GET" && path === "/open") {
      const cookie = this.#opts.passes.enter(url.searchParams.get("pass") ?? "", this.#opts.passes.check(req.headers.cookie) !== null);
      if (cookie) res.setHeader("set-cookie", `${COOKIE}=${cookie}; HttpOnly; ${hosted ? "Secure; " : ""}SameSite=Strict; Path=/`);
      if (req.headers["sec-fetch-site"] === "cross-site") {
        // Coming from a sign-in, the browser holds the new cookie back until a page of ours asks.
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end('<!doctype html><meta http-equiv="refresh" content="0;url=/"><title>Clam</title>');
        return;
      }
      // Moving on takes the used pass out of the address bar.
      res.writeHead(303, { location: "/" }).end();
      return;
    }

    const session = this.#opts.passes.check(req.headers.cookie);
    if (hosted && req.method === "GET" && path === ENTER.script) {
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" }).end(readFileSync(new URL("./public/enter.js", import.meta.url), "utf8"));
      return;
    }
    if (hosted && !session && req.method === "GET" && path === "/") {
      // Nobody is in: the only thing on show is where the owner types their secret.
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(readFileSync(new URL(`./public/${ENTER.page}`, import.meta.url), "utf8"));
      return;
    }
    const file = FILES[path];
    if (req.method === "GET" && file) {
      // The page itself holds nothing private. Without a session it says how to get in.
      let text = readFileSync(new URL(`./public/${file.file}`, import.meta.url), "utf8");
      if (path === "/") text = text.replace("__PAGE_TOKEN__", session?.token ?? "");
      if (path === "/clam.js") text = text.replace("__PRACTICE_SIGN_IN__", this.#opts.practiceSignIn ?? "");
      res.writeHead(200, { "content-type": file.type }).end(text);
      return;
    }

    if (!path.startsWith("/api/")) return answer(res, 404, { error: "There is nothing here." });
    if (!session) return answer(res, 401, { error: "Open this page again from Clam." });
    if (req.method === "GET" && path === "/api/state") {
      this.#seenAt = Date.now();
      return answer(res, 200, this.#state());
    }

    const action = hosted && path === "/api/leave" ? () => (this.#opts.passes.leave(req.headers.cookie), { ok: true }) : this.#actions.get(path);
    if (!action) return answer(res, 404, { error: "Clam cannot do that yet." });
    if (req.method !== "POST") return answer(res, 405, { error: "That is not allowed." });
    const token = req.headers["x-clam-page"];
    if (req.headers.origin !== this.#origin || typeof token !== "string" || !sameText(token, session.token)) {
      return answer(res, 403, { error: "That did not come from Clam's own page." });
    }
    if (!/^application\/json\b/i.test(req.headers["content-type"] ?? "")) {
      return answer(res, 415, { error: "Clam could not read that." });
    }

    let body: unknown;
    try {
      body = JSON.parse(await readBody(req));
    } catch {
      return answer(res, 400, { error: "Clam could not read that." });
    }
    try {
      const result = await action(body);
      answer(res, 200, result ?? this.#state());
    } catch (error) {
      answer(res, 400, { error: error instanceof SignInError || error instanceof ApprovalError || error instanceof LockError ? error.message : "That did not work. Check the values and try again." });
    }
  }

  #state(): PageState {
    const { control, log, signIn, services, outside, approvals, traps, lock } = this.#opts;
    // Checked first, because a broken log also stops Clam.
    const logIntact = control.logIntact();
    return {
      stopped: control.stopped,
      logIntact,
      connections: signIn?.connections() ?? [],
      services: services?.cards() ?? [],
      ...(outside ? { experimental: outside.state() } : {}),
      ...(lock ? { lock: lock.state() } : {}),
      ...(this.#opts.hosted ? { hostedAt: `${this.#opts.hosted.origin}${lock?.door ?? "/mcp"}` } : {}),
      waiting: approvals?.waiting() ?? [],
      alerts: traps?.alerts() ?? [],
      activity: log.recent(),
      settings: control.settings,
    };
  }
}

const idOf = (body: unknown): unknown => (body && typeof body === "object" ? (body as { id?: unknown }).id : undefined);

function answer(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" }).end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<string> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += (part as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new Error("too_large");
    parts.push(part as Buffer);
  }
  return Buffer.concat(parts).toString("utf8");
}
