import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const dist = new URL("../dist/", import.meta.url).pathname;
const pages = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return name.endsWith(".html") ? [path] : [];
  });
const built = pages(dist).map((file) => {
  const html = readFileSync(file, "utf8");
  const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
  return { path: `/${relative(dist, file)}`, css, html };
});

test("the site is built", () => {
  assert.ok(built.length >= 3, "run the build first");
});

for (const { path, css } of built) {
  test(`${path} has CSS that Safari 15 and up can read`, () => {
    const plain = [...css.matchAll(/(?<!-webkit-)backdrop-filter:([^;}]+)/g)].map((m) => m[1]);
    const prefixed = [...css.matchAll(/-webkit-backdrop-filter:([^;}]+)/g)].map((m) => m[1]);
    assert.deepEqual(prefixed, plain, "the glass blurs in Safari before 18 only with -webkit-backdrop-filter");
    assert.doesNotMatch(css, /@media[^{]*\(width\s*[<>]/, "media queries in range syntax are lost before Safari 16.4");
    const first = css.match(/--spring:([^;}]+)/)?.[1];
    if (first) assert.doesNotMatch(first, /^linear\(/, "linear() only inside @supports: Safari before 17.2 drops it");
  });
}

// Two parts with the same name stop a page change's glide, so a name goes only to a part found by an
// element or an attribute: a class such as .bar is used by more than one part.
for (const { path, css } of built) {
  test(`${path} gives each name for page changes to one part`, () => {
    const named = [...css.matchAll(/([^{}]+)\{[^{}]*view-transition-name:\s*([\w-]+)/g)]
      .filter(([, , name]) => name !== "none" && name !== "auto")
      .map(([, selector]) => selector.trim());
    assert.ok(named.length > 0, "the bar should be named");
    for (const selector of named) assert.doesNotMatch(selector.replace(/\[data-astro-cid-\w+\]/g, ""), /\.[a-z]/i, selector);
  });
}

// On iPhone, Safari puts a part as tall as a page, named on its own, in the wrong place while pages
// change. So the page moves as one picture of the screen, and only the bar has a name.
for (const { path, css } of built) {
  test(`${path} moves between pages as one picture`, () => {
    const names = [...css.matchAll(/view-transition-name:\s*([\w-]+)/g)].map((match) => match[1]);
    assert.deepEqual([...new Set(names)].filter((name) => name !== "none"), ["bar"]);
    assert.match(css, /::view-transition-new\(root\)\{[^}]*animation:\s*page-in/);
  });
}

// A color-mix() with var() in it passes parsing everywhere, then leaves Safari before 16.2 nothing at all,
// not the declaration before it. So it goes inside @supports (color: color-mix(...)).
for (const { path, css } of built) {
  test(`${path} mixes colors with variables only where color-mix() is known`, () => {
    const asked = [...css.matchAll(/@supports\s*\(color:\s*color-mix\([^{]*\{/g)].map((start) => {
      let depth = 1;
      let at = start.index + start[0].length;
      while (depth && at < css.length) depth += { "{": 1, "}": -1 }[css[at++]] ?? 0;
      return [start.index, at];
    });
    for (const one of css.matchAll(/[^;{}]+/g)) {
      if (!one[0].includes("color-mix(") || !one[0].includes("var(")) continue;
      const inside = asked.some(([from, to]) => one.index > from && one.index < to);
      assert.ok(inside, `outside @supports: ${one[0].trim().slice(0, 90)}`);
    }
  });
}

// Pause and Play set a loop's rounds by script, which CSS can't undo, so with reduced motion each endless
// loop needs its own `animation: none`, by the same selector and after it, or it repeats every millisecond.
for (const { path, css } of built) {
  test(`${path} stops every endless loop with reduced motion`, () => {
    const selectors = (list) => list.split(/,(?![^(]*\))/).map((one) => one.trim());
    const stops = [...css.matchAll(/@media \(prefers-reduced-motion:\s*reduce\)\{((?:[^{}]+\{[^{}]*\})+)\}/g)].flatMap(
      (block) =>
        [...block[1].matchAll(/([^{}]+)\{([^{}]*)\}/g)]
          .filter((rule) => /animation:\s*none/.test(rule[2]))
          .flatMap((rule) => selectors(rule[1]).map((selector) => ({ selector, at: block.index }))),
    );
    for (const loop of css.matchAll(/([^{}]+)\{[^{}]*animation(?:-iteration-count)?:[^;}]*infinite[^}]*\}/g)) {
      for (const selector of selectors(loop[1])) {
        const stopped = stops.some((stop) => stop.selector === selector && stop.at > loop.index);
        assert.ok(stopped, `${selector} goes on looping with reduced motion`);
      }
    }
  });
}

// A page opened at a #part is there at once, so the page never scrolls smoothly; links in it glide by script.
for (const { path, css, html } of built) {
  test(`${path} pauses loops where they are`, () => {
    // Pressing Pause is motion.ts's: a style rule for every [data-still] would jump each loop to its end.
    assert.doesNotMatch(css, /\[data-still\][^{]*\{[^}]*animation-iteration-count/, "the one-round rule is for a page that opens still");
    assert.match(css, /\[data-still="?opened"?\][^{]*\{[^}]*animation-iteration-count:\s*1/, "a page that opens still lets loops play once");
    assert.match(html, /setAttribute\("data-still",\s*"opened"\)/, "the page opens still by the remembered choice");
  });
}

for (const { path, css } of built) {
  test(`${path} opens at its #part at once`, () => {
    assert.doesNotMatch(css, /scroll-behavior:\s*smooth/);
  });
}

// What starts unseen must wait for the reveal class, which only a script sets, and only with motion
// (Base.astro). Otherwise, without scripts or with less motion, it would never be seen. Not these:
const unseenByDesign = [
  ".bar:before", // the bar's glass, shown once the page scrolls
  ".bar:after", // the dim behind the open menu
  ".sheet", // the menu, opened by its button
  ".sheet ul,.sheet-tools", // the menu's links and its Pause, which follow it in
  ":root[data-sky=day] .moon,:root:not([data-sky=day]) .sun", // the sky switch's other icon, turned away
  ".copy-done", // the copy button's check, shown once it has copied
  ".copy-label", // the copy button's "Copied"
  "[data-done] .copy-to", // the copy button's icon, while it says "Copied"
  ".island .face.tucked", // the island's faces not in use; the island is decoration
  ".sky", // the aurora, drawn by WebGL
  ".ask-buttons .yes:after", // the glow around the Allow button
];

for (const { path, css } of built) {
  test(`${path} keeps nothing unseen for good without scripts`, () => {
    const rules = css.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
    for (const [, selector, body] of rules.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/(^|;)opacity:0(?![.\d])/.test(body)) continue;
      const plain = selector.trim().replace(/\[data-astro-cid-\w+\]/g, "");
      assert.ok(plain.startsWith(".reveal ") || unseenByDesign.includes(plain), `${plain} starts unseen`);
    }
  });
}

// High-contrast modes (forced colors) paint over backgrounds and drop shadows. What only those
// draw needs an outline there, or a color of the reader's theme, or it's gone.
const forcedRules = (css) =>
  [...css.matchAll(/@media \(forced-colors:\s*active\)\{((?:[^{}]*\{[^{}]*\})*)\}/g)]
    .flatMap((m) => [...m[1].matchAll(/([^{}]+)\{([^{}]*)\}/g)])
    .map(([, selector, body]) => ({ selector: selector.replace(/\[data-astro-cid-\w+\]/g, ""), body }));

for (const { path, css } of built) {
  test(`${path} keeps its shapes in high-contrast modes`, () => {
    const rules = forcedRules(css);
    const has = (part, property) =>
      rules.some(({ selector, body }) => selector.split(",").some((s) => s.trim() === part) && body.includes(property));
    for (const [part, property] of [
      [".sky", "display:none"],
      [".glass", "border:"],
      [".button", "border:"],
      [".menu", "border:"],
      [".sheet", "border:"],
      [".menu i", "background:"],
    ]) {
      assert.ok(has(part, property), `${part} needs ${property} under forced-colors`);
    }
  });
}

// The built CSS as style rules, each with the at-rules it sits in, and its selectors without Astro's scope.
const rules = (css) => {
  const found = [];
  const open = [];
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === "{") {
      open.push(css.slice(start, i).trim());
      start = i + 1;
    } else if (css[i] === "}") {
      const prelude = open.pop();
      if (prelude && !prelude.startsWith("@")) {
        const selectors = prelude.split(/,(?![^(]*\))/).map((one) => one.replace(/\[data-astro-cid-\w+\]/g, "").trim());
        found.push({ selectors, body: css.slice(start, i), within: open.filter((at) => at.startsWith("@")) });
      }
      start = i + 1;
    }
  }
  return found;
};
const sets = (body, property) => new RegExp(`(^|;)${property}:`).test(body);

// A part with the night's colors under a day sky needs the night's text color too, or its words are dark on dark.
for (const { path, css } of built) {
  test(`${path} gives each part with colors of its own its text color`, () => {
    const all = rules(css);
    const own = all.filter(({ body }) => sets(body, "--fg")).flatMap(({ selectors }) => selectors);
    const lacking = own
      .filter((selector) => !selector.startsWith(":root"))
      .filter((selector) => !all.some(({ selectors, body }) => selectors.includes(selector) && sets(body, "color")));
    assert.deepEqual([...new Set(lacking)], [], "these set --fg but not color");
  });
}

// Each rule that paints see-through glass needs its own Reduce transparency rule, or it wins, as #agents .glass did.
const opaque = (value) => {
  const layers = value.split(/,(?![^(]*\))/);
  const base = layers[layers.length - 1].trim();
  return /^(rgb\(var\(--[\w-]+\)\)|#[0-9a-f]{3}|#[0-9a-f]{6}|rgb\(\d+ \d+ \d+\))$/i.test(base);
};
for (const { path, css, html } of built) {
  test(`${path} turns every see-through glass solid with Reduce transparency`, () => {
    const glass = [...html.matchAll(/<(\w+)\b[^>]*\bclass="([^"]*\bglass\b[^"]*)"/g)].map(([, tag, list]) => ({ tag, list: list.split(/\s+/) }));
    const paintsGlass = (selector) => {
      const last = selector.split(/\s*[\s>+~]\s*(?![^[(]*[\])])/).pop();
      if (last.includes("::")) return false;
      const tag = last.match(/^[a-z][\w-]*/)?.[0];
      const classes = [...last.matchAll(/\.([\w-]+)/g)].map(([, name]) => name);
      return classes.length > 0 && glass.some((part) => (!tag || part.tag === tag) && classes.every((name) => part.list.includes(name)));
    };
    const all = rules(css);
    const background = (body) => body.match(/(?:^|;)background(?:-color)?:([^;]*)/)?.[1];
    const solid = all.filter(({ within }) => within.some((at) => /prefers-reduced-transparency:\s*reduce/.test(at)));
    const covered = new Set(solid.filter(({ body }) => background(body)).flatMap(({ selectors }) => selectors));
    const seeThrough = all
      .filter(({ within }) => !within.some((at) => /prefers-reduced-transparency|print|forced-colors/.test(at)))
      .filter(({ body }) => background(body) && !opaque(background(body)))
      .flatMap(({ selectors }) => selectors.filter(paintsGlass));
    assert.ok(covered.has(".glass"), "the glass should turn solid with Reduce transparency");
    assert.deepEqual([...new Set(seeThrough.filter((selector) => !covered.has(selector)))], [], "these stay see-through");
  });
}

for (const { path, css } of built) {
  test(`${path} follows Increase contrast and Reduce transparency`, () => {
    const more = css.match(/@media \(prefers-contrast:\s*more\)\{:root[^{]*\{([^}]*)\}(.*?)\}\}/);
    assert.match(more?.[1] ?? "", /--fg-2:/, "quieter text should get brighter with Increase contrast");
    assert.match(more?.[2] ?? "", /\[data-sky="?day"?\]\{[^}]*--fg-2:/, "by day too");
    const solid = css.match(/@media \(prefers-reduced-transparency:\s*reduce\)\{([^{}]*)\{([^}]*)\}/);
    assert.ok(solid?.[1].split(",").includes(".glass"), "the glass should turn solid with Reduce transparency");
    assert.match(solid[2], /(^|;)backdrop-filter:none/);
  });
}

// Beyond a page's ends, browsers show the color of <html>, but Safari shows the color of <body> if it
// has one: so <body> has none, and <main> carries the page's own color.
for (const { path, css } of built) {
  test(`${path} shows its edge's color beyond its ends, in Safari too`, () => {
    assert.match(css, /html\{[^}]*background:var\(--overscroll\)/);
    assert.match(css, /:root\{--overscroll:var\(--page-top,var\(--bg\)\)\}/);
    assert.match(css, /:root\[data-past-top\]\{--overscroll:var\(--bg\)\}/, "a rule of its own: one selector a browser doesn't know drops all");
    assert.match(css, /main\{[^}]*background:var\(--bg\)/);
    const body = [...css.matchAll(/(?:^|[},])body\{([^}]*)\}/g)].map((m) => m[1]).join(";");
    assert.doesNotMatch(body, /background/, "Safari would show the body's color beyond the page");
  });
}

