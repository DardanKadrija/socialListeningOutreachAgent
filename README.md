# Social Listening Outreach Agent

Type a few keywords or hashtags. The app finds public posts about them on Bluesky, Mastodon and Reddit,
scores each author as a lead with hand-written rules, and drafts a short, human first reply.
A person reviews every reply, copies it, and posts it themselves. **Nothing is sent automatically.**

## Run it

```bash
npm install
cp .env.example .env   # optional: add API credentials
npm start              # http://localhost:3000
npm test               # scoring engine and age parser tests
```

Needs Node 22 or newer. Mastodon works with no setup. Bluesky needs an app password in `.env`.
Reddit needs Data API credentials, and is skipped without them.

## How it works

```
keywords ──► sources (Bluesky, Mastodon, Reddit) ──► scoring engine + rules.js ──► review screen
                                                                                     │
                                                       reply draft (Claude or template) + word check
                                                                                     │
                                                             reviewer copies, posts by hand, marks contacted
```

| File | What it does |
|---|---|
| `src/sources/bluesky.js` | Official AT Protocol `searchPosts`. Signs in with an app password if one is set. |
| `src/sources/mastodon.js` | Official Mastodon API, public hashtag timelines (no account needed). |
| `src/sources/reddit.js` | Official Reddit Data API, application-only OAuth. |
| `src/search.js` | Runs every keyword on every chosen platform and removes duplicates. Live data only. |
| `src/scoring/rules.js` | **The lead rules: signals, phrases, weights, age bands, threshold.** Drafted with AI help, tuned on live posts (see WRITEUP.md). |
| `src/scoring/engine.js` | Adds up the weights. Has no opinions of its own. |
| `src/scoring/age.js` | Reads an age only when the author states it ("I'm 34", "34M"). Never guesses. |
| `src/replies/suggest.js` | Drafts a reply with Claude if an API key is set, otherwise with `personal.js`. |
| `src/replies/personal.js` | No-AI replies built from details in the post: the baby's name, girl/boy, twins, first home, the kind of business, who they lost. Wording differs per post, and Redraft gives a new one. |
| `src/replies/guardrails.js` | Warns if a draft mentions insurance, prices, links and so on. |
| `src/contacts.js` | Contact log in `data/contacts.json`: who, where, when, what was said. |
| `public/` | The review screen (plain HTML, CSS and JavaScript, no build step). |

## Scoring

`score = sum of the weights of every matched signal + the weight of the stated age's band`

A lead is shown when `score >= minScore` and no veto signal matched. Each card shows which
signals fired, the text that matched, and the weight, so every score can be explained.
Signals marked `sensitive` (for example a loss) get a flag and a condolence-only reply.

## Rules this app follows

- Only official APIs and public data. No scraping, no bot accounts, no captcha workarounds.
- Nothing is posted by the app. A person reviews, edits and posts every message.
- First messages never mention insurance or include links.
