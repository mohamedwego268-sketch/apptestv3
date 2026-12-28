import assert from 'node:assert/strict';
import test from 'node:test';
import { isComingSoonEnabled } from './comingSoon.ts';

test('coming soon is off by default and for explicit false values', () => {
  assert.equal(isComingSoonEnabled(undefined), false);
  assert.equal(isComingSoonEnabled(''), false);
  assert.equal(isComingSoonEnabled('false'), false);
  assert.equal(isComingSoonEnabled('0'), false);
  assert.equal(isComingSoonEnabled('off'), false);
});

test('coming soon turns on only for clear affirmative values', () => {
  assert.equal(isComingSoonEnabled('true'), true);
  assert.equal(isComingSoonEnabled(' TRUE '), true);
  assert.equal(isComingSoonEnabled('1'), true);
  assert.equal(isComingSoonEnabled('yes'), true);
  assert.equal(isComingSoonEnabled('on'), true);
  assert.equal(isComingSoonEnabled('enabled'), false);
});
