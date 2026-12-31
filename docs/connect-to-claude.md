# Connect Clam to Claude

Clam is built for Claude Code: the Code tab of the Claude app, and the `claude` command.

**In every chat (the easy way).** With Clam running, run this once in Clam's folder:
```powershell
npm run connect-claude
```
It adds Clam to Claude Code's connections for your whole Windows account, and keeps a copy of Claude Code's settings from before. The key is not in that entry and is not shown: Claude Code asks a small script of Clam's for it each time. Start a new chat and ask "What can you do with clam?". Chats that were already open do not see it.

**In one folder only.** Open Clam's folder in Claude Code and allow the "clam" connection. Clam wrote its address in `.mcp.json` when it started; the key is not in there.

After "Lock my Clam", run `npm run connect-claude` again and start a new chat, because the old address and key no longer work. For another AI app, `npm run where` shows the address.

What Clam lets through goes to Claude, which runs at Anthropic's computers. That is what using Clam with Claude means. That includes what it reads in the accounts you connect.

Not listed: the Chat tab of the Claude app. It has not been seen working with Clam.

Good first questions, and the trick emails hidden in the made-up mailbox, are in [src/pretend](../src/pretend/README.md).
