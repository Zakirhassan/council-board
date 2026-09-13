'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { listBoards, loadBoard } = require('../src/boards');
const {
  installClaudeCode,
  installCursor,
  installGeneric,
  ensureMemoryLog,
} = require('../src/installers');

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'council-install-'));
}

for (const slug of listBoards()) {
  test(`installClaudeCode writes a valid SKILL.md and files for "${slug}"`, () => {
    const cwd = makeTmpDir();
    const board = loadBoard(slug);
    const dest = installClaudeCode(cwd, board);

    assert.equal(dest, path.join(cwd, '.claude', 'skills', `council-${slug}`, 'SKILL.md'));
    assert.ok(fs.existsSync(dest));

    const content = fs.readFileSync(dest, 'utf8');
    assert.match(content, /^---\n/);
    assert.match(content, new RegExp(`name: council-${slug}`));
    assert.match(content, /description: .+/);

    for (const file of board.files) {
      const filePath = path.join(cwd, '.claude', 'skills', `council-${slug}`, ...file.relPath.split('/'));
      assert.ok(fs.existsSync(filePath), `expected ${file.relPath} to be written`);
      assert.equal(fs.readFileSync(filePath, 'utf8'), file.content);
    }
  });

  test(`installCursor writes a single .mdc containing every agent for "${slug}"`, () => {
    const cwd = makeTmpDir();
    const board = loadBoard(slug);
    const dest = installCursor(cwd, board);

    assert.equal(dest, path.join(cwd, '.cursor', 'rules', `council-${slug}.mdc`));
    const content = fs.readFileSync(dest, 'utf8');
    assert.match(content, /^---\n/);
    assert.match(content, /alwaysApply: false/);

    for (const file of board.files) {
      assert.ok(content.includes(`## ${file.relPath}`), `expected a section for ${file.relPath}`);
      assert.ok(content.includes(file.content), `expected the body of ${file.relPath} to be inlined`);
    }
  });

  test(`installGeneric mirrors the board directory for "${slug}"`, () => {
    const cwd = makeTmpDir();
    const board = loadBoard(slug);
    const dest = installGeneric(cwd, board);

    assert.equal(dest, path.join(cwd, '.council', 'boards', slug, 'board.md'));
    assert.ok(fs.existsSync(dest));

    for (const file of board.files) {
      const filePath = path.join(cwd, '.council', 'boards', slug, ...file.relPath.split('/'));
      assert.ok(fs.existsSync(filePath), `expected ${file.relPath} to be mirrored`);
      assert.equal(fs.readFileSync(filePath, 'utf8'), file.content);
    }
  });
}

test('ensureMemoryLog creates .council/log.md once and does not overwrite it', () => {
  const cwd = makeTmpDir();
  const logPath = ensureMemoryLog(cwd);
  assert.ok(fs.existsSync(logPath));

  fs.appendFileSync(logPath, '\n- a real entry\n');
  const secondCall = ensureMemoryLog(cwd);
  assert.equal(secondCall, logPath);
  assert.ok(fs.readFileSync(logPath, 'utf8').includes('a real entry'));
});
