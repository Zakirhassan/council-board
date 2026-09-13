'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBoard } = require('../src/boards');

function fileContent(board, relPath) {
  const file = board.files.find((f) => f.relPath === relPath);
  assert.ok(file, `expected ${relPath} to exist in the venture board`);
  return file.content;
}

test('venture board carries a Judge agent file', () => {
  const board = loadBoard('venture');
  const content = fileContent(board, 'agents/judge.md');
  assert.match(content, /# Judge/);
  assert.match(content, /manufactured consensus/i);
  assert.match(content, /passed/);
});

test('venture body.md roster and process both reference the Judge', () => {
  const board = loadBoard('venture');
  assert.match(board.body, /Judge/);
  assert.match(board.body, /agents\/judge\.md/);
});

test('venture orchestrator.md integrates the Judge before the final verdict', () => {
  const board = loadBoard('venture');
  const content = fileContent(board, 'agents/orchestrator.md');
  assert.match(content, /Judge/);
});
