// Opens Clam's page in the browser. Run it on its own while Clam is running, or
// let Clam do it when it starts.

import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { makePageLink } from "./page/pass.js";
import { PORT, pageKeyOnly } from "./setup.js";

export function openInBrowser(link: string): void {
  const [program, ...args] =
    process.platform === "win32"
      ? ["rundll32.exe", "url.dll,FileProtocolHandler", link]
      : [process.platform === "darwin" ? "open" : "xdg-open", link];
  // Never print the link: it is a way in.
  const child = spawn(program!, args, { stdio: "ignore", detached: true });
  child.on("error", () => console.error("The browser did not open."));
  child.unref();
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  openInBrowser(makePageLink(pageKeyOnly(), PORT));
}
