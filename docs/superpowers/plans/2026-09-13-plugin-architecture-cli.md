# Plugin Architecture & CLI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn boards from "four things baked into this repo" into a real plugin ecosystem: board versioning, an install manifest, `council install <npm-spec>` for third-party `council-board-<name>` packages, `council upgrade` to keep boards current, and `council revisit <slug>` to close the outcome-tracking loop on past decisions. Finish with a CHANGELOG and a version bump reflecting the full v0.2.0 scope (this plan plus Plans 1 and 2).

**Architecture:** Refactor `src/boards.js` to separate "load a board from a directory" from "find it under the built-in `boards/` folder," so the same loader serves built-in and externally-fetched boards. Add `src/manifest.js` for a small JSON install-record file at `.council/installed.json`. Add `src/plugin.js` that shells out to the `npm` and `tar` binaries already present in any Node environment (no new runtime dependency) to fetch and unpack a board package. Extend `bin/council.js` with `install`, `upgrade`, and `revisit` subcommands.

**Tech Stack:** Node.js (CommonJS), `node:test`, `node:child_process` (`execFileSync`), `npm pack` (works fully offline against a local directory — this is how the tests avoid touching the real registry), `tar` (present on Windows 10+, macOS, and Linux by default).

**Spec:** Council-of-advisors 100/100 review and follow-up conversation, 2026-09-13. Depends on `src/schema.js` from `2026-09-13-structured-session-output.md` (Plan 1) only for the `boardVersion` naming convention (meta.json's `version` field feeds that field name) — otherwise independent of Plan 1 and Plan 2, and can be built in parallel with Plan 2 if desired. **Run Task 6 (CHANGELOG) last, after Plans 1 and 2 have merged**, since it documents all three.

## Global Constraints

- Node >= 18. No new npm runtime dependencies — `npm` and `tar` are invoked as external binaries via `child_process`, not installed as packages.
- All shelling-out uses `execFileSync` with an argument array (never a template string passed to `exec`/`execSync`) — this is a command-injection concern given `npm-spec` and file paths come from user/CLI input.
- 2-space indentation, `'use strict'`, CommonJS — match existing style.
- `node --test` stays green throughout, including every pre-existing test.
- Tests that exercise `install`/`upgrade` must work fully offline (CI has no registry access) — achieved by pointing `npm pack` at a local fixture directory instead of a published package name.

---

## File Structure

- Modify: `src/boards.js` — extract `loadBoardFromDir(dir)`, add `version` to what's expected in `meta.json` (all four built-in `meta.json` files gain a `"version": "1.0.0"` field, with `venture/meta.json` set to `"1.1.0"` to match Plan 2's bump if Plan 2 has already landed, or `"1.0.0"` if this plan lands first — Task 1 below handles both orders explicitly).
- Create: `src/manifest.js` — read/write `.council/installed.json`.
- Create: `src/plugin.js` — `fetchExternalBoards(npmSpec)` using `npm pack` + `tar`.
- Modify: `bin/council.js` — add `install`, `upgrade`, `revisit` subcommands; record installs into the manifest from the existing `init` command too.
- Modify: `boards/strategy/meta.json`, `boards/code-review/meta.json`, `boards/pricing/meta.json`, `boards/venture/meta.json` — add `"version"` field.
- Create: `test/manifest.test.js`
- Create: `test/plugin.test.js`
- Create: `test/fixtures/council-board-fixture/` — a minimal fake board package used by `plugin.test.js` and `install` CLI tests (package.json + boards/sample-fixture/{meta.json,body.md}).
- Modify: `test/cli.test.js` — add tests for `install`, `upgrade`, `revisit`.
- Modify: `test/boards.test.js` — add a `version` field assertion to the existing per-board loop.
- Create: `CHANGELOG.md`.
- Modify: `package.json` — version bump to `0.2.0`.

## Interfaces

