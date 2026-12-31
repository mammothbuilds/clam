// The services Clam can connect, for the "Add connections" part of its page.
//
// There is no app of Clam's own at any service. Each person who installs Clam
// makes their own app or key at the service, and Clam shows the steps for it.
// A key or secret typed here goes straight into the locked box on this computer.
// It never goes to an AI, the page, the log or an error.

import { reachPublic } from "./reach-public.js";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { Record as WriteDown } from "../activity.js";
import type { Box } from "../box/box.js";
import type { Connection, ServiceCard, ServiceStep } from "../page/api.js";
import { explain, knownReason, reasonInBody } from "./reasons.js";
import { parse, reach, readLimited, sha, SignInError, type SignIn } from "./sign-in.js";
import { ApiError } from "./types.js";

const START_MS = 10 * 60_000;
const MAX_ANSWER_BYTES = 1024 * 1024;
const MAX_EACH = 20;
const MAX_TOOLS = 200;
const MCP_NOW = "2026-07-28";
/** For services that still say hello first. */
const MCP_BEFORE = "2025-11-25";

/** Where the services live. Tests point these at a practice server on this computer. */
export interface Places {
  airtable: string;
  notion: string;
  /** Zoho keeps each region apart. The sign-in starts at the first one. */
  zoho: { [region: string]: { accounts: string; api: string } };
}

export const PLACES: Places = {
  airtable: "https://api.airtable.com",
  notion: "https://api.notion.com",
  zoho: {
    us: { accounts: "https://accounts.zoho.com", api: "https://www.zohoapis.com" },
    eu: { accounts: "https://accounts.zoho.eu", api: "https://www.zohoapis.eu" },
    in: { accounts: "https://accounts.zoho.in", api: "https://www.zohoapis.in" },
    au: { accounts: "https://accounts.zoho.com.au", api: "https://www.zohoapis.com.au" },
    jp: { accounts: "https://accounts.zoho.jp", api: "https://www.zohoapis.jp" },
    ca: { accounts: "https://accounts.zohocloud.ca", api: "https://www.zohoapis.ca" },
    sa: { accounts: "https://accounts.zoho.sa", api: "https://www.zohoapis.sa" },
    uk: { accounts: "https://accounts.zoho.uk", api: "https://www.zohoapis.uk" },
  },
};

const ZOHO_SCOPES = "ZohoCRM.modules.READ,ZohoCRM.users.READ";
const ZOHO_CRM = "/crm/v8";

const spot = z.string().regex(/^[a-z]{2,20}(?:-[1-9]\d{0,3})?$/);
const spotList = z.array(spot).max(200);
/** Printable, no spaces. Long enough that an ordinary word is never taken for a key. */
const keyText = z.string().regex(/^[\x21-\x7e]{20,400}$/);
const savedKey = z.strictObject({ service: z.enum(["airtable", "notion"]), key: z.string().min(1), label: z.string(), checked: z.number() });
const savedZoho = z.strictObject({
  service: z.literal("zoho"),
  app: z.strictObject({ clientId: z.string().min(1), secret: z.string().min(1) }),
  account: z.strictObject({ key: z.string().min(1), label: z.string(), region: z.string(), again: z.boolean() }).optional(),
  checked: z.number().optional(),
});
const savedOther = z.strictObject({
  service: z.literal("other"),
  name: z.string(),
  address: z.string(),
  key: z.string().optional(),
  tools: z.array(z.strictObject({ name: z.string(), reads: z.boolean() })),
  checked: z.number(),
});
const saved = z.discriminatedUnion("service", [savedKey, savedZoho, savedOther]);
type Saved = z.infer<typeof saved>;
type SavedZoho = z.infer<typeof savedZoho>;

const zohoTokens = z.object({
  access_token: z.string().min(1).max(20_000).regex(/^[\x21-\x7e]+$/),
  refresh_token: z.string().min(1).max(20_000).optional(),
  expires_in: z.coerce.number().positive(),
});

export interface ServicesOptions {
  box: Box;
  port: number;
  record: WriteDown;
  signIn: SignIn;
  places?: Places;
  now?: () => number;
  /** On a hosted Clam: its https address. */
  publicOrigin?: string;
}

/** A service that is listed but that Clam cannot connect yet. Never shown as working. */
const COMING: { id: string; name: string; note?: string }[] = [
  {
    id: "instagram",
    name: "Instagram",
    note: "Meta only lets an app read professional accounts (Business or Creator), not personal ones. You would make your own Meta app; without Meta's review it works for accounts that have a role on that app.",
  },
  { id: "facebook", name: "Facebook Pages" },
  { id: "hubspot", name: "HubSpot" },
  { id: "slack", name: "Slack" },
  { id: "dropbox", name: "Dropbox" },
  { id: "quickbooks", name: "QuickBooks" },
  { id: "shopify", name: "Shopify" },
  { id: "stripe", name: "Stripe" },
  { id: "github", name: "GitHub" },
  { id: "linkedin", name: "LinkedIn" },
  { id: "salesforce", name: "Salesforce" },
  { id: "mailchimp", name: "Mailchimp" },
  { id: "calendly", name: "Calendly" },
  { id: "whatsapp", name: "WhatsApp" },
  { id: "zoom", name: "Zoom" },
];

