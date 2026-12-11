// Web server: serves the review screen (public/) and a small JSON API.
// Nothing here posts to any platform. Replies are only drafted for a person to review.

const express = require('express');
const path = require('node:path');

const { searchAll, parseKeywords } = require('./src/search');
const { scorePost, checkRules } = require('./src/scoring/engine');
const rules = require('./src/scoring/rules');
const { suggestReply } = require('./src/replies/suggest');
const { checkReply } = require('./src/replies/guardrails');
const contacts = require('./src/contacts');
const bluesky = require('./src/sources/bluesky');
const reddit = require('./src/sources/reddit');
const mastodon = require('./src/sources/mastodon');

const app = express();
app.use(express.json());
// Express 5 leaves req.body undefined when a request has no JSON body. Treat that as an empty body.
app.use((req, res, next) => {
  req.body ??= {};
  next();
});
app.use(express.static(path.join(__dirname, 'public')));

// What is configured, so the UI can show it honestly.
app.get('/api/status', (req, res) => {
  res.json({
    sources: {
      bluesky: bluesky.hasCredentials() ? 'signed in' : 'public API (no sign-in)',
      reddit: reddit.hasCredentials() ? 'API credentials set' : 'not configured (skipped)',
      mastodon: `public hashtags on ${process.env.MASTODON_INSTANCE || 'mastodon.social'}`,
    },
    aiReplies: Boolean(process.env.ANTHROPIC_API_KEY),
    ruleProblems: checkRules(rules),
  });
});

// Search, score and rank. Body: { keywords: "new baby, #newdad", platforms: ["bluesky", "mastodon"] }
app.post('/api/search', async (req, res) => {
  const keywords = parseKeywords(req.body.keywords);
  const platforms = req.body.platforms || ['bluesky', 'mastodon'];
  if (keywords.length === 0) return res.status(400).json({ error: 'Enter at least one keyword' });
  if (!Array.isArray(platforms) || platforms.length === 0) {
    return res.status(400).json({ error: 'Pick at least one platform' });
  }

  const { posts, notices } = await searchAll({ keywords, platforms });
  const contacted = contacts.byAuthor();

  const leads = posts
    .map((post) => ({
      post,
      scoring: scorePost(post, rules),
      contactedAt: contacted[`${post.platform}:${post.author}`]?.contactedAt || null,
    }))
    .sort((a, b) => b.scoring.score - a.scoring.score);

  res.json({ keywords, notices, leads });
});

// Draft a reply for one lead. Body: { post, scoring, attempt } (attempt goes up on each Redraft)
app.post('/api/reply', async (req, res) => {
  const { post, scoring } = req.body;
  if (!post || !scoring || !Array.isArray(scoring.reasons)) {
    return res.status(400).json({ error: 'post and scoring (with reasons) are required' });
  }
  res.json(await suggestReply(post, scoring, Number(req.body.attempt) || 0));
});

// Re-check a reply after the reviewer edits it. Body: { text }
app.post('/api/check-reply', (req, res) => {
  res.json({ flaggedWords: checkReply(req.body.text) });
});

app.get('/api/contacts', (req, res) => {
  res.json(contacts.readAll().reverse());
});

// Called when the reviewer has posted the reply themselves and marks it as contacted.
app.post('/api/contacts', (req, res) => {
  try {
    res.json(contacts.add(req.body));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Unknown API routes and errors (for example invalid JSON) answer in JSON, without a stack trace.
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status < 500 ? 'Bad request' : 'Something went wrong' });
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`Social listening agent running at http://localhost:${PORT}`));
}

module.exports = app;
