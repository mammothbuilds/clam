// Signs in to Google and Microsoft and asks them for things.
//
// The person types their password on the provider's own page. Clam gets a
// lasting key back, keeps it in the locked box, and never shows it to an AI,
// to the page or in an error.

import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import type { Record as WriteDown } from "../activity.js";
import type { Box } from "../box/box.js";
import type { Connection, Provider } from "../page/api.js";
import { googleCalendar } from "./google/calendar.js";
import { googleFiles } from "./google/files.js";
import { googleMail } from "./google/mail.js";
import { microsoftCalendar } from "./microsoft/calendar.js";
import { microsoftFiles } from "./microsoft/files.js";
import { microsoftMail } from "./microsoft/mail.js";
import { KEEP, PROVIDERS, type ProviderInfo } from "./providers.js";
import { explain, knownReason, reasonInBody, type Fix } from "./reasons.js";
import type { Account } from "./together.js";
import { ApiError, type ApiRequest } from "./types.js";

const START_MS = 10 * 60_000;
const WAIT_MS = 15_000;
const MAX_TOKEN_BYTES = 64 * 1024;
const MAX_ANSWER_BYTES = 8 * 1024 * 1024;
const NAMES: Provider[] = ["google", "microsoft"];
/** The most accounts Clam keeps, of both kinds together. */
const MAX_SLOTS = 20;

const provider = z.enum(["google", "microsoft"]);
// The file also holds web addresses. Clam does not use them: a changed file could point somewhere else.
const googleFile = z.object({
  installed: z.object({
    client_id: z.string().regex(/^[\w-]{10,200}\.apps\.googleusercontent\.com$/),
    client_secret: z.string().min(10).max(200),
  }),
});
/**
 * One spot for one account. The first of each kind is "google" or "microsoft",
 * the ones added later are "google-2", "microsoft-3" and so on.
 * A spot never holds ":" because ids of emails and files are "spot:id".
 */
const slotId = z.string().regex(/^(?:google|microsoft)(?:-[1-9]\d{0,3})?$/);
const slotList = z.array(slotId).max(MAX_SLOTS);
const setupShape = z.discriminatedUnion("provider", [
  z.strictObject({ provider: z.literal("google"), file: z.string().max(20_480), id: slotId.optional() }),
  z.strictObject({ provider: z.literal("microsoft"), clientId: z.guid(), id: slotId.optional() }),
]);
const appShape = z.strictObject({ clientId: z.string().min(1), secret: z.string().optional() });
const accountShape = z.strictObject({
  key: z.string().min(1),
  label: z.string(),
  again: z.boolean(),
  /** When the provider last answered for this account. */
  checked: z.number().optional(),
});
const tokenShape = z.object({
  access_token: z.string().min(1).max(20_000).regex(/^[\x21-\x7e]+$/),
  token_type: z.string().regex(/^bearer$/i),
  expires_in: z.coerce.number().positive(),
  refresh_token: z.string().min(1).max(20_000).optional(),
  scope: z.string().optional(),
});
type App = z.infer<typeof appShape>;
type SavedAccount = z.infer<typeof accountShape>;
type Tokens = z.infer<typeof tokenShape>;

/** Its message is one of ours and safe to show. So are the things to press. */
export class SignInError extends Error {
  readonly fixes: Fix[];
  constructor(message: string, fixes: Fix[] = []) {
    super(message);
    this.fixes = fixes;
  }
}

export interface SignInOptions {
  box: Box;
  port: number;
  record: WriteDown;
  /** For tests, which use a practice server. */
  providers?: { [P in Provider]: ProviderInfo };
  now?: () => number;
  /** Ask for permission to change things too. Left out, Clam asks to read only and refuses the rest itself. */
  mayChange?: boolean;
  /** On a hosted Clam: its https address. The browser then comes back there after a sign-in. */
  publicOrigin?: string;
}

export class SignIn {
  readonly #opts: SignInOptions;
  readonly #info: { [P in Provider]: ProviderInfo };
  readonly #now: () => number;
  /** Sign-ins on their way, by the fingerprint of their state. At most one per provider. */
  readonly #started = new Map<string, { slot: string; proof: string; until: number }>();
  readonly #access = new Map<string, { token: string; until: number }>();
  /** What the provider said Clam may do, the last time it gave a key. */
  readonly #granted = new Map<string, string[]>();
  readonly #renewing = new Map<string, Promise<string>>();
  readonly #problems = new Map<string, { text: string; fixes: Fix[] }>();
  /** Goes up at each connect and disconnect, so an old answer cannot bring an account back. */
  readonly #turn = new Map<string, number>();
  readonly #checked = new Map<string, number>();

