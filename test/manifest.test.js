'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { manifestPath, readManifest, writeManifest, recordInstall } = require('../src/manifest');

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'council-manifest-'));
}

test('readManifest returns an empty boards map when no manifest exists', () => {
  const manifest = readManifest(makeTmpDir());
  assert.deepEqual(manifest, { boards: {} });
});

test('writeManifest then readManifest round-trips', () => {
  const cwd = makeTmpDir();
  writeManifest(cwd, { boards: { strategy: { version: '1.0.0', source: 'builtin', tool: 'claude-code', installedAt: '2026-09-13T00:00:00.000Z' } } });
  const manifest = readManifest(cwd);
  assert.equal(manifest.boards.strategy.version, '1.0.0');
  assert.ok(fs.existsSync(manifestPath(cwd)));
});

test('recordInstall adds a board entry with an installedAt timestamp', () => {
  const cwd = makeTmpDir();
  const manifest = recordInstall(cwd, { slug: 'venture', version: '1.1.0', source: 'builtin', tool: 'cursor' });
  assert.equal(manifest.boards.venture.version, '1.1.0');
  assert.equal(manifest.boards.venture.source, 'builtin');
  assert.equal(manifest.boards.venture.tool, 'cursor');
  assert.ok(manifest.boards.venture.installedAt);
});

test('recordInstall preserves previously recorded boards', () => {
  const cwd = makeTmpDir();
  recordInstall(cwd, { slug: 'strategy', version: '1.0.0', source: 'builtin', tool: 'claude-code' });
  const manifest = recordInstall(cwd, { slug: 'pricing', version: '1.0.0', source: 'builtin', tool: 'claude-code' });
  assert.ok(manifest.boards.strategy);
  assert.ok(manifest.boards.pricing);
});

test('recordInstall overwrites a prior entry for the same slug', () => {
  const cwd = makeTmpDir();
  recordInstall(cwd, { slug: 'strategy', version: '1.0.0', source: 'builtin', tool: 'claude-code' });
  const manifest = recordInstall(cwd, { slug: 'strategy', version: '1.0.1', source: 'builtin', tool: 'claude-code' });
  assert.equal(manifest.boards.strategy.version, '1.0.1');
  assert.equal(Object.keys(manifest.boards).length, 1);
});
