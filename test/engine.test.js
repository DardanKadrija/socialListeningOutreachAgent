// These tests check the arithmetic of the engine, using made-up test rules.
// The weights here are test values only: the real ones live in src/scoring/rules.js.

const test = require('node:test');
const assert = require('node:assert');
const { scorePost, checkRules } = require('../src/scoring/engine');

const testRules = {
  minScore: 1,
  signals: [
    { id: 'a', label: 'Signal A', weight: 2, phrases: ['new baby'] },
    { id: 'b', label: 'Signal B', weight: -3, phrases: [/\blaid off\b/i] },
    { id: 's', label: 'Sensitive', weight: 1, sensitive: true, phrases: ['passed away'] },
    { id: 'v', label: 'Veto', weight: 0, veto: true, phrases: ['for sale'] },
  ],
  ageBands: [
    { min: 18, max: 24, weight: -1, label: 'young' },
    { min: 25, max: 60, weight: 1, label: 'adult' },
  ],
};

const post = (text) => ({ title: '', text });

test('adds up the weights of every matched signal and the age band', () => {
  const r = scorePost(post("New baby! I'm 30"), testRules);
  assert.equal(r.score, 3);
  assert.equal(r.passes, true);
  assert.deepEqual(r.reasons.map((x) => x.id), ['a', 'age']);
});

test('negative signals can push a lead below the threshold', () => {
  const r = scorePost(post("New baby and I just got laid off. I'm 21"), testRules);
  assert.equal(r.score, -2);
  assert.equal(r.passes, false);
});

test('matches whole words only', () => {
  assert.equal(scorePost(post('renew babysitter'), testRules).reasons.length, 0);
});

test('veto drops the lead whatever the score', () => {
  const r = scorePost(post('New baby clothes for sale'), testRules);
  assert.equal(r.vetoed, true);
  assert.equal(r.passes, false);
});

test('sensitive signals flag the lead', () => {
  assert.equal(scorePost(post('My dad passed away'), testRules).sensitive, true);
});

test('no stated age means no age weight', () => {
  const r = scorePost(post('New baby'), testRules);
  assert.equal(r.age, null);
  assert.equal(r.score, 2);
});

test('unset weights count as 0 and nothing passes without minScore', () => {
  const rules = { minScore: null, signals: [{ id: 'a', label: 'A', weight: null, phrases: ['baby'] }], ageBands: [] };
  const r = scorePost(post('baby'), rules);
  assert.equal(r.score, 0);
  assert.equal(r.passes, false);
  assert.equal(r.warnings.length, 1);
  assert.ok(checkRules(rules).length >= 2);
});
