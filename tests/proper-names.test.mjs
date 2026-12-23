// Proper names never break across lines (integrations/proper-names.txt): the list, the binding, and the pages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { bind, properNames, untouched } from "../integrations/proper-names.mjs";
import { withoutTags } from "./html.mjs";

test("the list holds names of two words or more, each once", () => {
  assert.ok(properNames.length >= 10, "the list is missing");
  for (const name of properNames) {
    assert.match(name, /^\S+( \S+)+$/, `"${name}" should be words with one space between each`);
  }
  assert.equal(new Set(properNames).size, properNames.length, "a name is listed twice");
});

test("binding joins a name's words in text, and leaves the rest as it is", () => {
  const page = [
    "<html><head><title>Claude Code</title></head><body>",
    "<h2>An Open Agent Environment, with Claude Code</h2>",
    '<p title="Claude Code">Claude Code, the Personal Agent\'s files, Working Agents, an Open',
    "  Agent Environment, and Claude Codex.</p>",
    "<pre>Claude Code</pre><code>Claude Code</code><script>'Claude Code'</script></body></html>",
  ].join("\n");
  const nb = "\u00a0";
  assert.equal(
    bind(page),
    [
      "<html><head><title>Claude Code</title></head><body>",
      `<h2>An Open Agent Environment, with Claude${nb}Code</h2>`,
      `<p title="Claude Code">Claude${nb}Code, the Personal${nb}Agent's files, Working${nb}Agents, an Open${nb}Agent${nb}Environment, and Claude Codex.</p>`,
      "<pre>Claude Code</pre><code>Claude Code</code><script>'Claude Code'</script></body></html>",
    ].join("\n"),
  );
});

const dist = new URL("../dist/", import.meta.url).pathname;
const pages = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return name.endsWith(".html") ? [path] : [];
  });
const built = pages(dist).map((file) => ({ path: `/${relative(dist, file)}`, html: readFileSync(file, "utf8") }));

test("the site is built", () => {
  assert.ok(built.length >= 3, "run the build first");
});

// Checked on its own terms, not by the binding's code: no name keeps a plain space, but in titles,
// one of three words or more may.
const plain = (html) => withoutTags(html).replace(/&nbsp;/g, "\u00a0");
const loose = (text, names) =>
  names.flatMap((name) => {
    const pattern = new RegExp(`\\b${name.split(" ").join("[ \\t\\r\\n]+")}(?=s?\\b)`, "g");
    return [...text.matchAll(pattern)].map(([found]) => found.replace(/\s+/g, " "));
  });
for (const { path, html } of built) {
  test(`${path} keeps its proper names on one line`, () => {
    const titles = [];
    const rest = html.replace(untouched, " ").replace(/<(h[1-6])\b[\s\S]*?<\/\1>/g, (title) => {
      titles.push(title);
      return " ";
    });
    const short = properNames.filter((name) => name.split(" ").length < 3);
    assert.deepEqual([...loose(plain(rest), properNames), ...loose(plain(titles.join(" ")), short)], []);
  });
}
