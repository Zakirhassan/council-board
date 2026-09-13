'use strict';

const fs = require('fs');
const path = require('path');

function manifestPath(cwd) {
  return path.join(cwd, '.council', 'installed.json');
}

function readManifest(cwd) {
  const file = manifestPath(cwd);
  if (!fs.existsSync(file)) return { boards: {} };
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeManifest(cwd, manifest) {
  const file = manifestPath(cwd);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return manifest;
}

function recordInstall(cwd, { slug, version, source, tool }) {
  const manifest = readManifest(cwd);
  manifest.boards[slug] = { version, source, tool, installedAt: new Date().toISOString() };
  return writeManifest(cwd, manifest);
}

module.exports = { manifestPath, readManifest, writeManifest, recordInstall };
