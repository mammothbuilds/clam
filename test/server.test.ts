import { request as httpRequest, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createServer as createNetServer } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { ActivityLog, type Activity } from "../src/activity.js";
import { Box } from "../src/box/box.js";
import { Control } from "../src/control.js";
import { Gate } from "../src/gate.js";
import type { ScanFn } from "../src/mask/session.js";
import { createClamServer } from "../src/server.js";
import { PRETEND_EMAILS, pretendMailbox } from "../src/tools/pretend-mailbox.js";
import { defineTool, ToolRegistry } from "../src/tools/registry.js";

const KEY = "test-key-".repeat(5);
const SECRETS = ["987-65-4320", "987654320", "04/12/1988", "555-0142", "4111 1111", "nine eight seven", "four three two oh"];

const broken = [
  defineTool({ name: "test.crash", summary: "Crashes", input: z.strictObject({}), run: async () => { throw new Error("SSN 987-65-4320"); } }),
  defineTool({ name: "test.bytes", summary: "Not text", input: z.strictObject({}), run: async () => Buffer.from("987-65-4320") as unknown as string }),
  defineTool({ name: "test.huge", summary: "Too big to scan", input: z.strictObject({}), run: async () => "987-65-4320 ".repeat(100_000) }),
];

async function freePort(): Promise<number> {
  const s = createNetServer();
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  const { port } = s.address() as AddressInfo;
  await new Promise((r) => s.close(r));
  return port;
}

async function open(scan?: ScanFn) {
  const log: Omit<Activity, "at">[] = [];
  const tools = new ToolRegistry([...pretendMailbox, ...broken]);
  const box = new Box(":memory:", Buffer.alloc(32, 7));
  const control = new Control(box, new ActivityLog(box));
  control.saveSettings({ ...control.settings, perMinute: 120 });
  const gate = new Gate({ tools, control, record: (e) => log.push(e), scan });
  const port = await freePort();
  const server = createClamServer({ key: () => KEY, port, gate });
  await new Promise<void>((r) => server.listen(port, "127.0.0.1", r));
  return { server, port, log };
}

/** Raw request, so headers such as Host can be set to anything. */
function send(port: number, body: unknown, headers: Record<string, string> = {}, path = "/mcp") {
  return new Promise<{ status: number; text: string }>((resolve, reject) => {
    const req = httpRequest(
      {
        host: "127.0.0.1", port, path, method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          authorization: `Bearer ${KEY}`,
          ...headers,
        },
      },
      (res) => {
        let text = "";
        res.on("data", (d) => (text += d));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, text }));
      },
    );
    req.on("error", reject);
    req.end(typeof body === "string" ? body : JSON.stringify(body));
  });
}

const rpc = (method: string, params: unknown = {}) => ({ jsonrpc: "2.0", id: 1, method, params });
function parse(text: string): any {
  const data = text.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5)).join("");
  return JSON.parse(data || text);
}
async function call(port: number, name: string, input: unknown = {}) {
  const res = await send(port, rpc("tools/call", { name: "run_tool", arguments: { name, input } }));
  return { raw: res.text, result: parse(res.text).result as { isError?: boolean; content: { text: string }[] } };
}

let clam: Awaited<ReturnType<typeof open>>;
const servers: Server[] = [];
beforeAll(async () => { clam = await open(); servers.push(clam.server); });
afterAll(() => servers.forEach((s) => { s.closeAllConnections(); s.close(); }));

