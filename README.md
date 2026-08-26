# chgbump-cli

Bump one changelog section from conventional commit titles. The CLI reads a JSONL commit stream on stdin, drops everything up to a tag, and prints markdown or JSONL.

## Quick start

```sh
git log --format='{"sha":"%h","subject":"%s"}' v1.2.0..HEAD \
  | node --experimental-strip-types src/chgbump.ts CHANGELOG.md --since v1.2.0
```

Input, one object per line:

```json
{"sha":"a1b2c3d","subject":"feat(api): add retry budget"}
{"sha":"e4f5a6b","subject":"fix(cli)!: drop --force alias"}
```

Output:

```markdown
## Unreleased

### Breaking

- **cli:** drop --force alias (e4f5a6b)

### Features

- **api:** add retry budget (a1b2c3d)
```

## Flags

| flag | default | meaning |
| --- | --- | --- |
| `PATH` | required | changelog file that receives the section |
| `--since TAG` | none | start after the last entry tagged `TAG` |
| `--label NAME` | `Unreleased` | heading text of the generated section |
| `--jsonl` | off | print normalised commits as JSON lines |
| `--write` | off | splice the section into `PATH` instead of printing |
| `-h`, `--help` | off | print usage and exit 0 |

## Exit codes

| code | meaning |
| --- | --- |
| 0 | section printed or written |
| 1 | malformed JSONL on stdin |
| 2 | bad arguments |

## Behaviour

- Headers must look like `type(scope)!: summary`; anything else is skipped.
- `feat` goes to Features, `fix` and `perf` to Fixes, `chore`/`docs`/`test`/`refactor`/`build`/`ci` to Housekeeping, the rest to Other.
- A `!` before the colon marks a commit breaking and wins over the type.
- `--write` swaps the body between `## NAME` and the next `## ` heading; a missing heading is appended.
- Empty streams print `No notable changes.` rather than an empty file.

## Tests

```sh
node --experimental-strip-types --test tests/
```
