import type { ParsedCommit } from "./parse.ts";

export interface Grouped {
  breaking: ParsedCommit[];
  features: ParsedCommit[];
  fixes: ParsedCommit[];
  chores: ParsedCommit[];
  other: ParsedCommit[];
}

const FEATURE_TYPES = new Set(["feat"]);
const FIX_TYPES = new Set(["fix", "perf"]);
const CHORE_TYPES = new Set(["chore", "docs", "test", "refactor", "build", "ci"]);

const SECTIONS: Array<[keyof Grouped, string]> = [
  ["breaking", "Breaking"],
  ["features", "Features"],
  ["fixes", "Fixes"],
  ["chores", "Housekeeping"],
  ["other", "Other"],
];

export function group(commits: ParsedCommit[]): Grouped {
  const grouped: Grouped = { breaking: [], features: [], fixes: [], chores: [], other: [] };
  for (const commit of commits) {
    if (commit.breaking) grouped.breaking.push(commit);
    else if (FEATURE_TYPES.has(commit.type)) grouped.features.push(commit);
    else if (FIX_TYPES.has(commit.type)) grouped.fixes.push(commit);
    else if (CHORE_TYPES.has(commit.type)) grouped.chores.push(commit);
    else grouped.other.push(commit);
  }
  return grouped;
}

function bullet(commit: ParsedCommit): string {
  const scope = commit.scope === null ? "" : `**${commit.scope}:** `;
  return `- ${scope}${commit.summary} (${commit.sha})`;
}

export function renderMarkdown(label: string, grouped: Grouped): string {
  const lines: string[] = [`## ${label}`, ""];
  for (const [key, title] of SECTIONS) {
    const items = grouped[key];
    if (items.length === 0) continue;
    lines.push(`### ${title}`, "");
    for (const item of items) lines.push(bullet(item));
    lines.push("");
  }
  if (lines.length === 2) lines.push("No notable changes.", "");
  return `${lines.join("\n").trimEnd()}\n`;
}

export function renderJsonl(commits: ParsedCommit[]): string {
  const lines = commits.map((commit) =>
    JSON.stringify({
      sha: commit.sha,
      type: commit.type,
      scope: commit.scope,
      breaking: commit.breaking,
      summary: commit.summary,
    }),
  );
  return lines.length === 0 ? "" : `${lines.join("\n")}\n`;
}
