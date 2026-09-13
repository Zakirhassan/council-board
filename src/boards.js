'use strict';

const fs = require('fs');
const path = require('path');

const BOARDS_DIR = path.join(__dirname, '..', 'boards');

function listBoards() {
  return fs
    .readdirSync(BOARDS_DIR)
    .filter((name) => fs.statSync(path.join(BOARDS_DIR, name)).isDirectory())
    .sort();
}

function walkFiles(dir, base) {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out = out.concat(walkFiles(full, base));
    } else {
      out.push({
        relPath: path.relative(base, full).split(path.sep).join('/'),
        content: fs.readFileSync(full, 'utf8'),
      });
    }
  }
  return out;
}

function loadBoard(slug) {
  const dir = path.join(BOARDS_DIR, slug);
  if (!fs.existsSync(dir)) return null;
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  const body = fs.readFileSync(path.join(dir, 'body.md'), 'utf8');
  const filesDir = path.join(dir, 'files');
  const files = fs.existsSync(filesDir) ? walkFiles(filesDir, filesDir) : [];
  return { ...meta, body, files };
}

module.exports = { listBoards, loadBoard, BOARDS_DIR };
