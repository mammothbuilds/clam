// Shows that connected accounts can be read: npm run check-accounts
// It prints numbers only. Nothing from an account is shown, kept or sent anywhere.

import { SignIn } from "./connections/sign-in.js";
import { ApiError } from "./connections/types.js";
import { openBox, PORT } from "./setup.js";

const { box } = openBox();
const signIn = new SignIn({ box, port: PORT, record: () => {} });
const DAY = 86_400_000;
const from = new Date().toISOString();
const until = new Date(Date.now() + 14 * DAY).toISOString();

const count = async (what: string, work: () => Promise<number>) => {
  try {
    console.log(`  ${what}: ${await work()}`);
  } catch (error) {
    console.log(`  ${what}: did not work (${error instanceof ApiError ? error.status : "unknown"})`);
  }
};

const accounts = signIn.accounts();
if (accounts.length === 0) console.log("No account is connected.");
for (const { id, mail, calendar, files } of accounts) {
  console.log(id.startsWith("google") ? `${id} (Google)` : `${id} (Microsoft)`);
  await count("emails found, at most 25", async () => (await mail.list(25)).length);
  await count("one email opened, letters in it", async () => {
    const [first] = await mail.list(1);
    return first ? (await mail.read(first.id)).body.length : 0;
  });
  await count("calendar events in the next 14 days", async () => (await calendar.events(from, until)).length);
  await count("files found, at most 25", async () => (await files.list(null, 25)).length);
  // Names of permissions only, as the provider gave them. A name with Write or Send in it means more than reading.
  const may = signIn.granted(id).map((s) => s.split("/").at(-1)!);
  console.log(`  the provider says Clam may: ${may.join(", ") || "not said"}`);
}
box.close();
