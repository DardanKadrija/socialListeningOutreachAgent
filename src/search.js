// Runs one search across the chosen platforms, for every keyword the user typed.
// Live data only. If a platform fails or isn't configured, it is skipped and `notices` says why.

const bluesky = require('./sources/bluesky');
const reddit = require('./sources/reddit');
const mastodon = require('./sources/mastodon');

const LIVE_SOURCES = { bluesky, reddit, mastodon };

// "new baby, #newdad" -> ["new baby", "newdad"]
function parseKeywords(input) {
  return String(input || '')
    .split(',')
    .map((k) => k.trim().replace(/^#/, ''))
    .filter(Boolean);
}

async function searchAll({ keywords, platforms, limit = 25 }) {
  const posts = new Map(); // id -> post, so the same post found by two keywords is kept once
  const notices = [];

  for (const platform of platforms) {
    const source = LIVE_SOURCES[platform];
    if (!source) continue;

    if (!source.hasCredentials()) {
      notices.push(`${platform}: skipped, no API credentials in .env.`);
      continue;
    }

    for (const keyword of keywords) {
      let found;
      try {
        found = await source.search(keyword, limit);
      } catch (err) {
        notices.push(`${platform}: ${err.message}. Skipped "${keyword}".`);
        continue;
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
