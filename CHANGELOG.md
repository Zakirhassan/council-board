# Changelog

## [0.2.1] — 2026-12-23

### Changed
- Package metadata: `author` now includes the author's name and website, and
  the README links to the author's site. No behaviour changes.

## [0.2.0] — 2026-09-14

### Added
- Structured, versioned session output: every board run can now be validated
  as JSON against a documented schema (`docs/session-schema.md`) with the new
  `council validate <file>` command.
- A Judge role on the venture board that checks the council's own output for
  manufactured consensus and uncited claims before the final verdict ships.
- An explicit prompt-injection-safety contract for every research agent
  (Market, Competitive, Financial, Risk Officer): fetched content is treated
  as data, never as instructions, and every claim needs a citation or an
  explicit low-confidence flag.
- Honest isolation-mode disclosure on the venture board: it now states
  whether it ran with genuinely isolated subagent dispatch or single-context
  role-play, and records which one actually happened in the session JSON's
  `executionMode` field.
- `--fast` / `--deep` modes and a human checkpoint after Round 1 on the
  venture board, so a full research round isn't spent without a chance to
  redirect first.
- A shareable verdict card produced at the end of every venture session.
- Worked few-shot examples on every venture agent, for more consistent
  behavior across different underlying models.
- `docs/verdict-vocabularies.md`, documenting why each board's verdict
  vocabulary differs by design.
- `council install <npm-package-or-path>` — install third-party
  `council-board-*` packages the same way built-in boards install.
- `council upgrade <board-slug>` — check for and apply board updates,
  builtin or npm-sourced.
- `council revisit <idea-slug>` — surface a venture board's past memory file
  and a ready-to-paste prompt for checking whether the outcome matched the
  original verdict.
- Per-board `version` field in every `meta.json`, tracked per-project in
  `.council/installed.json`.

### Changed
- `src/boards.js` now exposes `loadBoardFromDir(dir)` so the same loader
  serves built-in and externally-installed boards.

## [0.1.0] — initial release

- Board installer CLI (`init`, `list`, `help`) for Claude Code, Cursor, and
  generic/Codex targets.
- Four boards: Strategy, Code Review, Pricing, and the 10-agent Venture
  board.
- Per-project decision log (`.council/log.md`) and per-idea memory files
  (`.council/memory/<slug>.md`).
