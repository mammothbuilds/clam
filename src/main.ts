import { Approvals } from "./approvals.js";
import { Gate } from "./gate.js";
import { openInBrowser } from "./open-page.js";
import { Outside } from "./connections/outside.js";
import { Services } from "./connections/services.js";
import { SignIn } from "./connections/sign-in.js";
import type { Account } from "./connections/together.js";
import { createPretendAccount } from "./pretend/accounts.js";
import { PageDoor } from "./page/door.js";
import { saveKey } from "./ai-key.js";
import { writeConnectFile } from "./connect-file.js";
import { Lock } from "./lock.js";
import { OwnNames } from "./own-names.js";
import { makePageLink, PagePasses } from "./page/pass.js";
import { createClamServer, MIN_KEY_LENGTH } from "./server.js";
import { HOME, HOSTED, PORT, setUp } from "./setup.js";
import { accountTools } from "./tools/accounts.js";
import { Ids } from "./tools/ids.js";
import { changeTools } from "./tools/changes.js";
import { connectTool } from "./tools/connect.js";
import { outsideTools } from "./tools/outside.js";
import { serviceTools } from "./tools/services.js";
import { ToolRegistry } from "./tools/registry.js";

const key = process.env.CLAM_KEY ?? "";
delete process.env.CLAM_KEY;
if (key.length < MIN_KEY_LENGTH) {
  console.error("CLAM_KEY is missing or too short. On Windows run: npm run make-key, then npm run start:windows.");
  process.exit(1);
}

const { box, log, control, traps, pageKey } = setUp();
// With no account connected, every AI sees a made-up person. Once an account is
// connected, an AI with Clam's key reads the connected accounts, and the made-up
// person steps aside. Reading only: nothing in a connected account can be changed.
const pretend: Account[] = [{ id: "pretend", label: "pretend account", ...createPretendAccount() }];
// On a server there is no browser to open and no Windows account to keep a key in.
if (HOSTED) process.env.CLAM_NO_BROWSER = "1";
const signIn = new SignIn({ box, port: PORT, record: log.record, publicOrigin: HOSTED?.origin });
const seen = (): Account[] => {
  const real = signIn.accounts();
  return real.length ? real : pretend;
};
const services = new Services({ box, port: PORT, record: log.record, signIn, publicOrigin: HOSTED?.origin });
const outside = new Outside({ box, record: log.record, services });
// Asked for in a chat, Clam's page opens at that service. Not more than once in a while.
let shownAt = 0;
const showService = (service: string): boolean => {
  if (process.env.CLAM_NO_BROWSER === "1" || Date.now() - shownAt < 20_000) return false;
  shownAt = Date.now();
  openInBrowser(`${makePageLink(pageKey, PORT)}#add=${service}`);
  return true;
};
const names = new OwnNames(box);
const ids = new Ids();
const approvals = new Approvals({ box, control, record: log.record, checkName: () => names.own("request.check") });
const tools = new ToolRegistry([...traps.baitFiles(accountTools(seen, ids), ids, pretend[0]!.label), ...changeTools(seen, ids), approvals.checkTool(), connectTool(services, showService), ...serviceTools(services), ...outsideTools(outside)]);
const gate = new Gate({ tools, control, record: log.record, approvals, traps, names });
const lock = new Lock({
  key, names, traps, approvals, gate,
  saveKey: HOSTED ? undefined : saveKey,
  record: log.record,
  // A hosted Clam shows its address on its page. The owner puts it into their AI app.
  tellApp: HOSTED ? () => false : (door) => writeConnectFile(HOME, `http://127.0.0.1:${PORT}${door}`),
});
const page = new PageDoor({ port: PORT, passes: new PagePasses(pageKey), control, log, signIn, services, outside, approvals, traps, lock, pageKey, hosted: HOSTED });


// The person has to hear about it, also when the page is closed.
let openedAt = 0;
const callPerson = () => {
  if (process.env.CLAM_NO_BROWSER === "1" || page.unseenFor < 30_000 || Date.now() - openedAt < 60_000) return;
  openedAt = Date.now();
  openInBrowser(makePageLink(pageKey, PORT));
};
approvals.onAsk = callPerson;
traps.onSpring = () => {
  approvals.drop();
  callPerson();
};

const server = createClamServer({ key: () => lock.key, door: () => lock.door, port: PORT, traps, gate, page, hosted: HOSTED });
server.on("error", () => {
  console.error(`Clam could not open port ${PORT}. It may already be running.`);
  process.exit(1);
});
// On a person's computer, 127.0.0.1 only: nothing else on the network can reach it.
server.listen(PORT, HOSTED ? process.env.CLAM_BIND ?? "0.0.0.0" : "127.0.0.1", () => {
  console.log(`${HOSTED ? `Clam is open at ${HOSTED.origin}. Its page opens with the owner's secret.` : `Clam is open for this computer only, on port ${PORT}.`}${control.stopped ? " It is stopped." : traps.locked ? " A trap went off, so it is locked." : ""}`);
  if (process.env.CLAM_NO_BROWSER !== "1") openInBrowser(makePageLink(pageKey, PORT));
});
