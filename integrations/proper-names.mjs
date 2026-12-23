// Proper names never break across lines: after the build, the spaces inside each name in proper-names.txt
// become no-break spaces in the pages' text. The head, scripts, styles and code stay as they are.
import { readFileSync } from "node:fs";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const properNames = readFileSync(new URL("./proper-names.txt", import.meta.url), "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"));

export const untouched = /<(head|script|style|pre|code|textarea|template)\b[\s\S]*?<\/\1>/g;

/** A pattern for the names given, with any run of spaces or line ends between their words. */
export const spaced = (names) => {
  const escape = (word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const each = names.map((name) => name.split(/\s+/).map(escape).join("[ \\t\\r\\n]+"));
  return new RegExp(`\\b(?:${each.join("|")})(?=s?\\b)`, "g");
};

// At a title's size, a name of three words or more can be wider than a phone's screen.
const everywhere = spaced(properNames);
const inTitles = spaced(properNames.filter((name) => name.split(/\s+/).length < 3));

/** The page with each proper name's spaces made no-break spaces, in its text only. */
export function bind(html) {
  const kept = [];
  const masked = html.replace(untouched, (block) => `\u0000${kept.push(block) - 1}\u0000`);
  let title = false;
  const bound = masked
    .split(/(<[^>]*>)/)
    .map((part) => {
      if (part.startsWith("<")) {
        if (/^<h[1-6][\s>]/i.test(part)) title = true;
        if (/^<\/h[1-6]\s*>/i.test(part)) title = false;
        return part;
      }
      return part.replace(title ? inTitles : everywhere, (name) => name.replace(/\s+/g, "\u00a0"));
    })
    .join("");
  return bound.replace(/\u0000(\d+)\u0000/g, (_, at) => kept[Number(at)]);
}

export default function properNamesOnOneLine() {
  return {
    name: "proper-names",
    hooks: {
      "astro:build:done": async ({ dir }) => {
        const root = fileURLToPath(dir);
        for (const file of await readdir(root, { recursive: true })) {
          if (!file.endsWith(".html")) continue;
          const path = join(root, file);
          const html = await readFile(path, "utf8");
          const bound = bind(html);
          if (bound !== html) await writeFile(path, bound);
        }
      },
    },
  };
}
