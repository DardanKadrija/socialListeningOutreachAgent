const test = require('node:test');
const assert = require('node:assert/strict');
const { personalReply } = require('../src/replies/personal');
const { checkReply } = require('../src/replies/guardrails');

const scoring = (...ids) => ({ reasons: ids.map((id) => ({ id })), sensitive: ids.includes('loss_of_parent') });
const post = (text, id = 'p1') => ({ id, text });

test('uses the baby name and girl/boy from the post', () => {
  const reply = personalReply(post('Meet Lily! Our baby girl arrived last night and we are over the moon'), scoring('new_baby'));
  assert.match(reply, /Lily/);
  assert.match(reply, /\b(she|Lily)\b/);
});

test('mentions sleep only when the post does', () => {
  const tired = personalReply(post('Our newborn son is here. No sleep at all but so happy'), scoring('new_baby'));
  assert.match(tired, /sleep|tiredness/i);
  const rested = personalReply(post('Our newborn son is here and we are so happy'), scoring('new_baby'));
  assert.doesNotMatch(rested, /sleep|tiredness/i);
});

test('does not take common words for a name', () => {
  const reply = personalReply(post('Welcome The newest member of our family, our new baby'), scoring('new_baby'));
  assert.doesNotMatch(reply, /The's|welcome to the world, The/);
});

test('names the business and the first home', () => {
  assert.match(personalReply(post('Today I opened my own bakery!'), scoring('starting_business')), /the bakery/);
  assert.match(personalReply(post('We just got the keys to our first home'), scoring('buying_house')), /first (home|place)/i);
});

test('a loss gets condolences only, naming who they lost', () => {
  const reply = personalReply(post('My dad passed away on Sunday'), scoring('loss_of_parent'));
  assert.match(reply, /sorry/i);
  assert.match(reply, /your dad/);
  assert.doesNotMatch(reply, /\?/);
});

test('different posts get different wording, and Redraft changes it', () => {
  const s = scoring('new_baby');
  const texts = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => personalReply(post('Our new baby is here', id), s));
  assert.ok(new Set(texts).size > 1);
  const first = personalReply(post('Our new baby is here', 'x'), s, 0);
  const again = personalReply(post('Our new baby is here', 'x'), s, 1);
  assert.notEqual(first, again);
});

test('never says anything the word check flags', () => {
  const cases = [
    ['Meet Noah, our baby boy. No sleep, came home yesterday https://example.com', 'new_baby'],
    ['Twins on the way! #newbaby', 'expecting'],
    ['Closed on our first home, now painting the nursery', 'buying_house'],
    ['Grand opening of my own salon today, first customer booked', 'starting_business'],
    ['Lost my mom last night', 'loss_of_parent'],
  ];
  for (const [text, id] of cases) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const reply = personalReply(post(text, text), scoring(id), attempt);
      assert.deepEqual(checkReply(reply), [], reply);
    }
  }
});

test('returns null when there is nothing specific to say', () => {
  assert.equal(personalReply(post('hello'), scoring('getting_married')), null);
});

test('says "your business" at most once when the post names no kind of business', () => {
  for (let attempt = 0; attempt < 6; attempt++) {
    const reply = personalReply(post('Started my own business this week', 'b' + attempt), scoring('starting_business'), attempt);
    assert.ok((reply.match(/your business/g) || []).length <= 1, reply);
  }
});

test('new veto and penalty signals are never the life event a reply is about', () => {
  const s = { reasons: [{ id: 'long_ago' }, { id: 'pregnancy_loss_or_trying' }, { id: 'adult_content' }], sensitive: false };
  assert.equal(personalReply(post('anything'), s), null);
  const baby = personalReply(post('Our newborn son is here'), { reasons: [{ id: 'new_baby' }, { id: 'long_ago' }], sensitive: false });
  assert.match(baby, /congrat/i);
});
