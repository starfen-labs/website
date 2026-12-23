import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The day sky sets every color the night sets, and both keep text at 4.5:1 or more on their page.
const css = readFileSync(new URL("../src/styles/global.css", import.meta.url), "utf8");
const block = (head) => {
  const at = css.indexOf(head);
  assert.ok(at >= 0, `${head} is in global.css`);
  const body = css.slice(css.indexOf("{", at) + 1, css.indexOf("}", at));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()]));
};
const night = block(":root,\n.night,\n.island {");
const day = block(':root[data-sky="day"] {');

test("the day sets every color the night sets", () => {
  const same = ["--on-aurora"];
  for (const name of Object.keys(night)) if (!same.includes(name)) assert.ok(name in day, `${name} by day`);
});

const rgb = (value) => {
  const brand = { "var(--sf-void)": "#030409" };
  const v = brand[value] ?? value;
  if (v.startsWith("#")) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)).concat(1);
  const [r, g, b, a = "1"] = v.match(/[\d.]+/g);
  return [+r, +g, +b, +a];
};
const over = ([r, g, b, a], [R, G, B]) => [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)];
const lum = (c) =>
  c.map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    .reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

for (const [name, sky] of [["night", night], ["day", day]]) {
  test(`text keeps 4.5:1 on the ${name} sky`, () => {
    const bg = rgb(sky["--bg"]).slice(0, 3);
    for (const token of ["--fg", "--fg-2", "--fg-3", "--text-green", "--text-glacier", "--text-violet", "--text-pink", "--text-ember"]) {
      const text = over(rgb(sky[token]), bg);
      assert.ok(ratio(text, bg) >= 4.5, `${token} is ${ratio(text, bg).toFixed(2)}:1 on ${name}`);
    }
  });
}
