// Talks to a running Clam in the two ways there are: as the AI, with its key, and
// as the person, on Clam's page.

import { request } from "node:http";
import type { PageState } from "../src/page/api.js";
import { makePageLink } from "../src/page/pass.js";
import { KEY, type openClam } from "./open-clam.js";

type Clam = Awaited<ReturnType<typeof openClam>>;
type Headers = Record<string, string>;

export function talkTo(clam: Clam) {
  const send = (method: string, path: string, headers: Headers = {}, body?: string) =>
    new Promise<{ status: number; headers: Record<string, any>; text: string }>((resolve, reject) => {
      const req = request({ host: "127.0.0.1", port: clam.port, method, path, headers: { host: `127.0.0.1:${clam.port}`, ...headers } }, (res) => {
        let text = "";
        res.on("data", (d) => (text += d));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, text }));
      });
      req.on("error", reject);
      req.end(body);
    });
  const mcp = async (name: string, args: unknown, key = clam.lock?.key ?? KEY, door = clam.lock?.door ?? "/mcp") => {
    const res = await send("POST", door, { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
      JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }));
    if (res.status !== 200) return { status: res.status, ok: false, text: res.text };
    const data = res.text.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5)).join("") || res.text;
    const { result } = JSON.parse(data);
    return { status: 200, ok: result.isError !== true, text: String(result.content[0].text) };
  };

  const page = { host: `clam.localhost:${clam.port}` };
  let me: { cookie: string; token: string } | undefined;
  const enter = async () => {
    if (me) return me;
    const link = new URL(makePageLink(clam.pageKey, clam.port));
    const res = await send("GET", link.pathname + link.search, page);
    const cookie = String(res.headers["set-cookie"]?.[0]).split(";")[0]!;
    const { text } = await send("GET", "/", { ...page, cookie });
    return (me = { cookie, token: /name="clam-page" content="([^"]*)"/.exec(text)![1]! });
  };
  const post = async (path: string, body: unknown, extra: Headers = {}) => {
    const { cookie, token } = await enter();
    const res = await send("POST", path, { ...page, cookie, "x-clam-page": token, origin: `http://${page.host}`, "content-type": "application/json", ...extra }, JSON.stringify(body));
    return { status: res.status, body: JSON.parse(res.text) as PageState & { error?: string } };
  };
  return {
    send, mcp, post,
    ask: (name: string, input: unknown = {}) => mcp("run_tool", { name, input }),
    find: (words: string) => mcp("find_tool", { request: words }),
    state: async () => JSON.parse((await send("GET", "/api/state", { ...page, cookie: (await enter()).cookie })).text) as PageState,
    answer: (id: string, yes: boolean, extra?: Headers) => post("/api/approvals", { id, yes }, extra),
  };
}
