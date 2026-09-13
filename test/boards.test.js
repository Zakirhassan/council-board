'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { listBoards, loadBoard } = require('../src/boards');

test('listBoards returns every known board', () => {
  const boards = listBoards();
  assert.ok(boards.includes('strategy'));
  assert.ok(boards.includes('code-review'));
  assert.ok(boards.includes('pricing'));
  assert.ok(boards.includes('venture'));
});

test('loadBoard returns null for an unknown slug', () => {
  assert.equal(loadBoard('does-not-exist'), null);
});

for (const slug of ['strategy', 'code-review', 'pricing']) {
  test(`loadBoard("${slug}") has required meta fields and no extra files`, () => {
    const board = loadBoard(slug);
    assert.equal(board.slug, slug);
    assert.ok(board.title.length > 0);
    assert.ok(board.description.length > 0);
    assert.ok(board.body.length > 0);
    assert.ok(board.version, `${slug} meta.json should have a "version" field`);
    assert.deepEqual(board.files, []);
  });
}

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

test('loadBoard("venture") carries all 11 agent files', () => {
  const board = loadBoard('venture');
  assert.equal(board.slug, 'venture');
  assert.equal(board.files.length, 11);
  const relPaths = board.files.map((f) => f.relPath).sort();
  assert.deepEqual(relPaths, [
    'agents/believer.md',
    'agents/competitive-analyst.md',
    'agents/customer-voice.md',
    'agents/financial-analyst.md',
    'agents/judge.md',
    'agents/market-analyst.md',
    'agents/orchestrator.md',
    'agents/pitch-crafter.md',
    'agents/risk-officer.md',
    'agents/sales-strategist.md',
    'agents/skeptic.md',
  ]);
  for (const file of board.files) {
    assert.ok(file.content.length > 0, `${file.relPath} should not be empty`);
  }
});
