# Questions and answers

**What is Clam?** A small program between an AI app and your email, calendar and files. It checks every answer before the AI gets it.

**Why not just trust the AI app?** What the AI never receives, it cannot leak.

**Does Clam send my data anywhere?** No. It talks to the AI app you connect and, to the accounts you connect. What the AI app does with the answers follows that app's own rules.

**Can the AI turn Clam off or change its limits?** Not through Clam. The stop button and limits are on Clam's page, which opens only with a link Clam makes on this computer. An AI that can run programs on this computer is a different matter: it could close Clam like any other program.

**Which AI apps work?** It is built for Claude Code. Claude Code connects to it, but a whole chat through Clam has not been tried yet. Others that speak MCP may work.

**Do I need Windows?** For now, yes.

**Why does the AI see only two tools?** It asks for what it needs and gets only the tools that fit, instead of a long list.

**Can the AI say yes for me?** Not through Clam. A yes only counts on Clam's page, and the AI's key does not open that page.

**An AI can read Clam's code. Does it then know how to get past it?** It knows how Clam works, but not your keys. Those are random, made on your computer, and in no code. Clam is built so that this is enough.

**What does "Lock my Clam" do?** It makes a new key for the AIs, new tool names, a new address and new traps. Every AI has to connect again. Your Google and Microsoft sign-ins stay. Use it when you think somebody saw the key.

**What if a trap goes off by mistake?** Clam's page says so. Press "Turn it back on". Clam then makes new traps.

**What is a stand-in?** Text such as `{{SSN_ab2cd}}` in place of the real thing. The same detail gets the same stand-in, so the AI can still tell that two emails are about one person.

**What if Clam misses something?** Press stop, then tell us as [SECURITY.md](../SECURITY.md) says.

**Does Clam see my Google or Microsoft password?** No. You type it on their page. They give Clam a key of its own, which stays in the locked box and never goes to the AI. Clam asks to read only. Google and Microsoft then refuse to let it send, change or delete, and so does Clam.

**How do I take that away again?** Press Disconnect. Clam forgets the key and tells Google to end it. Microsoft has no way for Clam to do that, so also remove Clam in your Microsoft account's settings.

**What is kept on my computer?** A locked box in the `data` folder: the keys, your settings, and the list of what the AIs did (time, tool, result and how many details were hidden, never what was asked or answered). The keys in it are locked by your Windows account. Delete the folder and it is gone.
