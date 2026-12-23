'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('CHANGELOG.md documents the 0.2.0 release', () => {
  const changelog = fs.readFileSync(path.join(__dirname, '..', 'CHANGELOG.md'), 'utf8');
  assert.match(changelog, /## \[0\.2\.0\]/);
  assert.match(changelog, /Judge/);
  assert.match(changelog, /council install/);
  assert.match(changelog, /council validate/);
});

test('package.json version matches the CHANGELOG top entry', () => {
  const pkg = require('../package.json');
  const changelog = fs.readFileSync(path.join(__dirname, '..', 'CHANGELOG.md'), 'utf8');
  const top = changelog.match(/## \[(\d+\.\d+\.\d+)\]/);
  assert.ok(top, 'CHANGELOG.md should have a versioned top entry');
  assert.equal(pkg.version, top[1]);
});
