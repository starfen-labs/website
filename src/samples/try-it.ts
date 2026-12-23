// The code and the commands of Try it, as the home page and llms.txt show them.
export const sdk = `import OpenAI from "openai";

// Starfen on your computer. Every agent is a model.
const starfen = new OpenAI({
  baseURL: "http://127.0.0.1:7827/v1",
  // A key of its own: cargo run -- keys new --name shop
  apiKey: process.env.STARFEN_KEY,
});

// A conversation says which folder the agent works in.
const conversation = await starfen.conversations.create({
  metadata: { workspace: "~/code/shop" },
});

const response = await starfen.responses.create({
  model: "claude-code", // or "codex", "opencode"
  conversation: conversation.id,
  input: "Explain what src/pay.ts does",
});

console.log(response.output_text);`;

export const run = `git clone https://github.com/starfen-labs/starfen
cd starfen/server
cargo run -- serve   # http://127.0.0.1:7827
cargo run -- open    # in a second terminal, same folder
cargo run -- tailscale on   # for your phone, with Tailscale
cargo run -- pair    # shows the code your phone asks for`;
