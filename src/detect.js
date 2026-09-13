'use strict';

const fs = require('fs');
const path = require('path');

function detectTool(cwd) {
  if (fs.existsSync(path.join(cwd, '.claude'))) return 'claude-code';
  if (fs.existsSync(path.join(cwd, '.cursor'))) return 'cursor';
  if (fs.existsSync(path.join(cwd, '.codex')) || fs.existsSync(path.join(cwd, 'AGENTS.md'))) {
    return 'codex';
  }
  return 'generic';
}

module.exports = { detectTool };
