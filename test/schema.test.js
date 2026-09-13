'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { SESSION_SCHEMA_VERSION, validateSession } = require('../src/schema');

function validSession(overrides = {}) {
  return {
    schemaVersion: SESSION_SCHEMA_VERSION,
    board: 'venture',
    boardVersion: '1.0.0',
    mode: 'deep',
    executionMode: 'single-context',
    slug: 'pet-subscription-box',
    timestamp: '2026-09-13T12:00:00.000Z',
    verdict: 'Go',
    advisors: [
      {
        name: 'The Believer',
        role: 'believer',
        verdict: 'Go',
        take: 'Strong recurring-revenue mechanic.',
        confidence: 'high',
        citations: ['https://example.com/report'],
      },
    ],
    synthesis: 'Overall the evidence supports proceeding.',
    nextSteps: ['Talk to 10 target customers', 'Build a landing page', 'Run a $200 ad test'],
    ...overrides,
  };
}

test('validateSession accepts a well-formed session', () => {
  const result = validateSession(validSession());
  assert.deepEqual(result.errors, []);
  assert.equal(result.valid, true);
});

test('validateSession accepts optional judge and shareCard fields', () => {
  const result = validateSession(
    validSession({
      judge: { passed: true, notes: 'Advisors disagreed for distinct reasons.', flags: [] },
      shareCard: 'Idea: pet subscription box. Verdict: Go.',
    })
  );
  assert.equal(result.valid, true);
});

test('validateSession rejects a non-object', () => {
  const result = validateSession(null);
  assert.equal(result.valid, false);
  assert.ok(result.errors.length > 0);
});

test('validateSession rejects a mismatched schemaVersion', () => {
  const result = validateSession(validSession({ schemaVersion: '0.9.0' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('schemaVersion')));
});

test('validateSession rejects an invalid mode', () => {
  const result = validateSession(validSession({ mode: 'turbo' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('mode')));
});

test('validateSession rejects an invalid executionMode', () => {
  const result = validateSession(validSession({ executionMode: 'parallel' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('executionMode')));
});

test('validateSession rejects missing required string fields', () => {
  const session = validSession();
  delete session.synthesis;
  const result = validateSession(session);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('synthesis')));
});

test('validateSession rejects an empty advisors array', () => {
  const result = validateSession(validSession({ advisors: [] }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('advisors')));
});

test('validateSession rejects an advisor missing required fields', () => {
  const result = validateSession(validSession({ advisors: [{ name: 'The Believer' }] }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('advisors[0]')));
});

test('validateSession rejects an advisor with a bad confidence value', () => {
  const session = validSession();
  session.advisors[0].confidence = 'extremely-sure';
  const result = validateSession(session);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('confidence')));
});

test('validateSession rejects citations that are not an array', () => {
  const session = validSession();
  session.advisors[0].citations = 'https://example.com';
  const result = validateSession(session);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('citations')));
});

test('validateSession rejects an empty nextSteps array', () => {
  const result = validateSession(validSession({ nextSteps: [] }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('nextSteps')));
});

test('validateSession rejects a judge object missing required fields', () => {
  const result = validateSession(validSession({ judge: { passed: true } }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('judge')));
});

test('validateSession rejects judge.passed that is not a boolean', () => {
  const result = validateSession(validSession({ judge: { passed: 'yes', notes: 'ok' } }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('judge.passed')));
});

test('docs/session-schema.md documents every required field name from the validator', () => {
  const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', 'session-schema.md'), 'utf8');
  const fields = [
    'schemaVersion',
    'board',
    'boardVersion',
    'mode',
    'executionMode',
    'slug',
    'timestamp',
    'verdict',
    'advisors',
    'synthesis',
    'nextSteps',
    'judge',
    'shareCard',
  ];
  for (const field of fields) {
    assert.ok(doc.includes(field), `docs/session-schema.md should mention "${field}"`);
  }
  assert.ok(doc.includes(SESSION_SCHEMA_VERSION), 'doc should mention the current schema version');
});
