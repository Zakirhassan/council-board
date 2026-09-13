# Structured Session Output & Validator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every council session a versioned, machine-readable JSON schema and a zero-dependency validator (`src/schema.js`) plus a `council validate <file>` CLI command, so board output has a stable contract that downstream tooling — and later plans in this series — can build on and test against.

**Architecture:** A single hand-written validator module (no JSON-Schema library — this repo has zero runtime dependencies and that stays true) exports a version constant and a `validateSession(session)` function returning `{valid, errors}`. `bin/council.js` gains a `validate` subcommand that reads a JSON file and prints pass/fail. This is pure Node infrastructure — it does not change how boards behave; Plan 2 (venture board content overhaul) is what makes the AI actually write conforming JSON.

**Tech Stack:** Node.js (CommonJS, `node:test`, `node:assert/strict` — matches existing `test/*.test.js` style). No new dependencies.

**Spec:** This plan implements the "structured JSON session output" and "output contract" items from the council-of-advisors 100/100 spec (session review + follow-up conversation, 2026-09-13). No separate spec file exists; this plan document is the spec of record for this subsystem.

## Global Constraints

- Node >= 18 (per `package.json` `engines`).
- Zero new runtime dependencies — hand-written validation only.
- 2-space indentation, `'use strict'`, CommonJS `require`/`module.exports` — match existing `src/*.js` style exactly.
- All existing tests (`node --test`) must stay green throughout.
- Every new module gets its own `test/*.test.js` file following the existing `node:test` + `node:assert/strict` pattern seen in `test/boards.test.js` and `test/cli.test.js`.

---

## File Structure

