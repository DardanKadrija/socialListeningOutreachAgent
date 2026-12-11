// Mastodon search through the official REST API, using public hashtag timelines.
// Docs: https://docs.joinmastodon.org/methods/timelines/#tag
//
// Public hashtag timelines need no account or key. Full-text search on Mastodon
// needs sign-in and only covers posts that opted in, so we search by hashtag:
// the keyword "new baby" becomes #newbaby.

function instance() {
  return process.env.MASTODON_INSTANCE || 'https://mastodon.social';
}

function hasCredentials() {
  return true; // nothing to configure
}

// "new baby" -> "newbaby", "#FirstHome" -> "firsthome"
function toHashtag(keyword) {
  return keyword.toLowerCase().replace(/[^a-z0-9_]/g, '');
}

async function search(query, limit = 25) {
  const tag = toHashtag(query);
  if (!tag) return [];

  const params = new URLSearchParams({ limit: String(Math.min(limit, 40)) });
  const res = await fetch(`${instance()}/api/v1/timelines/tag/${encodeURIComponent(tag)}?${params}`);
  if (!res.ok) throw new Error(`Mastodon search failed (${res.status})`);

  const statuses = await res.json();
  return statuses
    .map((s) => s.reblog || s) // a boost: use the original post
    .filter((s) => !s.language || s.language === 'en')
    .map(toPost);
}

// Mastodon sends post text as HTML. Turn it into plain text.
function htmlToText(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function toPost(s) {
  return {
    id: `mastodon:${s.url || s.id}`,
    platform: 'mastodon',
    author: s.account.acct,
    authorName: s.account.display_name || s.account.username,
    authorUrl: s.account.url,
    url: s.url,
    title: '',
    text: htmlToText(s.content),
    context: s.spoiler_text ? `CW: ${s.spoiler_text}` : '',
    createdAt: s.created_at,
    isSample: false,
  };
}

module.exports = { search, hasCredentials, toHashtag, htmlToText, name: 'mastodon' };
