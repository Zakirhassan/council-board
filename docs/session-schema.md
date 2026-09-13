# Council session schema (v1.0.0)

Every board run — deep or fast — writes one session JSON file recording the
run in a machine-readable form, alongside the human-readable markdown shown
in chat. The source of truth for the shape below is `src/schema.js`; validate
any session file with:

    npx council-board validate path/to/session.json

## Where it's written

`.council/sessions/<board-slug>/<idea-slug>/<timestamp>.json`, where
`<timestamp>` is ISO-8601 with `:` replaced by `-` (filesystem-safe), e.g.
`2026-09-13T12-00-00-000Z.json`.

## Fields

| Field | Type | Required | Notes |
|---|---|---|---|
| `schemaVersion` | string | yes | Must equal `1.0.0` exactly. |
| `board` | string | yes | Board slug, e.g. `venture`, `strategy`. |
| `boardVersion` | string | yes | The board's own `version` field from its `meta.json` at the time of the run. |
| `mode` | `"fast"` \| `"deep"` | yes | Which process depth the board ran. |
| `executionMode` | `"isolated"` \| `"single-context"` | yes | Whether personas ran as genuinely separate subagent dispatches or as one context role-playing all of them in sequence. Always state this honestly — see the board's own instructions. |
| `slug` | string | yes | Kebab-case identifier for the thing under discussion (idea, decision, diff). |
| `timestamp` | string | yes | ISO-8601 timestamp of when the session completed. |
| `verdict` | string | yes | The board's own vocabulary (see `docs/verdict-vocabularies.md`) — e.g. `Go`, `Reframe`, `Caution`, `No-Go`. |
| `advisors` | array | yes, non-empty | One entry per advisor/agent that produced a take. |
| `advisors[].name` | string | yes | Display name, e.g. `"The Believer"`. |
| `advisors[].role` | string | yes | Machine-friendly slug, e.g. `"believer"`. |
| `advisors[].verdict` | string | yes | That advisor's own verdict. |
| `advisors[].take` | string | yes | That advisor's reasoning, summarized. |
| `advisors[].confidence` | `"high"` \| `"medium"` \| `"low"` | no | Required in spirit for any research-derived claim; omit only when not applicable. |
| `advisors[].citations` | string[] | no | URLs or sources backing the take. |
| `judge` | object | no | Present on boards that run a Judge/self-critique step (currently: venture). |
| `judge.passed` | boolean | yes if `judge` present | Whether the judge found no disqualifying defect. |
| `judge.notes` | string | yes if `judge` present | What the judge checked and found. |
| `judge.flags` | string[] | no | Specific defects named, if any. |
| `synthesis` | string | yes | The board's overall call — not a restatement of each row. |
| `nextSteps` | string[] | yes, non-empty | Concrete, ordered next actions. |
| `shareCard` | string | no | A compact, shareable markdown summary of the verdict, when the board produces one. |

## Example

```json
{
  "schemaVersion": "1.0.0",
  "board": "venture",
  "boardVersion": "1.0.0",
  "mode": "deep",
  "executionMode": "single-context",
  "slug": "pet-subscription-box",
  "timestamp": "2026-09-13T12:00:00.000Z",
  "verdict": "Caution",
  "advisors": [
    {
      "name": "The Believer",
      "role": "believer",
      "verdict": "Go",
      "take": "Recurring box mechanics capture value competitors leave on the table.",
      "confidence": "medium",
      "citations": []
    }
  ],
  "judge": {
    "passed": true,
    "notes": "Believer and Skeptic reached different verdicts from genuinely distinct evidence.",
    "flags": []
  },
  "synthesis": "Proceed to a paid pilot before committing to inventory.",
  "nextSteps": [
    "Run a $200 landing-page ad test",
    "Pre-sell 20 boxes before ordering inventory",
    "Validate supplier minimum order quantities"
  ]
}
```
