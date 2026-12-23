// House rules for the words on the built pages, checked here so no one has to read for them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { untouched } from "../integrations/proper-names.mjs";
import { withoutTags } from "./html.mjs";

const dist = new URL("../dist/", import.meta.url).pathname;
const pages = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return name.endsWith(".html") ? [path] : [];
  });
const built = pages(dist).map((file) => ({ path: `/${relative(dist, file)}`, html: readFileSync(file, "utf8") }));
const shown = (html) => withoutTags(html.replace(untouched, " ")).replace(/&nbsp;/g, "\u00a0");
const words = (part) => part.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;

test("the site is built", () => {
  assert.ok(built.length >= 3, "run the build first");
});

for (const { path, html } of built) {
  // Marks of a page made from a template: meta strings with middle dots, arrows after links, labels in capitals.
  test(`${path} has none of a template's marks`, () => {
    assert.doesNotMatch(shown(html), /\u00b7/, "a middle dot joins a string of facts");
    const links = [...html.matchAll(/<(a|button)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(([, , inner]) => shown(inner).trim());
    assert.deepEqual(links.filter((label) => /(→|->|›|»)$/.test(label)), [], "an arrow follows a link's words");
    const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
    assert.doesNotMatch(css, /text-transform:\s*uppercase/, "words are set in capitals");
  });
}

// Titles and introductions break where their sense does: .verse is a line of its own, .sentence a phrase kept whole.
test("the home page's titles and introductions say where they break", () => {
  const html = built.find(({ path }) => path === "/index.html").html;
  const parts = [
    ...[...html.matchAll(/<h2 class="title"[^>]*>([\s\S]*?)<\/h2>/g)].map(([, inner]) => [inner, 5]),
    ...[...html.matchAll(/<p class="(?:intro|lead)\b[^"]*"[^>]*>([\s\S]*?)<\/p>/g)].map(([, inner]) => [inner, 9]),
  ];
  assert.ok(parts.length >= 12, "the titles and introductions are missing");
  const loose = parts
    .filter(([inner, many]) => words(inner) >= many && !/class="(?:verse|sentence|lead-line)\b/.test(inner))
    .map(([inner]) => shown(inner).trim().slice(0, 60));
  assert.deepEqual(loose, [], "these break wherever the width ends");
});
