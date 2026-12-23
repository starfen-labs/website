import type { APIRoute } from "astro";
import { run, sdk } from "../samples/try-it";

const repository = "https://github.com/starfen-labs/starfen";

// What Starfen is and how to use it, for AI agents and their tools, as llmstxt.org lays it out.
export const GET: APIRoute = ({ site }) => {
  const at = (path: string) => new URL(path, site).href;
  const text = `# Starfen

> Starfen is an Open Agent Environment (OAE): open source, MIT licensed, and self-hosted. It runs on your own computer, and lets you reach Claude Code, Codex, OpenCode, and a Personal Agent from your phone, your laptop, or a script.

Starfen is an environment for AI agents, not an agent framework, a model provider, or an orchestrator. Each agent stays independent, works next to your files, and is reached through open standards:

- OpenAI's Responses API. Every agent is a model, \`personal\`, \`claude-code\`, \`codex\`, or \`opencode\`, so any OpenAI SDK is a Starfen client.
- WebDAV for files, with the key sent as a Bearer token.
- MCP for services, and Agent Skills for skills.

The Personal Agent comes with Starfen, remembers you, and works in a computer of its own. Working Agents are Claude Code, Codex, and OpenCode, with their own models and logins. Each device or script gets a key of its own, which does only what you allow. Phones reach Starfen through Tailscale, over HTTPS.

Starfen runs on macOS today, from source. To run it, with Rust installed:

\`\`\`sh
${run}
\`\`\`

Then any OpenAI SDK reaches its agents:

\`\`\`ts
${sdk}
\`\`\`

## Docs

- [What is an Open Agent Environment](${at("/open-agent-environment")}): how an OAE differs from an IDE and an ADE, and what Starfen gives agents.
- [Starfen on GitHub](${repository}): the source, MIT licensed.
- [The server's README](${repository}/blob/main/server/README.md): how to run the server, its API, and the path of a request.

## Optional

- [Starfen](${at("/")}): the home page, with the roadmap.
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
