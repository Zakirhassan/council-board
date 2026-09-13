'use strict';

const fs = require('fs');
const path = require('path');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeExtraFiles(baseDir, files) {
  for (const file of files) {
    const dest = path.join(baseDir, ...file.relPath.split('/'));
    ensureDir(path.dirname(dest));
    fs.writeFileSync(dest, file.content, 'utf8');
  }
}

function installClaudeCode(cwd, board) {
  const dir = path.join(cwd, '.claude', 'skills', `council-${board.slug}`);
  ensureDir(dir);
  const content = `---\nname: council-${board.slug}\ndescription: ${board.description}\n---\n\n${board.body}`;
  const dest = path.join(dir, 'SKILL.md');
  fs.writeFileSync(dest, content, 'utf8');
  writeExtraFiles(dir, board.files || []);
  return dest;
}

function flattenBoard(board) {
  let content = board.body;
  for (const file of board.files || []) {
    content += `\n\n---\n\n## ${file.relPath}\n\n${file.content}`;
  }
  return content;
}

function installCursor(cwd, board) {
  const dir = path.join(cwd, '.cursor', 'rules');
  ensureDir(dir);
  const content = `---\ndescription: ${board.description}\nalwaysApply: false\n---\n\n${flattenBoard(board)}`;
  const dest = path.join(dir, `council-${board.slug}.mdc`);
  fs.writeFileSync(dest, content, 'utf8');
  return dest;
}

function installGeneric(cwd, board) {
  const dir = path.join(cwd, '.council', 'boards', board.slug);
  ensureDir(dir);
  const content = `# ${board.title}\n\n> ${board.description}\n\n${board.body}`;
  const dest = path.join(dir, 'board.md');
  fs.writeFileSync(dest, content, 'utf8');
  writeExtraFiles(dir, board.files || []);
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
