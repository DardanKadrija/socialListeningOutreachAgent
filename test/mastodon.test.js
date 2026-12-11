const test = require('node:test');
const assert = require('node:assert');
const { toHashtag, htmlToText } = require('../src/sources/mastodon');

test('turns keywords into hashtags', () => {
  assert.equal(toHashtag('new baby'), 'newbaby');
  assert.equal(toHashtag('#FirstHome'), 'firsthome');
});

test('turns post HTML into plain text', () => {
  assert.equal(htmlToText('<p>We bought a house &amp; a dog!</p><p>Yay</p>'), 'We bought a house & a dog!\n\nYay');
});
