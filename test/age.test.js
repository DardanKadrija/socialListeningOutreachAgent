const test = require('node:test');
const assert = require('node:assert');
const { findStatedAge } = require('../src/scoring/age');

test('finds ages the author states about themselves', () => {
  assert.equal(findStatedAge("I'm 21 and my girlfriend just had our baby").age, 21);
  assert.equal(findStatedAge('I am 45 and somehow still feel like a kid').age, 45);
  assert.equal(findStatedAge('First kid, 34M here').age, 34);
  assert.equal(findStatedAge('(38F) Baby #2 arrived').age, 38);
  assert.equal(findStatedAge('as a 52 year old, I quit').age, 52);
});

test('ignores ages that are not clearly the author\'s', () => {
  assert.equal(findStatedAge('my 45 year old dad'), null);
  assert.equal(findStatedAge("I'm 32 weeks pregnant"), null);
  assert.equal(findStatedAge("I'm 100% sure"), null);
  assert.equal(findStatedAge('we have 2 kids and 5 kittens'), null);
  assert.equal(findStatedAge(''), null);
});
