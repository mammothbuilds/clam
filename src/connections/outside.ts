// Experimental: connect almost anything.
//
// Two public lists are searched: the official MCP registry (remote servers) and
// APIs.guru (services with a public API description). Clam has not tested the
// services in them. "Listed" is all it says. What keeps this inside Clam's promise:
//
//  - it is off until the person switches it on, on Clam's own page;
//  - nothing is downloaded to run and no program is started: only remote
//    services, reached over https;
//  - only reads: MCP tools that say they only read, and GET calls of an API;
//  - a service gets its own key and nothing else: no other connection's key or
//    data is ever sent to it;
//  - every answer goes back through Clam's gate like any other answer.

import { z } from "zod";
import type { Record as WriteDown } from "../activity.js";
import type { Box } from "../box/box.js";
import type { Connection } from "../page/api.js";
import counted from "./directory-count.json" with { type: "json" };
import { onlySeen } from "./outgoing.js";
import { mcpAsk, readTools, type Services } from "./services.js";
import { publicAddresses, reachPublic } from "./reach-public.js";
import { parse, reach, readLimited, SignInError } from "./sign-in.js";
import { ApiError } from "./types.js";

export interface Lists {
  /** The official MCP registry. */
  registry: string;
  /** APIs.guru: an open list of API descriptions. */
  apis: string;
}
export const LISTS: Lists = { registry: "https://registry.modelcontextprotocol.io", apis: "https://api.apis.guru" };

const MAX_LIST_BYTES = 16 * 1024 * 1024;
const MAX_SPEC_BYTES = 8 * 1024 * 1024;
const MAX_ANSWER_BYTES = 300 * 1024;
const MAX_TEXT = 20_000;
const MAX_OPS = 400;
const MAX_APIS = 20;
const MAX_FOUND = 30;
const OFF = "The experimental part of Clam is switched off. The person can switch it on on Clam's page, under \"Experimental: connect almost anything\".";

const spot = z.string().regex(/^api(?:-[1-9]\d{0,3})?$/);
const savedApi = z.strictObject({
  name: z.string(),
  base: z.string(),
  key: z.string().optional(),
  keyIn: z.strictObject({ where: z.enum(["header", "query"]), name: z.string(), prefix: z.string() }),
  ops: z.array(z.strictObject({ name: z.string(), path: z.string(), about: z.string(), params: z.array(z.strictObject({ name: z.string(), where: z.enum(["path", "query"]), required: z.boolean() })) })),
  checked: z.number(),
});
type SavedApi = z.infer<typeof savedApi>;

export interface Found {
  kind: "mcp" | "api";
  name: string;
  about: string;
  address: string;
}

export interface ExperimentalState {
  on: boolean;
  /** Numbers somebody counted, with the day and how. Listed, not tested. */
  counted: { mcp: number; apis: number; total: number; countedOn: string; complete: boolean; how: string };
  connections: Connection[];
}

export interface OutsideOptions {
  box: Box;
  record: WriteDown;
  services: Services;
  lists?: Lists;
  /** Only for tests: lets a practice service on this computer stand in for one on the internet. */
  allowLocal?: boolean;
  now?: () => number;
}

export class Outside {
  readonly #opts: OutsideOptions;
  readonly #lists: Lists;
  readonly #now: () => number;
  #apis: Found[] | undefined;

  constructor(opts: OutsideOptions) {
    this.#opts = opts;
    this.#lists = opts.lists ?? LISTS;
    this.#now = opts.now ?? Date.now;
  }

  // ─── For the page ─────────────────────────────────────────────────────────

  get on(): boolean {
    try {
      return this.#opts.box.get("out:on") === true;
    } catch {
      return false;
    }
  }

  turn(body: unknown): void {
    const { on } = z.strictObject({ on: z.boolean() }).parse(body);
    this.#opts.box.put("out:on", on);
    this.#opts.record({ who: "you", tool: on ? "experimental.on" : "experimental.off", result: "done" });
  }

