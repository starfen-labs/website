// Checks the built site the way a search engine and a link preview read it. Run after the build.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const dist = new URL("../dist/", import.meta.url).pathname;
const config = readFileSync(new URL("../astro.config.mjs", import.meta.url), "utf8");
const site = config.match(/const site = "([^"]+)"/)[1];

const pages = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return name.endsWith(".html") ? [path] : [];
  });

const meta = (html, key) =>
  html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`))?.[1];
const all = (html, pattern) => [...html.matchAll(pattern)].map((m) => m[1]);
const route = (file) => `/${relative(dist, file).replace(/index\.html$/, "").replace(/\.html$/, "")}`;

const built = pages(dist).map((file) => ({ file, path: route(file), html: readFileSync(file, "utf8") }));
const hidden = (page) => /<meta name="robots" content="noindex"/.test(page.html);

test("the site is built", () => {
  assert.ok(built.length >= 3, "run the build first");
});

for (const page of built) {
  test(`${page.path} reads well in search results and previews`, () => {
    const { html } = page;
    assert.match(html, /<html lang="en">/);
    assert.equal(all(html, /<h1[ >]/g).length, 1, "one h1");

    const title = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? "";
    assert.ok(title.length >= 20 && title.length <= 65, `title of ${title.length}: ${title}`);
    const description = meta(html, "description") ?? "";
    assert.ok(description.length >= 70 && description.length <= 165, `description of ${description.length}`);

    for (const key of ["og:title", "og:description", "og:image", "twitter:card"]) {
      assert.ok(meta(html, key), `${key} is there`);
    }
    assert.ok(meta(html, "og:image").startsWith(site), "the preview image has a whole address");
    assert.ok(existsSync(join(dist, "og.jpg")), "the preview image is built");

    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    if (hidden(page)) {
      assert.equal(canonical, undefined, "a hidden page has no canonical link");
      assert.equal(meta(html, "og:url"), undefined, "nor an address for previews");
    } else {
      assert.equal(canonical, new URL(page.path, site).href);
      assert.equal(meta(html, "og:url"), canonical, "previews link where search results do");
    }

    const data = all(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g);
    assert.equal(data.length, 1, "one block of structured data");
    const graph = JSON.parse(data[0]);
    assert.equal(graph["@context"], "https://schema.org");
    assert.ok(graph["@graph"].some((node) => node["@type"] === "Organization"));
  });

  test(`${page.path} links only to pages that exist`, () => {
    const links = all(page.html, /href="(\/[^"#?]*)/g).filter((href) => !href.startsWith("//"));
    for (const href of links) {
      const file = href.endsWith("/") ? join(dist, href, "index.html") : join(dist, href);
      assert.ok(existsSync(file), `${page.path} links to ${href}, which isn't built`);
    }
  });
}

test("words never run together where tags meet", () => {
  // Search engines and screen readers read the text without the layout, so "Agent<small>Done" is one word.
  const inline = String.raw`(?:</?(?:span|a|strong|em|b|i|small|code|abbr|mark|kbd)\b[^>]*>)+`;
  const glued = new RegExp(String.raw`[\w.,:;!?’)]${inline}[\w(]`, "g");
  for (const { path, html } of built) {
    const body = html.replace(/<head>[\s\S]*?<\/head>/, " ").replace(/<(script|style|svg|pre)\b[\s\S]*?<\/\1>/g, " ");
    const found = [...body.matchAll(glued)].map(([match]) => match.replace(/<[^>]+>/g, "|"));
    assert.deepEqual(found, [], path);
  }
});

test("labels in pictures are words of their own", () => {
  // A picture's labels are read one after another as text, so "Personal Agent" and "Claude Code" need a space between.
  for (const { path, html } of built) {
    const glued = [...html.matchAll(/<\/text>(?:<(?!text\b)[^>]+>)*<text\b/g)].map(([match]) => match);
    assert.deepEqual(glued, [], path);
  }
});

test("the sitemap lists every page that may be found, and no other", () => {
  const index = readFileSync(join(dist, "sitemap-index.xml"), "utf8");
  assert.match(index, /sitemap-0\.xml/);
  const listed = all(readFileSync(join(dist, "sitemap-0.xml"), "utf8"), /<loc>([^<]+)<\/loc>/g).sort();
  const wanted = built.filter((page) => !hidden(page)).map((page) => new URL(page.path, site).href).sort();
  assert.deepEqual(listed, wanted);
});

// Cloudflare serves each page at its address with a final slash and sends any other form there.
test("links within the site use each page's own address", () => {
  for (const { path, html } of built) {
    for (const href of all(html, /href="([^"]+)"/g)) {
      const own = href.startsWith(site) ? href.slice(site.length) || "/" : href;
      if (!own.startsWith("/") || own.startsWith("//")) continue;
      const bare = own.split(/[#?]/)[0];
      assert.ok(bare.endsWith("/") || /\.[a-z0-9]+$/i.test(bare), `${path} links to ${href}`);
    }
  }
});

test("robots.txt lets everyone in and points to the sitemap", () => {
  const robots = readFileSync(join(dist, "robots.txt"), "utf8");
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m);
  assert.ok(robots.includes(`Sitemap: ${site}/sitemap-index.xml`));
});

// Search engines render in a window as tall as the page, without scrolling. A screen-high part
// would grow with that window, and keep all below it from coming into view (see index.astro).
test("a window as tall as the page doesn't make the hero as tall as the window", () => {
  const home = built.find((page) => page.path === "/");
  const css = [...home.html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
  const grows = /\.hero\[[^\]]+\]\{[^}]*min-height:max\(100svh/.test(css);
  const capped = /@media \(min-height:\s*1800px\)\{\.hero\[[^\]]+\]\{min-height:1200px\}/.test(css);
  assert.ok(!grows || capped, "the hero needs a cap for very tall windows");
});
