import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { withoutTags } from "./html.mjs";

const dist = new URL("../dist", import.meta.url).pathname;
const text = readFileSync(join(dist, "llms.txt"), "utf8");

// llmstxt.org: a title, a summary in a quote, details without headings, then lists of links.
test("llms.txt is laid out as llmstxt.org says", () => {
  assert.match(text, /^# Starfen\n\n> \S[^\n]+\n\n/);
  const sections = [...text.matchAll(/^## (.+)$/gm)].map(([, name]) => name);
  assert.deepEqual(sections, ["Docs", "Optional"]);
  for (const part of text.split(/^## .+$/m).slice(1)) {
    for (const line of part.trim().split("\n")) assert.match(line, /^- \[[^\]]+\]\(https:\/\/[^)]+\): \S/);
  }
  assert.doesNotMatch(text.split(/^## /m)[0].slice(2), /^#/m, "no headings before the lists");
});

test("llms.txt tells how to run Starfen and reach its agents, as the home page does", () => {
  const home = readFileSync(join(dist, "index.html"), "utf8");
  for (const said of ["cargo run -- serve", "cargo run -- pair", 'baseURL: "http://127.0.0.1:7827/v1"', 'model: "claude-code"']) {
    assert.ok(text.includes(said), said);
    assert.ok(withoutTags(home).replaceAll("&quot;", '"').includes(said), `the home page says ${said}`);
  }
});

test("llms.txt links to pages that are built, and is plain text", () => {
  const site = new URL("https://starfenlabs.com");
  for (const [, href] of text.matchAll(/\]\((https:\/\/[^)]+)\)/g)) {
    const url = new URL(href);
    if (url.host !== site.host) continue;
    const path = url.pathname;
    assert.ok(existsSync(join(dist, path, "index.html")) || existsSync(join(dist, `${path}.html`)), href);
  }
  assert.match(text, /^[\x09\x0a\x20-\x7e]*$/, "only plain characters, no no-break spaces or arrows");
  assert.doesNotMatch(readFileSync(join(dist, "sitemap-0.xml"), "utf8"), /llms\.txt/);
});
