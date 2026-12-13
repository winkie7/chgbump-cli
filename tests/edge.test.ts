import test from "node:test";
import assert from "node:assert/strict";

import { sliceSince } from "../src/parse.ts";
import { group, renderJsonl, renderMarkdown } from "../src/render.ts";
import { collect, parseArgs } from "../src/chgbump.ts";

test("empty stdin renders the fallback note", () => {
  const commits = collect("", null);
  assert.equal(commits.length, 0);
  assert.match(renderMarkdown("Unreleased", group(commits)), /No notable changes\./);
});

test("empty stdin renders empty jsonl output", () => {
  assert.equal(renderJsonl(collect("   \n", null)), "");
});

test("unknown since tag keeps every entry", () => {
  const entries = [{ sha: "a", subject: "feat: one" }, { sha: "b", subject: "fix: two" }];
  assert.equal(sliceSince(entries, "v9.9.9").length, 2);
});

test("custom label flows into the heading", () => {
  const options = parseArgs(["CHANGELOG.md", "--label", "v2.0.0"]);
  assert.equal(options.label, "v2.0.0");
  assert.match(renderMarkdown(options.label, group([])), /^## v2\.0\.0/);
});
