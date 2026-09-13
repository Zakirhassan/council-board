'use strict';

const SESSION_SCHEMA_VERSION = '1.0.0';

const REQUIRED_STRING_FIELDS = [
  'schemaVersion',
  'board',
  'boardVersion',
  'mode',
  'executionMode',
  'slug',
  'timestamp',
  'verdict',
  'synthesis',
];

function isNonEmptyString(value) {
  return typeof value === 'string' && value.length > 0;
}

function validateAdvisor(advisor, index, errors) {
  const prefix = `advisors[${index}]`;
  if (!advisor || typeof advisor !== 'object') {
    errors.push(`${prefix} must be an object`);
    return;
  }
  for (const field of ['name', 'role', 'verdict', 'take']) {
    if (!isNonEmptyString(advisor[field])) {
      errors.push(`${prefix}.${field} must be a non-empty string`);
    }
  }
  if (advisor.confidence !== undefined && !['high', 'medium', 'low'].includes(advisor.confidence)) {
    errors.push(`${prefix}.confidence must be one of "high", "medium", "low"`);
  }
  if (advisor.citations !== undefined && !Array.isArray(advisor.citations)) {
    errors.push(`${prefix}.citations must be an array`);
  }
}

function validateJudge(judge, errors) {
  if (typeof judge !== 'object' || judge === null || Array.isArray(judge)) {
    errors.push('judge must be an object when present');
    return;
  }
  if (typeof judge.passed !== 'boolean') {
    errors.push('judge.passed must be a boolean');
  }
  if (!isNonEmptyString(judge.notes)) {
    errors.push('judge.notes must be a non-empty string');
  }
  if (judge.flags !== undefined && !Array.isArray(judge.flags)) {
    errors.push('judge.flags must be an array');
  }
}

function validateSession(session) {
  const errors = [];

  if (!session || typeof session !== 'object' || Array.isArray(session)) {
    return { valid: false, errors: ['session must be an object'] };
  }

  for (const field of REQUIRED_STRING_FIELDS) {
    if (!isNonEmptyString(session[field])) {
      errors.push(`${field} must be a non-empty string`);
    }
  }

  if (isNonEmptyString(session.schemaVersion) && session.schemaVersion !== SESSION_SCHEMA_VERSION) {
    errors.push(`schemaVersion must be "${SESSION_SCHEMA_VERSION}" (got ${JSON.stringify(session.schemaVersion)})`);
  }

  if (isNonEmptyString(session.mode) && !['fast', 'deep'].includes(session.mode)) {
    errors.push('mode must be "fast" or "deep"');
  }

  if (isNonEmptyString(session.executionMode) && !['isolated', 'single-context'].includes(session.executionMode)) {
    errors.push('executionMode must be "isolated" or "single-context"');
  }

  if (!Array.isArray(session.advisors) || session.advisors.length === 0) {
    errors.push('advisors must be a non-empty array');
  } else {
    session.advisors.forEach((advisor, index) => validateAdvisor(advisor, index, errors));
  }

  if (!Array.isArray(session.nextSteps) || session.nextSteps.length === 0) {
    errors.push('nextSteps must be a non-empty array');
  } else if (!session.nextSteps.every(isNonEmptyString)) {
    errors.push('every nextSteps entry must be a non-empty string');
  }

  if (session.judge !== undefined) {
    validateJudge(session.judge, errors);
  }

  if (session.shareCard !== undefined && !isNonEmptyString(session.shareCard)) {
    errors.push('shareCard must be a non-empty string when present');
  }

  return { valid: errors.length === 0, errors };
}

module.exports = { SESSION_SCHEMA_VERSION, validateSession };
