// Checks the real rules in src/scoring/rules.js against the sample posts.
// If you change a weight and one of these fails, the filter's behaviour changed.

const test = require('node:test');
const assert = require('node:assert');
const rules = require('../src/scoring/rules');
const { scorePost, checkRules } = require('../src/scoring/engine');
const samples = require('../data/sample-posts.json');

const byId = (n) => samples.find((p) => p.id.endsWith(`:${n}`));
const passes = (n) => scorePost(byId(n), rules).passes;

test('the rules file is complete', () => {
  assert.deepEqual(checkRules(rules), []);
});

test('keeps clear life events', () => {
  assert.ok(passes('01'), 'new baby, 34');
  assert.ok(passes('04'), 'closed on first house');
  assert.ok(passes('07'), 'started own business, 36');
  assert.ok(passes('09'), 'pregnant, 28');
});

test('drops the cases that look good on keywords alone', () => {
  assert.ok(!passes('02'), '21-year-old student new dad');
  assert.ok(!passes('03'), 'new baby but just laid off');
  assert.ok(!passes('10'), 'ad selling baby gear');
  assert.ok(!passes('12'), 'TV show');
  assert.ok(!passes('18'), 'cat had kittens');
});

test('a loss passes but is flagged sensitive', () => {
  const r = scorePost(byId('06'), rules);
  assert.ok(r.passes);
  assert.ok(r.sensitive);
});
