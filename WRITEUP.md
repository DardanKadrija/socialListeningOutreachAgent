# Write-up: Social Listening Outreach Agent

## What it does

You type a few keywords or hashtags. The app searches public posts on Bluesky, Mastodon and Reddit through
their official APIs, scores each author as a lead with weighted rules, and drafts a short,
human first reply for each lead that passes. A reviewer edits the reply, posts it themselves, and logs
the contact. Nothing is ever sent by the app.

## Decisions and why

**Official APIs only: Bluesky, Mastodon and Reddit.** The brief allows only public data and official APIs.
Bluesky's search API is free with a signed-in app password. Mastodon's public hashtag timelines need
no account at all, so a keyword like "new baby" becomes #newbaby. Reddit has an official Data API, but it
stopped accepting new access requests on Oct 31, 2026. The Reddit client is built and works with existing
credentials, but without them Reddit is skipped. Everything shown in the app is live data; a small set of
hand-written sample posts is kept only as a test fixture for the scoring rules.

**Approaches I considered and rejected.** The task is really two problems: collecting a large dataset, and
filtering it down to leads worth calling. The biggest dataset would come from:
- *Scraping X, Facebook, Instagram and Quora* with proxies, captcha solvers and bot accounts.
- *Image and video signals*, e.g. detecting a newborn in Facebook photos or OCR on Instagram Reels.
- *Paid X and Meta API tiers.*

I rejected the first two because they break each platform's terms, which the brief rules out (and image
analysis of people's families is too invasive for a first contact). Paid tiers cost too much for a prototype.
LinkedIn has no public search API. So I chose the smallest dataset and put the effort into the filter.

**Filtering is weighted signals, kept in one file.** Each post is checked for signals such as a
new baby, a house purchase or a job loss. Each signal has a weight, and the score is their sum plus a weight
for the author's age band. A lead passes above a threshold. This makes combinations work the way they
should: a new baby is good (+0.5), but a new baby plus a stated age of 21 (−1) is not, and a new baby plus
age 45 (+1.2) plus unemployed (−2.5) is not either. The final weights follow the same idea on a different scale: life events that add a dependant or a big debt score highest (new baby +3, house +2.5), business and marriage less, and anything suggesting someone can't take on a new monthly cost right now cuts hard (unemployed −3). Noise like pets, TV shows and ads is pushed down or vetoed, and a stated age of 25–45 adds a point. A lead needs a score of 2: one strong life event passes alone, a weaker one needs a second signal.
Testing on live data changed the rules a lot. The first version passed 90 of 108 real posts for "new baby",
mostly shops and parenting blogs tagging #newbaby. So the filter now ignores words inside hashtags, cuts
posts with links or with no first-person words ("I", "my", "our"), cuts posts about someone else's baby
("refusing to meet his newborn"), vetoes shop language, and drops posts older than 30 days, since a reply
weeks later is too late. A known limit: keyword rules can't always tell a parent from someone writing about
one, or from roleplay and old memories, so a person still reviews every lead.
Two rules keep it honest: age and job status count only when the post states them outright, never guessed,
and every lead card shows which signals fired and what each added, so any score can be explained.
All weights live in one file (`src/scoring/rules.js`), so tuning them is a one-line change.

**A person in the loop.** The reviewer edits the draft, copies it, posts it from their own account in the
original thread, and clicks "Mark as contacted". The log records who, when, where and the exact words,
and later searches show "already contacted" so nobody gets two messages.

**Tone.** Replies sound like a person, not a company: no mention of insurance, links or asks in a first
message. Posts about a loss are flagged and get condolences only. A word check warns the reviewer if a
draft mentions insurance, prices or links.

**Assumptions, since my questions weren't answered in time:** US and English only; replies come from an
agent's personal account; free API tiers are fine for the demo.

## What I'd build next with another month

- A labelled set of a few hundred posts (good lead / bad lead) to measure the filter's precision before
  and after each weight change, instead of tuning by eye.
- Better detection of whose news a post is (a small classifier trained on that labelled set), since keyword
  rules still let some posts about other people's babies through.
- Recency and engagement in the score, plus a daily scheduled search that queues new leads.
- Team features: logins, assigning leads to agents, and the contact log in a shared database or the CRM.
- Spanish-language rules for the Puerto Rico team.
- More official sources (YouTube comments API), and searching several Mastodon servers, not just one.

## Where AI helped, and where it got things wrong

I used Claude as a coding assistant. It wrote most of the plumbing: the Bluesky and Reddit API clients,
the Express server, the review screen, the reply templates and the tests. I reviewed and ran all of it.
Reply drafts in the app can also come from Claude, with strict rules in the prompt.
For the scoring rules, Claude drafted a first set of signals and weights from the idea above. I reviewed
them against the sample posts and real Bluesky results and tuned them, and the tests in `test/rules.test.js`
pin down the cases I care about (for example, the 21-year-old new dad and the new mom who was just laid off
must not pass). TODO: note any weights you changed yourself.

Where it got things wrong:
- It assumed Bluesky's public search endpoint works without signing in. It returned 403, so we had to
  add app-password sign-in and route the search through the signed-in server.
- Its first sample-data search matched single words, so "new baby" also matched "#newdad". I changed it to
  match the whole phrase.
- Its first reply templates said "Congratulations, there!" when a handle wasn't a real name.
- It couldn't reach Bluesky or Reddit from its own sandbox, so live testing had to happen on my machine.
- Its first draft of the rules looked fine on the sample posts but let through 90 of 108 live results,
  mostly ads and blog posts tagged #newbaby. The sample data was too clean. Real data exposed it.
- TODO: anything else you noticed.
