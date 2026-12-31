// Takes the desktop-app file Google gives you into Clam's locked box: npm run take-google-file
// For an added account, name its spot: npm run take-google-file google-2
// It waits for the file to show up in Downloads, saves it, then deletes the file.
// It never prints what is in the file.

import { readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { SignIn, SignInError } from "./connections/sign-in.js";
import { openBox, PORT } from "./setup.js";

const id = process.argv[2] ?? "google";
const folder = process.argv[3] ?? join(homedir(), "Downloads");
const WAIT_MINUTES = 15;
const FRESH_MS = 30 * 60_000;

const newest = (): string | undefined =>
  readdirSync(folder)
    .filter((name) => /^client_secret.*\.json$/i.test(name))
    .map((name) => ({ path: join(folder, name), at: statSync(join(folder, name)).mtimeMs }))
    .filter((file) => Date.now() - file.at < FRESH_MS)
    .sort((a, b) => b.at - a.at)[0]?.path;

const end = Date.now() + WAIT_MINUTES * 60_000;
let path = newest();
while (!path && Date.now() < end) {
  await new Promise((done) => setTimeout(done, 2000));
  path = newest();
}
if (!path) {
  console.log(`No new file from Google showed up in ${folder}.`);
  process.exit(1);
}

const { box } = openBox();
try {
  new SignIn({ box, port: PORT, record: () => {} }).setUp({ provider: "google", id, file: readFileSync(path, "utf8") });
  rmSync(path);
  console.log("Saved in Clam's locked box. The file from Google is deleted.");
} catch (error) {
  console.log(error instanceof SignInError ? error.message : "The file could not be saved. It is still in the folder.");
  process.exitCode = 1;
} finally {
  box.close();
}
