'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const CLI = path.join(__dirname, '..', 'bin', 'council.js');

function run(args, cwd) {
  return spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8' });
}

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'council-cli-'));
}

test('council list exits 0 and lists every board', () => {
  const result = run(['list'], makeTmpDir());
  assert.equal(result.status, 0);
  for (const slug of ['strategy', 'code-review', 'pricing', 'venture']) {
    assert.ok(result.stdout.includes(slug), `expected "${slug}" in list output`);
  }
});

test('council help exits 0', () => {
  const result = run(['help'], makeTmpDir());
  assert.equal(result.status, 0);
  assert.ok(result.stdout.includes('Usage:'));
});

test('council init with an unknown board exits 1', () => {
  const result = run(['init', 'not-a-real-board'], makeTmpDir());
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unknown board/);
});

test('council init writes a Claude Code skill when .claude/ is present', () => {
  const cwd = makeTmpDir();
  fs.mkdirSync(path.join(cwd, '.claude'));
  const result = run(['init', 'strategy'], cwd);
  assert.equal(result.status, 0);
  assert.ok(fs.existsSync(path.join(cwd, '.claude', 'skills', 'council-strategy', 'SKILL.md')));
});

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

test('council init records the install in .council/installed.json', () => {
  const cwd = makeTmpDir();
  fs.mkdirSync(path.join(cwd, '.claude'));
  run(['init', 'strategy'], cwd);
  const manifest = JSON.parse(fs.readFileSync(path.join(cwd, '.council', 'installed.json'), 'utf8'));
  assert.equal(manifest.boards.strategy.source, 'builtin');
  assert.equal(manifest.boards.strategy.tool, 'claude-code');
  assert.ok(manifest.boards.strategy.version);
});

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

test('council validate exits 1 for invalid JSON', () => {
  const cwd = makeTmpDir();
  const file = path.join(cwd, 'session.json');
  fs.writeFileSync(file, '{ not json', 'utf8');
  const result = run(['validate', file], cwd);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /invalid JSON|Unexpected token/i);
});
