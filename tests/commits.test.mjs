// The commit-msg hook in .githooks, which `git config core.hooksPath .githooks` turns on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const hook = new URL("../.githooks/commit-msg", import.meta.url).pathname;
const accepts = (message) => spawnSync("bash", [hook, "/dev/stdin"], { input: message }).status === 0;

test("the hook takes Conventional Commits titles of 72 characters or less", () => {
  assert.ok(accepts("fix: keep the island's bar inside it\n\nThe body can say more.\n"));
  assert.ok(accepts("feat(oae)!: rebuild the article around a short definition"));
  assert.ok(accepts("# A comment line from the editor\n\ndocs: say how to turn the hook on"));
  assert.ok(accepts(`chore: ${"x".repeat(65)}`));
  assert.ok(accepts("Merge branch 'fix/island-clip'"));
});

test("the hook turns down other titles", () => {
  assert.ok(!accepts(`chore: ${"x".repeat(66)}`), "73 characters");
  assert.ok(!accepts("fix: keep the island's bar inside it."), "a period at the end");
  assert.ok(!accepts("Fix: keep the island's bar inside it"), "a type in capitals");
  assert.ok(!accepts("style: tidy the header"), "a type that isn't on the list");
  assert.ok(!accepts("fix:keep the bar inside"), "no space after the colon");
  assert.ok(!accepts(""), "no title");
});
