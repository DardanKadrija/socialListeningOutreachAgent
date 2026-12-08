// Reddit search through the official Data API, using "application-only" OAuth.
// Docs: https://github.com/reddit-archive/reddit/wiki/OAuth2
//
// Note: Reddit stopped accepting new Data API access requests on Oct 31, 2026.
// Without credentials this source is skipped and the app uses sample data instead.

let token = null; // { value, expiresAt }

function hasCredentials() {
  return Boolean(process.env.REDDIT_CLIENT_ID && process.env.REDDIT_CLIENT_SECRET);
}

function userAgent() {
  return process.env.REDDIT_USER_AGENT || 'social-listening-agent/0.1';
}

async function getToken() {
  if (token && Date.now() < token.expiresAt) return token.value;

  const basic = Buffer.from(`${process.env.REDDIT_CLIENT_ID}:${process.env.REDDIT_CLIENT_SECRET}`).toString('base64');
  const res = await fetch('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': userAgent(),
    },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) throw new Error(`Reddit sign-in failed (${res.status})`);

  const data = await res.json();
  token = { value: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
  return token.value;
}

async function search(query, limit = 25) {
  if (!hasCredentials()) throw new Error('Reddit is not configured (no API credentials)');

  const params = new URLSearchParams({ q: query, limit: String(limit), sort: 'new', type: 'link' });
  const res = await fetch(`https://oauth.reddit.com/search?${params}`, {
    headers: { Authorization: `Bearer ${await getToken()}`, 'User-Agent': userAgent() },
  });
  if (!res.ok) throw new Error(`Reddit search failed (${res.status})`);

  const data = await res.json();
  return data.data.children.map((child) => toPost(child.data));
}

function toPost(p) {
  return {
    id: `reddit:${p.name}`,
    platform: 'reddit',
    author: p.author,
    authorName: `u/${p.author}`,
    authorUrl: `https://www.reddit.com/user/${p.author}`,
    url: `https://www.reddit.com${p.permalink}`,
    title: p.title || '',
    text: p.selftext || '',
    context: `r/${p.subreddit}`,
    createdAt: new Date(p.created_utc * 1000).toISOString(),
    isSample: false,
  };
}

module.exports = { search, hasCredentials, name: 'reddit' };
