# Contributing to Council

Thanks for considering a contribution. This project stays intentionally small:
no runtime dependencies, no build step, no servers. A contribution that adds
either of those needs a strong reason.

## Setup

```
git clone https://github.com/Zakirhassan/council-board.git
cd council-board
npm test
```

There's nothing to install — the package has zero dependencies. `npm test`
runs the full suite via Node's built-in test runner.

To try the CLI locally against a real project, either run it directly:

```
node /path/to/council-board/bin/council.js init strategy --tool=claude-code
```

or `npm link` the package to use the `council` command as if it were
installed globally.

## Adding a new board

A board is a self-contained folder under `boards/<slug>/`:

```
boards/<slug>/
  meta.json      # { "slug", "title", "description" }
  body.md        # the orchestration instructions the host AI follows
  files/         # optional — only for multi-agent boards like `venture`
    agents/
      some-persona.md
```

- **`meta.json`** — `slug` must match the folder name. `description` is what
  shows up in `council list` and becomes the Claude Code skill's frontmatter
  `description`, so make it a clear one-liner the host AI can use to decide
  when to trigger the skill.
- **`body.md`** — the actual instructions: who the advisors are, the verdict
  vocabulary they must pick from, the process (independent takes vs. rounds),
  the output table format, and a synthesis step. Look at `boards/strategy/`
  for the simple single-pass shape and `boards/venture/` for a multi-round,
  multi-file board that references files under `files/agents/`.
- **`files/`** is optional. Only add it if the board genuinely needs
  per-agent files (e.g. distinct personas with enough instructions each that
  inlining them all in `body.md` would bury the process). If a board fits in
  one file, keep it in one file.

Every board should end with:
1. A **verdict vocabulary** — a small, fixed set of labels (not free text) so
   output stays scannable as a table.
2. A **synthesis step** — the point of the council is a call, not five
   opinions dumped side by side.
3. Instructions for using `.council/log.md` (or, for multi-session boards
   like `venture`, a dedicated memory file) so repeat sessions aren't blind
   to prior ones.

## Adding tests for your board

`test/boards.test.js`, `test/installers.test.js`, and `test/cli.test.js`
already iterate over every board returned by `listBoards()`, so a new board
under `boards/<slug>/` with a valid `meta.json` and `body.md` is covered by
the existing suite automatically — you generally don't need to add new test
cases, just make sure `npm test` still passes.

If your board has genuinely new behavior (not just a new roster), add a
focused test alongside the existing ones rather than a new file per board.

## Pull requests

- Keep the diff scoped to one board or one fix — no drive-by refactors.
- Run `npm test` before opening the PR.
- Explain in the PR description *why* the board's roster/process is shaped
  the way it is, not just what it contains — that's what a reviewer (or a
  future contributor) actually needs to evaluate it.
