# Connect your accounts and services

Clam ships with no app, file or key of anybody's. Each person who installs Clam makes their own small app at Google, Microsoft or Zoho, or their own key at Airtable, and gives it to their own Clam. It takes a few minutes per service and costs nothing. Clam's page shows the same steps under **Add connections**, with a link to each exact page, and tells you what is still missing if a sign-in does not finish.

Everything is read only. A key or file goes into Clam's locked box on your computer. It is never typed in a chat. If you ask an AI to "connect my Outlook", Clam opens its own page at Outlook and you press the button there.

The addresses below use port 8787. If your Clam runs on another port, its page shows the right address to copy.

## Google (Gmail, Calendar, Drive)

1. Make a Google Cloud project for Clam: <https://console.cloud.google.com/projectcreate>
2. Set up the sign-in screen: <https://console.cloud.google.com/auth/overview>. Press Get started, name the app Clam, pick Internal for a Google Workspace account (External for a gmail.com account, and add yourself as a test user), press Create.
3. Switch on the three parts Clam reads. Press Enable on each page:
   - Gmail: <https://console.cloud.google.com/apis/library/gmail.googleapis.com>
   - Google Calendar: <https://console.cloud.google.com/apis/library/calendar-json.googleapis.com>
   - Google Drive: <https://console.cloud.google.com/apis/library/drive.googleapis.com>
4. Make the app's file: <https://console.cloud.google.com/auth/clients/create>. Choose Desktop app, name it Clam, press Create, press Download JSON.
5. On Clam's page, under Google, give Clam that file. Then delete it from your Downloads folder.
6. Press Connect and sign in on Google's own page.

If a part is still switched off, Clam says which one ("Gmail is still switched off in your Google project") and links to the page with the Enable button.

## Outlook (Microsoft 365, Outlook.com, OneDrive)

1. Open app registrations and press New registration: <https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade>. Name it Clam.
2. Under "Supported account types" pick "Accounts in any organizational directory and personal Microsoft accounts".
3. Under "Redirect URI" pick "Public client/native" and paste `http://localhost:8787/connect/microsoft/done`. Press Register.
4. Copy the "Application (client) ID" from the next page into Clam's page, under Outlook.
5. Press Connect and sign in on Microsoft's own page.

## Zoho CRM

1. Open Zoho's API console, press Add Client, choose Server-based Applications: <https://api-console.zoho.com/>
2. Name it Clam. Homepage URL: `http://localhost:8787`. Authorized Redirect URI: `http://localhost:8787/connect/zoho/done`. Press Create.
3. If your Zoho account is not on zoho.com (zoho.eu, zoho.in and so on), open the app's Settings tab and switch on "Use the same OAuth credentials for all data centers".
4. Paste the Client ID and the Client Secret into Clam's page, under Zoho CRM.
5. Press Connect and sign in on Zoho's own page.

Zoho is built from Zoho's documents and tested against a practice Zoho only. It has not been tried with a real Zoho account yet.

## Airtable

1. Open <https://airtable.com/create/tokens> and press Create new token. Name it Clam.
2. Add only these two scopes: `data.records:read` and `schema.bases:read`.
3. Under Access, add the bases Clam may read. Press Create token and copy it.
4. Paste it in the key box on Clam's page, under Airtable. Clam tries it once with a read and then shows it as connected.

Airtable does not tell Clam what a key is allowed to do, so give the key the two read scopes and nothing more.

## Notion

1. Open <https://www.notion.so/profile/integrations> and press New integration. Name it Clam, pick your workspace, choose Internal.
2. Under Capabilities leave only "Read content" switched on. Press Save.
3. Give it the pages Clam may read: on the integration's Access tab, or on a page under the three dots, Connections.
4. Copy the "Internal Integration Secret" and paste it in the key box on Clam's page, under Notion.

Notion is built from Notion's documents and tested against a practice Notion only. It has not been tried with a real Notion key yet.

## What an AI can read

Google and Outlook: email, calendar and files. Airtable: bases, tables and rows. Notion: the pages shared with the key. Zoho CRM can be connected and checked, but an AI cannot read it through Clam yet. "Another service" and everything in the experimental part below: only what reads, and only while the experimental part is switched on.

## Another service

Under "Add another service" you give a name and the service's MCP connector address (https only), and a key if it wants one. Clam asks the service what it offers, keeps the tools the service marks as read only, and holds back the rest. That mark is the service's own word, which Clam cannot check, so add only services you trust.

## Experimental: connect almost anything

This part is experimental and **not tested by us**. It is off until you switch it on, on Clam's page.

It searches two public lists, live:

- the official MCP registry (<https://registry.modelcontextprotocol.io>): servers that already run on the internet;
- APIs.guru (<https://apis.guru>): services with a public API description (OpenAPI).

You can also paste an address yourself: an MCP server, or an OpenAPI description in JSON. There are no hand-made connectors. Clam asks an MCP server what it offers, or reads the API description, and makes tools from the parts that only read.

The number: **78,986 services are listed**, counted on 2026-12-29 by reading both lists to their end. 76,457 are remote MCP servers in the official MCP registry (only servers that already run on the internet; the latest entry of each server, not one per version; active; with an https address Clam can talk to; each address once; they sit on 60,302 different hosts). 2,529 are APIs at APIs.guru. Servers in the registry that are programs to install are not counted and not listed. The lists change every day, so the number on Clam's page carries the day it was counted.

"Listed" means it can be searched and connected. It does not mean tested. We have tried this part against practice servers only.

What stays on, also here:

- Off by default, and only a person on Clam's page can switch it on or add a service. An AI cannot.
- Read only. From an MCP server Clam keeps the tools the server marks as read only, and runs a tool only if it was marked so when you added it and still is, which it asks again before every run. From an API description Clam takes the GET calls and nothing else.
- A service gets its own key and nothing else. No other connection's key is sent to it. What the AI passes along with a read (a search word, an id) is checked first: Clam refuses long text, stand-ins and private details, so a read cannot be used to carry your mail out.
- Nothing is downloaded to run, and no program is started on your computer. Servers that are programs to install are not listed, because they cannot be boxed in safely on Windows yet.
- Addresses must be https and on the internet, not on your computer or home network. Clam looks the name up once and sends the request only to the address it checked. A call made from an API description stays at the address the description gave when you added it, and a description that does not say its own address is refused. You give an API its key only after adding it, on its card, which shows the one address the key goes to.
- Every answer passes Clam's gate like any other: private details are hidden, and text from outside is marked as information, not instructions.

Limits to know: the read-only mark of an MCP server is its own word, which Clam cannot check. A GET call at a badly made API can still change something. Services that need a browser sign-in instead of a key do not work here yet. Add only services you trust.

An AI uses these through three tools: `outside.services`, `outside.tools` and `outside.run`.

## Coming

The page lists other services, such as Instagram, as "Coming". They cannot be connected yet. Instagram will only ever work for professional accounts (Business or Creator): that is Meta's rule.

## Try it without any account

`npx tsx test/practice.ts` starts a practice Clam on port 8797 (set `CLAM_PRACTICE_PORT` for another) with a made-up Google, Microsoft, Zoho, Airtable and MCP connector on your own computer. It prints the made-up values to paste. Nothing in it is real and nothing is kept.
