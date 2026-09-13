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

function loadBoard(slug) {
  const dir = path.join(BOARDS_DIR, slug);
  if (!fs.existsSync(dir)) return null;
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  const body = fs.readFileSync(path.join(dir, 'body.md'), 'utf8');
  return { ...meta, body };
}

module.exports = { listBoards, loadBoard, BOARDS_DIR };
