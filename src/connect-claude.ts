// Puts Clam in every Claude Code chat on this computer: npm run connect-claude.
//
// Claude Code keeps a list of connections for the whole Windows account. This
// hands it the same entry Clam wrote in `.mcp.json`: the address, and the small
// script that fetches the key. The key itself is not in the entry, is not read
// here and is not printed. Run it again after "Lock my Clam", because the
// address changes then.
//
// An optional folder says which Clam: npx tsx src/connect-claude.ts ..\other-clam

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const clam = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
const file = join(clam, ".mcp.json");
if (!existsSync(file)) stop(`There is no .mcp.json in ${clam}. Start Clam once first (npm run start:windows), then run this again.`);

let entry: unknown;
try {
  entry = (JSON.parse(readFileSync(file, "utf8")) as { mcpServers?: { clam?: unknown } }).mcpServers?.clam;
} catch {
  entry = undefined;
}
if (!entry || typeof entry !== "object") stop(`${file} has no "clam" entry. Start Clam once first, then run this again.`);

const claude = findClaude();
if (!claude) stop("Claude Code's program (claude) was not found on this computer. Install Claude Code first: https://claude.com/claude-code");

// A copy of Claude Code's own settings from before the change, beside the file.
const configDir = process.env.CLAUDE_CONFIG_DIR;
const settings = configDir ? join(configDir, ".claude.json") : join(homedir(), ".claude.json");
if (existsSync(settings)) copyFileSync(settings, `${settings}.before-clam`);

const run = (args: string[]) => execFileSync(claude, args, { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
try {
  run(["mcp", "remove", "--scope", "user", "clam"]);
} catch {
  // It was not there yet.
}
try {
  run(["mcp", "add-json", "--scope", "user", "clam", JSON.stringify(entry)]);
} catch {
  stop("Claude Code did not take the connection. Nothing was changed. Is Claude Code up to date?");
}

console.log("Done. Clam is now in every new Claude Code chat on this computer.");
console.log("Start a new chat and ask: What can you do with clam?");
console.log("Clam has to be running for it to answer. Chats that were already open do not see it.");
if (existsSync(`${settings}.before-clam`)) console.log(`Claude Code's settings from before are kept in ${settings}.before-clam`);

function findClaude(): string | undefined {
  const names = process.platform === "win32" ? ["claude.exe", "claude.cmd"] : ["claude"];
  const folders = [...(process.env.PATH ?? "").split(process.platform === "win32" ? ";" : ":"), join(homedir(), ".local", "bin")];
  for (const folder of folders) for (const name of names) if (folder && existsSync(join(folder, name))) return join(folder, name);
  return undefined;
}

function stop(why: string): never {
  console.error(why);
  process.exit(1);
}
