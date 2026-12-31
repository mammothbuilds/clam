// Writes .mcp.json, which tells Claude Code where this copy of Clam is. It holds the
// address, never the key. A file that also holds something else is left alone.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const ours = z.strictObject({
  mcpServers: z.strictObject({
    clam: z.strictObject({
      type: z.literal("http"),
      url: z.string().startsWith("http://127.0.0.1:"),
      headersHelper: z.string().optional(),
      headers: z.record(z.string(), z.string()).optional(),
    }),
  }),
});

/** False when the person has to change the file by hand. */
export function writeConnectFile(folder: string, url: string): boolean {
  const file = join(folder, ".mcp.json");
  const key =
    process.platform === "win32"
      ? { headersHelper: `powershell -NoProfile -ExecutionPolicy Bypass -File "${folder.replaceAll("\\", "/")}/scripts/key-header.ps1"` }
      : { headers: { Authorization: "Bearer ${CLAM_KEY}" } };
  try {
    if (existsSync(file) && !ours.safeParse(JSON.parse(readFileSync(file, "utf8"))).success) return false;
    writeFileSync(file, `${JSON.stringify({ mcpServers: { clam: { type: "http", url, ...key } } }, null, 2)}\n`);
    return true;
  } catch {
    return false;
  }
}
