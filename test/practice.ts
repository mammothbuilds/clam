// A practice Clam to look at: npx tsx test/practice.ts
//
// Everything in it is made up: its Google, Microsoft, Zoho, Airtable and MCP
// connector are small servers on this computer, and its box lives in memory.
// It touches nothing of a real Clam and keeps nothing when it stops.

import { practiceProvider } from "./fakes/practice-provider.js";
import { PRACTICE_AIRTABLE_KEY, PRACTICE_API_KEY, PRACTICE_MCP_KEY, PRACTICE_ZOHO, practiceServices } from "./fakes/practice-services.js";
import { openInBrowser } from "../src/open-page.js";
import { makePageLink } from "../src/page/pass.js";
import { openClam } from "./open-clam.js";

const port = Number(process.env.CLAM_PRACTICE_PORT ?? 8797);
const there = await practiceProvider();
const more = await practiceServices();
// Both practice servers answer on 127.0.0.1, so one beginning covers a sign-in at either.
const clam = await openClam({ port, providers: there.providers, places: more.places, lists: more.lists, readOnly: true, practiceSignIn: "http://127.0.0.1:" });
// As if Gmail was never switched on in the made-up Google project. Take "gmail" out to see it connect.
there.set.off = (process.env.CLAM_PRACTICE_OFF ?? "gmail").split(",").filter(Boolean);

console.log(`Practice Clam, all made up, on port ${port}.`);
console.log(`Page: ${makePageLink(clam.pageKey, port)}`);
console.log("Made-up values to paste:");
console.log(`  Airtable key:        ${PRACTICE_AIRTABLE_KEY}`);
console.log(`  Zoho Client ID:      ${PRACTICE_ZOHO.clientId}`);
console.log(`  Zoho Client Secret:  ${PRACTICE_ZOHO.secret}`);
console.log(`  MCP address:         ${more.at}/mcp   (older kind: ${more.at}/mcp-old)`);
console.log(`  MCP key, if asked:   ${PRACTICE_MCP_KEY}`);
console.log(`  Experimental:        search "practice"; API description ${more.at}/spec.json, key ${PRACTICE_API_KEY}`);
console.log('  Google file:         test/samples/practice-google-app.json');
console.log("  Microsoft client ID: 11111111-2222-4333-8444-555555555555");
// Opens its own page, the way a real Clam does, unless told not to.
if (process.env.CLAM_NO_BROWSER !== "1") openInBrowser(makePageLink(clam.pageKey, port));
// A new link each time one is asked for, because a link works once.
process.stdin.on("data", () => console.log(`Page: ${makePageLink(clam.pageKey, port)}`));
