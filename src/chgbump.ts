import { readFileSync, writeFileSync } from "node:fs";

import { parseConventional, parseJsonl, sliceSince, StreamError } from "./parse.ts";
import type { ParsedCommit } from "./parse.ts";
import { group, renderJsonl, renderMarkdown } from "./render.ts";

export interface Options {
  file: string;
  since: string | null;
  jsonl: boolean;
  write: boolean;
  label: string;
}

export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UsageError";
  }
}

const USAGE = "usage: chgbump CHANGELOG.md [--since TAG] [--label NAME] [--jsonl] [--write]";

export function parseArgs(argv: string[]): Options {
  const options: Options = { file: "", since: null, jsonl: false, write: false, label: "Unreleased" };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--since" || arg === "--label") {
      const value = argv[index + 1];
      if (value === undefined) throw new UsageError(`${arg} needs a value`);
      if (arg === "--since") options.since = value;
      else options.label = value;
      index += 1;
    } else if (arg === "--jsonl") {
      options.jsonl = true;
    } else if (arg === "--write") {
      options.write = true;
    } else if (arg === "-h" || arg === "--help") {
      throw new UsageError("help");
    } else if (arg.startsWith("-")) {
      throw new UsageError(`unknown flag ${arg}`);
    } else if (options.file === "") {
      options.file = arg;
    } else {
      throw new UsageError("only one changelog path is accepted");
    }
  }
  if (options.file === "") throw new UsageError("missing changelog path");
  return options;
}

export function collect(text: string, since: string | null): ParsedCommit[] {
  const commits: ParsedCommit[] = [];
  for (const entry of sliceSince(parseJsonl(text), since)) {
    const parsed = parseConventional(entry.sha, entry.subject);
    if (parsed !== null) commits.push(parsed);
  }
  return commits;
}

export function replaceBlock(document: string, label: string, block: string): string {
  const header = `## ${label}`;
  const start = document.indexOf(header);
  if (start === -1) return `${document.trimEnd()}\n\n${block}`;
  const next = document.indexOf("\n## ", start);
  const tail = next === -1 ? "\n" : document.slice(next + 1);
  return `${document.slice(0, start)}${block}${tail}`;
}

export function run(options: Options, stdin: string): string {
  const commits = collect(stdin, options.since);
  const section = options.jsonl ? renderJsonl(commits) : renderMarkdown(options.label, group(commits));
  if (!options.write) return section;
  const document = readFileSync(options.file, "utf8");
  writeFileSync(options.file, replaceBlock(document, options.label, section));
  return "";
}

function main(): number {
  let options: Options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    if (error instanceof UsageError && error.message === "help") {
      process.stdout.write(`${USAGE}\n`);
      return 0;
    }
    process.stderr.write(`${(error as Error).message}\n${USAGE}\n`);
    return 2;
  }
  try {
    const output = run(options, readFileSync(0, "utf8"));
    if (output !== "") process.stdout.write(output);
    return 0;
  } catch (error) {
    if (error instanceof StreamError) {
      process.stderr.write(`chgbump: ${error.message}\n`);
      return 1;
    }
    throw error;
  }
}

const entry = process.argv[1];
if (entry !== undefined && entry.endsWith("chgbump.ts")) process.exitCode = main();