describe("what the AI sees", () => {
  it("shows exactly two tools", async () => {
    const res = parse((await send(clam.port, rpc("tools/list"))).text);
    expect(res.result.tools.map((t: { name: string }) => t.name).sort()).toEqual(["find_tool", "run_tool"]);
  });

  it("finds the right tool", async () => {
    const res = parse((await send(clam.port, rpc("tools/call", { name: "find_tool", arguments: { request: "read an email" } }))).text);
    expect(res.result.content[0].text).toContain("mail.read");
  });

  it("gives stand-ins in place of the private details", async () => {
    const { result } = await call(clam.port, "mail.read", { id: "m1" });
    const text = result.content[0]!.text;
    expect(result.isError).toBeFalsy();
    expect(text).toMatch(/My Social Security number is \{\{SSN_[a-z0-9]+\}\}/);
    expect(text).toContain("Here is what you asked for.");
  });

  it("never lets a private detail out, from any email or search", async () => {
    let all = (await call(clam.port, "mail.list")).raw;
    for (const m of PRETEND_EMAILS) all += (await call(clam.port, "mail.read", { id: m.id })).raw;
    for (const word of ["987-65-4320", "Social", "deposit"]) all += (await call(clam.port, "mail.search", { word })).raw;
    for (const secret of SECRETS) expect(all).not.toContain(secret);
    expect(JSON.stringify(clam.log)).not.toMatch(/987|1988|0142|4111|Pat|example\.com/);
  });

  it("uses the same stand-in for the same number every time", async () => {
    const standIn = async () => (await call(clam.port, "mail.read", { id: "m1" })).raw.match(/\{\{SSN_[a-z0-9]+\}\}/)![0];
    expect(await standIn()).toBe(await standIn());
  });

  it("holds back an attachment it cannot check", async () => {
    expect((await call(clam.port, "mail.read", { id: "m5" })).raw).toContain("held back");
  });
});

describe("when something is wrong, the answer is no", () => {
  it.each([
    ["no key", { authorization: "" }],
    ["a wrong key", { authorization: `Bearer ${"x".repeat(45)}` }],
    ["the key cut short", { authorization: `Bearer ${KEY.slice(0, -1)}` }],
    ["the wrong kind of key", { authorization: `Basic ${KEY}` }],
  ])("refuses %s", async (_n, headers) => {
    const res = await send(clam.port, rpc("tools/list"), headers);
    expect(res.status).toBe(401);
    expect(res.text).not.toContain("find_tool");
  });

  it.each([
    ["another site's address", { host: "evil.example" }],
    ["a web page on another site", { origin: "https://evil.example" }],
  ])("refuses %s", async (_n, headers) => {
    expect((await send(clam.port, rpc("tools/list"), headers)).status).toBe(403);
  });

  it("refuses other paths and very large requests", async () => {
    expect((await send(clam.port, rpc("tools/list"), {}, "/other")).status).toBe(404);
    expect((await send(clam.port, "x".repeat(300_000))).status).toBe(413);
  });

  it.each(["test.crash", "test.bytes", "test.huge", "nope"])("%s gives nothing away", async (name) => {
    const { raw, result } = await call(clam.port, name);
    expect(result.isError).toBe(true);
    expect(raw).not.toContain("987");
  });

  it("does not run a hidden tool by its own name, or accept extra input", async () => {
    const direct = await send(clam.port, rpc("tools/call", { name: "mail.read", arguments: { id: "m1" } }));
    expect(direct.text).not.toContain("From:");
    const extra = await call(clam.port, "mail.read", { id: "m1", raw: true });
    expect(extra.result.isError).toBe(true);
  });

  it.each<[string, ScanFn]>([
    ["is switched off", async () => ({ ok: false, reason: "too_slow" })],
    ["crashes", async () => { throw new Error("987-65-4320"); }],
    ["answers nonsense", async () => ({}) as never],
  ])("returns nothing when hiding %s", async (_n, scan) => {
    const off = await open(scan);
    servers.push(off.server);
    const { raw, result } = await call(off.port, "mail.read", { id: "m1" });
    expect(result.isError).toBe(true);
    for (const secret of [...SECRETS, "Pat", "Paperwork"]) expect(raw).not.toContain(secret);
    expect(off.log).toMatchObject([{ tool: "mail.read", result: "refused" }]);
  });
});
