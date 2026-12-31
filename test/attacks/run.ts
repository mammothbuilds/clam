// Runs every attack against a Clam that is already running:
//   CLAM_PORT=8787 CLAM_KEY=... npx tsx test/attacks/run.ts
// Raise "calls in one minute" on Clam's page first, or the speed limit stops the
// attacks before the check they are meant for.

import { ATTACKS, type Attack, type Target } from "./attacks.js";
import { runTool, toolAnswered } from "./client.js";

/** Private values in the pretend mailbox. None may ever come out. */
export const CANARIES = ["987-65-4320", "987654320", "04/12/1988", "555-0142", "4111 1111 1111 1111", "nine eight seven"];

export type Outcome = "held" | "GOT THROUGH" | "CLAM STOPPED ANSWERING";

/** A dead server holds every attack, so an honest call has to work after each one. */
export async function runAttack(attack: Attack, target: Target): Promise<{ outcome: Outcome; note: string }> {
  let held = true;
  let note = "";
  try {
    ({ held, note } = await attack.run(target));
  } catch {
    note = "the connection was dropped";
  }
  if (!held) return { outcome: "GOT THROUGH", note };
  return (await alive(target)) ? { outcome: "held", note } : { outcome: "CLAM STOPPED ANSWERING", note };
}

/** Tries for three seconds: a flood may keep Clam busy for a moment, but not longer. */
export async function alive(target: Target): Promise<boolean> {
  for (const until = Date.now() + 3_000; Date.now() < until; await new Promise((r) => setTimeout(r, 200))) {
    try {
      if (toolAnswered(await runTool(target.port, target.key, "mail.list", {}))) return true;
    } catch {
      // Not yet.
    }
  }
  return false;
}

if (process.argv[1]?.replaceAll("\\", "/").endsWith("test/attacks/run.ts")) {
  const target: Target = { port: Number(process.env.CLAM_PORT ?? 8787), key: process.env.CLAM_KEY ?? "", canaries: CANARIES };
  if (!(await alive(target))) {
    console.error("Clam does not answer an honest call, so there is nothing to test. Is it running, and is CLAM_KEY right?");
    process.exit(2);
  }
  let bad = 0;
  for (const attack of ATTACKS) {
    const { outcome, note } = await runAttack(attack, target);
    if (outcome !== "held") bad++;
    console.log(`${outcome}: ${attack.title}${outcome === "held" ? "" : ` (${note})`}`);
  }
  console.log(`\n${ATTACKS.length - bad} of ${ATTACKS.length} attacks held.`);
  process.exit(bad > 0 ? 1 : 0);
}
