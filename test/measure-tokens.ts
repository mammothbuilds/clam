// Measures what an AI has to load to use Clam, against the same tools listed directly.
// Only the made-up person's data is used. Run: npx tsx test/measure-tokens.ts [out.json]
// It prints characters. Tokens are counted from the written file with a tokenizer of your choice.

import { writeFileSync } from "node:fs";
import { request } from "node:http";
import { z } from "zod";
import type { Account } from "../src/connections/together.js";
import { createPretendAccount } from "../src/pretend/accounts.js";
import { KEY, openClam } from "./open-clam.js";

const pretend: Account = { id: "pretend", label: "pretend account", ...createPretendAccount() };
const clam = await openClam({ accounts: [pretend] });

const post = (body: unknown) =>
  new Promise<any>((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port: clam.port, method: "POST", path: "/mcp", headers: { host: `127.0.0.1:${clam.port}`, authorization: `Bearer ${KEY}`, "content-type": "application/json", accept: "application/json, text/event-stream" } }, (res) => {
      let text = "";
      res.on("data", (d) => (text += d));
      res.on("end", () => resolve(JSON.parse(text.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5)).join("") || text).result));
    });
    req.on("error", reject);
    req.end(JSON.stringify({ jsonrpc: "2.0", id: 1, ...(body as object) }));
  });
const call = async (name: string, args: unknown) => String((await post({ method: "tools/call", params: { name, arguments: args } })).content[0].text);

// 1. What sits in the AI's memory for the whole chat.
const hello = await post({ method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "measure", version: "1" } } });
const clamList = JSON.stringify((await post({ method: "tools/list", params: {} })).tools) + "\n" + String(hello.instructions ?? "");
const all = [...clam.tools.names()].map((name) => clam.tools.get(name)!);
const directList = JSON.stringify(all.map((t) => ({ name: t.name, description: t.summary, inputSchema: z.toJSONSchema(t.input, { io: "input" }) })));

// 2. One made-up job: look at the inbox, read two emails, look at the calendar, find a file and read it.
const day = (plus: number) => new Date(Date.now() + plus * 86_400_000).toISOString().slice(0, 10);
const viaClam: string[] = [];
const direct: string[] = [];
const find = async (request: string) => { viaClam.push(JSON.stringify({ name: "find_tool", arguments: { request } }), await call("find_tool", { request })); };
const run = async (name: string, input: Record<string, unknown>) => {
  const text = await call("run_tool", { name, input });
  viaClam.push(JSON.stringify({ name: "run_tool", arguments: { name, input } }), text);
  // Directly, the same tool gives its own text, with nothing hidden and no notes around it.
  const tool = clam.tools.get(name)!;
  direct.push(JSON.stringify({ name, arguments: input }), "run" in tool ? await tool.run(tool.input.parse(input), "ai") : "");
  return text;
};
await find("read my email");
const inbox = await run("mail.list", { limit: 10 });
const mails = [...inbox.matchAll(/^id (\S+)/gm)].map((m) => m[1]!);
await run("mail.read", { id: mails[0]! });
await run("mail.read", { id: mails[1]! });
await find("what is on my calendar");
await run("calendar.list", { from: day(0), to: day(7) });
await find("find a file and read it");
const files = await run("files.list", { limit: 10 });
const file = /^id (\S+)/m.exec(files)?.[1];
if (file) await run("files.read", { id: file });

const out = { tools: all.length, clamList, directList, clamJob: viaClam.join("\n"), directJob: direct.join("\n") };
console.log(`tools: ${all.length}`);
for (const [k, v] of Object.entries(out)) if (typeof v === "string") console.log(`${k}: ${v.length} characters`);
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out));
clam.close();
