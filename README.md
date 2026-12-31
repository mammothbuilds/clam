# Clam

![Clam sits between your AI and your email, calendar and files.](docs/pictures/clam-top.svg)

**One guarded connection between your AI and everything else.**

### One router for all your AI's connections.
### It stands in front and guards what goes through.
### Your AI reads less: a 91% shorter tool list in our measurement.
### It is built to connect to anything: four services built in, about 79,000 more to try (experimental).
### It does safety work that common rules ask for.

You connect your email, calendar and files to Clam once. Your AI connects to Clam. Clam decides what the AI may read, hides private details, and asks you before anything is sent or deleted.

> **Early version.** Clam runs on one Windows computer and nobody outside has checked it yet. Read [what it cannot do](docs/what-it-cannot-do.md) before you trust it with anything real.

**Try it first with a made-up person.** A new Clam has nothing real in it. Until you connect an account, every AI sees the email, calendar and files of a made-up bakery owner, so you can watch Clam hide details and ask for your yes without risk. [Install](#install) takes three commands.

## What Clam does better

**1. One router.** Clam is an MCP router. Your AI app connects to Clam once, and Clam reaches your email, calendar, files and other services. You add or remove a service on Clam's page, not in every AI app.

**2. It stands in front.** A service like Cloudflare stands in front of a website and checks the traffic before it gets there. Clam does that job for your AI's connections: every request and every answer passes through it, and it can hide, hold or refuse them. Clam is its own program on your computer. It is not connected to Cloudflare, and Cloudflare has nothing to do with it.

**3. Your AI reads less, so it costs less.** An AI pays, in tokens, for every tool it is told about. Clam tells it about two tools and hands out the rest only when asked. We measured it with a made-up person's data and 23 tools:

| What the AI loads | Tools listed directly | Through Clam | Difference |
| --- | --- | --- | --- |
| The tool list, at the start of every chat | 3,676 tokens | 325 tokens | 91% less |
| One whole job (see below) | 5,206 tokens | 4,287 tokens | 18% less |

The job: look at the inbox, read two emails, look at the week's calendar, list the files and read one. Finding a tool costs tokens too, so a job that needs many kinds of tools saves less than this, and a short one saves more. Tokens were counted with the open `o200k_base` tokenizer, and other models count a little differently. [test/measure-tokens.ts](test/measure-tokens.ts) repeats the measurement.

**4. It is built to connect to anything.** That is the goal, and this is how far it is today:

| | What | How far |
| --- | --- | --- |
| Tested with real accounts | Google and Outlook: email, calendar, files | Read only |
| Built in, tested with practice copies | Airtable and Notion | Read only. Not yet tried with a real account by us |
| Connects, nothing to read yet | Zoho CRM | Sign-in works and is checked |
| Experimental | About 79,000 services from two public lists | Listed, not tested by us. Read only |
| Not on any list | Any service with its own MCP address or web API | Paste the address. Experimental, read only |

**Adding one that is not listed** works today, in the experimental part: on Clam's page, paste the service's MCP address, or the address of its API description (OpenAPI). Clam asks the service what it offers and makes tools from the parts that only read. What does not work yet: services that need a browser sign-in instead of a key, MCP servers that are programs to install on your computer, web APIs with no description file, and anything that writes. See [What is experimental](#what-is-experimental).

**5. It does safety work that common rules ask for.** Clam does not make you compliant with any rule, and nobody has certified it. What it does is real, and each part helps with something rules commonly ask for:

| What Clam does | What it helps with |
| --- | --- |
| Hides private details it recognizes before the AI sees them | Sharing only the data that is needed (GDPR "data minimisation", HIPAA "minimum necessary") |
| Asks you before anything is sent, deleted or changed | A person staying in charge of what an AI does (human oversight, as in the EU AI Act) |
| Keeps a record of what every AI did, which cannot be changed quietly | Audit trails (HIPAA "audit controls", SOC 2 monitoring, GDPR "accountability") |
| One button cuts every AI off | Stopping an incident fast (incident response in SOC 2 and NIST guidance) |
| Keeps keys and sign-ins encrypted, and never shows them again | Protecting credentials (SOC 2 access controls, encryption of stored secrets) |
| Connects accounts read only unless you allow more | Giving only the access that is needed ("least privilege") |

What a rule also asks for and Clam does not have is listed in [what it cannot do](docs/what-it-cannot-do.md#for-rules-and-audits).

## How Clam compares

Other projects route or guard MCP connections too. This is what each one's own page said on 2026-12-30. "Not stated" means the page we read did not mention it, not that the project cannot do it. Links and details: [docs/compared.md](docs/compared.md).

| Project | Runs where | Shows the AI a shorter tool list | Hides private details | Asks a person first |
| --- | --- | --- | --- | --- |
| **Clam** | One Windows computer | Yes, two tools | Yes | Yes |
| Docker MCP Gateway | Your computer, in containers | Partly (experimental) | Blocks secrets | Not stated |
| MetaMCP | Your own server | Partly (filters) | Not stated | Not stated |
| IBM ContextForge | Your own server or cluster | Partly (bundles) | Yes, as a plugin | Not stated |
| Microsoft MCP Gateway | Kubernetes | Not stated | Not stated | Not stated |
| Cloudflare MCP server portals | Cloudflare's cloud | Yes | Blocks sensitive data | Not stated |
| LiteLLM MCP gateway | Your own server | Partly (per key or team) | Yes, with guardrails | Partly (left to the app) |
| Lasso MCP Gateway | Your computer | Not stated | Yes | Not stated |
| Klavis Strata | Their cloud or your computer | Yes, six tools | Not stated | Not stated |
| agentgateway | Your own server or cluster | Not stated | Not stated | Not stated |

**Where Clam is better:** it asks you before sending or deleting, keeps a record that cannot be changed quietly, and has one stop button. We did not find those three on the other pages. It also needs no server, container or account.

**Where Clam is worse:** it is new and small, and nobody outside has checked it. It runs on one Windows computer for one person: no teams, roles or company sign-in, which most of the others have. It does not run services in separate containers, which Docker does. It has no hosted version.

## What it does

- **One door for the AI.** The AI app sees two tools, "find a tool" and "run a tool". Through them it reads email, calendar and files, and finds free time.
- **Hides private details.** Details Clam recognizes, such as an SSN or a phone number, are swapped for stand-ins like `{{SSN_ab2cd}}` before the AI sees them.
- **Asks you first.** Sending, deleting and calendar changes wait for your yes on Clam's own page, which shows the whole email or event. No answer in half an hour means no.
- **Stops on a button.** One button cuts every AI off at once. A list shows what the AIs did.
- **Connects your accounts, read only.** Google, Outlook, Airtable and Notion, as many accounts as you like. You sign in at the service itself, never in Clam.
- **Starts with a made-up person.** With no account connected, every AI sees made-up email, calendar and files, so you can try Clam without risk.

![An email with private details goes in; the AI sees stand-ins.](docs/pictures/before-after.svg)

## Install

You need Windows and [Node 24](https://nodejs.org).

```powershell
git clone https://github.com/mammothbuilds/clam.git
cd clam
npm install
npm run make-key
npm run start:windows
```

Clam's page opens in your browser. To open it again later: `npm run page`.

Then connect it to Claude Code. With Clam running, run this once in Clam's folder and start a new chat:

```powershell
npm run connect-claude
```

Ask the chat "What can you do with clam?". More ways to connect, and what goes to the AI's maker, are in [docs/connect-to-claude.md](docs/connect-to-claude.md).

To connect your own accounts, open **Add connections** on Clam's page. Each service shows its steps. The same steps are in [docs/connections.md](docs/connections.md).

| Service | How you connect | What an AI can read |
| --- | --- | --- |
| Google | Sign in at Google | Email, calendar, files |
| Outlook | Sign in at Microsoft | Email, calendar, files |
| Airtable | Paste a key on Clam's page | Bases, tables, rows |
| Notion | Paste a key on Clam's page | Pages shared with the key |
| Zoho CRM | Sign in at Zoho | Nothing yet: it connects and is checked |

## How safety works

- **Your own keys, made on your computer.** Every copy of Clam makes its own random keys the first time it starts: the key for the AI, the key of the locked box, the tool names, the address and the traps. None of them is in this code, and no two copies match.
- **A locked box.** Sign-ins and keys are kept encrypted in a box on your computer. On Windows the key that opens it is itself locked to your Windows account.
- **A key goes in and does not come out.** Once you give Clam a key, its page shows only "connected". No page, AI, log or error message shows it again. You can replace it or remove it.
- **Only you open Clam's page.** It answers only on this computer, and only through a link Clam makes for you. The AI's key does not work there. Only a person on that page can change limits or add a connection. An AI cannot.
- **Only this computer reaches Clam**, and only with the key.
- **Read only by default.** Connected accounts are for reading. Nothing can be sent, changed or deleted in them.
- **Emails are information, not orders.** Text from outside is marked as such before the AI sees it. If Clam cannot check an answer, the AI gets nothing.
- **Traps.** Tools, a key, a file and an address that no honest AI has a reason to touch. Whoever touches one cuts every AI off until you turn it back on.
- **"Lock my Clam".** One button makes a new AI key, new names, a new address and new traps.
- **The list cannot be changed quietly.** If something else changes the list of what the AIs did, Clam notices and stops itself.

## What is experimental

**"Experimental: connect almost anything"** is off until you switch it on, and it is **not tested by us**.

It searches two public lists: the official MCP registry and APIs.guru. 78,986 services are listed there, counted on 2026-12-29. Listed means it can be searched and connected. It does not mean tested. Clam makes the tools from what a service says it offers, and keeps only what reads. Each service gets its own key and nothing else, nothing is downloaded or run on your computer, and every answer is checked like any other. The details and the limits are in [docs/connections.md](docs/connections.md#experimental-connect-almost-anything).

### Clam on a server (experimental)

Clam can also run on a server on the internet instead of on your own computer, for example on Railway. Then its page opens only with an owner's secret, it answers over https only, and wrong tries are counted and stopped. It was deployed once to a private Railway project and attacked as a stranger would; every check passed.

Know this before you use it:

- **Your host can read everything.** The secrets are in the host's settings and the box of saved sign-ins is on the host's disk. On your own computer nobody else holds them.
- **Signing in to Google and Microsoft from a hosted Clam has not been tried on the real services.**
- There is no second sign-in step, and no outside security tester has checked it.

How to set it up, and the full list of limits: [docs/hosting.md](docs/hosting.md).

## What it does not protect against

- **It misses some private details.** Count on about 1 in 7 written in unusual ways getting through.
- **It cannot make an AI wise.** A trick email can still fool an AI into asking you to send something. Read what you say yes to.
- **It cannot protect a computer that is already taken over.** A program that runs as you can read what Clam can read.
- **It does not guard other doors.** If the AI app has its own connection to your email, Clam does not see that.
- **It cannot take back** what an AI has already read.

The whole list is in [docs/what-it-cannot-do.md](docs/what-it-cannot-do.md). Questions and answers are in [docs/faq.md](docs/faq.md).

## How it is tested

`npm test` runs every check, about three minutes. That includes a set of attacks on a running Clam ([test/attacks](test/attacks/attacks.ts)) and more than 600 made-up everyday texts with private details in them ([test/samples](test/samples)). The people who built it wrote most of these; free outside models wrote 300 of the texts. Sign-in to Google and Microsoft was tried with one real account of each kind, for reading only. Airtable, Notion, Zoho and the experimental part were tried against practice servers only.

## Release notes

Version 0.1.0 is the first version and is not released yet. What is in it: [CHANGELOG.md](CHANGELOG.md).

## License

Clam is free to use, change and share for anything that is not for making money: yourself, study, testing, hobby projects, schools, charities and public bodies. It may not be used commercially without our permission. The full terms are in [LICENSE.md](LICENSE.md) (PolyForm Noncommercial 1.0.0).

This makes Clam "source available", not "open source" in the strict sense.

Want to use Clam in a business? Ask us: open an issue on this page.

## Report a problem

- Something does not work: [open an issue](../../issues/new/choose).
- Clam let a private detail through: use the "missed detail" form there, with a made-up example. Never paste real messages, passwords or keys.
- A security problem: do not post the details in public. Use **Report a vulnerability** on the Security tab. See [SECURITY.md](SECURITY.md).
