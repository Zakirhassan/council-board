#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { detectTool } = require('../src/detect');
const { listBoards, loadBoard } = require('../src/boards');
const { validateSession } = require('../src/schema');
const { readManifest, recordInstall } = require('../src/manifest');
const { fetchExternalBoards } = require('../src/plugin');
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
  npx council-board install <npm-package-or-path> [--tool=<...>]
  npx council-board upgrade <board-slug>
  npx council-board revisit <idea-slug>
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

function installBoardForTool(cwd, board, tool, source) {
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
  recordInstall(cwd, { slug: board.slug, version: board.version, source, tool });
  return { dest, toolLabel, logPath };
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
  const { dest, toolLabel, logPath } = installBoardForTool(cwd, board, tool, 'builtin');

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

function runInstall(args, cwd) {
  const spec = args._[1];
  if (!spec) {
    console.error('Usage: council install <npm-package-or-path>');
    process.exitCode = 1;
    return;
  }
  let fetched;
  try {
    fetched = fetchExternalBoards(spec);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
    return;
  }
  const tool = args.tool || detectTool(cwd);
  const source = `npm:${fetched.packageName}`;
  for (const board of fetched.boards) {
    const { dest, toolLabel } = installBoardForTool(cwd, board, tool, source);
    console.log(`Installed "${board.title}" (${fetched.packageName}@${fetched.packageVersion}) for ${toolLabel}.`);
    console.log(`  -> ${path.relative(cwd, dest)}`);
  }
}

function runUpgrade(args, cwd) {
  const slug = args._[1];
  if (!slug) {
    console.error('Usage: council upgrade <board-slug>');
    process.exitCode = 1;
    return;
  }
  const manifest = readManifest(cwd);
  const installed = manifest.boards[slug];
  if (!installed) {
    console.error(`"${slug}" is not installed in this project. Run "council init ${slug}" first.`);
    process.exitCode = 1;
    return;
  }

  let latestBoard;
  let source;
  if (installed.source === 'builtin') {
    latestBoard = loadBoard(slug);
    source = 'builtin';
    if (!latestBoard) {
      console.error(`"${slug}" is no longer a built-in board.`);
      process.exitCode = 1;
      return;
    }
  } else if (installed.source.startsWith('npm:')) {
    const pkgName = installed.source.slice('npm:'.length);
    let fetched;
    try {
      fetched = fetchExternalBoards(pkgName);
    } catch (err) {
      console.error(err.message);
      process.exitCode = 1;
      return;
    }
    latestBoard = fetched.boards.find((b) => b.slug === slug);
    source = `npm:${fetched.packageName}`;
    if (!latestBoard) {
      console.error(`"${slug}" was not found in ${pkgName} anymore.`);
      process.exitCode = 1;
      return;
    }
  } else {
    console.error(`Unknown install source "${installed.source}" for "${slug}".`);
    process.exitCode = 1;
    return;
  }

  if (latestBoard.version === installed.version) {
    console.log(`"${slug}" is already up to date (v${installed.version}).`);
    return;
  }

  const { dest, toolLabel } = installBoardForTool(cwd, latestBoard, installed.tool, source);
  console.log(`Upgraded "${slug}" from v${installed.version} to v${latestBoard.version} for ${toolLabel}.`);
  console.log(`  -> ${path.relative(cwd, dest)}`);
}

function runRevisit(args, cwd) {
  const slug = args._[1];
  if (!slug) {
    console.error('Usage: council revisit <idea-slug>');
    process.exitCode = 1;
    return;
  }
  const memoryPath = path.join(cwd, '.council', 'memory', `${slug}.md`);
  if (!fs.existsSync(memoryPath)) {
    console.error(`No memory file found for "${slug}" at ${path.relative(cwd, memoryPath)}. Run the venture board on this idea at least once first.`);
    process.exitCode = 1;
    return;
  }
  const content = fs.readFileSync(memoryPath, 'utf8');
  console.log(content);
  console.log('---');
  console.log(
    `Revisit prompt — paste this to your AI assistant:\n\n` +
      `"Revisit the ${slug} decision above. Has anything changed since the last ` +
      `session? Does the real-world outcome so far match what was predicted? ` +
      `Update .council/memory/${slug}.md accordingly."`
  );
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

  if (command === 'install') {
    runInstall(args, cwd);
    return;
  }

  if (command === 'upgrade') {
    runUpgrade(args, cwd);
    return;
  }

  if (command === 'revisit') {
    runRevisit(args, cwd);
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