  constructor(opts: SignInOptions) {
    this.#opts = opts;
    this.#info = opts.providers ?? PROVIDERS;
    this.#now = opts.now ?? Date.now;
  }

  // ─── For the page ─────────────────────────────────────────────────────────

  connections(): Connection[] {
    return this.#slots().map((id) => {
      const kind = kindOf(id);
      const account = this.#account(id);
      const problem = this.#problems.get(id);
      const checked = this.#checked.get(id) ?? account?.checked;
      return {
        id,
        provider: kind,
        label: account?.label || this.#info[kind].name,
        state: account ? (account.again ? "sign_in_again" : "connected") : this.#app(id) ? "ready_to_connect" : "not_set_up",
        can: account && !account.again ? ["read email", "read the calendar", "read files", ...(!this.#opts.mayChange ? [] : ["write drafts", kind === "google" ? "send email and change the calendar after your yes" : "send email, move it to the trash and change the calendar after your yes"])] : [],
        ...(problem ? { problem: problem.text, ...(problem.fixes.length ? { fixes: problem.fixes } : {}) } : {}),
        ...(account && checked ? { checkedAt: new Date(checked).toISOString() } : {}),
      };
    });
  }

  /** A new, empty spot for one more account. The accounts already there are not touched. */
  add(body: unknown): void {
    const kind = z.strictObject({ provider }).parse(body).provider;
    const all = this.#slots();
    if (all.length >= MAX_SLOTS) throw new SignInError(`Clam keeps at most ${MAX_SLOTS} accounts.`);
    const numbers = all.filter((id) => kindOf(id) === kind).map((id) => Number(id.split("-")[1] ?? 1));
    const id = `${kind}-${Math.max(...numbers) + 1}`;
    // Microsoft's setup works for every account. Google's can be for one person only, so it is asked for again.
    const app = kind === "microsoft" ? all.filter((other) => kindOf(other) === kind).map((other) => this.#app(other)).find(Boolean) : undefined;
    if (app) this.#opts.box.put(`app:${id}`, app);
    this.#opts.box.put("slots", [...this.#extra(), id]);
  }

  setUp(body: unknown): void {
    const given = setupShape.parse(body);
    const id = given.id ?? given.provider;
    if (kindOf(id) !== given.provider || !this.#slots().includes(id)) throw new SignInError("Clam does not know that account.");
    if (this.#account(id)) throw new SignInError("Disconnect the account first.");
    let app: App;
    if (given.provider === "google") {
      let file;
      try {
        file = googleFile.parse(JSON.parse(given.file));
      } catch {
        throw new SignInError("That is not the file from Google for a desktop app.");
      }
      app = { clientId: file.installed.client_id, secret: file.installed.client_secret };
    } else app = { clientId: given.clientId };
    this.#opts.box.put(`app:${id}`, app);
    this.#problems.delete(id);
  }

  /** The provider's sign-in page, for the browser to go to. */
  start(body: unknown): { url: string } {
    const given = z.strictObject({ provider, id: slotId.optional() }).parse(body);
    const id = given.id ?? given.provider;
    const kind = kindOf(id);
    const app = kind === given.provider && this.#slots().includes(id) ? this.#app(id) : undefined;
    if (!app) throw new SignInError("Set this up first.");
    const state = randomBytes(32).toString("base64url");
    const proof = randomBytes(48).toString("base64url");
    for (const [key, s] of this.#started) if (s.slot === id) this.#started.delete(key);
    this.#started.set(sha(state), { slot: id, proof, until: this.#now() + START_MS });
    this.#problems.delete(id);

    const info = this.#info[kind];
    const url = new URL(info.signIn);
    url.search = new URLSearchParams({
      ...info.extra,
      client_id: app.clientId,
      redirect_uri: this.#back(kind),
      response_type: "code",
      scope: this.#scopes(kind).join(" "),
      state,
      code_challenge: sha(proof),
      code_challenge_method: "S256",
    }).toString();
    return { url: url.href };
  }

  /** Takes one account away. The other accounts are not touched. */
  async disconnect(body: unknown): Promise<void> {
    const { id } = z.strictObject({ id: slotId }).parse(body);
    const kind = kindOf(id);
    const account = this.#account(id);
    const app = this.#app(id);
    this.#turn.set(id, this.#turnOf(id) + 1);
    this.#access.delete(id);
    this.#renewing.delete(id);
    this.#problems.delete(id);
    this.#granted.delete(id);
    this.#checked.delete(id);
    if (!account) {
      this.#opts.box.remove(`app:${id}`);
      // An added spot with nothing in it goes away. The first of each kind stays, to set up again.
      const extra = this.#extra();
      if (extra.includes(id)) this.#opts.box.put("slots", extra.filter((other) => other !== id));
      return;
    }
    // Gone here first. Telling the provider can fail; forgetting the key must not.
    this.#opts.box.remove(`account:${id}`);
    this.#opts.record({ who: "you", tool: `disconnect.${kind}`, result: "done" });
    // Two spots can share one setup. Then the provider must keep it for the other one.
    if (app && !(await this.#revoke(kind, account.key))) {
      const { name } = this.#info[kind];
      this.#problems.set(id, { text: `Clam forgot its key. To be thorough, also remove Clam in your ${name} account's settings.`, fixes: [] });
    }
  }

  // ─── The browser coming back ──────────────────────────────────────────────

  /** Which provider an address belongs to, or null when it is not a return address. */
  returning(host: string | undefined, path: string): Provider | null {
    const here = this.#opts.publicOrigin ? new URL(this.#opts.publicOrigin).host : undefined;
    return NAMES.find((id) => path === `/connect/${id}/done` && host?.toLowerCase() === (here ?? `${this.#info[id].backHost}:${this.#opts.port}`)) ?? null;
  }

  /** True when this browser really started a sign-in here, also when that sign-in then failed. */
  async finish(kind: Provider, answer: URLSearchParams): Promise<boolean> {
    const state = sha(answer.get("state") ?? "");
    const started = this.#started.get(state);
    if (!started || kindOf(started.slot) !== kind) return false;
    this.#started.delete(state);
    if (started.until < this.#now()) return false;
    const id = started.slot;
    if (!this.#slots().includes(id)) return false;

    const { name } = this.#info[kind];
    try {
      await this.#connect(id, answer, started.proof);
      this.#problems.delete(id);
      this.#opts.record({ who: "you", tool: `connect.${kind}`, result: "done" });
    } catch (error) {
      // The real reason, in Clam's own words. Never the service's own text.
      const text =
        error instanceof SignInError
          ? error.message
          : explain(name, error instanceof KeyEnded ? "invalid_grant" : error instanceof ApiError ? error.reason : error instanceof Error ? error.message : undefined, error instanceof ApiError ? error.status : undefined, this.#back(kind));
      this.#problems.set(id, { text, fixes: error instanceof SignInError ? error.fixes : [] });
      this.#opts.record({ who: "you", tool: `connect.${kind}`, result: "failed" });
    }
    return true;
  }

  async #connect(id: string, answer: URLSearchParams, proof: string): Promise<void> {
    const kind = kindOf(id);
    const info = this.#info[kind];
    const app = this.#app(id);
    const code = answer.get("code");
    if (answer.has("error")) throw new ApiError(400, knownReason(answer.get("error"), answer.get("error_description")));
    if (!app || !code) throw new Error("no_code");

    const turn = this.#turnOf(id) + 1;
    this.#turn.set(id, turn);
    const tokens = await this.#askForTokens(kind, app, {
      grant_type: "authorization_code",
      code,
      code_verifier: proof,
      redirect_uri: this.#back(kind),
    });
    const key = tokens.refresh_token;
    if (!key) throw new Error("no_lasting_key");
    const last = (s: string) => s.slice(s.lastIndexOf("/") + 1).toLowerCase();
    const given = (tokens.scope ?? "").split(/\s+/).map(last);
    if (!this.#scopes(kind).every((s) => s === KEEP || given.includes(last(s)))) {
      await this.#revoke(kind, key);
      throw new SignInError(`${info.name} did not give Clam everything it needs. Connect again and leave every box ticked.`);
    }
    const until = this.#now() + tokens.expires_in * 1000;
    // A part that is switched off in the person's own project is named, with the page that switches it on.
    const off = await this.#switchedOff(kind, app, tokens.access_token);
    if (off.length > 0) {
      const names = off.map((check) => check.name);
      const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
      throw new SignInError(
        `${list} ${names.length > 1 ? "are" : "is"} still switched off in your ${info.name} project. Press Enable on ${names.length > 1 ? "each page" : "this page"}, wait a minute, then press Connect again.`,
        off.map((check) => ({ text: `Switch on ${check.name}`, link: check.link })),
      );
    }
    const me = (await this.#fetchApi(kind, tokens.access_token, "GET", info.me.path)) as { [field: string]: unknown };
    const found = info.me.fields.map((f) => me?.[f]).find((v) => typeof v === "string" && v !== "");
    const label = String(found ?? info.name).slice(0, 200);
    // Disconnected, or started again, while this was on its way.
    if (this.#turnOf(id) !== turn) {
      await this.#revoke(kind, key);
      throw new Error("overtaken");
    }
    // One account, one spot. A sign-in never takes the place of another account.
    const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
    const before = this.#account(id);
    if (before && before.label !== info.name && !same(before.label, label)) {
      // The key is not taken back: with a shared setup that could also end the other spot's key.
      throw new SignInError(`This spot belongs to ${before.label}. Nothing was changed. To connect ${label} too, press "Add another account".`);
    }
    const twin = this.#slots().find((other) => other !== id && kindOf(other) === kind && same(this.#account(other)?.label ?? "", label));
    if (twin) throw new SignInError(`${label} is already connected. Nothing was changed.`);
    this.#save(id, { key, label, again: false, checked: this.#now() });
    this.#checked.set(id, this.#now());
    this.#access.set(id, { token: tokens.access_token, until });
    if (tokens.scope) this.#granted.set(id, tokens.scope.split(/\s+/).filter(Boolean));
  }

  // ─── Asking for things ────────────────────────────────────────────────────

  /**
   * The accounts that work right now. They only read, unless `change` is true.
   * Only the part that waits for a person's yes may ask for that.
   */
  accounts(change = false): Account[] {
    const all = this.#slots().flatMap((id) => {
      const saved = this.#account(id);
      return saved ? [{ id, kind: kindOf(id), saved }] : [];
    });
    return all.map(({ id, kind, saved }): Account => {
      const api = this.#api(id, change);
      const parts =
        kind === "google"
          ? { mail: googleMail(api), calendar: googleCalendar(api), files: googleFiles(api) }
          : { mail: microsoftMail(api), calendar: microsoftCalendar(api), files: microsoftFiles(api) };
      // The same address can be an account at both. Then the name says which one.
      const twice = all.some((other) => other.id !== id && other.saved.label.toLowerCase() === saved.label.toLowerCase());
      const label = twice ? `${saved.label} (${this.#info[kind].name})` : saved.label;
      return { id, label, ...parts, ...(kind === "google" ? { noTrash: true } : {}), ...(this.#opts.mayChange ? {} : { readOnly: true }) };
    });
  }

  #api(id: string, change: boolean): ApiRequest {
    const kind = kindOf(id);
    return async (method, path, options) => {
      if (method !== "GET") {
        const asked = `${method} ${new URL(path, "https://x").pathname}`;
        if (!change || !this.#opts.mayChange || !this.#info[kind].changes.some((re) => re.test(asked))) throw new ApiError(403);
      }
      const token = await this.#token(id);
      let answer;
      try {
        answer = await this.#fetchApi(kind, token, method, path, options);
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401) throw error;
        // The short key ended early. Only one new try.
        if (this.#access.get(id)?.token === token) this.#access.delete(id);
        answer = await this.#fetchApi(kind, await this.#token(id), method, path, options);
      }
      this.#seen(id);
      return answer;
    };
  }

  /** Remembers when the provider last answered. Written to the box at most once a minute. */
  #seen(id: string): void {
    const now = this.#now();
    this.#checked.set(id, now);
    const account = this.#account(id);
    if (account && now - (account.checked ?? 0) > 60_000) this.#save(id, { ...account, checked: now });
  }

  async #token(id: string): Promise<string> {
    const have = this.#access.get(id);
    if (have && have.until - 60_000 > this.#now()) return have.token;
    // Microsoft gives a new lasting key each time, so two at once could lose one.
    let renewing = this.#renewing.get(id);
    if (!renewing) {
      renewing = this.#renew(id).finally(() => {
        if (this.#renewing.get(id) === renewing) this.#renewing.delete(id);
      });
      this.#renewing.set(id, renewing);
    }
    return renewing;
  }

  /** The permissions the provider itself named. Empty until Clam has asked it for something. */
  granted(id: string): string[] {
    return this.#granted.get(id) ?? [];
  }

  async #renew(id: string): Promise<string> {
    const kind = kindOf(id);
    const turn = this.#turnOf(id);
    const app = this.#app(id);
    const account = this.#account(id);
    if (!app || !account || account.again) throw new ApiError(401);
    try {
      const tokens = await this.#askForTokens(kind, app, { grant_type: "refresh_token", refresh_token: account.key });
      if (this.#turnOf(id) !== turn) throw new ApiError(401);
      if (tokens.refresh_token && tokens.refresh_token !== account.key) this.#save(id, { ...account, key: tokens.refresh_token });
      this.#access.set(id, { token: tokens.access_token, until: this.#now() + tokens.expires_in * 1000 });
      if (tokens.scope) this.#granted.set(id, tokens.scope.split(/\s+/).filter(Boolean));
      return tokens.access_token;
    } catch (error) {
      if (error instanceof KeyEnded && this.#turnOf(id) === turn) {
        this.#save(id, { ...(this.#account(id) ?? account), again: true });
        throw new ApiError(401);
      }
      throw error;
    }
  }

  async #askForTokens(id: Provider, app: App, fields: { [name: string]: string }): Promise<Tokens> {
    const res = await this.#post(this.#info[id].token, {
      ...fields,
      client_id: app.clientId,
      ...(app.secret ? { client_secret: app.secret } : {}),
    });
    const body = parse(await readLimited(res, MAX_TOKEN_BYTES));
    if (!res.ok) {
      if ((body as { error?: unknown } | null)?.error === "invalid_grant") throw new KeyEnded();
      throw new ApiError(res.status, reasonInBody(body));
    }
    const tokens = tokenShape.safeParse(body);
    // The reason would hold parts of the answer, and the answer holds keys.
    if (!tokens.success) throw new ApiError(502);
    return tokens.data;
  }

  async #revoke(id: Provider, key: string): Promise<boolean> {
    const { revoke } = this.#info[id];
    if (!revoke) return false;
    try {
      const res = await this.#post(revoke, { token: key });
      await res.body?.cancel();
      return res.ok;
    } catch {
      return false;
    }
  }