- Consumes: nothing from Plan 2's content changes directly; consumes the *naming convention* `boardVersion` documented in Plan 1's `docs/session-schema.md`.
- Produces:
  - `src/boards.js` exports (extended): `listBoards()`, `loadBoard(slug)`, `loadBoardFromDir(dir)` (new), `BOARDS_DIR`.
  - `src/manifest.js` exports: `manifestPath(cwd)`, `readManifest(cwd)`, `writeManifest(cwd, manifest)`, `recordInstall(cwd, {slug, version, source, tool})`.
  - `src/plugin.js` exports: `fetchExternalBoards(npmSpec)` returning `{ boards, packageName, packageVersion, cleanupDir }` where `boards` is an array of board objects in the same shape `loadBoard()` returns.

---

### Task 1: Board versioning — `loadBoardFromDir` refactor + `version` field

**Files:**
- Modify: `src/boards.js`
- Modify: `boards/strategy/meta.json`, `boards/code-review/meta.json`, `boards/pricing/meta.json`, `boards/venture/meta.json`
- Modify: `test/boards.test.js`

**Interfaces:**
- Produces: `loadBoardFromDir(dir)` — consumed by Task 3 (`src/plugin.js`) and by the existing `loadBoard(slug)`, which becomes a thin wrapper around it.

- [ ] **Step 1: Write the failing test**

Add to `test/boards.test.js`, inside the existing `for (const slug of ['strategy', 'code-review', 'pricing'])` loop's test body (the one asserting required meta fields), add one line:

```js
    assert.ok(board.version, `${slug} meta.json should have a "version" field`);
```

Add a new standalone test:

```js
test('venture board has a version field too', () => {
  const board = loadBoard('venture');
  assert.ok(board.version);
});

test('loadBoardFromDir loads a board the same way loadBoard does for a built-in slug', () => {
  const { loadBoardFromDir, BOARDS_DIR } = require('../src/boards');
  const path = require('node:path');
  const viaSlug = loadBoard('pricing');
  const viaDir = loadBoardFromDir(path.join(BOARDS_DIR, 'pricing'));
  assert.deepEqual(viaDir, viaSlug);
});

test('loadBoardFromDir returns null for a directory with no meta.json', () => {
  const { loadBoardFromDir } = require('../src/boards');
  const os = require('node:os');
  const fs = require('node:fs');
  const path = require('node:path');
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'council-empty-'));
  assert.equal(loadBoardFromDir(empty), null);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/boards.test.js`
Expected: FAIL — `board.version` is `undefined`; `loadBoardFromDir` is not exported.

- [ ] **Step 3: Refactor `src/boards.js` and add `version` to every `meta.json`**

Replace `src/boards.js` with:

```js
'use strict';

const fs = require('fs');
const path = require('path');

const BOARDS_DIR = path.join(__dirname, '..', 'boards');

function listBoards() {
  return fs
    .readdirSync(BOARDS_DIR)
    .filter((name) => fs.statSync(path.join(BOARDS_DIR, name)).isDirectory())
    .sort();
}

function walkFiles(dir, base) {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out = out.concat(walkFiles(full, base));
    } else {
      out.push({
        relPath: path.relative(base, full).split(path.sep).join('/'),
        content: fs.readFileSync(full, 'utf8'),
      });
    }
  }
  return out;
}

function loadBoardFromDir(dir) {
  const metaPath = path.join(dir, 'meta.json');
  if (!fs.existsSync(metaPath)) return null;
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const body = fs.readFileSync(path.join(dir, 'body.md'), 'utf8');
  const filesDir = path.join(dir, 'files');
  const files = fs.existsSync(filesDir) ? walkFiles(filesDir, filesDir) : [];
  return { ...meta, body, files };
}

function loadBoard(slug) {
  return loadBoardFromDir(path.join(BOARDS_DIR, slug));
}

module.exports = { listBoards, loadBoard, loadBoardFromDir, BOARDS_DIR };
```

Add `"version": "1.0.0"` to `boards/strategy/meta.json`, `boards/code-review/meta.json`, and `boards/pricing/meta.json` (insert after `"slug"`):

```json
{
  "slug": "strategy",
  "version": "1.0.0",
  "title": "Strategy Advisory Board",
  ...
}
```

(same pattern for `code-review` and `pricing`, keeping every other field unchanged).