/** The names a person may use when asking in the chat, and the service each one means. */
const ALSO_CALLED: { [word: string]: string } = {
  gmail: "google", "google calendar": "google", "google drive": "google", drive: "google",
  outlook: "microsoft", "office 365": "microsoft", "microsoft 365": "microsoft", onedrive: "microsoft", hotmail: "microsoft",
  "zoho crm": "zoho", insta: "instagram", ig: "instagram", "facebook": "facebook", meta: "facebook",
  mcp: "other", "another service": "other", custom: "other",
};

export class Services {
  readonly #opts: ServicesOptions;
  readonly #places: Places;
  readonly #now: () => number;
  readonly #started = new Map<string, { id: string; until: number }>();
  readonly #access = new Map<string, { token: string; until: number }>();
  readonly #problems = new Map<string, string>();

  constructor(opts: ServicesOptions) {
    this.#opts = opts;
    this.#places = opts.places ?? PLACES;
    this.#now = opts.now ?? Date.now;
  }

  // ─── For the page ─────────────────────────────────────────────────────────

  /** Every service, the working ones first. A service is only "works" when Clam can really connect it. */
  cards(): ServiceCard[] {
    const signedIn = this.#opts.signIn.connections();
    const mine = this.#all();
    const of = (service: string) => mine.filter((entry) => entry.saved.service === service).map((entry) => this.#connection(entry.id, entry.saved));
    const port = this.#opts.port;
    return [
      {
        id: "google",
        name: "Google",
        also: "Gmail, Google Calendar, Google Drive",
        status: "works",
        way: "sign_in",
        needs: "file",
        sees: "Reads email, the calendar and files. Changes nothing.",
        steps: GOOGLE_STEPS,
        connections: signedIn.filter((c) => c.provider === "google"),
      },
      {
        id: "microsoft",
        name: "Outlook",
        also: "Microsoft 365, Outlook.com, OneDrive",
        status: "works",
        way: "sign_in",
        needs: "number",
        sees: "Reads email, the calendar and files. Changes nothing.",
        steps: microsoftSteps(this.#opts.publicOrigin ?? `http://localhost:${port}`),
        connections: signedIn.filter((c) => c.provider === "microsoft"),
      },
      {
        id: "zoho",
        name: "Zoho CRM",
        also: "Zoho",
        status: "works",
        way: "sign_in",
        needs: "number_and_secret",
        sees: "Reads leads, contacts, accounts and deals. Changes nothing.",
        note: "For now Clam connects Zoho and checks that it answers. An AI cannot read it through Clam yet.",
        steps: zohoSteps(this.#opts.publicOrigin ?? `http://localhost:${port}`),
        connections: of("zoho"),
      },
      {
        id: "airtable",
        name: "Airtable",
        status: "works",
        way: "key",
        sees: "Reads the bases you choose for the key. Clam itself only ever reads.",
        note: "Airtable does not tell Clam what a key is allowed to do. Give the key only the two read permissions in the steps, so it cannot change anything even outside Clam.",
        keyHint: "Airtable calls it a personal access token. It starts with \"pat\".",
        steps: AIRTABLE_STEPS,
        connections: of("airtable"),
      },
      {
        id: "notion",
        name: "Notion",
        status: "works",
        way: "key",
        sees: "Reads the pages you share with Clam's key. Clam itself only ever reads.",
        note: "Notion does not tell Clam what a key is allowed to do. Give it \"Read content\" only, as in the steps, so it cannot change anything even outside Clam.",
        keyHint: "Notion calls it an internal integration secret. It starts with \"ntn_\" or \"secret_\".",
        steps: NOTION_STEPS,
        connections: of("notion"),
      },
      {
        id: "other",
        name: "Add another service",
        also: "MCP connector address",
        status: "works",
        way: "address",
        sees: "Clam lists what the service offers and holds back everything that could change something. An AI can use the tools that only read once you switch on the experimental part, further down this page. Until then it cannot.",
        note: "Only add an address you trust. That service sees what is asked of it, and it says itself which of its tools only read: Clam cannot check that. Clam applies its own limits and hides private details in its answers.",
        steps: [
          { text: "Find the service's MCP connector address. It starts with https://." },
          { text: "If the service wants a key, make one that can only read." },
          { text: "Give it a name, paste the address and the key below, and press Add." },
        ],
        connections: of("other"),
      },
      ...COMING.map(
        (c): ServiceCard => ({ id: c.id, name: c.name, status: "coming", way: "sign_in", sees: "", ...(c.note ? { note: c.note } : {}), steps: [], connections: [] }),
      ),
    ];
  }

  /** The service a person meant, from words typed in a chat. Null when Clam does not list it. */
  find(words: string): { id: string; name: string; works: boolean } | null {
    const asked = words.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
    if (!asked) return null;
    const cards = this.cards();
    const card =
      cards.find((c) => c.id === asked || c.name.toLowerCase() === asked) ??
      cards.find((c) => c.id === ALSO_CALLED[asked]) ??
      cards.find((c) => asked.split(" ").some((w) => w === c.id || w === c.name.toLowerCase() || ALSO_CALLED[w] === c.id));
    return card ? { id: card.id, name: card.name, works: card.status === "works" } : null;
  }

  #connection(id: string, entry: Saved): Connection {
    const problem = this.#problems.get(id);
    const base = { id, provider: entry.service, ...(problem ? { problem } : {}) };
    if (entry.service !== "zoho" && entry.service !== "other") {
      return { ...base, label: entry.label, state: "connected", can: [entry.service === "airtable" ? "read the bases the key was made for" : "read the pages shared with the key"], checkedAt: new Date(entry.checked).toISOString() };
    }
    if (entry.service === "other") {
      const reads = entry.tools.filter((t) => t.reads).length;
      const held = entry.tools.length - reads;
      return {
        ...base,
        label: entry.name,
        state: "connected",
        can: [`${reads} ${reads === 1 ? "tool that only reads" : "tools that only read"}`, ...(held > 0 ? [`${held} held back, because ${held === 1 ? "it" : "they"} could change something`] : [])],
        checkedAt: new Date(entry.checked).toISOString(),
      };
    }
    const account = entry.account;
    return {
      ...base,
      label: account?.label || "Zoho CRM",
      state: account ? (account.again ? "sign_in_again" : "connected") : "ready_to_connect",
      can: account && !account.again ? ["read leads, contacts, accounts and deals"] : [],
      ...(account && entry.checked ? { checkedAt: new Date(entry.checked).toISOString() } : {}),
    };
  }

  // ─── A key, pasted on the page ────────────────────────────────────────────

  /** Tries the key once with a read that changes nothing. Saved only when the service accepts it. */
  async addKey(body: unknown): Promise<void> {
    const given = z.strictObject({ service: z.enum(["airtable", "notion"]), key: z.string().max(2000) }).safeParse(body);
    if (!given.success) throw new SignInError("Clam cannot take a key for that service yet.");
    const key = given.data.key.trim();
    if (given.data.service === "notion") return this.#addNotion(key);
    if (!keyText.safeParse(key).success) throw new SignInError("That does not look like a key from Airtable. Copy the whole token and paste it again.");
    this.#room("airtable");
    const record = (result: "done" | "failed", why?: string) => this.#opts.record({ who: "you", tool: "connect.airtable", result, ...(why ? { why } : {}) });

    let me: { id?: unknown; email?: unknown; scopes?: unknown };
    try {
      me = (await this.#get(`${this.#places.airtable}/v0/meta/whoami`, { authorization: `Bearer ${key}` })) as typeof me;
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      record("failed", status === 401 || status === 403 ? "key_refused" : "no_answer");
      if (status === 401 || status === 403) throw new SignInError("Airtable does not accept this key. Make a new token and paste it again.");
      throw new SignInError(status === 504 ? "Clam could not reach Airtable. Check the internet connection and try again." : `Airtable did not answer as expected${status ? ` (it answered ${status})` : ""}. Try again in a minute.`);
    }
    // Airtable only names a key's permissions for some kinds of key. When it does, a key that can change things is refused.
    const scopes = Array.isArray(me?.scopes) ? me.scopes.filter((s): s is string => typeof s === "string") : null;
    if (scopes?.some((s) => !/^[\w.]+:read$/.test(s))) {
      record("failed", "key_can_change");
      throw new SignInError('This key can also change things. Make a token with only "data.records:read" and "schema.bases:read", and paste that one.');
    }
    // A second small read: the list of bases. It fails when the key lacks the permission Clam needs.
    try {
      await this.#get(`${this.#places.airtable}/v0/meta/bases`, { authorization: `Bearer ${key}` });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      record("failed", status === 403 ? "key_too_small" : "no_answer");
      if (status === 403) throw new SignInError('This key is missing "schema.bases:read". Add it to the token at Airtable, then paste the key again.');
      throw new SignInError(status === 504 ? "Clam could not reach Airtable. Check the internet connection and try again." : `Airtable did not answer as expected${status ? ` (it answered ${status})` : ""}. Try again in a minute.`);
    }
    const label = clean(typeof me?.email === "string" && me.email ? me.email : typeof me?.id === "string" ? `Airtable ${me.id}` : "Airtable");
    if (this.#all().some((e) => e.saved.service === "airtable" && e.saved.label.toLowerCase() === label.toLowerCase())) {
      throw new SignInError(`${label} is already connected. Nothing was changed.`);
    }
    this.#put(this.#newId("airtable"), { service: "airtable", key, label, checked: this.#now() });
    record("done");
  }

  /** Notion: one read of who the key belongs to. Saved only when Notion accepts it. */
  async #addNotion(key: string): Promise<void> {
    if (!keyText.safeParse(key).success) throw new SignInError("That does not look like a key from Notion. Copy the whole secret and paste it again.");
    this.#room("notion");
    const record = (result: "done" | "failed", why?: string) => this.#opts.record({ who: "you", tool: "connect.notion", result, ...(why ? { why } : {}) });
    let me: { name?: unknown; bot?: { workspace_name?: unknown } };
    try {
      me = (await this.#get(`${this.#places.notion}/v1/users/me`, notionHeaders(key))) as typeof me;
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      record("failed", status === 401 || status === 403 ? "key_refused" : "no_answer");
      if (status === 401 || status === 403) throw new SignInError("Notion does not accept this key. Copy the secret again from the integration's page and paste it.");
      throw new SignInError(status === 504 ? "Clam could not reach Notion. Check the internet connection and try again." : `Notion did not answer as expected${status ? ` (it answered ${status})` : ""}. Try again in a minute.`);
    }
    const place = typeof me?.bot?.workspace_name === "string" && me.bot.workspace_name ? me.bot.workspace_name : typeof me?.name === "string" && me.name ? me.name : "workspace";
    const label = clean(`Notion, ${place}`);
    if (this.#all().some((e) => e.saved.service === "notion" && (e.saved.key === key || e.saved.label.toLowerCase() === label.toLowerCase()))) {
      throw new SignInError(`${label} is already connected. Nothing was changed.`);
    }
    this.#put(this.#newId("notion"), { service: "notion", key, label, checked: this.#now() });
    record("done");
  }

  // ─── For an AI, through Clam's tools: reading only ────────────────────────

  /** The key services that are connected, without their keys. */
  readable(service: "airtable" | "notion"): { id: string; label: string }[] {
    return this.#all().flatMap((e) => (e.saved.service === service ? [{ id: e.id, label: e.saved.label }] : []));
  }

  /**
   * One read from a connected key service. The caller gives a path Clam built
   * itself; nothing but the fixed reads below ever leaves. A sentence comes back
   * when it cannot be done.
   */
  async read(service: "airtable" | "notion", account: string | undefined, path: string, search?: { query: string; size: number }): Promise<unknown> {
    const all = this.#all().filter((e) => e.saved.service === service);
    const name = service === "airtable" ? "Airtable" : "Notion";
    const entry = account === undefined && all.length === 1 ? all[0] : all.find((e) => e.id === account);
    if (!entry || (entry.saved.service !== "airtable" && entry.saved.service !== "notion")) {
      return all.length === 0 ? `No ${name} account is connected. The person can add one on Clam's page, under Add connections.` : `Say which account: ${all.map((e) => e.id).join(" or ")}.`;
    }
    const key = entry.saved.key;
    try {
      if (service === "airtable") {
        if (!/^\/v0\/(?:meta\/bases(?:\/app[A-Za-z0-9]{6,30}\/tables)?|app[A-Za-z0-9]{6,30}\/[^/?#]{1,300}\?[\w=&%.-]{0,200})$/.test(path)) return "Clam does not read that.";
        return await this.#get(`${this.#places.airtable}${path}`, { authorization: `Bearer ${key}` });
      }
      if (search) {
        // The one read at Notion that is asked with POST. It changes nothing there.
        const res = await reach(`${this.#places.notion}/v1/search`, {
          method: "POST",
          headers: { accept: "application/json", "content-type": "application/json", ...notionHeaders(key) },
          body: JSON.stringify({ query: search.query, page_size: search.size }),
        });
        if (!res.ok) {
          await res.body?.cancel();
          throw new ApiError(res.status);
        }
        return parse(await readLimited(res, MAX_ANSWER_BYTES)) ?? null;
      }
      if (!/^\/v1\/blocks\/[0-9a-f-]{32,36}\/children\?page_size=\d{1,3}$/.test(path)) return "Clam does not read that.";
      return await this.#get(`${this.#places.notion}${path}`, notionHeaders(key));
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      if (status === 401) return `${name} does not accept Clam's key any more. The person pastes a new one on Clam's page, under Add connections.`;
      if (status === 403) return `The key is not allowed to read that at ${name}.`;
      if (status === 404) return `There is nothing with that id, or it is not shared with Clam's key at ${name}.`;
      if (status === 429) return `${name} says: too many questions. Wait a minute.`;
      return `${name} did not answer. Try again in a minute.`;
    }
  }

  // ─── Another service, by its MCP address ──────────────────────────────────

  async addAddress(body: unknown): Promise<void> {
    const given = z.strictObject({ name: z.string().max(200), address: z.string().max(2000), key: z.string().max(2000).optional() }).safeParse(body);
    if (!given.success) throw new SignInError("Clam could not read that.");
    const name = given.data.name.trim();
    if (!/^[\w][\w .-]{0,39}$/.test(name)) throw new SignInError("Give it a short name: letters, numbers and spaces.");
    const url = URL.parse(given.data.address.trim());
    const local = url && /^(?:127\.0\.0\.1|localhost|\[::1\])$/.test(url.hostname);
    if (!url || url.username || url.password || url.hash || !(url.protocol === "https:" || (url.protocol === "http:" && local))) {
      throw new SignInError("That is not an address Clam can use. It has to start with https:// and hold no name or password.");
    }
    if (local && Number(url.port || 80) === this.#opts.port) throw new SignInError("That is Clam's own address.");
    const key = given.data.key?.trim() || undefined;
    if (key !== undefined && !/^[\x21-\x7e]{8,400}$/.test(key)) throw new SignInError("That does not look like a key. Copy it again, without spaces.");
    this.#room("other");
    if (this.#all().some((e) => e.saved.service === "other" && (e.saved.address === url.href || e.saved.name.toLowerCase() === name.toLowerCase()))) {
      throw new SignInError("That service is already added. Nothing was changed.");
    }
    const record = (result: "done" | "failed", why?: string) => this.#opts.record({ who: "you", tool: "connect.other", result, ...(why ? { why } : {}) });
    let tools: { name: string; reads: boolean }[];
    try {
      tools = await this.#askForTools(url.href, key);
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      record("failed", status === 401 || status === 403 ? "key_refused" : "no_answer");
      if (status === 401 || status === 403) throw new SignInError(key ? "That service does not accept this key." : "That service wants a key. Paste its key in the box and press Add again.");
      if (status === 504) throw new SignInError("Clam could not reach that address. Check it and try again.");
      throw new SignInError(`That address did not answer like an MCP connector${status ? ` (it answered ${status})` : ""}.`);
    }
    this.#put(this.#newId("other"), { service: "other", name, address: url.href, ...(key ? { key } : {}), tools, checked: this.#now() });
    record("done");
  }

  /** Says hello the way MCP asks, then asks for the list of tools. Calls none of them. */
  async #askForTools(address: string, key: string | undefined): Promise<{ name: string; reads: boolean }[]> {
    return readTools(await mcpAsk(address, key, "tools/list", {})).map(({ name, reads }) => ({ name, reads }));
  }

  /** The services added by their MCP address, for the part of Clam that reads them. Keys stay inside Clam. */
  outsideServers(): { id: string; name: string; address: string; key?: string; reads: string[] }[] {
    return this.#all().flatMap((e) =>
      e.saved.service === "other" ? [{ id: e.id, name: e.saved.name, address: e.saved.address, ...(e.saved.key ? { key: e.saved.key } : {}), reads: e.saved.tools.filter((t) => t.reads).map((t) => t.name) }] : [],
    );
  }

  // ─── Zoho: a sign-in with the person's own Zoho app ───────────────────────

  setUp(body: unknown): void {
    const given = z.strictObject({ service: z.literal("zoho"), clientId: z.string().max(400), secret: z.string().max(400) }).safeParse(body);
    if (!given.success) throw new SignInError("Clam could not read that.");
    const clientId = given.data.clientId.trim();
    const secret = given.data.secret.trim();
    if (!/^[\w.-]{10,200}$/.test(clientId) || !/^[\x21-\x7e]{10,200}$/.test(secret)) {
      throw new SignInError("Those do not look like the Client ID and Client Secret from Zoho. Copy both again.");
    }
    this.#room("zoho");
    this.#put(this.#newId("zoho"), { service: "zoho", app: { clientId, secret } });
  }

  /** Zoho's sign-in page, for the browser to go to. */
  start(body: unknown): { url: string } {
    const { id } = z.strictObject({ id: spot }).parse(body);
    const entry = this.#zoho(id);
    if (!entry) throw new SignInError("Set this up first.");
    const state = randomBytes(32).toString("base64url");
    for (const [key, s] of this.#started) if (s.id === id) this.#started.delete(key);
    this.#started.set(sha(state), { id, until: this.#now() + START_MS });
    this.#problems.delete(id);
    const url = new URL("/oauth/v2/auth", this.#places.zoho.us!.accounts);
    url.search = new URLSearchParams({
      scope: ZOHO_SCOPES,
      client_id: entry.app.clientId,
      response_type: "code",
      access_type: "offline",
      prompt: "consent",
      redirect_uri: this.#back(),
      state,
    }).toString();
    return { url: url.href };
  }

  /** True when the address is the one Zoho sends the browser back to. */
  returning(host: string | undefined, path: string): boolean {
    return path === "/connect/zoho/done" && host?.toLowerCase() === (this.#opts.publicOrigin ? new URL(this.#opts.publicOrigin).host : `localhost:${this.#opts.port}`);
  }

  /** True when this browser really started a sign-in here, also when that sign-in then failed. */
  async finish(answer: URLSearchParams): Promise<boolean> {
    const state = sha(answer.get("state") ?? "");
    const started = this.#started.get(state);
    if (!started) return false;
    this.#started.delete(state);
    if (started.until < this.#now()) return false;
    const id = started.id;
    const entry = this.#zoho(id);
    if (!entry) return false;
    try {
      if (answer.has("error")) throw new ApiError(400, knownReason(answer.get("error")));
      const code = answer.get("code");
      // Zoho names the region. It is only ever used to pick one of Clam's own addresses.
      const region = Object.hasOwn(this.#places.zoho, answer.get("location") ?? "") ? answer.get("location")! : "us";
      if (!code) throw new ApiError(400);
      const tokens = await this.#zohoTokens(region, entry, { grant_type: "authorization_code", code, redirect_uri: this.#back() });
      if (!tokens.refresh_token) throw new ApiError(400, "no_lasting_key");
      const me = (await this.#get(`${this.#places.zoho[region]!.api}${ZOHO_CRM}/users?type=CurrentUser`, { authorization: `Zoho-oauthtoken ${tokens.access_token}` })) as { users?: { email?: unknown }[] };
      const email = me?.users?.[0]?.email;
      const label = clean(typeof email === "string" && email ? email : "Zoho CRM");
      if (this.#all().some((e) => e.id !== id && e.saved.service === "zoho" && e.saved.account?.label.toLowerCase() === label.toLowerCase())) {
        throw new SignInError(`${label} is already connected. Nothing was changed.`);
      }
      if (entry.account && entry.account.label.toLowerCase() !== label.toLowerCase()) {
        throw new SignInError(`This spot belongs to ${entry.account.label}. Nothing was changed. To connect ${label} too, add another Zoho account.`);
      }
      this.#put(id, { ...entry, account: { key: tokens.refresh_token, label, region, again: false }, checked: this.#now() });
      this.#access.set(id, { token: tokens.access_token, until: this.#now() + tokens.expires_in * 1000 });
      this.#opts.record({ who: "you", tool: "connect.zoho", result: "done" });
    } catch (error) {
      const text = error instanceof SignInError ? error.message : explain("Zoho", error instanceof ApiError ? error.reason : undefined, error instanceof ApiError ? error.status : undefined, this.#back());
      this.#problems.set(id, text);
      this.#opts.record({ who: "you", tool: "connect.zoho", result: "failed" });
    }
    return true;
  }

  async #zohoTokens(region: string, entry: SavedZoho, fields: { [name: string]: string }) {
    const res = await reach(`${this.#places.zoho[region]!.accounts}/oauth/v2/token`, {
      method: "POST",
      headers: { accept: "application/json" },
      body: new URLSearchParams({ ...fields, client_id: entry.app.clientId, client_secret: entry.app.secret }),
    });
    const body = parse(await readLimited(res, 64 * 1024));
    // Zoho answers 200 also when it says no, with the reason in "error".
    const reason = reasonInBody(body);
    if (!res.ok || (body as { error?: unknown } | undefined)?.error !== undefined) throw new ApiError(res.ok ? 400 : res.status, reason);
    const tokens = zohoTokens.safeParse(body);
    if (!tokens.success) throw new ApiError(502);
    return tokens.data;
  }

  async #zohoToken(id: string, entry: SavedZoho): Promise<string> {
    const have = this.#access.get(id);
    if (have && have.until - 60_000 > this.#now()) return have.token;
    const account = entry.account;
    if (!account || account.again) throw new ApiError(401);
    try {
      const tokens = await this.#zohoTokens(account.region, entry, { grant_type: "refresh_token", refresh_token: account.key });
      this.#access.set(id, { token: tokens.access_token, until: this.#now() + tokens.expires_in * 1000 });
      return tokens.access_token;
    } catch (error) {
      if (error instanceof ApiError && (error.reason === "invalid_code" || error.reason === "invalid_grant" || error.reason === "invalid_client")) {
        this.#put(id, { ...entry, account: { ...account, again: true } });
        throw new ApiError(401);
      }
      throw error;
    }
  }

  // ─── Looking, and taking away ─────────────────────────────────────────────

  /**
   * Asks each connected service for one small thing and counts what came back.
   * Only numbers leave here, never what the service holds.
   */
  async check(): Promise<{ id: string; service: string; label: string; count: number | null; of: string }[]> {
    const out = [];
    for (const { id, saved: entry } of this.#all()) {
      let count: number | null = null;
      let label = "";
      let of = "";
      try {
        if (entry.service === "airtable") {
          label = entry.label;
          of = "bases";
          const bases = (await this.#get(`${this.#places.airtable}/v0/meta/bases`, { authorization: `Bearer ${entry.key}` })) as { bases?: unknown[] };
          count = Array.isArray(bases?.bases) ? bases.bases.length : null;
        } else if (entry.service === "notion") {
          label = entry.label;
          of = "answers to who am I";
          await this.#get(`${this.#places.notion}/v1/users/me`, notionHeaders(entry.key));
          count = 1;
        } else if (entry.service === "zoho" && entry.account) {
          label = entry.account.label;
          of = "leads, at most 10";
          const token = await this.#zohoToken(id, entry);
          const leads = (await this.#get(`${this.#places.zoho[entry.account.region]!.api}${ZOHO_CRM}/Leads?fields=id&per_page=10`, { authorization: `Zoho-oauthtoken ${token}` })) as { data?: unknown[] } | null;
          count = Array.isArray(leads?.data) ? leads.data.length : 0;
        } else if (entry.service === "other") {
          label = entry.name;
          of = "tools that only read";
          count = (await this.#askForTools(entry.address, entry.key)).filter((t) => t.reads).length;
        } else continue;
        this.#put(id, { ...entry, checked: this.#now() } as Saved);
      } catch {
        count = null;
      }
      out.push({ id, service: entry.service, label, count, of });
    }
    return out;
  }

  /** Takes one connection away. The key leaves the box first. */
  async remove(body: unknown): Promise<void> {
    const { id } = z.strictObject({ id: spot }).parse(body);
    const entry = this.#read(id);
    if (!entry) return;
    this.#opts.box.remove(`svc:${id}`);
    this.#opts.box.put("svc:list", this.#ids().filter((other) => other !== id));
    this.#access.delete(id);
    this.#problems.delete(id);
    for (const [key, s] of this.#started) if (s.id === id) this.#started.delete(key);
    if (entry.service !== "zoho" || entry.account) this.#opts.record({ who: "you", tool: `disconnect.${entry.service}`, result: "done" });
    if (entry.service === "zoho" && entry.account) {
      // Telling Zoho can fail. Forgetting the key here must not.
      try {
        const res = await reach(`${this.#places.zoho[entry.account.region]!.accounts}/oauth/v2/token/revoke`, { method: "POST", body: new URLSearchParams({ token: entry.account.key }) });
        await res.body?.cancel();
      } catch {
        /* the key is gone from Clam either way */
      }
    }
  }

  /** True when Clam holds this spot, so the page knows whom to ask. */
  has(id: unknown): boolean {
    return typeof id === "string" && this.#ids().includes(id);
  }

  // ─── Small things ─────────────────────────────────────────────────────────

  async #get(address: string, headers: { [name: string]: string }): Promise<unknown> {
    const res = await reach(address, { method: "GET", headers: { accept: "application/json", ...headers } });
    if (!res.ok) {
      await res.body?.cancel();
      throw new ApiError(res.status >= 300 && res.status < 400 ? 502 : res.status);
    }
    const bytes = await readLimited(res, MAX_ANSWER_BYTES);
    if (bytes.length === 0) return null;
    const body = parse(bytes);
    if (body === undefined) throw new ApiError(502);
    return body;
  }

  #back(): string {
    return `${this.#opts.publicOrigin ?? `http://localhost:${this.#opts.port}`}/connect/zoho/done`;
  }

  #room(service: string): void {
    if (this.#all().filter((e) => e.saved.service === service).length >= MAX_EACH) throw new SignInError(`Clam keeps at most ${MAX_EACH} of these.`);
  }

  #newId(service: string): string {
    const used = this.#ids().filter((id) => id === service || id.startsWith(`${service}-`)).map((id) => Number(id.split("-")[1] ?? 1));
    return used.length === 0 ? service : `${service}-${Math.max(...used) + 1}`;
  }

  #ids(): string[] {
    try {
      return [...new Set(spotList.safeParse(this.#opts.box.get("svc:list")).data ?? [])];
    } catch {
      return [];
    }
  }

  #all(): { id: string; saved: Saved }[] {
    return this.#ids().flatMap((id) => {
      const entry = this.#read(id);
      return entry ? [{ id, saved: entry }] : [];
    });
  }

  /** Missing, damaged or changed from outside all count as not there. */
  #read(id: string): Saved | undefined {
    try {
      return saved.safeParse(this.#opts.box.get(`svc:${id}`)).data;
    } catch {
      return undefined;
    }
  }

  #zoho(id: string): SavedZoho | undefined {
    const entry = this.#read(id);
    return entry?.service === "zoho" ? entry : undefined;
  }

  #put(id: string, entry: Saved): void {
    this.#opts.box.put(`svc:${id}`, entry);
    const ids = this.#ids();
    if (!ids.includes(id)) this.#opts.box.put("svc:list", [...ids, id]);
  }
}

/**
 * One question to an MCP service: the list of its tools, or one tool call.
 * Tries the newer way first, then the older one that says hello first.
 */
export async function mcpAsk(address: string, key: string | undefined, method: "tools/list" | "tools/call", params: { [name: string]: unknown }): Promise<{ [name: string]: unknown }> {
  const headers: { [name: string]: string } = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    ...(key ? { authorization: `Bearer ${key}` } : {}),
  };
  const ask = async (id: number | null, what: string, body: unknown, extra: { [name: string]: string }) => {
    // A service on the internet is reached only at the address that was checked. Plain http is a practice service on this computer.
    const go = address.startsWith("https:") ? reachPublic : reach;
    const res = await go(address, { method: "POST", headers: { ...headers, ...extra }, body: JSON.stringify({ jsonrpc: "2.0", ...(id === null ? {} : { id }), method: what, params: body }) });
    if (!res.ok) {
      await res.body?.cancel();
      throw new ApiError(res.status >= 300 && res.status < 400 ? 502 : res.status);
    }
    const session = res.headers.get("mcp-session-id");
    if (id === null) {
      await res.body?.cancel();
      return { session, result: undefined };
    }
    const text = (await readLimited(res, MAX_ANSWER_BYTES)).toString("utf8");
    // The answer is plain JSON, or a stream of "data:" lines that hold JSON.
    const parts = /^\s*\{/.test(text) ? [text] : text.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5));
    for (const part of parts) {
      const message = parse(Buffer.from(part)) as { id?: unknown; result?: unknown } | undefined;
      if (message && message.id === id && message.result && typeof message.result === "object") return { session, result: message.result as { [name: string]: unknown } };
    }
    throw new ApiError(502);
  };
  // The newer way asks straight away and says who is asking with every request.
  const meta = {
    "io.modelcontextprotocol/protocolVersion": MCP_NOW,
    "io.modelcontextprotocol/clientInfo": { name: "clam", version: "0.1.0" },
    "io.modelcontextprotocol/clientCapabilities": {},
  };
  try {
    const named: { [name: string]: string } = typeof params.name === "string" && /^[\w.-]{1,64}$/.test(params.name) ? { "mcp-name": params.name } : {};
    return (await ask(1, method, { ...params, _meta: meta }, { "mcp-protocol-version": MCP_NOW, "mcp-method": method, ...named })).result!;
  } catch (error) {
    if (error instanceof ApiError && [401, 403, 504].includes(error.status)) throw error;
    // The older way: say hello, hear which version the service speaks, then ask.
    const hello = await ask(1, "initialize", { protocolVersion: MCP_BEFORE, capabilities: {}, clientInfo: { name: "clam", version: "0.1.0" } }, {});
    const version = typeof hello.result?.protocolVersion === "string" && /^\d{4}-\d{2}-\d{2}$/.test(hello.result.protocolVersion) ? hello.result.protocolVersion : MCP_BEFORE;
    const more: { [name: string]: string } = { "mcp-protocol-version": version, ...(hello.session && /^[\x21-\x7e]{1,200}$/.test(hello.session) ? { "mcp-session-id": hello.session } : {}) };
    await ask(null, "notifications/initialized", {}, more);
    return (await ask(2, method, params, more)).result!;
  }
}

/** The tools in a tools/list answer. A tool that does not say "only reads" about itself counts as one that may change things. */
export function readTools(result: { [name: string]: unknown }): { name: string; reads: boolean; about: string; input: { name: string; type: string; required: boolean }[] }[] {
  const list = Array.isArray(result.tools) ? result.tools.slice(0, MAX_TOOLS) : [];
  return list.flatMap((tool: unknown) => {
    const t = tool as { name?: unknown; description?: unknown; inputSchema?: { properties?: unknown; required?: unknown }; annotations?: { readOnlyHint?: unknown; destructiveHint?: unknown } } | null;
    if (!t || typeof t.name !== "string" || !/^[\w.-]{1,64}$/.test(t.name)) return [];
    const wanted = Array.isArray(t.inputSchema?.required) ? t.inputSchema.required : [];
    const props = t.inputSchema?.properties && typeof t.inputSchema.properties === "object" ? Object.entries(t.inputSchema.properties as { [name: string]: { type?: unknown } }) : [];
    return [{
      name: t.name,
      reads: t.annotations?.readOnlyHint === true && t.annotations?.destructiveHint !== true,
      about: typeof t.description === "string" ? t.description : "",
      input: props.slice(0, 40).flatMap(([name, value]) => (/^[\w.-]{1,64}$/.test(name) ? [{ name, type: typeof value?.type === "string" ? value.type : "any", required: wanted.includes(name) }] : [])),
    }];
  });
}

const notionHeaders = (key: string) => ({ authorization: `Bearer ${key}`, "notion-version": "2022-06-28" });

/** A name from a service is shown on the page. Kept short and to plain characters. */
function clean(text: string): string {
  return text.replace(/[^\x20-\x7e]/g, "").slice(0, 200).trim() || "account";
}

// ─── The steps, as shown on the page and in the README ──────────────────────

const GOOGLE_STEPS: ServiceStep[] = [
  { text: "Make a Google Cloud project for Clam. Any name works.", link: "https://console.cloud.google.com/projectcreate" },
  {
    text: "Set up the sign-in screen: press Get started, name the app Clam, pick Internal if this is a Google Workspace account (pick External for a gmail.com account and add yourself as a test user), then press Create.",
    link: "https://console.cloud.google.com/auth/overview",
  },
  { text: "Switch on Gmail: press Enable.", link: "https://console.cloud.google.com/apis/library/gmail.googleapis.com" },
  { text: "Switch on Google Calendar: press Enable.", link: "https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" },
  { text: "Switch on Google Drive: press Enable.", link: "https://console.cloud.google.com/apis/library/drive.googleapis.com" },
  { text: "Make the app's file: choose Desktop app, name it Clam, press Create, then press Download JSON.", link: "https://console.cloud.google.com/auth/clients/create" },
  { text: "Give that file to Clam below. Clam keeps it in its locked box. Then delete the file from your Downloads folder." },
  { text: "Press Connect and sign in on Google's own page." },
];

function microsoftSteps(here: string): ServiceStep[] {
  return [
    { text: "Open Microsoft's app registrations and press New registration. Name it Clam.", link: "https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade" },
    { text: 'Under "Supported account types" pick "Accounts in any organizational directory and personal Microsoft accounts".' },
    { text: 'Under "Redirect URI" pick "Public client/native" and paste this address, then press Register.', copy: `${here}/connect/microsoft/done` },
    { text: 'Copy the "Application (client) ID" from the next page and paste it below.' },
    { text: "Press Connect and sign in on Microsoft's own page." },
  ];
}

function zohoSteps(here: string): ServiceStep[] {
  return [
    { text: "Open Zoho's API console, press Add Client and choose Server-based Applications.", link: "https://api-console.zoho.com/" },
    { text: `Name it Clam. For Homepage URL type ${here}. For Authorized Redirect URIs paste this address. Then press Create.`, copy: `${here}/connect/zoho/done` },
    { text: 'If your Zoho account is not on zoho.com (for example zoho.eu or zoho.in), open the app\'s Settings tab and switch on "Use the same OAuth credentials for all data centers".' },
    { text: "Copy the Client ID and the Client Secret and paste both below." },
    { text: "Press Connect and sign in on Zoho's own page." },
  ];
}

const NOTION_STEPS: ServiceStep[] = [
  { text: "Open Notion's integrations page and press New integration. Name it Clam, pick your workspace, and choose Internal.", link: "https://www.notion.so/profile/integrations" },
  { text: 'Under Capabilities leave only "Read content" switched on. Switch off Update content and Insert content. Press Save.' },
  { text: "Give it the pages Clam may read: on the integration's Access tab pick them, or open a page, press the three dots, then Connections, and add Clam." },
  { text: 'Copy the "Internal Integration Secret" and paste it in the box below. It is hidden while you type and goes straight into Clam\'s locked box.' },
];

const AIRTABLE_STEPS: ServiceStep[] = [
  { text: "Open Airtable's token page and press Create new token. Name it Clam.", link: "https://airtable.com/create/tokens" },
  { text: 'Add only these two scopes: "data.records:read" and "schema.bases:read".' },
  { text: "Under Access, add the bases Clam may read. Press Create token and copy it." },
  { text: "Paste the token in the box below. It is hidden while you type and goes straight into Clam's locked box." },
];
