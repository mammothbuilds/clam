# Changes

## 0.1.0 (not released)
- Experimental: Clam can run on a server (`CLAM_HOSTED=1`), behind an owner's secret, https only. See docs/hosting.md. The Windows way is unchanged.
- "Find a tool" now describes the best four tools in full and names the rest, so an AI reads less. Measured with made-up data: the tool list is 91% shorter than listing the same 23 tools directly, and one whole job cost 18% fewer tokens.
- After a first outside-style review of our own: what an AI passes on to an experimental service is checked first; requests to those services go only to the address that was checked; an API's key is given only after its card shows where the key goes; outside text is fenced with a mark that is new for every answer; looking for a tool counts toward the limits and is written down; a new page link no longer pushes out a page that is open.
- Experimental, off by default and not tested by us: search the official MCP registry and APIs.guru, or paste an address, and connect a service read only. Clam makes the tools from what the service says it offers. "Another service" becomes readable the same way.
- The connection for AI apps, with two tools.
- Hiding of private details on every answer.
- Reads the text of Word, Excel and PowerPoint files, on a separate thread with a time limit.
- A made-up person to try it on: email, calendar and files.
- Sign-in to Google and Microsoft, tested against practice servers only.
- Clam's own page, with a stop button, limits and a list of what the AIs did.
- Email, drafts, trash and calendar changes, which wait for a yes on Clam's page.
- "Lock my Clam": every copy has its own keys, tool names, address and traps, and can make new ones.
- Traps that cut every AI off until the person turns it back on.
- As many Google and Microsoft accounts as you like, side by side. Each has its own key, its own Disconnect and its own last-checked time. A sign-in never takes the place of another account.
- The locked box for keys and settings.
- "Add connections" on Clam's page: a list of services you can search, each with its steps and links. Google, Outlook, Zoho CRM and Airtable can be connected, and any other service by its MCP connector address. The rest are shown as "Coming".
- A key box: hidden while typed, kept in the locked box, tried once with a read, removable.
- A failed sign-in says the real reason and the next step, such as which part is still switched off in your Google project, with a link to the page that switches it on.
- Asking an AI to connect a service opens Clam's page at that service. A key typed in a chat is not used.
- Notion by a pasted key. An AI can read Airtable (bases, tables, rows) and Notion (pages shared with the key).
- `npm run connect-claude` puts Clam in every Claude Code chat on the computer, and Clam's page says how.
