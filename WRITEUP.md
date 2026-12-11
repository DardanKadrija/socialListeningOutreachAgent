# Write-up: Social Listening Outreach Agent

## What it does

You type keywords or hashtags. The app searches public posts on Bluesky and Mastodon (and Reddit, when API
keys exist) through their official APIs, scores each author as a lead, and drafts a short, human first reply.
A reviewer edits it, posts it themselves and logs the contact. Nothing is ever sent by the app.

## Decisions and why

**Official APIs only.** Bluesky search is free with an app password, and Mastodon's public hashtag timelines
need no account. The Reddit client is built, but Reddit stopped approving new Data API access on Oct 31, 2026,
so it is skipped without credentials.

**Considered and rejected.** The biggest dataset would come from scraping X, Facebook, Instagram and Quora with
proxies, captcha solvers and bot accounts, or from image signals like spotting a newborn in photos or OCR on
Reels. All of that breaks platform terms, and photo analysis is too invasive for a first contact. Paid X and
Meta tiers cost too much for a prototype, and LinkedIn has no search API. So I took the smallest dataset and
put the effort into filtering.

**Filtering is weighted signals in one file** (`src/scoring/rules.js`). Each signal adds or removes points,
and a lead needs 2 to pass. A new baby (+3) or a house (+2.5) passes alone. Combinations matter: a new baby
with a stated age of 21, or with a job loss, does not pass, because outreach there is wasted or tone-deaf.
Age and job status count only when stated outright, never guessed, and every card shows which signals fired.

Live data changed the rules most. The first version passed 90 of 108 "new baby" posts, mostly shops and blogs
tagging #newbaby. Now the filter ignores hashtags, penalises links and posts with no "I / my / our", cuts news
about someone else's baby, vetoes shop language and drops posts older than 30 days. On the last live run,
4 of 187 posts passed and 2 of those were real new parents. The other two were roleplay and an old memory,
which keywords can't catch, so a person still reviews every lead.

**A person in the loop.** The reviewer edits the draft, copies it, posts it from their own account and clicks
"Mark as contacted". The log records who, where, when and the exact words, and later searches flag anyone
already contacted.

**Tone.** Each reply is built from details in the post itself, like the baby's name, the kind of business or who they lost, so two people rarely get the same message, and no AI or API key is needed. Replies sound like a person: no insurance, links or asks in a first message. Posts about a loss are
flagged and only get condolences. A word check warns if a draft mentions insurance, prices or links.

**Assumptions,** since my questions weren't answered in time: US and English; replies come from an agent's
personal account; free API tiers are fine for a demo.

## What I'd build next with another month

- A labelled set of a few hundred posts to measure precision before and after each weight change, and a small
  classifier trained on it to tell whose news a post is.
- A daily scheduled search that queues new leads, with recency and engagement in the score.
- Logins, lead assignment, and the contact log in the CRM.
- Spanish rules for the Puerto Rico team, and more sources (YouTube comments API, more Mastodon servers).

## Where AI helped, and where it got things wrong

I used Claude as a coding assistant. It wrote most of the plumbing (API clients, server, review screen, reply builder, tests)
and drafted the first scoring rules. I tested everything on live Bluesky and Mastodon results, flagged the bad
leads, and we tightened the rules until the tests in `test/rules.test.js` pinned down the cases I care about.
Replies are built from each post's details without AI; if an API key is set, Claude can write them instead, with strict rules in its prompt.

Where it got things wrong:
- It assumed Bluesky search works without signing in. It returned 403, so sign-in had to be added.
- Its first rules looked fine on hand-written sample posts but passed 90 of 108 live results. Sample data
  was too clean, and only real data exposed it.
- Its first reply templates said "Congratulations, there!" when a handle wasn't a real name.
- It couldn't reach the APIs from its own sandbox, so all live testing happened on my machine.
