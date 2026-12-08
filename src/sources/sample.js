// Saved sample posts, used when a live source is not configured, fails, or hits a rate limit.
// Every sample post is marked isSample: true and shown with a "Sample" badge in the UI.
// The posts are written for this demo. They are not real people.

const samplePosts = require('../../data/sample-posts.json');

function search(query, platform) {
  const words = query.toLowerCase().replace(/#/g, '').split(/\s+/).filter(Boolean);
  return samplePosts
    .filter((p) => p.platform === platform)
    .filter((p) => {
      const text = `${p.title} ${p.text}`.toLowerCase();
      return words.every((w) => text.includes(w));
    })
    .map((p) => ({ ...p, isSample: true }));
}

module.exports = { search };