- Create: `src/schema.js` — schema version constant + `validateSession()`.
- Create: `test/schema.test.js` — unit tests for the validator.
- Modify: `bin/council.js` — add `validate` subcommand and help text.
- Modify: `test/cli.test.js` — add CLI-level tests for `council validate`.
- Create: `docs/session-schema.md` — human-readable schema reference (source of truth is `src/schema.js`; this doc explains it for board authors and is what Plan 2's board content will point at).

## Interfaces produced by this plan (for later plans to consume)

- `src/schema.js` exports:
  - `SESSION_SCHEMA_VERSION` — string constant, currently `'1.0.0'`.
  - `validateSession(session)` — `(object) => { valid: boolean, errors: string[] }`.
- Session object shape (documented fully in `docs/session-schema.md`):
  ```js
  {
    schemaVersion: '1.0.0',
    board: 'venture',
    boardVersion: '1.0.0',
    mode: 'fast' | 'deep',
    executionMode: 'isolated' | 'single-context',
    slug: 'kebab-case-idea-slug',
    timestamp: '2026-09-13T12:00:00.000Z', // ISO-8601
    verdict: 'Go' | 'Reframe' | 'Caution' | 'No-Go', // string, board defines its own vocabulary
    advisors: [
      {
        name: 'The Believer',
        role: 'believer',
        verdict: 'Go',
        take: 'one paragraph...',
        confidence: 'high' | 'medium' | 'low', // optional
        citations: ['https://...'], // optional, array of strings
      },
    ],
    judge: { passed: true, notes: '...', flags: ['...'] }, // optional object
    synthesis: 'paragraph...',
    nextSteps: ['step one', 'step two', 'step three'],
    shareCard: 'markdown blob...', // optional string
  }
  ```

---

### Task 1: Session schema validator

**Files:**
- Create: `src/schema.js`
- Test: `test/schema.test.js`

**Interfaces:**
- Produces: `SESSION_SCHEMA_VERSION` (string), `validateSession(session)` (function, signature above) — consumed by Task 2 (CLI) and by Plan 2's content-contract tests and Plan 3's `meta.json` version conventions.

- [ ] **Step 1: Write the failing tests**

Create `test/schema.test.js`:

```js
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { SESSION_SCHEMA_VERSION, validateSession } = require('../src/schema');

function validSession(overrides = {}) {
  return {
    schemaVersion: SESSION_SCHEMA_VERSION,
    board: 'venture',
    boardVersion: '1.0.0',
    mode: 'deep',
    executionMode: 'single-context',
    slug: 'pet-subscription-box',
    timestamp: '2026-09-13T12:00:00.000Z',
    verdict: 'Go',
    advisors: [
      {
        name: 'The Believer',
        role: 'believer',
        verdict: 'Go',
        take: 'Strong recurring-revenue mechanic.',
        confidence: 'high',
        citations: ['https://example.com/report'],
      },
    ],
    synthesis: 'Overall the evidence supports proceeding.',
    nextSteps: ['Talk to 10 target customers', 'Build a landing page', 'Run a $200 ad test'],
    ...overrides,
  };
}

test('validateSession accepts a well-formed session', () => {
  const result = validateSession(validSession());
  assert.deepEqual(result.errors, []);
  assert.equal(result.valid, true);
});

test('validateSession accepts optional judge and shareCard fields', () => {
  const result = validateSession(
    validSession({
      judge: { passed: true, notes: 'Advisors disagreed for distinct reasons.', flags: [] },
      shareCard: 'Idea: pet subscription box. Verdict: Go.',
    })
  );
  assert.equal(result.valid, true);
});

test('validateSession rejects a non-object', () => {
  const result = validateSession(null);
  assert.equal(result.valid, false);
  assert.ok(result.errors.length > 0);
});

test('validateSession rejects a mismatched schemaVersion', () => {
  const result = validateSession(validSession({ schemaVersion: '0.9.0' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('schemaVersion')));
});

test('validateSession rejects an invalid mode', () => {
  const result = validateSession(validSession({ mode: 'turbo' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('mode')));
});

test('validateSession rejects an invalid executionMode', () => {
  const result = validateSession(validSession({ executionMode: 'parallel' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('executionMode')));
});

test('validateSession rejects missing required string fields', () => {
  const session = validSession();
  delete session.synthesis;
  const result = validateSession(session);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('synthesis')));
});

test('validateSession rejects an empty advisors array', () => {
  const result = validateSession(validSession({ advisors: [] }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('advisors')));
});

test('validateSession rejects an advisor missing required fields', () => {
  const result = validateSession(validSession({ advisors: [{ name: 'The Believer' }] }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('advisors[0]')));
});

test('validateSession rejects an advisor with a bad confidence value', () => {
  const session = validSession();
  session.advisors[0].confidence = 'extremely-sure';
  const result = validateSession(session);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('confidence')));
});

test('validateSession rejects citations that are not an array', () => {
  const session = validSession();
  session.advisors[0].citations = 'https://example.com';
  const result = validateSession(session);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('citations')));
});

test('validateSession rejects an empty nextSteps array', () => {
  const result = validateSession(validSession({ nextSteps: [] }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('nextSteps')));
});

test('validateSession rejects a judge object missing required fields', () => {
  const result = validateSession(validSession({ judge: { passed: true } }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('judge')));
});

test('validateSession rejects judge.passed that is not a boolean', () => {
  const result = validateSession(validSession({ judge: { passed: 'yes', notes: 'ok' } }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('judge.passed')));
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/schema.test.js`
Expected: FAIL — `Cannot find module '../src/schema'`.

- [ ] **Step 3: Implement the validator**

Create `src/schema.js`:

```js
'use strict';

const SESSION_SCHEMA_VERSION = '1.0.0';

const REQUIRED_STRING_FIELDS = [
  'schemaVersion',
  'board',
  'boardVersion',
  'mode',
  'executionMode',
  'slug',
  'timestamp',
  'verdict',
  'synthesis',
];

function isNonEmptyString(value) {
  return typeof value === 'string' && value.length > 0;
}

function validateAdvisor(advisor, index, errors) {
  const prefix = `advisors[${index}]`;
  if (!advisor || typeof advisor !== 'object') {
    errors.push(`${prefix} must be an object`);
    return;
  }
  for (const field of ['name', 'role', 'verdict', 'take']) {
    if (!isNonEmptyString(advisor[field])) {
      errors.push(`${prefix}.${field} must be a non-empty string`);
    }
  }
  if (advisor.confidence !== undefined && !['high', 'medium', 'low'].includes(advisor.confidence)) {
    errors.push(`${prefix}.confidence must be one of "high", "medium", "low"`);
  }
  if (advisor.citations !== undefined && !Array.isArray(advisor.citations)) {
    errors.push(`${prefix}.citations must be an array`);
  }
}

function validateJudge(judge, errors) {
  if (typeof judge !== 'object' || judge === null || Array.isArray(judge)) {
    errors.push('judge must be an object when present');
    return;
  }
  if (typeof judge.passed !== 'boolean') {
    errors.push('judge.passed must be a boolean');
  }
  if (!isNonEmptyString(judge.notes)) {
    errors.push('judge.notes must be a non-empty string');
  }
  if (judge.flags !== undefined && !Array.isArray(judge.flags)) {
    errors.push('judge.flags must be an array');
  }
}

function validateSession(session) {
  const errors = [];

  if (!session || typeof session !== 'object' || Array.isArray(session)) {
    return { valid: false, errors: ['session must be an object'] };
  }

  for (const field of REQUIRED_STRING_FIELDS) {
    if (!isNonEmptyString(session[field])) {
      errors.push(`${field} must be a non-empty string`);
    }
  }

  if (isNonEmptyString(session.schemaVersion) && session.schemaVersion !== SESSION_SCHEMA_VERSION) {
    errors.push(`schemaVersion must be "${SESSION_SCHEMA_VERSION}" (got ${JSON.stringify(session.schemaVersion)})`);
  }

  if (isNonEmptyString(session.mode) && !['fast', 'deep'].includes(session.mode)) {
    errors.push('mode must be "fast" or "deep"');
  }

  if (isNonEmptyString(session.executionMode) && !['isolated', 'single-context'].includes(session.executionMode)) {
    errors.push('executionMode must be "isolated" or "single-context"');
  }

  if (!Array.isArray(session.advisors) || session.advisors.length === 0) {
    errors.push('advisors must be a non-empty array');
  } else {
    session.advisors.forEach((advisor, index) => validateAdvisor(advisor, index, errors));
  }

  if (!Array.isArray(session.nextSteps) || session.nextSteps.length === 0) {
    errors.push('nextSteps must be a non-empty array');
  } else if (!session.nextSteps.every(isNonEmptyString)) {
    errors.push('every nextSteps entry must be a non-empty string');
  }

  if (session.judge !== undefined) {
    validateJudge(session.judge, errors);
  }

  if (session.shareCard !== undefined && !isNonEmptyString(session.shareCard)) {
    errors.push('shareCard must be a non-empty string when present');
  }

  return { valid: errors.length === 0, errors };
}

module.exports = { SESSION_SCHEMA_VERSION, validateSession };
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/schema.test.js`
Expected: all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/schema.js test/schema.test.js
git commit -m "feat: add session JSON schema and validator"
```

---

### Task 2: `council validate` CLI command

**Files:**
- Modify: `bin/council.js`
- Modify: `test/cli.test.js`

**Interfaces:**
- Consumes: `validateSession` from `src/schema.js` (Task 1).
- Produces: `council validate <file>` — exit 0 with "Valid session file." on success, exit 1 with each error on its own line prefixed `  - ` on failure, exit 1 with a clear message if the file is missing or not valid JSON.

- [ ] **Step 1: Write the failing tests**

Add to `test/cli.test.js` (after the existing tests, same file — keep the existing `run`/`makeTmpDir` helpers):

```js
const { SESSION_SCHEMA_VERSION } = require('../src/schema');

function validSessionFixture() {
  return {
    schemaVersion: SESSION_SCHEMA_VERSION,
    board: 'venture',
    boardVersion: '1.0.0',
    mode: 'deep',
    executionMode: 'single-context',
    slug: 'pet-subscription-box',
    timestamp: '2026-09-13T12:00:00.000Z',
    verdict: 'Go',
    advisors: [
      { name: 'The Believer', role: 'believer', verdict: 'Go', take: 'Strong mechanic.' },
    ],
    synthesis: 'Proceed.',
    nextSteps: ['Talk to customers'],
  };
}

test('council validate exits 0 for a well-formed session file', () => {
  const cwd = makeTmpDir();
  const file = path.join(cwd, 'session.json');
  fs.writeFileSync(file, JSON.stringify(validSessionFixture()), 'utf8');
  const result = run(['validate', file], cwd);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Valid session file/);
});

