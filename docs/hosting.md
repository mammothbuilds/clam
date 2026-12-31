# Clam on a server (experimental)

Clam was built for one computer that only answers to itself. This page is about
running it on a server on the internet instead, such as Railway. It is newer and
less tested than the Windows way. Read "What is still not safe" before you use it.

## What changes when Clam is hosted

Clam is hosted only when `CLAM_HOSTED=1` is set. Then:

- **An owner's secret comes first.** Clam's page shows a stranger one thing: a box
  for the owner's secret. Nothing else on the page answers without it.
- **https only.** Anything that did not reach the host over https is refused. The
  cookie is marked so a browser only sends it over https.
- **Its own name only.** A request for another name is refused.
- **Wrong tries are counted.** Five wrong owner's secrets, or ten wrong AI keys,
  from one source and that source waits 15 minutes.
- **The AI's door refuses web pages.** A request that says it comes from a web
  page is turned away, with or without the key.
- **Sign-ins come back to the public address.** The steps on the page show
  `https://your-name/connect/...` in place of the localhost addresses.
- **The stop button, the traps, the yes/no buttons and the record work as before.**
- **Windows-only parts are skipped:** the browser is not opened, the AI's key is
  not written into a Windows account, and `.mcp.json` is not changed.

## The settings

| Setting | What it is |
|---|---|
| `CLAM_HOSTED` | `1` |
| `CLAM_OWNER_SECRET` | What you type to open Clam's page. At least 32 characters, made by chance. |
| `CLAM_KEY` | The key your AI app sends. At least 32 characters, made by chance. |
| `CLAM_MASTER_KEY` | 64 hex characters. Locks the box of saved sign-ins. Lose it and the box cannot be opened. |
| `CLAM_DATA` | The folder on the saved disk, `/data` in the container. |
| `CLAM_PUBLIC_HOST` | Clam's public name, such as `clam.example.com`. On Railway, `RAILWAY_PUBLIC_DOMAIN` is used when this is not set. |
| `PORT` | Set by the host. |

Clam will not start when the owner's secret is missing, short, or the same as one
of the other two, or when it has no public name.

## Nobody can claim your Clam before you

A new address is public from the first second. Clam never has a moment when it
waits for "whoever comes first": the owner's secret is made before Clam starts,
and it is only in your host's settings. A stranger who finds the address first
sees the box for the secret and nothing else.

## On Railway

Railway builds Clam from the `Dockerfile` in this folder. Generate the public domain before the first start, or Clam stops and says it has no public name. There is no Railway
settings file here: Railway's own page says those stop being read on 2027-01-01.
The settings below are made once, in Railway's template screen.

**Variables**

| Name | Value |
|---|---|
| `CLAM_OWNER_SECRET` | `${{secret(48)}}` |
| `CLAM_KEY` | `${{secret(64, "abcdef0123456789")}}` |
| `CLAM_MASTER_KEY` | `${{secret(64, "abcdef0123456789")}}` |

Railway makes these by chance when somebody deploys, so they never pass through
anybody's hands. `CLAM_HOSTED` and `CLAM_DATA` are already set by the `Dockerfile`.

**Settings**

- Public networking: HTTP.
- Healthcheck path: `/health`.
- Volume: attach one, mount path `/data`.

**After the first start**

1. Open the service's Variables. Copy `CLAM_OWNER_SECRET` and `CLAM_KEY` into
   your password manager.
2. Open your Clam's address and type the owner's secret.
3. Follow "Connect to Claude" on the page.

If Clam has no public name yet when it first starts, it stops with a line saying
so. Generate the domain in Railway and start it again.

**What it costs** (Railway's price page, read 2026-12-30): a small Clam that is
always on uses about $3 of Railway's resources a month. Railway's Hobby plan is
$5 a month and includes $5 of use, so the bill is $5 a month. The free plan puts
a service to sleep and its disk is too small, so it does not fit.

**The button** (works only once the template is published; `TEMPLATE_CODE` is
the code Railway gives it):

```md
[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/template/TEMPLATE_CODE?utm_medium=integration&utm_source=button&utm_campaign=clam)

Mammoth Dev earns from Railway if you use this link.
```

## What was tried on Railway

On 2026-12-31 this was deployed once to a private Railway project and attacked
over the internet as a stranger would. The container built and ran, the saved
disk kept Clam's state across a restart, plain http was sent on to https, and
every check passed: the page and its 15 actions refused a stranger, the AI's
door refused wrong keys and web pages, and wrong tries were stopped after five
and ten. A caller could not dodge the wait by claiming another address in a
header: Railway overwrites it. No secret showed up in any answer or in the log.

## What is still not safe

- **Your host can read everything.** The three secrets are in the host's
  settings and the box is on the host's disk. Whoever can open your project
  there, and the host itself, can read your saved sign-ins. On your own computer
  nobody else holds them.
- **The secrets stay readable in the host's settings** unless you seal them
  there. They are not "shown once".
- **One owner's secret, no second step.** There is no code from a phone. Whoever
  has the secret is the owner.
- **Signing in to Google and Microsoft from a hosted Clam has not been tried on
  the real services.** They treat a public address differently from a local one
  and may need a different kind of app registration.
- **Not checked by an outside security tester.**
