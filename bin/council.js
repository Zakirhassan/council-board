#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { detectTool } = require('../src/detect');
const { listBoards, loadBoard } = require('../src/boards');
const { validateSession } = require('../src/schema');
const { recordInstall } = require('../src/manifest');
const {
  installClaudeCode,
  installCursor,
  installGeneric,
  ensureMemoryLog,
} = require('../src/installers');

const HELP = `
Council — install an advisor-board skill into your AI coding tool.

Usage:
  npx council-board init [board] [--tool=<claude-code|cursor|codex|generic>]
  npx council-board list
  npx council-board validate <session.json>
  npx council-board help

Boards:
  strategy      Should-I-do-this decisions (default)
  code-review   Security / performance / maintainability review
  pricing       Pricing and packaging decisions
  venture       10-agent AI Council: debate, research, pitch, and verdict

Examples:
  npx council-board init
  npx council-board init code-review
  npx council-board init pricing --tool=cursor
  npx council-board init venture
`;

function printBoards() {
  console.log('Available boards:\n');
  for (const slug of listBoards()) {
    const board = loadBoard(slug);
    console.log(`  ${board.slug.padEnd(14)} ${board.description}`);
  }
}

function parseArgs(argv) {
  const args = { _: [] };
  for (const raw of argv) {
    if (raw.startsWith('--')) {
      const [key, value] = raw.slice(2).split('=');
      args[key] = value === undefined ? true : value;
    } else {
      args._.push(raw);
    }
  }
  return args;
}

function runInit(args, cwd) {
  const slug = args._[1] || 'strategy';
  const board = loadBoard(slug);
  if (!board) {
    console.error(`Unknown board "${slug}". Run "npx council-board list" to see available boards.`);
    process.exitCode = 1;
    return;
  }

  const tool = args.tool || detectTool(cwd);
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
  recordInstall(cwd, { slug: board.slug, version: board.version, source: 'builtin', tool });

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

function runValidate(args) {
  const file = args._[1];
  if (!file) {
    console.error('Usage: council validate <session.json>');
    process.exitCode = 1;
    return;
  }
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (err) {
    console.error(`File not found: ${file} (${err.code})`);
    process.exitCode = 1;
    return;
  }
  let session;
  try {
    session = JSON.parse(raw);
  } catch (err) {
    console.error(`Invalid JSON in ${file}: ${err.message}`);
    process.exitCode = 1;
    return;
  }
  const { valid, errors } = validateSession(session);
  if (valid) {
    console.log('Valid session file.');
    return;
  }
  console.log(`Invalid session file: ${file}`);
  for (const error of errors) {
    console.log(`  - ${error}`);
  }
  process.exitCode = 1;
}

function main() {
  const argv = process.argv.slice(2);
  const args = parseArgs(argv);
  const command = args._[0] || 'help';
  const cwd = process.cwd();

  if (command === 'help' || args.help) {
    console.log(HELP);
    return;
  }

  if (command === 'list') {
    printBoards();
    return;
  }

  if (command === 'init') {
    runInit(args, cwd);
    return;
  }

  if (command === 'validate') {
    runValidate(args);
    return;
  }

  console.error(`Unknown command "${command}".\n`);
  console.log(HELP);
  process.exitCode = 1;
}

main();
