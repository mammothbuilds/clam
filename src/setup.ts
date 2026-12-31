// Opens the locked box and everything that lives in it.

import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ActivityLog } from "./activity.js";
import { Box } from "./box/box.js";
import { loadMasterKey, masterKeyFromEnvironment } from "./box/master-key.js";
import { Control } from "./control.js";
import { readHosted } from "./hosted.js";
import { Traps } from "./traps.js";

/** Set when Clam runs on a server on the internet, not on a person's own computer. */
export const HOSTED = (() => {
  try {
    return readHosted();
  } catch (error) {
    // One plain line, not a page of code, for whoever reads the host's log.
    console.error(error instanceof Error ? error.message : "A hosted Clam could not read its settings.");
    process.exit(1);
  }
})();

export const PORT = HOSTED?.port ?? Number(process.env.CLAM_PORT ?? 8787);

/** Where Clam itself is. */
export const HOME = fileURLToPath(new URL("..", import.meta.url)).replace(/[\\/]$/, "");

const folder = resolve(process.env.CLAM_DATA ?? "data");

export function openBox(): { box: Box; surprise: boolean } {
  const file = join(folder, "clam.db");
  const boxExists = existsSync(file);
  const master =
    process.platform === "win32" && !HOSTED ? loadMasterKey(join(folder, "master.key"), boxExists) : masterKeyFromEnvironment();
  const box = new Box(file, master.key);
  return { box, surprise: box.fresh && process.platform === "win32" && !HOSTED && !master.fresh };
}

export function setUp() {
  const { box, surprise } = openBox();
  const log = new ActivityLog(box);
  const traps = new Traps({ box, log, port: PORT, folder });
  return { box, log, traps, control: new Control(box, log, { surprise }), pageKey: box.keyFor("page-link") };
}

/** For the small program that only opens the page. Changes nothing. */
export function pageKeyOnly(): Buffer {
  const { box } = openBox();
  const key = box.keyFor("page-link");
  box.close();
  return key;
}