// A page whose top has a sky of its own names its color, by day and night, and the part it's at the top of.
for (const path of ["/index.html", "/open-agent-environment/index.html"]) {
  test(`${path} names its top's color by day and night`, () => {
    const { css, html } = built.find((page) => page.path === path);
    assert.match(css, /:root\{--page-top:#[0-9a-f]{6}\}/);
    assert.match(css, /:root\[data-sky=day\]\{--page-top:#[0-9a-f]{6}\}/);
    assert.match(html, /<[a-z]+ [^>]*data-page-top/);
  });
}

// Browsers draw the page's own scroll bar by <body>'s scroll bar style if it has one, so a rule meant
// for the bars inside the page must not reach <body> itself.
for (const { path, css } of built) {
  test(`${path} styles the page's own scroll bar by <html> only`, () => {
    assert.match(css, /:root\[data-bars=classic\]::-webkit-scrollbar-thumb/);
    assert.doesNotMatch(css, /\[data-bars=classic\]\s+::-webkit-scrollbar/, "this reaches <body>: say body ::-webkit-scrollbar");
  });
}

// Parts coming in are layers of their own, so Done lies over the stages after it, and Now over the next one's line.
test("the roadmap's Now stays over the next stage's line", () => {
  const { css, html } = built.find(({ path }) => path === "/index.html");
  assert.match(html, /<li class="leg green[^"]*"[^>]*>[\s\S]*?class="now/);
  assert.match(css, /\.leg(\[[^\]]+\])?\.green(\[[^\]]+\])?\{z-index:1\}/);
});

test("the home page's terminals stay dark by day", () => {
  const { html } = built.find(({ path }) => path === "/index.html");
  assert.match(html, /class="screen night/);
  for (const panel of html.match(/class="glass code-panel[^"]*"/g) ?? []) assert.match(panel, /night/);
});

test("the home page shows a laptop, a script, and a phone, sized together", () => {
  const { css, html } = built.find(({ path }) => path === "/index.html");
  assert.match(html, /<h2[^>]*id="everywhere-title"[^>]*>[\s\S]*?from your device\.[\s\S]*?<\/h2>/);
  const picture = html.match(/<div class="devices night"[\s\S]*?<div class="phone-screen/)?.[0] ?? "";
  for (const part of ["laptop", "script", "phone"]) assert.match(picture, new RegExp(`class="${part}"`));
  assert.match(css, /container:devices\s*\/\s*inline-size/);
  assert.match(css, /--u:calc\(100cqw\s*\/\s*32\)/);
});