  state(): ExperimentalState {
    return {
      on: this.on,
      counted: { mcp: counted.mcp, apis: counted.apis, total: counted.mcp + counted.apis, countedOn: counted.countedOn, complete: counted.complete, how: counted.how },
      connections: [...this.#opts.services.outsideServers().map((s): Connection => ({
        id: s.id,
        provider: "other",
        label: s.name,
        state: "connected",
        can: [`${s.reads.length} ${s.reads.length === 1 ? "tool that only reads" : "tools that only read"}. Listed, not tested`],
      })), ...this.#all().map(({ id, saved }): Connection => ({
        id,
        provider: "api",
        label: saved.name,
        state: "connected",
        // The person sees where the reads, and the key, go.
        can: [`${saved.ops.length} ${saved.ops.length === 1 ? "read" : "reads"} at ${URL.parse(saved.base)?.host ?? "its address"}, from its description. Listed, not tested`, saved.key ? "its key is saved" : "no key given"],
        keyGoesTo: URL.parse(saved.base)?.host ?? "",
        checkedAt: new Date(saved.checked).toISOString(),
      }))],
    };
  }

  /** Looks in both public lists. Shows remote services only. */
  async search(body: unknown): Promise<{ results: Found[]; note?: string }> {
    this.#mustBeOn();
    const { words } = z.strictObject({ words: z.string().max(100) }).parse(body);
    const asked = words.toLowerCase().replace(/[^a-z0-9 .-]+/g, " ").trim();
    if (asked.length < 2) throw new SignInError("Type at least two letters.");
    const failed: string[] = [];
    const [servers, apis] = await Promise.all([
      this.#searchRegistry(asked).catch(() => (failed.push("the MCP registry"), [] as Found[])),
      this.#searchApis(asked).catch(() => (failed.push("APIs.guru"), [] as Found[])),
    ]);
    return { results: [...servers, ...apis], ...(failed.length ? { note: `Clam could not reach ${failed.join(" or ")}.` } : {}) };
  }

  async #searchRegistry(asked: string): Promise<Found[]> {
    const got = (await this.#getJson(`${this.#lists.registry}/v0/servers?search=${encodeURIComponent(asked)}&limit=100&version=latest`, MAX_SPEC_BYTES)) as { servers?: unknown[] } | null;
    const seen = new Set<string>();
    const out: Found[] = [];
    for (const item of Array.isArray(got?.servers) ? got.servers : []) {
      const { server, _meta } = (item ?? {}) as { server?: { name?: unknown; title?: unknown; description?: unknown; remotes?: { type?: unknown; url?: unknown }[] }; _meta?: { [name: string]: { status?: unknown } } };
      if (_meta?.["io.modelcontextprotocol.registry/official"]?.status !== "active") continue;
      // A program to download and run is not listed: only a service that is already running somewhere.
      const remote = (Array.isArray(server?.remotes) ? server.remotes : []).find((r) => r?.type === "streamable-http" && typeof r.url === "string" && this.#listable(r.url) && !/[{}]/.test(r.url));
      const address = remote ? URL.parse(String(remote.url))?.href : undefined;
      if (!server || !address || seen.has(address)) continue;
      seen.add(address);
      out.push({ kind: "mcp", name: plain(typeof server.title === "string" && server.title ? server.title : String(server.name ?? ""), 60), about: plain(String(server.description ?? ""), 200), address });
      if (out.length >= MAX_FOUND) break;
    }
    return out;
  }

  async #searchApis(asked: string): Promise<Found[]> {
    if (!this.#apis) {
      const list = (await this.#getJson(`${this.#lists.apis}/v2/list.json`, MAX_LIST_BYTES)) as { [name: string]: { preferred?: string; versions?: { [v: string]: { swaggerUrl?: unknown; info?: { title?: unknown; description?: unknown } } } } } | null;
      this.#apis = Object.entries(list ?? {}).flatMap(([name, api]) => {
        const version = api?.versions?.[api.preferred ?? ""] ?? Object.values(api?.versions ?? {})[0];
        const address = typeof version?.swaggerUrl === "string" && this.#listable(version.swaggerUrl) ? URL.parse(version.swaggerUrl)?.href : undefined;
        if (!address) return [];
        const title = typeof version?.info?.title === "string" ? version.info.title : "";
        return [{ kind: "api" as const, name: plain(title ? `${title} (${name})` : name, 80), about: plain(String(version?.info?.description ?? ""), 200), address }];
      });
    }
    return this.#apis.filter((api) => api.name.toLowerCase().includes(asked)).slice(0, MAX_FOUND);
  }

  /** Adds one service from a list, or from an address the person pasted. Nothing is tested beyond reading what it offers. */
  async add(body: unknown): Promise<void> {
    this.#mustBeOn();
    const given = z.strictObject({ kind: z.enum(["mcp", "api"]), name: z.string().max(200), address: z.string().max(2000), key: z.string().max(2000).optional() }).safeParse(body);
    if (!given.success) throw new SignInError("Clam could not read that.");
    const name = plain(given.data.name, 40).replace(/[^\w .-]+/g, " ").replace(/\s+/g, " ").trim().replace(/^[^\w]+/, "") || "service";
    const url = URL.parse(given.data.address.trim());
    if (!url) throw new SignInError("That is not an address Clam can use.");
    await this.#mustBePublic(url);
    const key = given.data.key?.trim() || undefined;
    if (given.data.kind === "mcp") {
      // The same guarded door as "Add another service": Clam asks what it offers and keeps the tools that only read.
      await this.#opts.services.addAddress({ name, address: url.href, ...(key ? { key } : {}) });
      return;
    }
    // Where an API's key goes is only known once its description is read. So the key comes after, on its card.
    if (key !== undefined) throw new SignInError("Add the service first. Its card then shows where a key would go, and has the box for it.");
    if (this.#all().length >= MAX_APIS) throw new SignInError(`Clam keeps at most ${MAX_APIS} of these.`);
    const record = (result: "done" | "failed", why?: string) => this.#opts.record({ who: "you", tool: "connect.api", result, ...(why ? { why } : {}) });
    let spec: unknown;
    try {
      spec = await this.#getJson(url.href, MAX_SPEC_BYTES);
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      record("failed", "no_answer");
      throw new SignInError(status === 504 ? "Clam could not reach that address." : status === 413 ? "That description is too big for Clam." : "That address did not give an API description Clam can read. Clam reads OpenAPI in JSON.");
    }
    const api = readDescription(spec, url);
    if (typeof api === "string") {
      record("failed", "not_a_description");
      throw new SignInError(api);
    }
    await this.#mustBePublic(new URL(api.base));
    if (this.#all().some((e) => e.saved.base === api.base || e.saved.name.toLowerCase() === name.toLowerCase())) throw new SignInError("That service is already added. Nothing was changed.");
    const ids = this.#ids();
    const used = ids.map((id) => Number(id.split("-")[1] ?? 1));
    const id = used.length === 0 ? "api" : `api-${Math.max(...used) + 1}`;
    this.#opts.box.put(`out:${id}`, { name, ...api, checked: this.#now() } satisfies SavedApi);
    this.#opts.box.put("out:list", [...ids, id]);
    record("done");
  }

  /** Gives an added API its key, or takes the key away. The card showed where it goes. */
  setKey(body: unknown): void {
    this.#mustBeOn();
    const given = z.strictObject({ id: spot, key: z.string().max(2000) }).safeParse(body);
    const saved = given.success ? this.#read(given.data.id) : undefined;
    if (!given.success || !saved) throw new SignInError("Clam could not read that.");
    const key = given.data.key.trim();
    if (key !== "" && !/^[\x21-\x7e]{8,400}$/.test(key)) throw new SignInError("That does not look like a key. Copy it again, without spaces.");
    const { key: _old, ...rest } = saved;
    this.#opts.box.put(`out:${given.data.id}`, { ...rest, ...(key ? { key } : {}) } satisfies SavedApi);
    this.#opts.record({ who: "you", tool: key ? "key.api" : "key.api.removed", result: "done" });
  }

  remove(body: unknown): void {
    const { id } = z.strictObject({ id: spot }).parse(body);
    if (!this.#ids().includes(id)) return;
    this.#opts.box.remove(`out:${id}`);
    this.#opts.box.put("out:list", this.#ids().filter((other) => other !== id));
    this.#opts.record({ who: "you", tool: "disconnect.api", result: "done" });
  }

  has(id: unknown): boolean {
    return typeof id === "string" && this.#ids().includes(id);
  }

  // ─── For an AI, through Clam's tools: reading only ────────────────────────

  services(): string {
    if (!this.on) return OFF;
    const rows = [
      ...this.#opts.services.outsideServers().map((s) => `service ${s.id} | ${s.name} | ${s.reads.length} tools that only read`),
      ...this.#all().map(({ id, saved }) => `service ${id} | ${saved.name} | ${saved.ops.length} reads`),
    ];
    return rows.length ? `These were added by the person and are not tested by Clam.\n${rows.join("\n")}` : "No experimental service is connected. The person can add one on Clam's page.";
  }

  async tools(service: string, words?: string): Promise<string> {
    if (!this.on) return OFF;
    const asked = (words ?? "").toLowerCase().trim();
    const api = this.#read(service);
    if (api) {
      const rows = api.ops
        .filter((op) => !asked || `${op.name} ${op.about} ${op.path}`.toLowerCase().includes(asked))
        .slice(0, 60)
        .map((op) => `tool ${op.name} | ${op.about || op.path} | input: ${op.params.map((p) => `${p.name}${p.required ? " (needed)" : ""}`).join(", ") || "none"}`);
      return rows.length ? rows.join("\n") : "Nothing fits those words.";
    }
    const server = this.#opts.services.outsideServers().find((s) => s.id === service);
    if (!server) return "There is no service with that id. Ask for the list of services first.";
    try {
      const live = readTools(await mcpAsk(server.address, server.key, "tools/list", {}));
      // Only what said "only reads" when the person added it, and still says so now.
      const rows = live
        .filter((t) => t.reads && server.reads.includes(t.name) && (!asked || `${t.name} ${t.about}`.toLowerCase().includes(asked)))
        .slice(0, 60)
        .map((t) => `tool ${t.name} | ${plain(t.about, 200)} | input: ${t.input.map((p) => `${p.name}: ${p.type}${p.required ? " (needed)" : ""}`).join(", ") || "none"}`);
      return rows.length ? rows.join("\n") : "This service has no tool that only reads.";
    } catch {
      return "That service did not answer. Try again in a minute.";
    }
  }

  async run(service: string, tool: string, input: { [name: string]: unknown }): Promise<string> {
    if (!this.on) return OFF;
    const api = this.#read(service);
    try {
      if (api) return await this.#callApi(api, tool, input);
      const server = this.#opts.services.outsideServers().find((s) => s.id === service);
      if (!server) return "There is no service with that id. Ask for the list of services first.";
      if (!server.reads.includes(tool)) return "That tool is not one that only reads, so Clam does not run it.";
      const url = new URL(server.address);
      if (url.protocol === "https:") await this.#mustBePublic(url);
      // Marked read only when the person added it, and still marked so now.
      const now = readTools(await mcpAsk(server.address, server.key, "tools/list", {})).find((t) => t.name === tool);
      if (!now?.reads) return "That tool no longer says it only reads, so Clam does not run it.";
      const got = await mcpAsk(server.address, server.key, "tools/call", { name: tool, arguments: input });
      const parts = Array.isArray(got.content) ? got.content : [];
      const text = parts.flatMap((part: unknown) => ((part as { type?: unknown })?.type === "text" && typeof (part as { text?: unknown }).text === "string" ? [(part as { text: string }).text] : [])).join("\n");
      return (got.isError === true ? "The service said it could not do that:\n" : "") + (onlySeen(text).slice(0, MAX_TEXT) || "The service gave no text.");
    } catch (error) {
      if (error instanceof SignInError) return error.message;
      const status = error instanceof ApiError ? error.status : 0;
      if (status === 401 || status === 403) return "That service does not accept its key, or does not allow this. The person can add it again with a new key on Clam's page.";
      if (status === 404) return "The service has nothing there.";
      if (status === 429) return "The service says: too many questions. Wait a minute.";
      return `The service did not answer as expected${status ? ` (it answered ${status})` : ""}.`;
    }
  }

  async #callApi(api: SavedApi, tool: string, input: { [name: string]: unknown }): Promise<string> {
    const op = api.ops.find((o) => o.name === tool);
    if (!op) return "That service has no read with that name. Ask for its tools first.";
    const value = (name: string): string | undefined => {
      const v = input[name];
      return typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? String(v).slice(0, 500) : undefined;
    };
    let path = op.path;
    const query = new URLSearchParams();
    for (const p of op.params) {
      const v = value(p.name);
      if (v === undefined) {
        if (p.required) return `This read needs "${p.name}".`;
        continue;
      }
      if (p.where === "path") {
        // A value that is only dots would step out of the place it belongs to.
        if (/^\.{1,2}$/.test(v)) return "Clam does not read that.";
        path = path.replaceAll(`{${p.name}}`, encodeURIComponent(v));
      }
      else query.set(p.name, v);
    }
    if (/[{}]/.test(path)) return "This read needs a value Clam was not given. Ask for the service's tools to see its input.";
    if (api.key && api.keyIn.where === "query") query.set(api.keyIn.name, api.key);
    const base = new URL(api.base);
    const url = new URL(`${api.base.replace(/\/$/, "")}${path}${query.size ? `?${query}` : ""}`);
    // The description came from a stranger. The call may only go where the person saw it would.
    if (url.origin !== base.origin) return "Clam does not read that.";
    await this.#mustBePublic(url);
    const res = await this.#reach(url.href, {
      method: "GET",
      headers: { accept: "application/json, text/plain;q=0.8", ...(api.key && api.keyIn.where === "header" ? { [api.keyIn.name]: `${api.keyIn.prefix}${api.key}` } : {}) },
    });
    if (!res.ok) {
      await res.body?.cancel();
      throw new ApiError(res.status >= 300 && res.status < 400 ? 502 : res.status);
    }
    const bytes = await readLimited(res, MAX_ANSWER_BYTES);
    const body = parse(bytes);
    const text = body === undefined ? bytes.toString("utf8") : JSON.stringify(body);
    return onlySeen(text).slice(0, MAX_TEXT) || "The service gave nothing back.";
  }

  // ─── Small things ─────────────────────────────────────────────────────────

  #listable(address: string): boolean {
    return address.startsWith("https://") || (this.#opts.allowLocal === true && address.startsWith("http://127.0.0.1:"));
  }

  #mustBeOn(): void {
    if (!this.on) throw new SignInError("The experimental part is switched off.");
  }

  /** https, and a place on the internet: not this computer and not the network it sits in. */
  async #mustBePublic(url: URL): Promise<void> {
    const no = new SignInError("That is not an address Clam can use here. It has to start with https:// and be a service on the internet, with no name or password in it.");
    if (url.username || url.password) throw no;
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (this.#opts.allowLocal && /^(?:127\.0\.0\.1|localhost)$/.test(host)) return;
    if (url.protocol !== "https:") throw no;
    try {
      await publicAddresses(host);
    } catch (error) {
      throw error instanceof ApiError && error.status === 504 ? new SignInError("Clam could not find that address.") : no;
    }
  }

  /** A practice service on this computer is reached plainly, in tests only. Everything else: https, and only where the check went. */
  #reach(address: string, init: { method: string; headers: { [name: string]: string } }): Promise<Response> {
    const host = URL.parse(address)?.hostname ?? "";
    return this.#opts.allowLocal && /^(?:127\.0\.0\.1|localhost)$/.test(host) ? reach(address, init) : reachPublic(address, init);
  }

  async #getJson(address: string, most: number): Promise<unknown> {
    const res = await this.#reach(address, { method: "GET", headers: { accept: "application/json" } });
    if (!res.ok) {
      await res.body?.cancel();
      throw new ApiError(res.status >= 300 && res.status < 400 ? 502 : res.status);
    }
    const body = parse(await readLimited(res, most));
    if (body === undefined) throw new ApiError(502);
    return body;
  }

  #ids(): string[] {
    try {
      return [...new Set(z.array(spot).max(200).safeParse(this.#opts.box.get("out:list")).data ?? [])];
    } catch {
      return [];
    }
  }

  #read(id: string): SavedApi | undefined {
    if (!this.#ids().includes(id)) return undefined;
    try {
      return savedApi.safeParse(this.#opts.box.get(`out:${id}`)).data;
    } catch {
      return undefined;
    }
  }

  #all(): { id: string; saved: SavedApi }[] {
    return this.#ids().flatMap((id) => {
      const saved = this.#read(id);
      return saved ? [{ id, saved }] : [];
    });
  }
}

