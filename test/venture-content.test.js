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

const { validateSession } = require('../src/schema');
const fs = require('node:fs');
const path = require('node:path');

test('orchestrator instructs writing session JSON and per-agent transcripts to disk', () => {
  const board = loadBoard('venture');
  const orchestrator = fileContent(board, 'agents/orchestrator.md');
  assert.match(orchestrator, /\.council\/sessions\//);
  assert.match(orchestrator, /session-schema\.md/);
  assert.match(orchestrator, /transcript/i);
});

test('venture board produces a shareable card', () => {
  const board = loadBoard('venture');
  const combined = board.body + fileContent(board, 'agents/orchestrator.md') + fileContent(board, 'agents/pitch-crafter.md');
  assert.match(combined, /[Ss]hareable card/);
  assert.match(combined, /shareCard/);
});

test('every venture agent (Judge included) carries a worked example', () => {
  const board = loadBoard('venture');
  const agentFiles = [
    'agents/believer.md',
    'agents/skeptic.md',
    'agents/market-analyst.md',
    'agents/competitive-analyst.md',
    'agents/customer-voice.md',
    'agents/financial-analyst.md',
    'agents/risk-officer.md',
    'agents/sales-strategist.md',
    'agents/pitch-crafter.md',
    'agents/judge.md',
  ];
  for (const relPath of agentFiles) {
    const content = fileContent(board, relPath);
    assert.match(content, /## Worked example/i, `${relPath} should have a worked example section`);
  }
});

test('every board cross-references the shared verdict-vocabulary doc', () => {
  for (const slug of ['strategy', 'code-review', 'pricing', 'venture']) {
    const b = loadBoard(slug);
    assert.match(b.body, /verdict-vocabularies\.md/, `${slug} body.md should reference the vocab doc`);
  }
});

test('docs/verdict-vocabularies.md documents all four boards\' vocabularies', () => {
  const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', 'verdict-vocabularies.md'), 'utf8');
  for (const term of ['Go', 'Reframe', 'Caution', 'No-Go', 'Approve', 'Nit', 'Fix-before-merge', 'Block', 'Raise', 'Hold', 'Lower']) {
    assert.ok(doc.includes(term), `verdict-vocabularies.md should mention "${term}"`);
  }
});

test('the golden example session validates against the schema', () => {
  const examplePath = path.join(__dirname, '..', 'docs', 'examples', 'venture-session.example.json');
  const example = JSON.parse(fs.readFileSync(examplePath, 'utf8'));
  const result = validateSession(example);
  assert.deepEqual(result.errors, []);
  assert.equal(result.valid, true);
  assert.equal(example.board, 'venture');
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
