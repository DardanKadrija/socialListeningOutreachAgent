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

// Cases from the thorough test on live Bluesky and Mastodon posts (reworded).

test('"expecting" needs a baby, not snow', () => {
  assert.equal(scorePost(live("We're expecting our first snow of the winter tonight and I can't wait"), rules).passes, false);
  assert.equal(scorePost(live("Honestly I'm expecting to be impressed by the sequel"), rules).passes, false);
  assert.equal(scorePost(live("We're expecting! I'm 31 and still can't quite believe it"), rules).passes, true);
  assert.equal(scorePost(live('I am expecting a baby girl in the spring and we have started on the nursery'), rules).passes, true);
});

test('never reaches out after a pregnancy loss or a negative test', () => {
  assert.equal(scorePost(live('I really thought I was pregnant this time. Another negative test.'), rules).vetoed, true);
  assert.equal(scorePost(live('We were 10 weeks along when we had a miscarriage. Be kind to each other.'), rules).vetoed, true);
  // The hashtag alone is enough, even though other hashtags are ignored.
  assert.equal(scorePost(live('Pregnant again? Day 30 and still waiting to test #ttc'), rules).vetoed, true);
});

test('drops adult content, even when only a hashtag says so', () => {
  assert.equal(scorePost(live('32 weeks pregnant, new photo set is up for subscribers #nsfw'), rules).vetoed, true);
});

test('a business needs someone starting one', () => {
  assert.equal(scorePost(live('I was just minding my own business on the train when this happened'), rules).passes, false);
  assert.equal(scorePost(live('As a small business owner I am so tired of these new card fees'), rules).passes, false);
  assert.equal(scorePost(live('We opened our own bakery this morning and sold out by noon!'), rules).passes, true);
});

test('old news is not news', () => {
  assert.equal(scorePost(live('My mom passed away 11 years ago today and I still miss her every day'), rules).passes, false);
  assert.equal(scorePost(live('We bought our first house back in 2012 and the roof is finally giving up'), rules).passes, false);
});

test('a loss only counts when it is their own parent', () => {
  assert.equal(scorePost(live('I just watched a film where the father passed away in the first ten minutes'), rules).passes, false);
  assert.equal(scorePost(live("My wife's mother passed away on Friday. We're flying out tomorrow."), rules).passes, false);
});

test('a dog or a grown son is not a new baby', () => {
  assert.equal(scorePost(live('Meet our new baby 🐶 she already rules the house'), rules).passes, false);
  assert.equal(scorePost(live('My baby boy is coming home for Christmas, I cannot wait to see him'), rules).passes, false);
});

test('a renter moving house is not buying one', () => {
  assert.equal(scorePost(live('Moving into our new home this weekend, the landlord finally fixed the heating'), rules).passes, false);
});

test('more cases from the second live run', () => {
  assert.equal(scorePost(live('Every cycle I lose hope. I thought for sure I was pregnant this time'), rules).vetoed, true);
  assert.equal(scorePost(live('Haha I once convinced him I was pregnant as a joke'), rules).passes, false);
  assert.equal(scorePost(live('Wait, my favourite sushi place is closed on Mondays'), rules).passes, false);
  assert.equal(scorePost(live("I didn't find out my father passed until 2 years later"), rules).passes, false);
  assert.equal(scorePost(live('My mother passed away exactly a year ago today'), rules).passes, false);
  assert.equal(scorePost(live("We're pregnant! Due in June and over the moon"), rules).passes, true);
});

test('real leads the tighter rules must keep', () => {
  assert.equal(scorePost(live("Thank you all for the congratulations! I'm exhausted but thrilled to be a Mama and so in love with my baby girl"), rules).passes, true);
  assert.equal(scorePost(live('After 18 months, we got keys to a new home up north. So happy to be here at last'), rules).passes, true);
});

test('the death of a baby is never a new-baby lead', () => {
  assert.equal(scorePost(live('Storytime: while investigating the passing of a newborn, the father was asked simple questions'), rules).vetoed, true);
  assert.equal(scorePost(live('Our baby died two days after she was born. We are heartbroken.'), rules).vetoed, true);
  // Must keep their current result.
  const loss = scorePost(live('My dad passed away before meeting my baby and I miss him so much'), rules);
  assert.equal(loss.vetoed, false);
  assert.equal(loss.passes, true);
  assert.equal(scorePost(live('Today our baby was born. Dad would have loved her.'), rules).passes, true);
  assert.equal(scorePost(live('Dead tired with a newborn but so happy, our son was born on Monday'), rules).passes, true);
});
