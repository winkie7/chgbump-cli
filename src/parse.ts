export interface CommitEntry {
  sha: string;
  subject: string;
  tag?: string;
}

export interface ParsedCommit {
  sha: string;
  type: string;
  scope: string | null;
  breaking: boolean;
  summary: string;
}

const HEADER = /^([a-z]+)(?:\(([^)]+)\))?(!)?: (.+)$/;

export class StreamError extends Error {
  constructor(line: number, message: string) {
    super(`line ${line}: ${message}`);
    this.name = "StreamError";
  }
}

export function parseConventional(sha: string, subject: string): ParsedCommit | null {
  const match = HEADER.exec(subject.trim());
  if (match === null) return null;
  return {
    sha,
    type: match[1],
    scope: match[2] === undefined ? null : match[2],
    breaking: match[3] === "!",
    summary: match[4].trim(),
  };
}

export function parseJsonl(text: string): CommitEntry[] {
  const entries: CommitEntry[] = [];
  const lines = text.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index].trim();
    if (raw === "") continue;
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      throw new StreamError(index + 1, "invalid json");
    }
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new StreamError(index + 1, "expected object");
    }
    const record = value as Record<string, unknown>;
    if (typeof record.sha !== "string" || record.sha === "") {
      throw new StreamError(index + 1, "missing sha");
    }
    if (typeof record.subject !== "string") {
      throw new StreamError(index + 1, "missing subject");
    }
    const entry: CommitEntry = { sha: record.sha, subject: record.subject };
    if (typeof record.tag === "string") entry.tag = record.tag;
    entries.push(entry);
  }
  return entries;
}

export function sliceSince(entries: CommitEntry[], since: string | null): CommitEntry[] {
  if (since === null) return entries;
  let start = 0;
  entries.forEach((entry, index) => {
    if (entry.tag === since) start = index + 1;
  });
  return entries.slice(start);
}