/** Text a stranger wrote, shown to a person or an AI: plain characters, one line, short. */
function plain(text: string, most: number): string {
  return onlySeen(text).replace(/<[^>]*>/g, " ").replace(/[^\x20-\x7e]/g, " ").replace(/\s+/g, " ").trim().slice(0, most);
}

/**
 * The read calls (GET) in an OpenAPI description, version 2 or 3. Everything
 * that could change something is left out, so Clam never holds a way to call it.
 */
export function readDescription(spec: unknown, from: URL): Pick<SavedApi, "base" | "keyIn" | "ops"> | string {
  const d = spec as {
    openapi?: unknown; swagger?: unknown; servers?: { url?: unknown; variables?: { [name: string]: { default?: unknown } } }[]; host?: unknown; basePath?: unknown;
    paths?: { [path: string]: { parameters?: unknown[]; get?: { operationId?: unknown; summary?: unknown; description?: unknown; parameters?: unknown[] } } };
    components?: { parameters?: { [name: string]: unknown }; securitySchemes?: { [name: string]: unknown } }; parameters?: { [name: string]: unknown }; securityDefinitions?: { [name: string]: unknown };
  } | null;
  if (!d || typeof d !== "object" || (typeof d.openapi !== "string" && typeof d.swagger !== "string") || !d.paths || typeof d.paths !== "object") {
    return "That is not an API description Clam can read. Clam reads OpenAPI in JSON.";
  }
  // Where the service is must be written out in full. A description that leaves it
  // open would send the reads, and the key, to wherever the description was found.
  let base: URL | null = null;
  if (typeof d.swagger === "string") {
    if (typeof d.host === "string" && /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(d.host)) base = URL.parse(`https://${d.host}${typeof d.basePath === "string" ? d.basePath : ""}`);
  } else {
    const first = d.servers?.[0];
    const filled = typeof first?.url === "string" ? first.url.replace(/\{(\w+)\}/g, (_, name: string) => String(first.variables?.[name]?.default ?? "")) : "";
    if (/^https?:\/\//i.test(filled)) base = URL.parse(filled);
  }
  void from;
  if (!base || !/^https?:$/.test(base.protocol) || base.username || base.password) return "The description does not say where the service is, so Clam cannot use it.";

  const shared = { ...(d.parameters ?? {}), ...(d.components?.parameters ?? {}) } as { [name: string]: unknown };
  const param = (raw: unknown): { name: string; where: "path" | "query"; required: boolean } | undefined => {
    let p = raw as { $ref?: unknown; name?: unknown; in?: unknown; required?: unknown } | undefined;
    if (typeof p?.$ref === "string") p = shared[p.$ref.split("/").pop() ?? ""] as typeof p;
    if (!p || typeof p.name !== "string" || !/^[\w.[\]-]{1,64}$/.test(p.name) || (p.in !== "path" && p.in !== "query")) return undefined;
    return { name: p.name, where: p.in, required: p.in === "path" || p.required === true };
  };
  const ops: SavedApi["ops"] = [];
  const used = new Set<string>();
  for (const [path, item] of Object.entries(d.paths)) {
    const get = item?.get;
    if (!get || typeof get !== "object" || !/^\/[\w\-./{}~%:@+,;=()*!$']*$/.test(path) || path.length > 300 || path.startsWith("//")) continue;
    const params = [...(Array.isArray(item.parameters) ? item.parameters : []), ...(Array.isArray(get.parameters) ? get.parameters : [])].flatMap((raw) => param(raw) ?? []).slice(0, 40);
    // A value in the address itself is always needed, also when the description forgot to list it.
    for (const [, name] of path.matchAll(/\{([\w.-]{1,64})\}/g)) if (!params.some((p) => p.name === name && p.where === "path")) params.push({ name: name!, where: "path", required: true });
    let name = (typeof get.operationId === "string" ? get.operationId : `get${path}`).replace(/[^\w]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "read";
    for (let n = 2; used.has(name); n++) name = `${name.replace(/_\d+$/, "")}_${n}`;
    used.add(name);
    ops.push({ name, path, about: plain(typeof get.summary === "string" && get.summary ? get.summary : typeof get.description === "string" ? get.description : "", 160), params });
    if (ops.length >= MAX_OPS) break;
  }
  if (ops.length === 0) return "That description holds nothing Clam could read. Clam only takes the calls that read (GET).";

  // Where the key goes, as the description says. Without a word on it: the usual place.
  let keyIn: SavedApi["keyIn"] = { where: "header", name: "authorization", prefix: "Bearer " };
  for (const raw of Object.values({ ...(d.securityDefinitions ?? {}), ...(d.components?.securitySchemes ?? {}) })) {
    const s = raw as { type?: unknown; in?: unknown; name?: unknown; scheme?: unknown } | null;
    if (s?.type === "apiKey" && typeof s.name === "string" && /^[\w-]{1,64}$/.test(s.name) && (s.in === "header" || s.in === "query")) {
      // A key is never sent in a header that steers the request itself.
      if (s.in === "header" && /^(?:host|cookie|content-length|transfer-encoding|connection)$/i.test(s.name)) continue;
      keyIn = { where: s.in, name: s.name.toLowerCase() === "authorization" ? "authorization" : s.name, prefix: "" };
      break;
    }
    if (s?.type === "http" && s.scheme === "bearer") break;
  }
  return { base: base.href.replace(/\/$/, ""), keyIn, ops };
}
