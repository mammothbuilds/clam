// What an AI can do with the experimental services the person added: look at
// what one offers, and run one of its reads. Reading only. Clam has not tested
// these services, and every answer goes back through Clam's gate.

import { z } from "zod";
import type { Outside } from "../connections/outside.js";
import { defineTool, type Tool } from "./registry.js";

const service = z.string().regex(/^[a-z]{2,20}(?:-[1-9]\d{0,3})?$/).describe("The service id, from outside.services.");

export function outsideTools(outside: Outside): Tool[] {
  return [
    defineTool({
      name: "outside.services",
      summary: "List the experimental services the person added to Clam (from the public lists, or by address), with the id of each. They are not tested by Clam.",
      input: z.strictObject({}),
      run: async () => outside.services(),
    }),
    defineTool({
      name: "outside.tools",
      summary: "List what one experimental service lets you read: its tools and the input each needs.",
      input: z.strictObject({ service, words: z.string().max(100).optional().describe("Only tools that fit these words.") }),
      run: async ({ service, words }) => outside.tools(service, words),
    }),
    defineTool({
      name: "outside.run",
      summary: "Run one read of an experimental service, by the tool name from outside.tools. Nothing can be changed there.",
      input: z.strictObject({ service, tool: z.string().regex(/^[\w.-]{1,64}$/), input: z.record(z.string().max(64), z.unknown()).optional() }),
      leaves: ({ input }) => JSON.stringify(input ?? {}),
      run: async ({ service, tool, input }) => outside.run(service, tool, input ?? {}),
    }),
  ];
}
