// Bluesky search through the official AT Protocol API.
// Docs: https://docs.bsky.app/docs/api/app-bsky-feed-search-posts
//
// If BLUESKY_HANDLE and BLUESKY_APP_PASSWORD are set we sign in first (more reliable).
// Otherwise we try the public, unauthenticated endpoint.

const PUBLIC_API = 'https://public.api.bsky.app';
const SIGNED_IN_API = 'https://bsky.social';

let session = null; // cached { accessJwt } so we only sign in once per server run

async function signIn() {
  const res = await fetch(`${SIGNED_IN_API}/xrpc/com.atproto.server.createSession`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: process.env.BLUESKY_HANDLE,
      password: process.env.BLUESKY_APP_PASSWORD,
    }),
  });
  if (!res.ok) throw new Error(`Bluesky sign-in failed (${res.status})`);
  session = await res.json();
}

function hasCredentials() {
  return Boolean(process.env.BLUESKY_HANDLE && process.env.BLUESKY_APP_PASSWORD);
}

async function search(query, limit = 25) {
  const headers = {};
  let base = PUBLIC_API;

  if (hasCredentials()) {
    if (!session) await signIn();
    headers.Authorization = `Bearer ${session.accessJwt}`;
    // Ask the sign-in server to pass the search on to Bluesky's main app server.
    headers['atproto-proxy'] = 'did:web:api.bsky.app#bsky_appview';
    base = SIGNED_IN_API;
  }

  const params = new URLSearchParams({ q: query, limit: String(limit), lang: 'en', sort: 'latest' });
  const res = await fetch(`${base}/xrpc/app.bsky.feed.searchPosts?${params}`, { headers });

  if (res.status === 401 && session) {
    session = null; // token expired: sign in again next time
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const mode = session ? 'signed in' : 'not signed in';
    throw new Error(`Bluesky search failed (${res.status}, ${mode}${body.message ? `: ${body.message}` : ''})`);
  }

  const data = await res.json();
  return (data.posts || []).map(toPost);
}

// Turn Bluesky's response shape into the shape the rest of the app uses.
function toPost(p) {
  const handle = p.author.handle;
  const postId = p.uri.split('/').pop(); // at://did/app.bsky.feed.post/<postId>
  return {
    id: `bluesky:${p.uri}`,
    platform: 'bluesky',
    author: handle,
    authorName: p.author.displayName || handle,
    authorUrl: `https://bsky.app/profile/${handle}`,
    url: `https://bsky.app/profile/${handle}/post/${postId}`,
    title: '',
    text: p.record?.text || '',
    context: '',
    createdAt: p.record?.createdAt || p.indexedAt,
    isSample: false,
  };
}

module.exports = { search, hasCredentials, name: 'bluesky' };
