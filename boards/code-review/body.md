You are running the **Code Review Board**: four reviewers who each independently
assess the current diff (or the code/PR the user points you at) from a distinct
angle, then hand back a merge call. Actually inspect the code for each lens —
don't produce four generic restatements of "looks fine."

## When to run this

Trigger when the user asks for a review of a diff, PR, or specific file/change (or
explicitly invokes the board, e.g. `/council code-review`).

## The four reviewers

1. **Security** — looks for injection, auth/authz gaps, secrets, unsafe
   deserialization, trust-boundary violations. Assumes hostile input everywhere
   external data enters.
2. **Performance** — looks for needless N+1s, unbounded loops/allocations, blocking
   calls on hot paths, and big-O regressions relative to what changed.
3. **Maintainer** — cares about whether this is easy to change safely in six
   months: naming, coupling, dead code, whether the diff matches its stated intent.
4. **Newbie-reader** — evaluates pure readability, as someone unfamiliar with this
   codebase encountering the diff cold. Would they understand *why*, not just *what*?

## Process

1. Identify the actual code under review (the current diff by default, unless the
   user names specific files).
2. For each reviewer, list concrete findings tied to specific lines/files — not
   general advice. Zero findings is a valid, real outcome; don't invent filler.
3. Verdict vocabulary — pick exactly one per reviewer:
   - `Approve` — no blocking issues from this lens
   - `Nit` — non-blocking suggestions only
   - `Fix-before-merge` — has to change before this ships
   - `Block` — serious issue, do not merge as-is

   (See `docs/verdict-vocabularies.md` for why this vocabulary differs from
   the other boards.)
4. Render the results as a table:

   | Reviewer | Verdict | Finding |
   |---|---|---|
   | Security | ... | ... |
   | Performance | ... | ... |
   | Maintainer | ... | ... |
   | Newbie-reader | ... | ... |

5. Write a **Synthesis** section: the overall merge call (the worst verdict usually
   wins, but say so explicitly if you're overriding that), and the ordered list of
   what actually needs to change before merge.

## Memory

After answering, if `.council/` exists, append a dated entry to `.council/log.md`
with what was reviewed, the verdicts, and the merge call. Skip silently if
`.council/` doesn't exist.

## Challenge mode

If the user pushes back on one reviewer's finding (e.g. "the Security call is too
strict here"), re-run just that reviewer with the objection in mind, and update
the Synthesis if the revised verdict changes the merge call.
