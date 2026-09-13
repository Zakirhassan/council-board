# Why each board's verdict vocabulary is different

Each board picks a fixed, closed set of verdict words so results are easy to
scan and compare across a session. The words differ by board on purpose —
they're not an inconsistency to be cleaned up, because the decisions
themselves aren't the same shape:

| Board | Vocabulary | Why this shape |
|---|---|---|
| Strategy | `Go`, `Reframe`, `Caution`, `No-Go` | A general "should I do this" decision has four real outcomes: proceed, the framing itself is wrong, proceed-with-a-fix, or don't. |
| Venture | `Go`, `Reframe`, `Caution`, `No-Go` | Same shape as Strategy — a venture call is still a should-we-proceed decision, just with far more evidence behind it. Deliberately reuses Strategy's vocabulary rather than inventing a new one. |
| Code Review | `Approve`, `Nit`, `Fix-before-merge`, `Block` | A merge gate isn't a "should we" decision, it's a release gate — the vocabulary maps directly to what happens to the PR, not to a strategic judgment. |
| Pricing | `Raise`, `Hold`, `Lower`, `Reframe` | A pricing call is a directional move on a number (or the unit itself), which `Go`/`No-Go` can't express — there's no "don't have a price." |

If you're adding a new board, don't default to the Strategy/Venture
vocabulary out of habit — ask what the actual decision shape is first. A
vocabulary that doesn't map cleanly onto the decision produces verdicts that
read as vague ("Caution" on a merge gate doesn't tell you what to do next).
