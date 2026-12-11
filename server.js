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
app.use(express.static(path.join(__dirname, 'public')));

// What is configured, so the UI can show it honestly.
app.get('/api/status', (req, res) => {
  res.json({
    sources: {
      bluesky: bluesky.hasCredentials() ? 'signed in' : 'public API (no sign-in)',
      reddit: reddit.hasCredentials() ? 'API credentials set' : 'not configured: sample data only',
      mastodon: `public hashtags on ${process.env.MASTODON_INSTANCE || 'mastodon.social'}`,
    },
    aiReplies: Boolean(process.env.ANTHROPIC_API_KEY),
    ruleProblems: checkRules(rules),
  });
});

// Search, score and rank. Body: { keywords: "new baby, #newdad", platforms: ["bluesky", "mastodon"], sampleOnly: false }
app.post('/api/search', async (req, res) => {
  const keywords = parseKeywords(req.body.keywords);
  const platforms = req.body.platforms || ['bluesky', 'reddit', 'mastodon'];
  if (keywords.length === 0) return res.status(400).json({ error: 'Enter at least one keyword' });

  const { posts, notices } = await searchAll({ keywords, platforms, sampleOnly: Boolean(req.body.sampleOnly) });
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

// Draft a reply for one lead. Body: { post, scoring }
app.post('/api/reply', async (req, res) => {
  const { post, scoring } = req.body;
  if (!post || !scoring) return res.status(400).json({ error: 'post and scoring are required' });
  res.json(await suggestReply(post, scoring));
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

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`Social listening agent running at http://localhost:${PORT}`));
}

module.exports = app;
