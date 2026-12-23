// What lets a page show itself quickly, checked in the built site. Run after the build.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { modules } from "../integrations/module-preload.mjs";

const dist = new URL("../dist/", import.meta.url).pathname;
const pages = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return name.endsWith(".html") ? [path] : [];
  });
const built = pages(dist).map((file) => ({ path: `/${relative(dist, file)}`, html: readFileSync(file, "utf8") }));

for (const { path, html } of built) {
  test(`${path} asks for every module it runs at the top of its head`, () => {
    const styles = html.indexOf("<style");
    for (const address of modules(html, dist)) {
      const at = html.indexOf(`<link rel="modulepreload" href="${address}">`);
      assert.ok(at > 0, `${address} is preloaded`);
      assert.ok(styles < 0 || at < styles, `${address} is asked for before the styles`);
    }
  });

  // A browser takes the largest thing painted as the page's main content, and only once it's painted at all.
  test(`${path} never starts its headline fully transparent`, () => {
    for (const [, frames] of html.matchAll(/@keyframes hero-in\{(.*?\})\}/g)) {
      assert.doesNotMatch(frames, /(?:0%|from)\{[^}]*opacity:0(?![.\d])/, "the headline would wait for its entrance");
    }
  });
}
