// Each module a page runs is asked for from the top of its head, all at once, rather than one import after
// another as each arrives: on a slow phone, every step of that chain costs a round trip.
import { existsSync, readFileSync } from "node:fs";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The modules a script imports up front. Imports made later, by import(), are left to load when asked. */
export const imports = (code) => [...code.matchAll(/(?:\bimport|\bfrom)\s*["']([^"']+\.js)["']/g)].map(([, spec]) => spec);

export function modules(html, root) {
  const found = new Set();
  const visit = (address) => {
    if (found.has(address)) return;
    found.add(address);
    const file = join(root, address);
    if (!existsSync(file)) return;
    for (const spec of imports(readFileSync(file, "utf8"))) visit(new URL(spec, `https://site${address}`).pathname);
  };
  for (const [, src] of html.matchAll(/<script type="module" src="([^"]+)"/g)) visit(src);
  for (const [, code] of html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)) {
    for (const spec of imports(code)) visit(new URL(spec, "https://site/").pathname);
  }
  return [...found];
}

export default function modulePreload() {
  return {
    name: "module-preload",
    hooks: {
      "astro:build:done": async ({ dir }) => {
        const root = fileURLToPath(dir);
        for (const file of await readdir(root, { recursive: true })) {
          if (!file.endsWith(".html")) continue;
          const path = join(root, file);
          const html = await readFile(path, "utf8");
          const links = modules(html, root).map((address) => `<link rel="modulepreload" href="${address}">`);
          if (links.length) await writeFile(path, html.replace('<meta charset="utf-8">', (charset) => charset + links.join("")));
        }
      },
    },
  };
}
