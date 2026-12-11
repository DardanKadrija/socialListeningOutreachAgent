// Runs one search across the chosen platforms, for every keyword the user typed.
// If a live platform is not available, it falls back to sample data and says so in `notices`.

const bluesky = require('./sources/bluesky');
const reddit = require('./sources/reddit');
const mastodon = require('./sources/mastodon');
const sample = require('./sources/sample');

const LIVE_SOURCES = { bluesky, reddit, mastodon };

// "new baby, #newdad" -> ["new baby", "newdad"]
function parseKeywords(input) {
  return String(input || '')
    .split(',')
    .map((k) => k.trim().replace(/^#/, ''))
    .filter(Boolean);
}

async function searchAll({ keywords, platforms, sampleOnly = false, limit = 25 }) {
  const posts = new Map(); // id -> post, so the same post found by two keywords is kept once
  const notices = [];

  for (const platform of platforms) {
    const source = LIVE_SOURCES[platform];
    if (!source) continue;

    for (const keyword of keywords) {
      let found;
      if (sampleOnly) {
        found = sample.search(keyword, platform);
      } else {
        try {
          found = await source.search(keyword, limit);
        } catch (err) {
          notices.push(`${platform}: ${err.message}. Showing sample data instead.`);
          found = sample.search(keyword, platform);
        }
      }
      for (const post of found) {
        post.matchedKeywords = [...(posts.get(post.id)?.matchedKeywords || []), keyword];
        posts.set(post.id, post);
      }
    }
  }

  return { posts: [...posts.values()], notices: [...new Set(notices)] };
}

module.exports = { searchAll, parseKeywords };
