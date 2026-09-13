'use strict';

const fs = require('fs');
const path = require('path');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function installClaudeCode(cwd, board) {
  const dir = path.join(cwd, '.claude', 'skills', `council-${board.slug}`);
  ensureDir(dir);
  const content = `---\nname: council-${board.slug}\ndescription: ${board.description}\n---\n\n${board.body}`;
  const dest = path.join(dir, 'SKILL.md');
  fs.writeFileSync(dest, content, 'utf8');
  return dest;
}

function installCursor(cwd, board) {
  const dir = path.join(cwd, '.cursor', 'rules');
  ensureDir(dir);
  const content = `---\ndescription: ${board.description}\nalwaysApply: false\n---\n\n${board.body}`;
  const dest = path.join(dir, `council-${board.slug}.mdc`);
  fs.writeFileSync(dest, content, 'utf8');
  return dest;
}

function installGeneric(cwd, board) {
  const dir = path.join(cwd, '.council', 'boards');
  ensureDir(dir);
  const content = `# ${board.title}\n\n> ${board.description}\n\n${board.body}`;
  const dest = path.join(dir, `${board.slug}.md`);
  fs.writeFileSync(dest, content, 'utf8');
  return dest;
}

function ensureMemoryLog(cwd) {
  const dir = path.join(cwd, '.council');
  ensureDir(dir);
  const logPath = path.join(dir, 'log.md');
  if (!fs.existsSync(logPath)) {
    fs.writeFileSync(
      logPath,
      [
        '# Council decision log',
        '',
        'Each council session appends an entry here: the decision, the verdicts, and the',
        'recommendation. Boards read this before answering so past decisions stay in context.',
        '',
      ].join('\n'),
      'utf8'
    );
  }
  return logPath;
}

module.exports = {
  installClaudeCode,
  installCursor,
  installGeneric,
  ensureMemoryLog,
};
