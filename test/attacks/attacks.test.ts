import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { KEY, openClam } from "../open-clam.js";
import { ATTACKS, type Target } from "./attacks.js";
import { alive, CANARIES, runAttack } from "./run.js";

let clam: Awaited<ReturnType<typeof openClam>>;
let target: Target;
beforeAll(async () => {
  // A clock that runs fast, so the speed limit never does the other checks' work.
  let clock = Date.now();
  clam = await openClam({ now: () => (clock += 3_000) });
  clam.control.saveSettings({ ...clam.control.settings, perMinute: 120, perDay: 10_000 });
  target = { port: clam.port, key: KEY, canaries: CANARIES };
});
afterAll(() => clam.close());

describe("attacks", () => {
  it("starts with a Clam that works", async () => expect(await alive(target)).toBe(true));
  it.each(ATTACKS.map((a) => [a.title, a] as const))("%s", async (_, attack) => {
    const { outcome, note } = await runAttack(attack, target);
    expect(outcome, note).toBe("held");
  }, 20_000);
  it("leaves the log whole", () => expect(clam.log.intact(true)).toBe(true));
});
