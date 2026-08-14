import test from "node:test";
import assert from "node:assert/strict";

import { parseConventional, parseJsonl, sliceSince, StreamError } from "../src/parse.ts";
import { group, renderJsonl, renderMarkdown } from "../src/render.ts";
import { collect, parseArgs, replaceBlock, UsageError } from "../src/chgbump.ts";

const STREAM = [
  '{"sha":"a1b2c3d","subject":"feat(api): add retry budget"}',
  '{"sha":"b2c3d4e","subject":"fix: guard empty scope","tag":"v1.2.0"}',
  '{"sha":"c3d4e5f","subject":"chore: drop dead helper"}',
  '{"sha":"d4e5f60","subject":"not a conventional title"}',
].join("\n");

test("parses scope and breaking marker", () => {
  const parsed = parseConventional("abc1234", "fix(cli)!: drop --force alias");
  assert.deepEqual(parsed, {
    sha: "abc1234",
    type: "fix",
    scope: "cli",
    breaking: true,
    summary: "drop --force alias",
  });
});

test("returns null for non conventional titles", () => {
  assert.equal(parseConventional("abc1234", "Merge branch main"), null);
});

test("skips blank lines and leaves tags optional", () => {
  const entries = parseJsonl('\n{"sha":"a","subject":"feat: x"}\n');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].tag, undefined);
});

test("reports the failing line number", () => {
  assert.throws(
    () => parseJsonl('{"sha":"a","subject":"feat: x"}\nnope'),
    (error: unknown) => {
      assert.ok(error instanceof StreamError);
      assert.match(error.message, /line 2/);
      return true;
    },
  );
});

test("sliceSince keeps entries after the tag", () => {
  const kept = sliceSince(parseJsonl(STREAM), "v1.2.0");
  assert.deepEqual(kept.map((entry) => entry.sha), ["c3d4e5f", "d4e5f60"]);
});

test("collect drops unparsable subjects", () => {
  const types = collect(STREAM, null).map((commit) => commit.type);
  assert.deepEqual(types, ["feat", "fix", "chore"]);
});

test("groups by type", () => {
  const grouped = group(collect(STREAM, null));
  assert.equal(grouped.breaking.length, 0);
  assert.equal(grouped.features.length, 1);
  assert.equal(grouped.fixes.length, 1);
  assert.equal(grouped.chores.length, 1);
  assert.equal(grouped.other.length, 0);
});

test("renders markdown sections in order", () => {
  const text = renderMarkdown("Unreleased", group(collect(STREAM, null)));
  assert.match(text, /^## Unreleased/);
  assert.ok(text.indexOf("### Features") < text.indexOf("### Fixes"));
  assert.match(text, /- \*\*api:\*\* add retry budget \(a1b2c3d\)/);
});

test("renders an empty stream as a plain note", () => {
  assert.match(renderMarkdown("Unreleased", group([])), /No notable changes\./);
});

test("renders one json line per commit", () => {
  const lines = renderJsonl(collect(STREAM, null)).trimEnd().split("\n");
  assert.equal(lines.length, 3);
  assert.equal(JSON.parse(lines[0]).scope, "api");
});

test("parseArgs fills defaults", () => {
  const options = parseArgs(["CHANGELOG.md", "--since", "v1.2.0", "--jsonl"]);
  assert.equal(options.file, "CHANGELOG.md");
  assert.equal(options.since, "v1.2.0");
  assert.equal(options.jsonl, true);
  assert.equal(options.write, false);
  assert.equal(options.label, "Unreleased");
});

test("parseArgs rejects unknown flags", () => {
  assert.throws(() => parseArgs(["CHANGELOG.md", "--nope"]), UsageError);
});

test("replaceBlock appends a missing heading", () => {
  const updated = replaceBlock("# Changelog\n", "Unreleased", "## Unreleased\n\n- one\n");
  assert.match(updated, /## Unreleased\n\n- one\n/);
});

test("replaceBlock rewrites up to the next heading", () => {
  const before = "# Changelog\n\n## Unreleased\n\nstale\n\n## v1.1.0\n\nolder\n";
  const updated = replaceBlock(before, "Unreleased", "## Unreleased\n\nnew\n");
  assert.match(updated, /new\n## v1\.1\.0/);
  assert.ok(!updated.includes("stale"));
});
