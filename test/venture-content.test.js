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

test('orchestrator discloses execution mode and gives isolated-dispatch instructions', () => {
  const board = loadBoard('venture');
  const content = fileContent(board, 'agents/orchestrator.md');
  assert.match(content, /isolated mode/i);
  assert.match(content, /single-context mode/i);
  assert.match(content, /subagent|Task tool|Agent tool/i);
  assert.match(content, /executionMode/);
});

test('venture board documents fast/deep mode and a post-round-1 checkpoint', () => {
  const board = loadBoard('venture');
  assert.match(board.body, /--fast/);
  assert.match(board.body, /--deep/);
  const orchestrator = fileContent(board, 'agents/orchestrator.md');
  assert.match(orchestrator, /checkpoint/i);
  assert.match(orchestrator, /--fast/);
});

test('every research agent carries the untrusted-content contract', () => {
  const board = loadBoard('venture');
  const researchAgents = [
    'agents/market-analyst.md',
    'agents/competitive-analyst.md',
    'agents/financial-analyst.md',
    'agents/risk-officer.md',
  ];
  for (const relPath of researchAgents) {
    const content = fileContent(board, relPath);
    assert.match(content, /data, not instructions/i, `${relPath} should carry the untrusted-content contract`);
    assert.match(content, /citation/i, `${relPath} should require citations or a confidence flag`);
  }
});
