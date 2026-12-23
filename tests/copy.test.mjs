// Checks that the commands a visitor copies from the built home page run as they are.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { withoutTags } from "./html.mjs";

const html = readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
const text = (part) => withoutTags(part).replace(/&[^;\s]+;/g, "");

// zsh, as macOS sets it up, passes a "# note" on to the command, so no copy may hold one.
test("the terminal's notes stay out of what is copied", () => {
  const panel = html.slice(html.indexOf(">Terminal<"));
  const button = panel.match(/data-copy="([^"]*)"/)?.[1] ?? "";
  const pre = panel.slice(panel.indexOf("<pre"), panel.indexOf("</pre>"));
  assert.match(button, /cargo run -- open/, "the copy button has no commands");
  assert.doesNotMatch(button, /#/, "the copy button takes a note along");
  assert.doesNotMatch(text(pre), /#/, "a note in the text goes along when it's selected by hand");
  assert.match(pre, /data-note="\s*# in a second terminal/, "the notes are lost");
  assert.match(css, /\[data-note\]:after\{content:attr\(data-note\)\}/, "the notes aren't shown");
});
