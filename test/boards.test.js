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
    assert.deepEqual(board.files, []);
  });
}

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
