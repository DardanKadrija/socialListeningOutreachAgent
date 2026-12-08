# Write-up: Social Listening Outreach Agent

<!-- One page. Replace every TODO with your own words before submitting. -->

## What it does

TODO: two sentences in your words. (Keywords in, public posts found on Bluesky and Reddit,
scored as leads with my own rules, short human reply drafted, a person posts it by hand.)

## Decisions and why

**Sources: Bluesky and Reddit through their official APIs.** The brief allows only public data
and official APIs. Bluesky's search API is free and open. Reddit has an official Data API, but it
stopped accepting new access requests on Oct 31, 2026, so Reddit runs on saved sample data unless
credentials exist. Every source falls back to sample posts if it fails, so the demo never breaks.

**Approaches I considered and rejected:**
- *Scraping X, Facebook, Instagram and Quora with proxies, captcha solvers and bot accounts.*
  This gives by far the largest dataset, but it breaks each platform's terms, which the brief rules out.
- *Image and video signals,* e.g. scanning Facebook photos for a newborn or running OCR on Instagram Reels.
  Strong signals, but they need scraping, and analysing people's family photos goes too far for a first contact.
- *Paid X and Meta APIs.* Search access is expensive and not justified for a prototype.
- *LinkedIn.* It offers no public search API.
- TODO: anything else you thought through.

**Lead scoring is mine, not AI's.** TODO: explain your signals and weights, and why. For example,
why a new baby counts for more or less than a new house, why a stated age of 21 lowers a lead,
how you picked `minScore`. Mention that ages and job status only count when the post states them.

**Nothing is sent automatically.** The reviewer edits the draft, copies it, posts it from their own
account in the original thread, and clicks "Mark as contacted". The log records who, when, where and
the exact words, and later searches show "already contacted" so nobody gets two messages.

**Tone.** Replies are written as a person, not a company, with no insurance mention, links or asks in the
first message. Loss posts get condolences only. A word check warns if a draft breaks these rules.

**Assumptions, since my questions weren't answered in time:** US and English only; replies come
from an agent's personal account; the free API tiers plus sample data are fine for the demo.

## What I'd build next with another month

TODO: your picks. Ideas:
- Score how recent and how engaged a post is, and re-score saved leads when the rules change.
- A small labelled set of good and bad leads to measure the rules (precision) before changing weights.
- Team features: logins, assigning leads, and a shared contact log in a real database.
- Spanish-language posts and rules (useful for the Puerto Rico team).
- More official sources (Mastodon, YouTube comments API) and scheduled daily searches.
- A follow-up reminder for people who reply back, connected to the CRM.

## Where AI helped, and where it got things wrong

TODO: fill this in truthfully. Be specific, e.g. which parts were written with AI help
(plumbing, API calls, UI), what you checked or rewrote, and anything it got wrong
(an outdated API detail, a regex that matched too much, a tone that sounded salesy).
State plainly that the scoring rules and weights in `src/scoring/rules.js` were designed by you.
