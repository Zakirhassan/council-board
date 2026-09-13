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
