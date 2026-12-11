// Checks the real rules in src/scoring/rules.js against the sample posts.
// If you change a weight and one of these fails, the filter's behaviour changed.

const test = require('node:test');
const assert = require('node:assert');
const rules = require('../src/scoring/rules');
const { scorePost, checkRules } = require('../src/scoring/engine');
const samples = require('./fixtures/sample-posts.json');

const byId = (n) => ({ ...samples.find((p) => p.id.endsWith(`:${n}`)), isSample: true });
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

// Cases seen in real Bluesky and Mastodon results (reworded).
const live = (text, daysAgo = 1) => ({ title: '', text, createdAt: new Date(Date.now() - daysAgo * 864e5).toISOString() });

test('drops ads that only tag #newbaby', () => {
  const r = scorePost(live('Handmade wooden name puzzle, personalized birthday gift for kids #toddlertoys #babygift #newbaby'), rules);
  assert.equal(r.passes, false);
});

test('drops parenting articles with links', () => {
  const r = scorePost(live('No amount of preparation readies a toddler for sharing you. #NewBaby https://example-blog.org/prepare-toddler-for-new-baby'), rules);
  assert.equal(r.passes, false);
});

test('drops posts where #newbaby is just a word in a joke', () => {
  const r = scorePost(live('Talk me out of registering the domain newbaby.fly, I do not need a third domain'), rules);
  assert.equal(r.passes, false);
});

test('drops posts older than maxAgeDays', () => {
  const r = scorePost(live('Our baby girl was born this morning!', 60), rules);
  assert.equal(r.passes, false);
});

test('still keeps a real announcement with hashtags', () => {
  const r = scorePost(live('Welcome to the world, little Theo! Born this morning. Mom and baby are healthy and I am a mess of happy tears. #newdad'), rules);
  assert.equal(r.passes, true);
});

test('"baby girl" only counts when it is theirs', () => {
  assert.equal(scorePost(live('Starting the week on two hours of sleep and this baby girl is not having a good time'), rules).passes, false);
  assert.equal(scorePost(live('Our baby girl arrived last night and we are over the moon'), rules).passes, true);
});

test("drops news about someone else's baby", () => {
  assert.equal(scorePost(live('The actor is refusing to meet his newborn, according to reports'), rules).passes, false);
  assert.equal(scorePost(live('His autobiography says the song was written with a friend whose father had just died and had a new baby. I loved it.'), rules).passes, false);
});

test('a real announcement that quotes a link still passes', () => {
  assert.equal(scorePost(live('Our newborn son is finally home and we are so happy! Photos here https://example.com/photos'), rules).passes, true);
});
