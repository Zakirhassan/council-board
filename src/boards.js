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

function loadBoardFromDir(dir) {
  const metaPath = path.join(dir, 'meta.json');
  if (!fs.existsSync(metaPath)) return null;
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const body = fs.readFileSync(path.join(dir, 'body.md'), 'utf8');
  const filesDir = path.join(dir, 'files');
  const files = fs.existsSync(filesDir) ? walkFiles(filesDir, filesDir) : [];
  return { ...meta, body, files };
}

function loadBoard(slug) {
  return loadBoardFromDir(path.join(BOARDS_DIR, slug));
}

module.exports = { listBoards, loadBoard, loadBoardFromDir, BOARDS_DIR };
