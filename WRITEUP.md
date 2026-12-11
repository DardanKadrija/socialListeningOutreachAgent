# Write-up: Social Listening Outreach Agent

## What it does

You type keywords or hashtags. The app searches public Bluesky and Mastodon posts (and Reddit, with API keys)
through official APIs, scores each author as a lead and drafts a short, human first reply. A reviewer edits it,
posts it themselves and logs the contact. The app never sends anything.

## Decisions and why

**Official APIs only.** Bluesky search is free with an app password; Mastodon's hashtag timelines need no
account. Reddit stopped approving new API access on Oct 31, 2026, so its client is skipped without credentials.

**Considered and rejected.** The biggest dataset would come from scraping X, Facebook, Instagram and Quora with
proxies, captcha solvers and bot accounts, or from spotting newborns in photos. That breaks platform terms and
is too invasive; paid X and Meta tiers cost too much. So I took the smallest dataset and put the effort into
filtering.

**Filtering is weighted signals in one file** (`src/scoring/rules.js`). Each signal adds or removes points, and a
lead needs 2 to pass. A new baby (+3) or a house (+2.5) passes alone. Combinations matter: a new baby with a
stated age of 21, or with a job loss, does not. Age counts only when stated, and every card shows which signals
fired.

Live data changed the rules most. The first version passed 90 of 108 "new baby" posts, mostly shops and blogs
tagging #newbaby. Now the filter ignores hashtags, penalises links, posts with no "I / my / our", other people's
babies and events from years ago, vetoes shop language, adult content, pregnancy loss and a baby's death, and
drops posts older than 30 days. A test across six life events cut false positives sharply ("expecting" 27 → 4,
"my own business" 17 → 0). Keywords still can't spot roleplay or old memories, so a person reviews every lead.

**A person in the loop.** The reviewer posts each reply from their own account and clicks "Mark as contacted".
The log records who, where, when and what was said, and later searches flag anyone already contacted.

**Tone.** Each reply is built from details in the post (the baby's name, the kind of business, who they lost),
so two people rarely get the same message. No insurance, links or asks in a first message; losses get
condolences only, and a word check flags risky words.

**Assumptions,** since my questions weren't answered in time: US and English; replies come from an agent's
personal account; free API tiers are fine for a demo.

## What I'd build next with another month

- A labelled set of a few hundred posts to measure precision after each weight change, and a small classifier
  trained on it to tell whose news a post is.
- A daily scheduled search that queues new leads, with recency and engagement in the score.
- Logins, lead assignment, the contact log in the CRM, Spanish rules and more sources.

## Where AI helped, and where it got things wrong

I used Claude as a coding assistant. It wrote most of the plumbing (API clients, server, review screen, reply
builder, tests) and drafted the scoring rules. I tested them on live Bluesky and Mastodon posts, flagged the bad
leads, and we tightened the rules until `test/rules.test.js` pinned down the cases I care about. Replies are
built from post details without AI; with an API key set, Claude can write them instead.

Where it got things wrong:
- It assumed Bluesky search works without signing in. It returned 403, so sign-in had to be added.
- Its first rules looked fine on hand-written sample posts but passed 90 of 108 live results.
- It congratulated a post about a newborn's death, and offered a nursery question to someone who had just
  found out they weren't pregnant. Both are now vetoed, and tests keep them that way.
- It couldn't reach the APIs from its own sandbox, so all live testing happened on my machine.
