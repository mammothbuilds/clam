// Starts a whole Clam in memory for a test: box, log, limits, page and door.

import type { Hosted } from "../src/hosted.js";
import type { AddressInfo } from "node:net";
import { createServer as createNetServer } from "node:net";
import { ActivityLog } from "../src/activity.js";
import { Approvals } from "../src/approvals.js";
import { Box } from "../src/box/box.js";
import type { ProviderInfo } from "../src/connections/providers.js";
import { Outside, type Lists } from "../src/connections/outside.js";
import { Services, type Places } from "../src/connections/services.js";
import { SignIn } from "../src/connections/sign-in.js";
import { Control } from "../src/control.js";
import { Gate } from "../src/gate.js";
import type { ScanFn } from "../src/mask/session.js";
import type { Provider } from "../src/page/api.js";
import { PageDoor } from "../src/page/door.js";
import { PagePasses } from "../src/page/pass.js";
import { createClamServer } from "../src/server.js";
import { accountTools } from "../src/tools/accounts.js";
import { Ids } from "../src/tools/ids.js";
import { changeTools } from "../src/tools/changes.js";
import { connectTool } from "../src/tools/connect.js";
import { outsideTools } from "../src/tools/outside.js";
import { serviceTools } from "../src/tools/services.js";
import { pretendMailbox } from "../src/tools/pretend-mailbox.js";
import { ToolRegistry, type AnyTool } from "../src/tools/registry.js";
import type { SaveKey } from "../src/ai-key.js";
import { Lock } from "../src/lock.js";
import { OwnNames } from "../src/own-names.js";
import { Traps } from "../src/traps.js";
import type { Account } from "../src/connections/together.js";

export const KEY = "test-key-".repeat(5);

export async function freePort(): Promise<number> {
  const s = createNetServer();
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  const { port } = s.address() as AddressInfo;
  await new Promise((r) => s.close(r));
  return port;
}

export async function openClam(opts: { tools?: AnyTool[]; accounts?: Account[]; box?: Box; folder?: string; scan?: ScanFn; now?: () => number; readOnly?: boolean; own?: boolean; key?: string; saveKey?: SaveKey; port?: number; providers?: { [P in Provider]: ProviderInfo }; places?: Places; lists?: Lists; practiceSignIn?: string; hosted?: Hosted } = {}) {
  const port = opts.port ?? (await freePort());
  const box = opts.box ?? new Box(":memory:", Buffer.alloc(32, 7));
  const log = new ActivityLog(box);
  const control = new Control(box, log, { now: opts.now });
  const signIn = new SignIn({ box, port, record: log.record, providers: opts.providers, now: opts.now, mayChange: !opts.readOnly, publicOrigin: opts.hosted?.origin });
  const services = new Services({ box, port, record: log.record, signIn, places: opts.places, now: opts.now, publicOrigin: opts.hosted?.origin });
  const outside = new Outside({ box, record: log.record, services, lists: opts.lists ?? { registry: "http://127.0.0.1:9", apis: "http://127.0.0.1:9" }, allowLocal: true, now: opts.now });
  /** The services Clam's page was asked to open at, from a chat. */
  const shown: string[] = [];
  const accounts = (change = false) => opts.accounts ?? signIn.accounts(change);
  const ids = new Ids();
  const base = opts.providers || opts.accounts ? accountTools(() => accounts(), ids) : pretendMailbox;
  const approvals = new Approvals({ box, control, record: log.record, now: opts.now, ...(opts.own ? { checkName: () => names!.own("request.check") } : {}) });
  const names = opts.own ? new OwnNames(box) : undefined;
  const traps = new Traps({ box, log, port, folder: opts.folder, now: opts.now });
  traps.onSpring = () => approvals.drop();
  const tools = new ToolRegistry([...traps.baitFiles(base, ids, "pretend account"), ...changeTools(() => accounts(true), ids), approvals.checkTool(), connectTool(services, (service) => shown.push(service) > 0), ...serviceTools(services), ...outsideTools(outside), ...(opts.tools ?? [])]);
  const gate = new Gate({ tools, control, record: log.record, scan: opts.scan, approvals, traps, names });
  const lock = names && new Lock({ key: opts.key ?? KEY, names, traps, approvals, gate, record: log.record, saveKey: opts.saveKey });
  const pageKey = box.keyFor("page-link");
  const page = new PageDoor({ port, passes: new PagePasses(pageKey), control, log, signIn, services, outside, approvals, traps, lock, pageKey, practiceSignIn: opts.practiceSignIn, hosted: opts.hosted });
  const server = createClamServer({ key: () => lock?.key ?? KEY, ...(lock ? { door: () => lock.door } : {}), port, traps, gate, page, hosted: opts.hosted });
  await new Promise<void>((r) => server.listen(port, "127.0.0.1", r));
  return {
    port, box, log, control, pageKey, signIn, services, outside, shown, approvals, traps, gate, names, lock, tools,
    close: () => { server.closeAllConnections(); server.close(); box.close(); },
  };
}
