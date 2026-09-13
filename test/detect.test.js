'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { detectTool } = require('../src/detect');

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'council-detect-'));
}

test('detectTool finds Claude Code via .claude/', () => {
  const dir = makeTmpDir();
  fs.mkdirSync(path.join(dir, '.claude'));
  assert.equal(detectTool(dir), 'claude-code');
});

test('detectTool finds Cursor via .cursor/', () => {
  const dir = makeTmpDir();
  fs.mkdirSync(path.join(dir, '.cursor'));
  assert.equal(detectTool(dir), 'cursor');
});

test('detectTool finds Codex via AGENTS.md', () => {
  const dir = makeTmpDir();
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# agents');
  assert.equal(detectTool(dir), 'codex');
});

test('detectTool finds Codex via .codex/', () => {
  const dir = makeTmpDir();
  fs.mkdirSync(path.join(dir, '.codex'));
  assert.equal(detectTool(dir), 'codex');
});

test('detectTool falls back to generic', () => {
  const dir = makeTmpDir();
  assert.equal(detectTool(dir), 'generic');
});

test('detectTool prefers Claude Code when multiple markers are present', () => {
  const dir = makeTmpDir();
  fs.mkdirSync(path.join(dir, '.claude'));
  fs.mkdirSync(path.join(dir, '.cursor'));
  assert.equal(detectTool(dir), 'claude-code');
});
