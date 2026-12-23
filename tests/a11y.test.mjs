// Checks what a screen reader and a keyboard need from the built pages. Run after the build.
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
const built = pages(dist).map((file) => ({ path: `/${relative(dist, file)}`, html: readFileSync(file, "utf8") }));

const body = (html) => html.slice(html.indexOf("<body"));
const text = (html) =>
  withoutTags(html.replace(/<svg[\s\S]*?<\/svg>/g, ""))
    .replace(/&[a-z#0-9]+;/g, "x")
    .trim();
const named = (attrs, inner) => /aria-label(?:ledby)?="[^"]+"/.test(attrs) || text(inner) !== "";

test("the site is built", () => {
  assert.ok(built.length >= 3, "run the build first");
});

for (const { path, html } of built) {
  test(`${path} names every link and button`, () => {
    for (const [, attrs, inner] of body(html).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
      assert.ok(named(attrs, inner), `a link without a name: <a${attrs}>`);
    }
    for (const [, attrs, inner] of body(html).matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
      assert.ok(named(attrs, inner), `a button without a name: <button${attrs}>`);
      assert.match(attrs, /type="button"/, "buttons outside forms say they're buttons");
    }
    for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) assert.match(tag, / alt="/, `an image without alt: ${tag}`);
  });

  test(`${path} points only at what's there`, () => {
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(
      ids.filter((id, i) => ids.indexOf(id) !== i),
      [],
      "every id once",
    );
    const targets = [...html.matchAll(/aria-(?:labelledby|describedby|controls)="([^"]+)"/g)].flatMap((m) => m[1].split(" "));
    for (const id of targets) assert.ok(ids.includes(id), `aria points at a missing id: ${id}`);
    for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id), `a link to a missing id: #${id}`);
  });

  test(`${path} lets visitors stop what moves`, () => {
    assert.match(html, /<a class="skip" href="#main">/, "a skip link first");
    assert.match(html, /<main id="main">/);
    assert.match(html, /<button class="motion[^"]*" type="button" data-motion/, "a Pause motion button");
    // The header's GitHub link hides its word on small phones, so its name can't come from that word.
    assert.match(html, /<a class="code" href="[^"]+" aria-label="GitHub"[ >]/);
  });
}
