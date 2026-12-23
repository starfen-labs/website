// Rules about the site's source that a program can check, one test each. `npm run lint` runs them,
// and so does CI.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, extname, join, relative } from "node:path";

// How many lines a comment may have, and how many lines of code each line of comments needs.
const LONGEST = 2;
const CODE_PER_LINE = 10;

const root = new URL("..", import.meta.url).pathname;
const SKIP = new Set(["node_modules", "dist", ".astro", ".git", "package-lock.json"]);
const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

// What begins a comment on a line of its own, and what goes around one of several lines.
const C = { starts: ["//"], arounds: [["/*", "*/"], ["{/*", "*/}"], ["<!--", "-->"]] };
const HASH = { starts: ["#"], arounds: [] };
const marks = (name) => {
  if (/\.(astro|ts|mjs|js|jsonc)$/.test(name)) return C;
  if (name.endsWith(".css")) return { starts: [], arounds: [["/*", "*/"]] };
  if (/\.(ya?ml|txt)$/.test(name) || ["_headers", "commit-msg"].includes(basename(name))) return HASH;
  return null;
};

// Where each comment begins, counted from 1, and how many lines it has: a run of lines is one. What
// tells a tool what to do, as #! or // @ts-check, is not one.
const TOLD = ["#!", "// @ts-", "/// <reference"];
export const comments = (name, text) => {
  const { starts, arounds } = marks(name);
  const lines = text.split("\n").map((line) => line.trim());
  const alone = (line) => starts.some((start) => line.startsWith(start)) && !TOLD.some((told) => line.startsWith(told));
  const found = [];
  let at = 0;
  while (at < lines.length) {
    const first = at;
    const around = arounds.find(([begin]) => lines[at].startsWith(begin));
    if (around) {
      const [begin, end] = around;
      if (!lines[at].slice(begin.length).includes(end)) {
        while (at + 1 < lines.length && !lines[at + 1].includes(end)) at++;
        at++;
      }
      at++;
    } else if (alone(lines[at])) {
      while (at < lines.length && alone(lines[at])) at++;
    } else {
      at++;
      continue;
    }
    found.push({ line: first + 1, lines: Math.min(at, lines.length) - first });
  }
  return found;
};

const source = files(root)
  .map((path) => ({ name: relative(root, path), path }))
  .filter(({ name }) => marks(name) && extname(name) !== ".json")
  .map(({ name, path }) => ({ name, text: readFileSync(path, "utf8") }));

test("comments are at most two lines", () => {
  const long = source.flatMap(({ name, text }) =>
    comments(name, text)
      .filter(({ lines }) => lines > LONGEST)
      .map(({ line, lines }) => `${name}:${line} has ${lines} lines`),
  );
  assert.deepEqual(long, [], `Keep each comment to ${LONGEST} lines`);
});

// Samples show code as a reader would write it, so their comments are the reader's.
test("files are mostly code", () => {
  const heavy = source.filter(({ name }) => !name.startsWith("src/samples/")).flatMap(({ name, text }) => {
    const said = comments(name, text).reduce((sum, { lines }) => sum + lines, 0);
    const code = text.split("\n").filter((line) => line.trim()).length - said;
    const most = Math.max(LONGEST, Math.floor(code / CODE_PER_LINE));
    return said > most ? [`${name} has ${said} lines of comments, ${most} at most for ${code} of code`] : [];
  });
  assert.deepEqual(heavy, [], `Keep comments to a line for every ${CODE_PER_LINE} of code, or one comment`);
});

// A workflow is an entry GitHub starts (ci, release, pr-*) or a part an entry calls (check-*, build-*,
// publish-*), and its name is its file's name in words, as in starfen.
const folder = join(root, ".github/workflows");
const workflows = readdirSync(folder).map((file) => ({ file, text: readFileSync(join(folder, file), "utf8") }));
export const spelled = (file) =>
  file
    .replace(/\.yml$/, "")
    .split("-")
    .map((word) => (["ci", "pr"].includes(word) ? word.toUpperCase() : word))
    .join(" ")
    .replace(/^./, (first) => first.toUpperCase());
