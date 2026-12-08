// Saved sample posts, used when a live source is not configured, fails, or hits a rate limit.
// Every sample post is marked isSample: true and shown with a "Sample" badge in the UI.
// The posts are written for this demo. They are not real people.

const samplePosts = require('../../data/sample-posts.json');

function search(query, platform) {
  const phrase = query.toLowerCase().replace(/^#/, '');
  return samplePosts
    .filter((p) => p.platform === platform)
    .filter((p) => `${p.title} ${p.text}`.toLowerCase().includes(phrase))
    .map((p) => ({ ...p, isSample: true }));
}

module.exports = { search };
