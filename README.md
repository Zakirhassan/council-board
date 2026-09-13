# Council

Turn your AI coding assistant into a council of advisors that debates a decision
before you commit to it.

```
npx council-board init
```

No API keys. No servers. No dependencies to run. `council` installs a markdown
skill into your AI tool — the AI you already use plays every advisor itself,
entirely inside the conversation you're already having.

## What it does

Ask your assistant to run the council on a decision, and instead of one flat
opinion you get five independent takes, forced to disagree where they actually
would:

| Advisor | Verdict | Take |
|---|---|---|
| The Contrarian | Caution | Don't niche yet — fix delivery capacity first |
| First Principles | Reframe | Wrong question — niche the buyer, not the outcome |
| The Expansionist | Niche-hard | Niche to the steepest-demand offer, let audience follow |
| The Outsider | Niche | Wins on clarity, but only if sold as an outcome |
| The Executor | Reframe | Let the data pick it — double down on what's already closing |

...followed by a synthesis: where they agree, where they genuinely conflict, and
one concrete recommendation — not a summary of all five rows again.

## Install

```
npx council-board init                    # default: strategy board
npx council-board init code-review
npx council-board init pricing
npx council-board init strategy --tool=cursor
```

`init` detects which tool you're in (Claude Code, Cursor, or falls back to a
plain markdown file for anything else) and drops the board where that tool
expects skills/rules to live. Nothing runs at install time beyond writing files
— you're in control of when the council actually gets invoked.

| Tool | Where it lands |
|---|---|
| Claude Code | `.claude/skills/council-<board>/SKILL.md` |
| Cursor | `.cursor/rules/council-<board>.mdc` |
| Anything else | `.council/boards/<board>.md` — reference it from `AGENTS.md` or paste it into a system prompt |

## Boards

| Board | Advisors | For |
|---|---|---|
| `strategy` (default) | Contrarian, First Principles, Expansionist, Outsider, Executor | Should-I-do-this decisions |
| `code-review` | Security, Performance, Maintainer, Newbie-reader | Reviewing a diff or PR |
| `pricing` | Value Seller, Cost Accountant, Competitor Watcher, Customer Advocate, Growth Hacker | Pricing and packaging calls |
| `venture` | Orchestrator + Believer, Skeptic, Market Analyst, Competitive Analyst, Customer Voice, Financial Analyst, Risk Officer, Sales Strategist, Pitch Crafter (10 total) | End-to-end idea validation |

```
npx council-board list
```

### `venture`: the AI Council deep-dive

The other boards are one pass: each advisor speaks once, you get a table. `venture`
is a multi-round process instead — independent debate, then a real research round
(the Market/Competitive/Financial/Risk agents use your tool's own web search if it
has one), then the Believer and Skeptic reconvene armed with that research and
respond to each other directly, then Sales + Pitch package the result, then the
Orchestrator hands down a final verdict.

It also gets its own standing memory per idea (`.council/memory/<idea-slug>.md`)
instead of one log line — a brief that grows across sessions as you keep coming
back to the same venture, rather than starting over each time.

## Memory and challenge mode

Every board writes to `.council/log.md` in your project — a running log of past
decisions the board rereads before answering, so a second council session on a
related question doesn't start from zero.

You can push back on any single advisor instead of accepting the whole table:

> "challenge the Contrarian"

The board re-runs just that persona with your objection in mind and updates the
synthesis if the revised verdict changes the call — no need to regenerate
everything from scratch.

## Why this exists

A single prompt gives you one voice, and it's usually the one that agrees with
you. A council forces the disagreement a solo prompt smooths over, and it costs
nothing beyond the conversation you were already having — no separate API key,
no orchestration server, no new dependency to keep updated. It's just a better
prompt, packaged so it's the same one-line install everywhere you work.

## Contributing a board

Boards are self-contained: a `meta.json` (`slug`, `title`, `description`) and a
`body.md` with the advisor roster, verdict vocabulary, and process, dropped
into `boards/<slug>/`. See the existing boards for the shape. PRs welcome.

## License

MIT
