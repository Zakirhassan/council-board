'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { fetchExternalBoards } = require('../src/plugin');

const FIXTURE_PACKAGE = path.join(__dirname, 'fixtures', 'council-board-fixture');

test('fetchExternalBoards loads boards from a local package directory (offline, no registry)', () => {
  const { boards, packageName, packageVersion } = fetchExternalBoards(FIXTURE_PACKAGE);
  assert.equal(packageName, 'council-board-fixture');
  assert.equal(packageVersion, '1.0.0');
  assert.equal(boards.length, 1);
  assert.equal(boards[0].slug, 'sample-fixture');
  assert.equal(boards[0].version, '1.0.0');
  assert.ok(boards[0].body.includes('Sample Fixture Board'));
});

test('fetchExternalBoards throws a clear error when the package has no boards/ folder', () => {
  const emptyPkgDir = path.join(__dirname, 'fixtures', 'council-board-empty');
  const fs = require('node:fs');
  fs.mkdirSync(emptyPkgDir, { recursive: true });
  fs.writeFileSync(path.join(emptyPkgDir, 'package.json'), JSON.stringify({ name: 'council-board-empty', version: '1.0.0' }), 'utf8');
  assert.throws(() => fetchExternalBoards(emptyPkgDir), /No boards found/);
  fs.rmSync(emptyPkgDir, { recursive: true, force: true });
});
