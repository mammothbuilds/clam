# How Clam compares with other MCP routers and gateways

Read on 2026-12-30 from each project's own page, which is linked. We wrote down only what the page says. "Not stated" means the page we read did not mention it. A project may do more than its page says, and pages change, so check the link before you rely on a line.

## Clam

One program on one Windows computer, for one person. The AI sees two tools. Clam hides private details it recognizes, asks before sending or deleting, keeps a record that cannot be changed quietly, has one stop button, and keeps keys encrypted. It is an early version and nobody outside has checked it.

## The others

**Docker MCP Gateway** ([repository](https://github.com/docker/mcp-gateway), [docs](https://docs.docker.com/ai/mcp-catalog-and-toolkit/mcp-gateway/))
- A local gateway between AI apps and MCP servers, run with Docker Desktop or on its own, on Linux, macOS and Windows.
- Runs each server in its own container with limited memory and processor, and no access to your files unless you give it. Clam does not do this.
- Can switch single tools on and off. An experimental "Dynamic MCP" mode lets the AI find and add tools as it goes.
- Its toolkit page says requests that contain secrets are blocked. Hiding private details and asking a person first: not stated.
- Has logging and call tracing. Handles sign-ins for the servers.
- The repository was archived (read only) when we looked. The docs were live.

**MetaMCP** ([repository](https://github.com/metatool-ai/metamcp))
- A self-hosted proxy that joins many MCP servers into one, with groups, per-tool switches and a filter for unused tools.
- Has API keys and company sign-in, and is built for teams. Clam is for one person.
- Hiding private details, checking for hidden instructions, asking a person first: not stated.
- The repository was archived (read only) when we looked.

**IBM ContextForge** ([repository](https://github.com/IBM/mcp-context-forge), [plugins](https://ibm.github.io/mcp-context-forge/using/plugins/))
- A registry and gateway that brings tools, agents and APIs behind one address. Runs from a package, in containers or on Kubernetes.
- "Virtual servers" bundle chosen tools. A plugin can filter private details, once plugins are switched on.
- Stores credentials encrypted, and has company sign-in and roles. Has tracing and a log viewer.
- Its page advises running untrusted servers in a sandbox yourself. Asking a person first: not stated.

**Microsoft MCP Gateway** ([repository](https://github.com/microsoft/mcp-gateway))
- A reverse proxy that starts and manages MCP servers on Kubernetes, with Microsoft Entra sign-in and roles.
- A shorter tool list, hiding private details, asking a person first: not stated.

**Cloudflare MCP server portals** ([docs](https://developers.cloudflare.com/cloudflare-one/access-controls/ai-controls/mcp-portals/))
- A hosted Cloudflare feature that puts several MCP servers on one address, with rules for who may use which tools.
- Can show fewer tools. Its page gives a saving of up to 5 times in tokens for one of its options. Our own figure for Clam is in the README.
- Can detect and block sensitive data through Cloudflare's other products. Logs each tool request.
- Asking a person first: not stated. It is a paid cloud service; Clam runs on your own computer.

**LiteLLM MCP gateway** ([docs](https://docs.litellm.ai/docs/mcp), [guardrails](https://docs.litellm.ai/docs/mcp_guardrail), [controls](https://docs.litellm.ai/docs/mcp_control))
- Part of the LiteLLM proxy: one address for all MCP tools, with access by key, team and organization.
- Guardrails can block or mask what a tool returns, and name hidden instructions as something to block.
- Can hand a tool call back to the calling app for approval. It has no approval page of its own.

**Lasso MCP Gateway** ([repository](https://github.com/lasso-security/mcp-gateway))
- A local gateway with plugins, started from the AI app's settings or in Docker.
- Plugins mask secrets and private details. One plugin, which needs a Lasso key, checks for hidden instructions. A scanner checks tool descriptions.
- A plugin logs requests and answers. Sign-in handling, roles, a shorter tool list, asking a person first: not stated.

**Klavis Strata** ([repository](https://github.com/Klavis-AI/klavis), [docs](https://www.klavis.ai/docs/concepts/strata))
- One MCP server that leads an AI through many tools step by step, hosted by Klavis or run locally. The AI sees six tools.
- Its page gives accuracy figures, not token figures.
- Hiding private details, asking a person first, a record of actions: not stated.
- The repository was archived (read only) when we looked.

**agentgateway** ([repository](https://github.com/agentgateway/agentgateway))
- An open proxy for MCP and agent-to-agent traffic, run on its own or on Kubernetes. A Linux Foundation project.
- Joins tools from many servers, with several kinds of sign-in, roles, content filtering and tracing.
- A shorter tool list, hiding private details, asking a person first: not stated.

## Where Clam is worse

- **Age and size.** Several of these have a company or foundation behind them and frequent releases. Clam is new.
- **Teams.** No roles, no company sign-in, no per-team rules.
- **Separation.** Clam does not run services in their own containers. Docker's gateway does.
- **Where it runs.** One Windows computer. No Linux, macOS, Kubernetes or hosted version.
- **Outside checks.** Nobody outside has checked Clam. We did not see an outside audit named on the other pages either.

## Where Clam differs

- It asks you, on its own page, before an email is sent or something is deleted.
- Its record of what the AIs did cannot be changed without Clam noticing.
- One button cuts every AI off, and traps do the same when touched.
- It needs no server, container or account.