For `boards/venture/meta.json`: if Plan 2 (`2026-09-13-venture-board-v2.md`) has already been executed, its Task 1 already bumped this file — check the file's current content first. If it has no `version` field yet, add `"version": "1.1.0"` (matching the value Plan 2 documents it will set). If Plan 2 hasn't run yet, add `"version": "1.0.0"` here and let Plan 2 bump it to `"1.1.0"` when it lands — either order produces a correct final state.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/boards.test.js`
Expected: all PASS.

Run: `node --test`
Expected: full suite PASS.

- [ ] **Step 5: Commit**

```bash
git add src/boards.js boards/strategy/meta.json boards/code-review/meta.json boards/pricing/meta.json boards/venture/meta.json test/boards.test.js
git commit -m "refactor: extract loadBoardFromDir and add version field to every board"
```

---

### Task 2: Install manifest (`.council/installed.json`)

**Files:**
- Create: `src/manifest.js`
- Create: `test/manifest.test.js`
- Modify: `bin/council.js` — record every `init` into the manifest.
- Modify: `test/cli.test.js`

**Interfaces:**
- Consumes: nothing new.
- Produces: `manifestPath(cwd)`, `readManifest(cwd)`, `writeManifest(cwd, manifest)`, `recordInstall(cwd, {slug, version, source, tool})` — consumed by Task 4 (`install`/`upgrade` CLI commands).

- [ ] **Step 1: Write the failing tests**

Create `test/manifest.test.js`:

```js
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { manifestPath, readManifest, writeManifest, recordInstall } = require('../src/manifest');

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'council-manifest-'));
}

test('readManifest returns an empty boards map when no manifest exists', () => {
  const manifest = readManifest(makeTmpDir());
  assert.deepEqual(manifest, { boards: {} });
});

test('writeManifest then readManifest round-trips', () => {
  const cwd = makeTmpDir();
  writeManifest(cwd, { boards: { strategy: { version: '1.0.0', source: 'builtin', tool: 'claude-code', installedAt: '2026-09-13T00:00:00.000Z' } } });
  const manifest = readManifest(cwd);
  assert.equal(manifest.boards.strategy.version, '1.0.0');
  assert.ok(fs.existsSync(manifestPath(cwd)));
});

test('recordInstall adds a board entry with an installedAt timestamp', () => {
  const cwd = makeTmpDir();
  const manifest = recordInstall(cwd, { slug: 'venture', version: '1.1.0', source: 'builtin', tool: 'cursor' });
  assert.equal(manifest.boards.venture.version, '1.1.0');
  assert.equal(manifest.boards.venture.source, 'builtin');
  assert.equal(manifest.boards.venture.tool, 'cursor');
  assert.ok(manifest.boards.venture.installedAt);
});

test('recordInstall preserves previously recorded boards', () => {
  const cwd = makeTmpDir();
  recordInstall(cwd, { slug: 'strategy', version: '1.0.0', source: 'builtin', tool: 'claude-code' });
  const manifest = recordInstall(cwd, { slug: 'pricing', version: '1.0.0', source: 'builtin', tool: 'claude-code' });
  assert.ok(manifest.boards.strategy);
  assert.ok(manifest.boards.pricing);
});