  /** The key goes in the body, never in the address. A redirect is refused, so it cannot be passed on. */
  #post(address: string, fields: { [name: string]: string }): Promise<Response> {
    return reach(address, { method: "POST", body: new URLSearchParams(fields), headers: { accept: "application/json" } });
  }

  async #fetchApi(id: Provider, token: string, method: string, path: string, options: Parameters<ApiRequest>[2] = {}): Promise<unknown> {
    const { api, downloads } = this.#info[id];
    const start = Object.keys(api).find((s) => path.startsWith(s));
    if (!start) throw new ApiError(400);
    const url = new URL(path, api[start]);
    // "/v1.0/../x" would leave the part Clam is allowed to use.
    if (url.origin !== new URL(api[start]!).origin || !url.pathname.startsWith(start)) throw new ApiError(400);

    let res = await reach(url.href, {
      method,
      headers: {
        ...options.headers,
        authorization: `Bearer ${token}`,
        ...(options.json === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(options.json === undefined ? {} : { body: JSON.stringify(options.json) }),
    });
    if (res.status >= 300 && res.status < 400) {
      // A file lives somewhere else. Go there once, without the key.
      await res.body?.cancel();
      const to = URL.parse(res.headers.get("location") ?? "");
      const file = options.as === "text" || options.as === "bytes";
      if (method !== "GET" || !file || !to || !downloads?.test(to.host) || (to.protocol !== "https:" && !/^127\.0\.0\.1:/.test(to.host))) {
        throw new ApiError(502);
      }
      res = await reach(to.href, { method: "GET" });
    }
    if (!res.ok) {
      if (res.status >= 300 && res.status < 400) {
        await res.body?.cancel();
        throw new ApiError(502);
      }
      // Only a known word is taken from the refusal. The rest of it is dropped here.
      let why: string | undefined;
      try {
        why = reasonInBody(parse(await readLimited(res, MAX_TOKEN_BYTES)));
      } catch {
        await res.body?.cancel().catch(() => {});
      }
      throw new ApiError(res.status, why);
    }
    const bytes = await readLimited(res, MAX_ANSWER_BYTES);
    if (options.as === "bytes") return bytes;
    if (options.as === "text") return new TextDecoder().decode(bytes);
    if (bytes.length === 0) return null;
    const body = parse(bytes);
    if (body === undefined) throw new ApiError(502);
    return body;
  }

  /** The parts of the service that are not switched on for this app. Asks each for one small thing. */
  async #switchedOff(kind: Provider, app: App, token: string): Promise<{ name: string; link: string }[]> {
    const checks = this.#info[kind].checks ?? [];
    const project = /^(\d{6,20})-/.exec(app.clientId)?.[1];
    const answers = await Promise.all(
      checks.map(async (check) => {
        try {
          await this.#fetchApi(kind, token, "GET", check.path);
          return null;
        } catch (error) {
          if (!(error instanceof ApiError) || error.reason !== "service_off") return null;
          return { name: check.name, link: project ? `${check.enable}?project=${project}` : check.enable };
        }
      }),
    );
    return answers.filter((answer) => answer !== null);
  }

  #scopes(id: Provider): string[] {
    return this.#opts.mayChange ? this.#info[id].changeScopes : this.#info[id].scopes;
  }

  // ─── The locked box ───────────────────────────────────────────────────────

  #back(id: Provider): string {
    if (this.#opts.publicOrigin) return `${this.#opts.publicOrigin}/connect/${id}/done`;
    return `http://${this.#info[id].backHost}:${this.#opts.port}/connect/${id}/done`;
  }

  /** Every spot: the first of each kind, then the added ones, Google before Microsoft. */
  #slots(): string[] {
    const extra = this.#extra();
    return NAMES.flatMap((kind) => [kind, ...extra.filter((id) => kindOf(id) === kind)]);
  }

  /** The added spots. The first of each kind is always there and is not in this list. */
  #extra(): string[] {
    const list = this.#read("slots", slotList) ?? [];
    return [...new Set(list)].filter((id) => id.includes("-"));
  }

  #turnOf(id: string): number {
    return this.#turn.get(id) ?? 0;
  }

  #app(id: string): App | undefined {
    return this.#read(`app:${id}`, appShape);
  }

  #account(id: string): SavedAccount | undefined {
    return this.#read(`account:${id}`, accountShape);
  }

  #save(id: string, account: SavedAccount): void {
    this.#opts.box.put(`account:${id}`, account);
  }

  /** Missing, damaged or changed from outside all count as not there. */
  #read<T>(name: string, shape: z.ZodType<T>): T | undefined {
    try {
      return shape.safeParse(this.#opts.box.get(name)).data;
    } catch {
      return undefined;
    }
  }
}

/** The provider ended the lasting key: the person has to sign in again. */
class KeyEnded extends Error {}

const kindOf = (slot: string): Provider => (slot.startsWith("google") ? "google" : "microsoft");

export const sha = (s: string) => createHash("sha256").update(s).digest("base64url");

export function parse(bytes: Buffer): unknown {
  try {
    return JSON.parse(bytes.toString("utf8"));
  } catch {
    return undefined;
  }
}

/** Never follows a redirect. An error from the network can hold the address, so it is replaced. */
export async function reach(address: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(address, { ...init, redirect: "manual", signal: AbortSignal.timeout(WAIT_MS) });
  } catch {
    throw new ApiError(504);
  }
}

export async function readLimited(res: Response, most: number): Promise<Buffer> {
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    for await (const part of res.body ?? []) {
      size += part.length;
      if (size > most) throw new ApiError(413);
      parts.push(part);
    }
  } catch (error) {
    throw error instanceof ApiError ? error : new ApiError(504);
  }
  return Buffer.concat(parts);
}
