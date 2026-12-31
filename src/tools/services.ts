// What an AI can read in the key services (Airtable, Notion). Reading only.
//
// Every answer goes back through Clam's gate like any other, so private details
// are hidden and words in a table or page are treated as information, not orders.

import { z } from "zod";
import type { Services } from "../connections/services.js";
import { defineTool, type Tool } from "./registry.js";

const account = z.string().regex(/^[a-z]{2,20}(?:-[1-9]\d{0,3})?$/).optional().describe("Which account, when more than one is connected.");
const most = z.number().int().min(1).max(50).optional().describe("How many at most. 20 when left out, 50 at most.");
const MAX_VALUE = 300;
const MAX_TEXT = 20_000;

const short = (value: unknown): string => {
  const text = typeof value === "string" ? value : value === null || value === undefined ? "" : JSON.stringify(value);
  return text.replace(/\s+/g, " ").slice(0, MAX_VALUE);
};
const list = (rows: string[], none: string) => (rows.length ? rows.join("\n").slice(0, MAX_TEXT) : none);
const words = (rich: unknown): string => (Array.isArray(rich) ? rich.map((part) => (typeof part?.plain_text === "string" ? part.plain_text : "")).join("") : "");

export function serviceTools(services: Services): Tool[] {
  return [
    defineTool({
      name: "airtable.bases",
      summary: "List the Airtable bases the person connected, with the id of each. Start here for anything in Airtable.",
      input: z.strictObject({ account }),
      async run({ account }) {
        const got = (await services.read("airtable", account, "/v0/meta/bases")) as { bases?: { id?: unknown; name?: unknown }[] } | string;
        if (typeof got === "string") return got;
        return list((got?.bases ?? []).slice(0, 200).map((b) => `base ${short(b.id)} | ${short(b.name)}`), "No bases.");
      },
    }),
    defineTool({
      name: "airtable.tables",
      summary: "List the tables of one Airtable base, with the fields of each table.",
      input: z.strictObject({ account, base: z.string().regex(/^app[A-Za-z0-9]{6,30}$/).describe("The base id, from airtable.bases.") }),
      async run({ account, base }) {
        const got = (await services.read("airtable", account, `/v0/meta/bases/${base}/tables`)) as { tables?: { id?: unknown; name?: unknown; fields?: { name?: unknown }[] }[] } | string;
        if (typeof got === "string") return got;
        return list((got?.tables ?? []).slice(0, 200).map((t) => `table ${short(t.id)} | ${short(t.name)} | fields: ${(t.fields ?? []).slice(0, 60).map((f) => short(f.name)).join(", ")}`), "No tables.");
      },
    }),
    defineTool({
      name: "airtable.rows",
      summary: "Read the rows (records) of one Airtable table.",
      input: z.strictObject({
        account,
        base: z.string().regex(/^app[A-Za-z0-9]{6,30}$/).describe("The base id, from airtable.bases."),
        table: z.string().regex(/^tbl[A-Za-z0-9]{6,30}$/).describe("The table id, from airtable.tables."),
        most,
      }),
      async run({ account, base, table, most }) {
        const got = (await services.read("airtable", account, `/v0/${base}/${table}?maxRecords=${most ?? 20}`)) as { records?: { id?: unknown; fields?: { [name: string]: unknown } }[] } | string;
        if (typeof got === "string") return got;
        return list(
          (got?.records ?? []).slice(0, 50).map((r) => `row ${short(r.id)} | ${Object.entries(r.fields ?? {}).slice(0, 40).map(([name, value]) => `${short(name)}: ${short(value)}`).join(" | ")}`),
          "No rows.",
        );
      },
    }),
    defineTool({
      name: "notion.search",
      summary: "Find Notion pages and databases by words in their title, among the ones the person shared with Clam. Gives the id of each.",
      input: z.strictObject({ account, words: z.string().max(200).describe("Words from the title. Empty lists the newest."), most }),
      async run({ account, words: query, most }) {
        const got = (await services.read("notion", account, "", { query, size: most ?? 20 })) as { results?: { object?: unknown; id?: unknown; last_edited_time?: unknown; title?: unknown; properties?: { [name: string]: { type?: unknown; title?: unknown } } }[] } | string;
        if (typeof got === "string") return got;
        return list(
          (got?.results ?? []).slice(0, 50).map((r) => {
            const title = Array.isArray(r.title) ? words(r.title) : words(Object.values(r.properties ?? {}).find((p) => p?.type === "title")?.title);
            return `${r.object === "database" ? "database" : "page"} ${short(r.id)} | changed ${short(r.last_edited_time)} | ${short(title) || "(no title)"}`;
          }),
          "Nothing found. A page only shows up after the person shares it with Clam's key in Notion.",
        );
      },
    }),
    defineTool({
      name: "notion.read",
      summary: "Read the text of one Notion page.",
      input: z.strictObject({ account, id: z.string().regex(/^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/).describe("The page id, from notion.search.") }),
      async run({ account, id }) {
        const got = (await services.read("notion", account, `/v1/blocks/${id}/children?page_size=100`)) as { results?: { type?: unknown; [kind: string]: unknown }[]; has_more?: unknown } | string;
        if (typeof got === "string") return got;
        const lines = (got?.results ?? []).flatMap((block) => {
          const kind = typeof block.type === "string" ? block.type : "";
          const body = block[kind] as { rich_text?: unknown; checked?: unknown; title?: unknown } | undefined;
          const text = words(body?.rich_text) || (typeof body?.title === "string" ? body.title : "");
          if (!text) return [];
          return [kind === "to_do" ? `[${body?.checked === true ? "x" : " "}] ${text}` : kind.startsWith("heading") ? `# ${text}` : kind.endsWith("list_item") ? `- ${text}` : text];
        });
        return list(lines, "This page has no text Clam can read.") + (got?.has_more === true ? "\n(The page goes on. Clam read its first 100 parts.)" : "");
      },
    }),
  ];
}