test('recordInstall overwrites a prior entry for the same slug', () => {
  const cwd = makeTmpDir();
  recordInstall(cwd, { slug: 'strategy', version: '1.0.0', source: 'builtin', tool: 'claude-code' });
  const manifest = recordInstall(cwd, { slug: 'strategy', version: '1.0.1', source: 'builtin', tool: 'claude-code' });
  assert.equal(manifest.boards.strategy.version, '1.0.1');
  assert.equal(Object.keys(manifest.boards).length, 1);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/manifest.test.js`
Expected: FAIL — `Cannot find module '../src/manifest'`.

- [ ] **Step 3: Implement `src/manifest.js`**

Create `src/manifest.js`:

```js
'use strict';

const fs = require('fs');
const path = require('path');

function manifestPath(cwd) {
  return path.join(cwd, '.council', 'installed.json');
}

function readManifest(cwd) {
  const file = manifestPath(cwd);
  if (!fs.existsSync(file)) return { boards: {} };
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeManifest(cwd, manifest) {
  const file = manifestPath(cwd);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return manifest;
}

function recordInstall(cwd, { slug, version, source, tool }) {
  const manifest = readManifest(cwd);
  manifest.boards[slug] = { version, source, tool, installedAt: new Date().toISOString() };
  return writeManifest(cwd, manifest);
}

module.exports = { manifestPath, readManifest, writeManifest, recordInstall };
```

Now wire it into `bin/council.js`'s `runInit`. Add the require:

```js
const { recordInstall } = require('../src/manifest');
```

At the end of `runInit`, right after `const logPath = ensureMemoryLog(cwd);`, add:

```js
  recordInstall(cwd, { slug: board.slug, version: board.version, source: 'builtin', tool });
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/manifest.test.js`
Expected: all PASS.

Add to `test/cli.test.js`:

```js
test('council init records the install in .council/installed.json', () => {
  const cwd = makeTmpDir();
  fs.mkdirSync(path.join(cwd, '.claude'));
  run(['init', 'strategy'], cwd);
  const manifest = JSON.parse(fs.readFileSync(path.join(cwd, '.council', 'installed.json'), 'utf8'));
  assert.equal(manifest.boards.strategy.source, 'builtin');
  assert.equal(manifest.boards.strategy.tool, 'claude-code');
  assert.ok(manifest.boards.strategy.version);
});
```

Run: `node --test test/cli.test.js`
Expected: PASS.

Run: `node --test`
Expected: full suite PASS.

- [ ] **Step 5: Commit**

```bash
git add src/manifest.js test/manifest.test.js bin/council.js test/cli.test.js
git commit -m "feat: record board installs in .council/installed.json"
```

---

### Task 3: External board packages — `src/plugin.js`

**Files:**
- Create: `src/plugin.js`
- Create: `test/fixtures/council-board-fixture/package.json`
- Create: `test/fixtures/council-board-fixture/boards/sample-fixture/meta.json`
- Create: `test/fixtures/council-board-fixture/boards/sample-fixture/body.md`
- Create: `test/plugin.test.js`

**Interfaces:**
- Consumes: `loadBoardFromDir` from `src/boards.js` (Task 1).
- Produces: `fetchExternalBoards(npmSpec)` — consumed by Task 4 (`install`/`upgrade` CLI commands).

- [ ] **Step 1: Create the fixture package**

Create `test/fixtures/council-board-fixture/package.json`:

```json
{
  "name": "council-board-fixture",
  "version": "1.0.0",
  "description": "Test fixture — a fake third-party council board package.",
  "files": ["boards"]
}
```

Create `test/fixtures/council-board-fixture/boards/sample-fixture/meta.json`:

```json
{
  "slug": "sample-fixture",
  "version": "1.0.0",
  "title": "Sample Fixture Board",
  "description": "A board used only by plugin.test.js to verify external board installation."
}
```

Create `test/fixtures/council-board-fixture/boards/sample-fixture/body.md`:

```markdown
You are running the **Sample Fixture Board** — a test fixture, not a real board.
```

- [ ] **Step 2: Write the failing tests**

Create `test/plugin.test.js`:

```js
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { fetchExternalBoards } = require('../src/plugin');

const FIXTURE_PACKAGE = path.join(__dirname, 'fixtures', 'council-board-fixture');

test('fetchExternalBoards loads boards from a local package directory (offline, no registry)', () => {
  const { boards, packageName, packageVersion } = fetchExternalBoards(FIXTURE_PACKAGE);
  assert.equal(packageName, 'council-board-fixture');
  assert.equal(packageVersion, '1.0.0');
  assert.equal(boards.length, 1);
  assert.equal(boards[0].slug, 'sample-fixture');
  assert.equal(boards[0].version, '1.0.0');
  assert.ok(boards[0].body.includes('Sample Fixture Board'));
});

test('fetchExternalBoards throws a clear error when the package has no boards/ folder', () => {
  const emptyPkgDir = path.join(__dirname, 'fixtures', 'council-board-empty');
  const fs = require('node:fs');
  fs.mkdirSync(emptyPkgDir, { recursive: true });
  fs.writeFileSync(path.join(emptyPkgDir, 'package.json'), JSON.stringify({ name: 'council-board-empty', version: '1.0.0' }), 'utf8');
  assert.throws(() => fetchExternalBoards(emptyPkgDir), /No boards found/);
  fs.rmSync(emptyPkgDir, { recursive: true, force: true });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `node --test test/plugin.test.js`
Expected: FAIL — `Cannot find module '../src/plugin'`.

- [ ] **Step 4: Implement `src/plugin.js`**

Create `src/plugin.js`:

```js
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { loadBoardFromDir } = require('./boards');

const NPM_CMD = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function packToTemp(spec) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'council-plugin-'));
  const out = execFileSync(NPM_CMD, ['pack', spec, '--pack-destination', tmp, '--json'], {
    encoding: 'utf8',
  });
  const [{ filename, name, version }] = JSON.parse(out);
  return { tarballPath: path.join(tmp, filename), tmp, name, version };
}

function extractTarball(tarballPath, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  execFileSync('tar', ['-xzf', tarballPath, '-C', destDir], { encoding: 'utf8' });
  return destDir;
}

function findPackageRoot(extractedDir) {
  const npmRoot = path.join(extractedDir, 'package');
  return fs.existsSync(npmRoot) ? npmRoot : extractedDir;
}

function resolveBoardDirs(packageRoot) {
  const boardsDir = path.join(packageRoot, 'boards');
  if (fs.existsSync(boardsDir)) {
    return fs
      .readdirSync(boardsDir)
      .filter((name) => fs.statSync(path.join(boardsDir, name)).isDirectory())
      .map((name) => path.join(boardsDir, name));
  }
  if (fs.existsSync(path.join(packageRoot, 'meta.json'))) {
    return [packageRoot];
  }
  return [];
}

function fetchExternalBoards(spec) {
  const { tarballPath, tmp, name, version } = packToTemp(spec);
  const extractDir = path.join(tmp, 'extracted');
  extractTarball(tarballPath, extractDir);
  const packageRoot = findPackageRoot(extractDir);
  const boardDirs = resolveBoardDirs(packageRoot);
  if (boardDirs.length === 0) {
    throw new Error(
      `No boards found in "${spec}" — expected a boards/<slug>/ folder (with meta.json and body.md) or a meta.json at the package root.`
    );
  }
  const boards = boardDirs.map((dir) => loadBoardFromDir(dir));
  return { boards, packageName: name, packageVersion: version, cleanupDir: tmp };
}

module.exports = { fetchExternalBoards };
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `node --test test/plugin.test.js`
Expected: all PASS. (Confirm `npm` and `tar` are on PATH in the execution environment first — both are standard on Windows 10+, macOS, and Linux CI images; if `tar` is missing, install it before running this task, it is not something this plan can substitute around without adding a dependency.)

Run: `node --test`
Expected: full suite PASS.

- [ ] **Step 6: Commit**

```bash
git add src/plugin.js test/plugin.test.js test/fixtures/council-board-fixture
git commit -m "feat: fetch and load external council-board-* packages via npm pack"
```

---

### Task 4: `council install` and `council upgrade` CLI commands

**Files:**
- Modify: `bin/council.js`
- Modify: `test/cli.test.js`

**Interfaces:**
- Consumes: `fetchExternalBoards` (Task 3), `readManifest`/`recordInstall` (Task 2), `loadBoard` (Task 1), and the existing `installClaudeCode`/`installCursor`/`installGeneric`/`ensureMemoryLog` from `src/installers.js`.

- [ ] **Step 1: Write the failing tests**

Add to `test/cli.test.js`:

```js
const FIXTURE_PACKAGE = path.join(__dirname, 'fixtures', 'council-board-fixture');

test('council install adds an external board and installs it for the detected tool', () => {
  const cwd = makeTmpDir();
  fs.mkdirSync(path.join(cwd, '.claude'));
  const result = run(['install', FIXTURE_PACKAGE], cwd);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(fs.existsSync(path.join(cwd, '.claude', 'skills', 'council-sample-fixture', 'SKILL.md')));
  const manifest = JSON.parse(fs.readFileSync(path.join(cwd, '.council', 'installed.json'), 'utf8'));
  assert.equal(manifest.boards['sample-fixture'].source, 'npm:council-board-fixture');
  assert.equal(manifest.boards['sample-fixture'].version, '1.0.0');
});

test('council install exits 1 for a package with no boards', () => {
  const cwd = makeTmpDir();
  const emptyPkgDir = path.join(cwd, 'empty-pkg');
  fs.mkdirSync(emptyPkgDir, { recursive: true });
  fs.writeFileSync(path.join(emptyPkgDir, 'package.json'), JSON.stringify({ name: 'empty-pkg', version: '1.0.0' }), 'utf8');
  const result = run(['install', emptyPkgDir], cwd);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /No boards found/);
});

test('council upgrade reports up-to-date for a freshly installed builtin board', () => {
  const cwd = makeTmpDir();
  fs.mkdirSync(path.join(cwd, '.claude'));
  run(['init', 'strategy'], cwd);
  const result = run(['upgrade', 'strategy'], cwd);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /up to date/i);
});

test('council upgrade exits 1 for a board that was never installed', () => {
  const result = run(['upgrade', 'strategy'], makeTmpDir());
  assert.equal(result.status, 1);
  assert.match(result.stderr, /not installed/i);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/cli.test.js`
Expected: FAIL — `Unknown command "install"` / `"upgrade"`.

- [ ] **Step 3: Implement the commands**

In `bin/council.js`, add requires:

```js
const { fetchExternalBoards } = require('../src/plugin');
const { readManifest, recordInstall } = require('../src/manifest');
```

Extract a small helper next to `runInit` that installs an already-loaded `board` object for a resolved `tool` (refactor `runInit`'s middle section into this, then have `runInit` call it, so `install`/`upgrade` reuse the exact same logic instead of duplicating it):

```js
function installBoardForTool(cwd, board, tool, source) {
  let dest;
  let toolLabel;
  switch (tool) {
    case 'claude-code':
      dest = installClaudeCode(cwd, board);
      toolLabel = 'Claude Code';
      break;
    case 'cursor':
      dest = installCursor(cwd, board);
      toolLabel = 'Cursor';
      break;
    case 'codex':
      dest = installGeneric(cwd, board);
      toolLabel = 'Codex / other';
      break;
    default:
      dest = installGeneric(cwd, board);
      toolLabel = 'generic';
      break;
  }
  const logPath = ensureMemoryLog(cwd);
  recordInstall(cwd, { slug: board.slug, version: board.version, source, tool });
  return { dest, toolLabel, logPath };
}
```

Rewrite `runInit` to use it:

```js
function runInit(args, cwd) {
  const slug = args._[1] || 'strategy';
  const board = loadBoard(slug);
  if (!board) {
    console.error(`Unknown board "${slug}". Run "npx council-board list" to see available boards.`);
    process.exitCode = 1;
    return;
  }

  const tool = args.tool || detectTool(cwd);
  const { dest, toolLabel, logPath } = installBoardForTool(cwd, board, tool, 'builtin');

  console.log(`Installed "${board.title}" for ${toolLabel}.`);
  console.log(`  -> ${path.relative(cwd, dest)}`);
  if (board.files && board.files.length) {
    console.log(`  -> plus ${board.files.length} supporting agent file(s)`);
  }
  console.log(`  -> ${path.relative(cwd, logPath)} (decision log)`);

  if (tool === 'codex' || tool === 'generic') {
    console.log(
      '\nThis tool has no native skill format, so the board was written as a plain markdown\n' +
        'file. Point your assistant at it (reference it from AGENTS.md, or paste it into a\n' +
        'system/project prompt) to activate it.'
    );
  } else {
    console.log('\nReload your tool, then ask it to run the council on a decision.');
  }
}
```

Add `runInstall`:

```js
function runInstall(args, cwd) {
  const spec = args._[1];
  if (!spec) {
    console.error('Usage: council install <npm-package-or-path>');
    process.exitCode = 1;
    return;
  }
  let fetched;
  try {
    fetched = fetchExternalBoards(spec);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
    return;
  }
  const tool = args.tool || detectTool(cwd);
  const source = `npm:${fetched.packageName}`;
  for (const board of fetched.boards) {
    const { dest, toolLabel } = installBoardForTool(cwd, board, tool, source);
    console.log(`Installed "${board.title}" (${fetched.packageName}@${fetched.packageVersion}) for ${toolLabel}.`);
    console.log(`  -> ${path.relative(cwd, dest)}`);
  }
}
```

Add `runUpgrade`:

```js
function runUpgrade(args, cwd) {
  const slug = args._[1];
  if (!slug) {
    console.error('Usage: council upgrade <board-slug>');
    process.exitCode = 1;
    return;
  }
  const manifest = readManifest(cwd);
  const installed = manifest.boards[slug];
  if (!installed) {
    console.error(`"${slug}" is not installed in this project. Run "council init ${slug}" first.`);
    process.exitCode = 1;
    return;
  }

  let latestBoard;
  let source;
  if (installed.source === 'builtin') {
    latestBoard = loadBoard(slug);
    source = 'builtin';
    if (!latestBoard) {
      console.error(`"${slug}" is no longer a built-in board.`);
      process.exitCode = 1;
      return;
    }
  } else if (installed.source.startsWith('npm:')) {
    const pkgName = installed.source.slice('npm:'.length);
    let fetched;
    try {
      fetched = fetchExternalBoards(pkgName);
    } catch (err) {
      console.error(err.message);
      process.exitCode = 1;
      return;
    }
    latestBoard = fetched.boards.find((b) => b.slug === slug);
    source = `npm:${fetched.packageName}`;
    if (!latestBoard) {
      console.error(`"${slug}" was not found in ${pkgName} anymore.`);
      process.exitCode = 1;
      return;
    }
  } else {
    console.error(`Unknown install source "${installed.source}" for "${slug}".`);
    process.exitCode = 1;
    return;
  }

  if (latestBoard.version === installed.version) {
    console.log(`"${slug}" is already up to date (v${installed.version}).`);
    return;
  }

  const { dest, toolLabel } = installBoardForTool(cwd, latestBoard, installed.tool, source);
  console.log(`Upgraded "${slug}" from v${installed.version} to v${latestBoard.version} for ${toolLabel}.`);
  console.log(`  -> ${path.relative(cwd, dest)}`);
}
```

Wire both into `main()`:

```js
  if (command === 'install') {
    runInstall(args, cwd);
    return;
  }

  if (command === 'upgrade') {
    runUpgrade(args, cwd);
    return;
  }
```

Update `HELP`'s `Usage:` block:

```
  npx council-board install <npm-package-or-path> [--tool=<...>]
  npx council-board upgrade <board-slug>
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/cli.test.js`
Expected: all PASS.

Run: `node --test`
Expected: full suite PASS.

- [ ] **Step 5: Commit**

```bash
git add bin/council.js test/cli.test.js
git commit -m "feat: add council install and council upgrade commands"
```

---

### Task 5: `council revisit` — the outcome-tracking loop

**Files:**
- Modify: `bin/council.js`
- Modify: `test/cli.test.js`

**Interfaces:**
- Consumes: nothing new (reads `.council/memory/<slug>.md` directly, the format Plan 2's orchestrator already writes per `boards/venture/files/agents/orchestrator.md`'s "Memory format" section, and which `boards/strategy/body.md` etc. write to `.council/log.md` — `revisit` targets the per-idea `memory/` files, which only the venture board produces today).

- [ ] **Step 1: Write the failing tests**

Add to `test/cli.test.js`:

```js
test('council revisit exits 1 with a clear message when no memory file exists', () => {
  const result = run(['revisit', 'no-such-idea'], makeTmpDir());
  assert.equal(result.status, 1);
  assert.match(result.stderr, /no memory file/i);
});

test('council revisit prints the memory file and a prompt to paste into the assistant', () => {
  const cwd = makeTmpDir();
  const memDir = path.join(cwd, '.council', 'memory');
  fs.mkdirSync(memDir, { recursive: true });
  fs.writeFileSync(path.join(memDir, 'pet-subscription-box.md'), '# Pet Subscription Box\n\nLast session: 2026-08-01. Current verdict: Caution.\n', 'utf8');
  const result = run(['revisit', 'pet-subscription-box'], cwd);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Current verdict: Caution/);
  assert.match(result.stdout, /Revisit/);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test test/cli.test.js`
Expected: FAIL — `Unknown command "revisit"`.

- [ ] **Step 3: Implement `runRevisit`**

Add to `bin/council.js`:

```js
function runRevisit(args, cwd) {
  const slug = args._[1];
  if (!slug) {
    console.error('Usage: council revisit <idea-slug>');
    process.exitCode = 1;
    return;
  }
  const memoryPath = path.join(cwd, '.council', 'memory', `${slug}.md`);
  if (!fs.existsSync(memoryPath)) {
    console.error(`No memory file found for "${slug}" at ${path.relative(cwd, memoryPath)}. Run the venture board on this idea at least once first.`);
    process.exitCode = 1;
    return;
  }
  const content = fs.readFileSync(memoryPath, 'utf8');
  console.log(content);
  console.log('---');
  console.log(
    `Revisit prompt — paste this to your AI assistant:\n\n` +
      `"Revisit the ${slug} decision above. Has anything changed since the last ` +
      `session? Does the real-world outcome so far match what was predicted? ` +
      `Update .council/memory/${slug}.md accordingly."`
  );
}
```

Wire into `main()`:

```js
  if (command === 'revisit') {
    runRevisit(args, cwd);
    return;
  }
```

Update `HELP`:

```
  npx council-board revisit <idea-slug>
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test test/cli.test.js`
Expected: all PASS.

Run: `node --test`
Expected: full suite PASS.

- [ ] **Step 5: Commit**

```bash
git add bin/council.js test/cli.test.js
git commit -m "feat: add council revisit command for outcome tracking"
```

---

### Task 6: CHANGELOG and version bump (run last)

**Files:**
- Create: `CHANGELOG.md`
- Modify: `package.json` — bump `version` to `0.2.0`.

**Preconditions:** Run this task only after Plan 1 (`2026-09-13-structured-session-output.md`) and Plan 2 (`2026-09-13-venture-board-v2.md`) have both been merged, since the changelog describes their output too.

- [ ] **Step 1: Write the failing test**

Add a new file `test/changelog.test.js`:

```js
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('CHANGELOG.md documents the 0.2.0 release', () => {
  const changelog = fs.readFileSync(path.join(__dirname, '..', 'CHANGELOG.md'), 'utf8');
  assert.match(changelog, /## \[0\.2\.0\]/);
  assert.match(changelog, /Judge/);
  assert.match(changelog, /council install/);
  assert.match(changelog, /council validate/);
});

test('package.json version matches the CHANGELOG top entry', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.version, '0.2.0');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/changelog.test.js`
Expected: FAIL — `CHANGELOG.md` doesn't exist; `package.json` version is `0.1.0`.

- [ ] **Step 3: Write the changelog and bump the version**

Create `CHANGELOG.md`:

```markdown
# Changelog

## [0.2.0] — 2026-09-13

### Added
- Structured, versioned session output: every board run can now be validated
  as JSON against a documented schema (`docs/session-schema.md`) with
  `npx council-board validate <file>`.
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
```

Update `package.json`'s `"version"` field to `"0.2.0"`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/changelog.test.js`
Expected: PASS.

Run: `node --test`
Expected: full suite PASS — every test from Plans 1, 2, and 3.

- [ ] **Step 5: Commit**

```bash
git add CHANGELOG.md package.json test/changelog.test.js
git commit -m "chore: release v0.2.0"
```

---

## Self-Review Notes

- **Spec coverage:** plugin architecture / `council install` (Task 3-4), board versioning (Task 1), install manifest (Task 2), `council upgrade` (Task 4), outcome-loop `council revisit` (Task 5), engineering hygiene / CHANGELOG + version bump (Task 6). Positioning/marketplace-listing items from the original spec are explicitly non-code (business/distribution decisions, not implementation) and are intentionally not in any plan — see the closing summary handed back to the user.
- **Type consistency:** `recordInstall`'s `{slug, version, source, tool}` shape is used identically in Task 2 (from `runInit`) and Task 4 (from `runInstall`/`runUpgrade`) via the shared `installBoardForTool` helper — no drift between call sites.
- **No placeholders:** every step includes complete, runnable code.
- **Command-injection note:** `execFileSync` is used with argument arrays throughout `src/plugin.js`, never a shell string built from `spec` — this matters because `spec` is directly user-supplied CLI input.