export const title = (text) => text.match(/^name:(.*)$/m)?.[1].trim().replace(/^["']|["']$/g, "");
export const kind = (file) => {
  const [, head, rest] = file.match(/^([a-z]+)(?:-([a-z0-9-]+))?\.yml$/) ?? [];
  if (["ci", "release"].includes(head) && !rest) return "entry";
  if (head === "pr" && rest) return "entry";
  if (["check", "build", "publish"].includes(head) && rest) return "part";
  return null;
};
export const triggers = (text) => {
  const at = text.search(/^on:/m);
  if (at < 0) return [];
  const [first, ...rest] = text.slice(at).split("\n");
  const inline = first.slice("on:".length).trim().replace(/^\[|\]$/g, "");
  if (inline) return inline.split(",").map((name) => name.trim());
  const names = [];
  for (const line of rest) {
    if (line && !line.startsWith(" ")) break;
    const name = line.match(/^  ([a-z_]+):/)?.[1];
    if (name) names.push(name);
  }
  return names;
};

test("workflows are entries or parts", () => {
  const wrong = workflows.flatMap(({ file, text }) => {
    const is = kind(file);
    if (!is) return [`${file}: name an entry ci, release or pr-*, and a part check-*, build-* or publish-*`];
    if (is === "part" && triggers(text).join() !== "workflow_call") return [`${file}: a part runs only when an entry calls it`];
    return [];
  });
  assert.deepEqual(wrong, [], "Workflows are entries or parts");
});

test("a workflow's name is its file's name in words", () => {
  const wrong = workflows.filter(({ file, text }) => title(text) !== spelled(file)).map(({ file }) => `${file}: name: ${spelled(file)}`);
  assert.deepEqual(wrong, [], "Name each workflow as its file");
});

test("a workflow is told by its file's name, its name, and its triggers", () => {
  assert.equal(spelled("ci.yml"), "CI");
  assert.equal(spelled("pr-title.yml"), "PR title");
  assert.equal(spelled("check-site.yml"), "Check site");
  assert.equal(title('name: "CI"\n'), "CI");
  assert.equal(title("on: push\njobs:\n  a:\n    name: A\n"), undefined);
  assert.equal(kind("ci.yml"), "entry");
  assert.equal(kind("pr-title.yml"), "entry");
  assert.equal(kind("check-site.yml"), "part");
  for (const file of ["ci-site.yml", "test-app.yml", "check-.yml", "check-app.yaml", "Check-app.yml"]) assert.equal(kind(file), null, file);
  const entry = "name: CI\n\non:\n  pull_request:\n  push:\n    branches: [main]\n\njobs:\n";
  assert.deepEqual(triggers(entry), ["pull_request", "push"]);
  assert.deepEqual(triggers("on: workflow_call\n"), ["workflow_call"]);
  assert.deepEqual(triggers("on: [push, pull_request]\n"), ["push", "pull_request"]);
});

test("a comment is counted in lines", () => {
  const code = "// one\n// two\nconst a = 1; // not one\n/* three */\n<!--\nfour\n-->\n  {/* five */}\n";
  assert.deepEqual(comments("a.astro", code), [
    { line: 1, lines: 2 },
    { line: 4, lines: 1 },
    { line: 5, lines: 3 },
    { line: 8, lines: 1 },
  ]);
  assert.deepEqual(comments("a.css", "#top {\n  color: red; /* not one */\n}\n/* one\n   two */\n"), [{ line: 4, lines: 2 }]);
  assert.deepEqual(comments("commit-msg", "#!/usr/bin/env bash\n# one\nexit 0\n"), [{ line: 2, lines: 1 }]);
  assert.deepEqual(comments("a.mjs", "// @ts-check\n// one\nexport {};\n"), [{ line: 2, lines: 1 }]);
});
