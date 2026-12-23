// Structured data may say only what its page shows: questions, answers, definitions, and dates.
// Run after the build.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { withoutTags } from "./html.mjs";

const dist = new URL("../dist/", import.meta.url).pathname;
const pages = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return name.endsWith(".html") ? [path] : [];
  });

const entities = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#39": "'", "#x27": "'" };
const plain = (text) =>
  text
    .replace(/&(amp|lt|gt|quot|nbsp|#39|#x27);/g, (_, name) => entities[name])
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// What a visitor reads: the body without its scripts, styles, and pictures, and without tags.
const shown = (html) =>
  plain(
    withoutTags(
      html.replace(/<head>[\s\S]*?<\/head>/, " ").replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, " "),
    ),
  );

const said = (graph) =>
  graph.flatMap((node) => {
    if (node["@type"] === "FAQPage") {
      return node.mainEntity.flatMap((item) => [item.name, item.acceptedAnswer.text]);
    }
    if (node["@type"] === "DefinedTerm") return [node.description];
    return [];
  });

const built = pages(dist).map((file) => ({ path: `/${relative(dist, file)}`, html: readFileSync(file, "utf8") }));
const withData = built.filter(({ html }) => /"@type":"(FAQPage|DefinedTerm)"/.test(html));

test("some page has questions or a definition in its structured data", () => {
  assert.ok(withData.length >= 1, "run the build first");
});

for (const { path, html } of withData) {
  test(`${path} shows each question, answer, and definition its structured data gives`, () => {
    const data = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
    const text = shown(html);
    for (const line of said(JSON.parse(data)["@graph"])) {
      assert.ok(text.includes(plain(line)), `not on the page: ${line}`);
    }
  });
}

// Google asks that a page show its date, not only give it in structured data.
for (const { path, html } of built) {
  const modified = html.match(/"dateModified":"([^"]+)"/)?.[1];
  if (!modified) continue;
  test(`${path} shows the day it last changed`, () => {
    assert.match(html, new RegExp(`<time datetime="${modified}"[^>]*>[^<]+</time>`));
  });
}
