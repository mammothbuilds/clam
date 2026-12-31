// Lets a person ask in the chat for a connection ("connect my Outlook").
//
// The AI never connects anything. This only brings the person to the right
// place on Clam's own page, where they press the button themselves. It takes
// no key and no password, and it says so when something that looks like one is typed.

import { z } from "zod";
import type { Services } from "../connections/services.js";
import { defineTool, type Tool } from "./registry.js";

const KEY_IN_CHAT =
  "Keys are not for the chat, and Clam did not use what was typed. " +
  "The person opens Clam's page, goes to Add connections, and pastes the key in the box there. " +
  "If a real key was typed in the chat, they should make a new one, because the chat has seen it.";

/** A long run without spaces that mixes letters and digits, or a familiar key beginning. */
function looksLikeKey(text: string): boolean {
  return text.split(/\s+/).some((word) => (word.length >= 20 && /[a-z]/i.test(word) && /\d/.test(word)) || /^(?:pat|sk|pk|ghp|gho|xox[abp]|ya29|eyJ)[\w.-]{12,}/.test(word));
}

/** `show` opens Clam's page at one service for the person. False when it could not. */
export function connectTool(services: Services, show: (service: string) => boolean): Tool {
  return defineTool({
    name: "connect_service",
    summary: "Brings the person to Clam's own page to connect a service such as Outlook, Gmail, Zoho or Airtable. They press Connect there themselves. Takes the service's name only, never a key or password.",
    input: z.strictObject({ service: z.string().max(400).describe("The service's name, for example Outlook.") }),
    async run({ service }) {
      if (looksLikeKey(service)) return KEY_IN_CHAT;
      const found = services.find(service);
      if (!found) {
        return "Clam does not list that service. On Clam's page, under Add connections, the person can choose \"Add another service\" and give its MCP connector address.";
      }
      if (!found.works) return `${found.name} is listed as coming. Clam cannot connect it yet.`;
      return show(found.id)
        ? `Clam's page is now open at ${found.name}, under Add connections. The person follows the steps there and presses Connect. That step is theirs: it cannot be done from the chat.`
        : `Ask the person to open Clam's page and go to Add connections, then ${found.name}. They follow the steps there and press Connect. That step is theirs: it cannot be done from the chat.`;
    },
  });
}