test('council validate exits 1 and lists errors for a malformed session file', () => {
  const cwd = makeTmpDir();
  const file = path.join(cwd, 'session.json');
  const bad = validSessionFixture();
  delete bad.synthesis;
  fs.writeFileSync(file, JSON.stringify(bad), 'utf8');
  const result = run(['validate', file], cwd);
  assert.equal(result.status, 1);
  assert.match(result.stdout + result.stderr, /synthesis/);
});

test('council validate exits 1 for a missing file', () => {
  const result = run(['validate', 'does-not-exist.json'], makeTmpDir());
  assert.equal(result.status, 1);
  assert.match(result.stderr, /not found|ENOENT/i);
});

test('council validate exits 1 for invalid JSON', () => {
  const cwd = makeTmpDir();
  const file = path.join(cwd, 'session.json');
  fs.writeFileSync(file, '{ not json', 'utf8');
  const result = run(['validate', file], cwd);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /invalid JSON|Unexpected token/i);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/cli.test.js`
Expected: FAIL — `Unknown command "validate"`, status 1 output goes to the wrong stream, exit codes don't match.

- [ ] **Step 3: Implement the command**

In `bin/council.js`, add the require near the top (after the existing requires):

```js
const { validateSession } = require('../src/schema');
```

Add a `runValidate` function (near `runInit`):

```js
function runValidate(args) {
  const file = args._[1];
  if (!file) {
    console.error('Usage: council validate <session.json>');
    process.exitCode = 1;
    return;
  }
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (err) {
    console.error(`File not found: ${file} (${err.code})`);
    process.exitCode = 1;
    return;
  }
  let session;
  try {
    session = JSON.parse(raw);
  } catch (err) {
    console.error(`Invalid JSON in ${file}: ${err.message}`);
    process.exitCode = 1;
    return;
  }
  const { valid, errors } = validateSession(session);
  if (valid) {
    console.log('Valid session file.');
    return;
  }
  console.log(`Invalid session file: ${file}`);
  for (const error of errors) {
    console.log(`  - ${error}`);
  }
  process.exitCode = 1;
}
```

This needs `fs` — add `const fs = require('fs');` to the top-level requires in `bin/council.js` (it currently only requires `path`).

Wire it into `main()`, alongside the existing `if (command === 'init')` block:

```js
  if (command === 'validate') {
    runValidate(args);
    return;
  }
```

Update the `HELP` string's `Usage:` block to add:

```
  npx council-board validate <session.json>
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/cli.test.js`
Expected: all tests PASS.

Run: `node --test`
Expected: entire suite still PASS (no regressions in `boards.test.js`, `detect.test.js`, `installers.test.js`).

- [ ] **Step 5: Commit**

```bash
git add bin/council.js test/cli.test.js
git commit -m "feat: add council validate CLI command"
```

---

### Task 3: Human-readable schema reference doc

**Files:**
- Create: `docs/session-schema.md`
- Modify: `package.json` — add `"docs"` to the `files` array so it ships in the published package (boards will reference this doc by path).

**Interfaces:**
- Consumes: the field list and types from `src/schema.js` (Task 1) — this doc must stay in sync with the code; Task 3's step 3 test enforces that.
- Produces: `docs/session-schema.md`, referenced by Plan 2's board content changes.

- [ ] **Step 1: Write the failing test**

Add to `test/schema.test.js`:

```js
test('docs/session-schema.md documents every required field name from the validator', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', 'session-schema.md'), 'utf8');
  const fields = [
    'schemaVersion',
    'board',
    'boardVersion',
    'mode',
    'executionMode',
    'slug',
    'timestamp',
    'verdict',
    'advisors',
    'synthesis',
    'nextSteps',
    'judge',
    'shareCard',
  ];
  for (const field of fields) {
    assert.ok(doc.includes(field), `docs/session-schema.md should mention "${field}"`);
  }
  assert.ok(doc.includes(SESSION_SCHEMA_VERSION), 'doc should mention the current schema version');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/schema.test.js`
Expected: FAIL — `ENOENT` reading `docs/session-schema.md`.

- [ ] **Step 3: Write the doc**

Create `docs/session-schema.md`:

```markdown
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

\`\`\`json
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
\`\`\`
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/schema.test.js`
Expected: all tests PASS.

Then update `package.json`'s `files` array to include `"docs"`:

```json
  "files": [
    "bin",
    "src",
    "boards",
    "docs",
    "README.md",
    "LICENSE"
  ],
```

Run: `node --test`
Expected: full suite still PASS.

- [ ] **Step 5: Commit**

```bash
git add docs/session-schema.md package.json test/schema.test.js
git commit -m "docs: add session schema reference and ship docs/ in the package"
```

---

## Self-Review Notes

- **Spec coverage:** structured JSON output (schema + validator), versioned schema (`schemaVersion` field + doc), foundation for downstream tooling (`council validate`) — all covered. Board content actually *producing* conforming JSON is intentionally out of scope here; that's Plan 2 (`2026-09-13-venture-board-v2.md`), which imports `SESSION_SCHEMA_VERSION` and the field list from this plan's output.
- **Type consistency:** `executionMode` and `mode` are distinct fields (execution isolation vs. process depth) — both are referenced identically in Plan 2's tasks, using these exact names.
- **No placeholders:** every step has runnable code and exact assertions.
