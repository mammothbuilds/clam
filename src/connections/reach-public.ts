// A request to a service a stranger runs. The name is looked up once, every
// address it gives must be on the internet, and the request then goes to exactly
// the address that was checked. A name that points somewhere else a moment later
// (at this computer, or at the home network) gets nowhere.

import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { isIP } from "node:net";
import { Readable } from "node:stream";
import { ApiError } from "./types.js";

const WAIT_MS = 20_000;

/** Loopback, the home or office network, and the other addresses that are not the internet. */
export function isPrivate(address: string): boolean {
  const a = address.toLowerCase();
  if (isIP(a) === 6) {
    if (a.startsWith("::ffff:")) {
      const rest = a.slice(7);
      if (isIP(rest) === 4) return isPrivate(rest);
      // The same thing written as two hex groups.
      const m = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(rest);
      if (!m) return true;
      const n = (parseInt(m[1]!, 16) << 16) | parseInt(m[2]!, 16);
      return isPrivate([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join("."));
    }
    // Loopback, unspecified, unique local, link local, the 6to4/NAT64/Teredo forms that carry an inner address, and multicast.
    return a === "::1" || a === "::" || /^f[cd]/.test(a) || /^fe[89ab]/.test(a) || /^ff/.test(a) || /^(?:64:ff9b:|2002:|2001:0?:)/.test(a) || /^::[0-9a-f.:]+$/.test(a);
  }
  if (isIP(a) !== 4) return true;
  const [x, y, z] = a.split(".").map(Number) as [number, number, number];
  return (
    x === 0 || x === 10 || x === 127 || (x === 100 && y >= 64 && y <= 127) || (x === 169 && y === 254) || (x === 172 && y >= 16 && y <= 31) ||
    (x === 192 && y === 168) || (x === 192 && y === 0 && (z === 0 || z === 2)) || (x === 198 && (y === 18 || y === 19)) || x >= 224
  );
}

/** The addresses a name gives, or an error when any of them is not on the internet. */
export async function publicAddresses(host: string): Promise<{ address: string; family: number }[]> {
  const name = host.replace(/^\[|\]$/g, "");
  let found: { address: string; family: number }[];
  try {
    found = isIP(name) ? [{ address: name, family: isIP(name) }] : await lookup(name, { all: true });
  } catch {
    throw new ApiError(504);
  }
  if (found.length === 0 || found.some((a) => isPrivate(a.address))) throw new ApiError(502);
  return found;
}

/** Like fetch, for https only: no redirects, and only to the address that was checked. */
export async function reachPublic(address: string, init: { method?: string; headers?: { [name: string]: string }; body?: string }): Promise<Response> {
  const url = URL.parse(address);
  if (!url || url.protocol !== "https:" || url.username || url.password) throw new ApiError(502);
  const [to] = await publicAddresses(url.hostname);
  return new Promise<Response>((resolve, reject) => {
    const req = request(
      {
        host: url.hostname.replace(/^\[|\]$/g, ""),
        servername: isIP(url.hostname.replace(/^\[|\]$/g, "")) ? undefined : url.hostname,
        port: url.port || 443,
        path: url.pathname + url.search,
        method: init.method ?? "GET",
        headers: { ...init.headers, ...(init.body === undefined ? {} : { "content-length": String(Buffer.byteLength(init.body)) }) },
        // Whatever the name says now, the request goes where the check went.
        lookup: (_name, options, done) => {
          const answer = done as (e: Error | null, a: string | { address: string; family: number }[], f?: number) => void;
          if ((options as { all?: boolean }).all) answer(null, [{ address: to!.address, family: to!.family }]);
          else answer(null, to!.address, to!.family);
        },
        agent: false,
        timeout: WAIT_MS,
      },
      (res) => {
        const headers = new Headers();
        for (const [name, value] of Object.entries(res.headers)) if (typeof value === "string") headers.set(name, value);
        const status = res.statusCode ?? 502;
        const empty = status === 204 || status === 304 || init.method === "HEAD";
        res.on("error", () => undefined);
        resolve(new Response(empty ? null : (Readable.toWeb(res) as ReadableStream<Uint8Array>), { status: status < 200 ? 502 : status, headers }));
        if (empty) res.resume();
      },
    );
    const stop = setTimeout(() => req.destroy(new Error("slow")), WAIT_MS);
    req.on("timeout", () => req.destroy(new Error("slow")));
    req.on("error", () => { clearTimeout(stop); reject(new ApiError(504)); });
    req.on("close", () => clearTimeout(stop));
    req.end(init.body);
  });
}
