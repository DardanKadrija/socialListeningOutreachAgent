// =====================================================================
//  LEAD SCORING RULES
//
//  Which signals matter, how much each one is worth, and when a lead is
//  good enough to show. The engine in engine.js only does the arithmetic.
//  A first version was drafted with AI help, then reviewed and tuned by hand
//  against the sample posts (see test/rules.test.js).
//
//  HOW SCORING WORKS
//    score = sum of the weights of every signal found in the post
//          + the weight of the age band, if the post states an age
//    A lead is shown when score >= minScore and no "veto" signal matched.
//    Each signal counts once, however many of its phrases match.
//
//  HOW A SIGNAL MATCHES
//    phrases: plain text, case-insensitive, matched as whole words.
//             "new baby" matches "New baby!" but not "renew babysitter".
//    You can also use a JavaScript RegExp, e.g. /\bjust (had|welcomed)\b/i
//
//  sensitive: true -> "handle with care" flag, condolence-only reply.
//  veto: true      -> the lead is dropped no matter the score.
//  invert: true    -> the weight applies when NONE of the phrases are found.
//  includeHashtags: true -> this signal also reads #hashtags, even with
//             ignoreHashtags on. Used for vetoes like #ttc and #nsfw.
//
//  ignoreHashtags: true -> phrases are not matched inside #hashtags, so an ad
//             tagged #newbaby doesn't count as someone's new baby.
//  maxAgeDays     -> older posts are dropped: too late to reply.
//
//  THE THINKING BEHIND THE NUMBERS
//    - Life events that add a dependant or a big debt score highest
//      (baby, expecting, house). These are the moments people most often
//      start thinking about protecting their family.
//    - Starting a business and getting married are real but weaker triggers.
//    - A loss is scored so it reaches the reviewer, but is always flagged
//      sensitive: the reply is condolences only, never outreach.
//    - Signals that someone can't take on a new monthly cost right now
//      (job loss, money trouble) cut the score hard. Reaching out then is
//      both unlikely to work and tone-deaf.
//    - Noise (pets, TV shows, hot takes, ads) is pushed down or vetoed.
//    - Old news is not a reason to reach out now: "11 years ago" or "back
//      in 2012" pushes a post down. A pregnancy loss, a negative pregnancy
//      test or adult content drops the post outright.
//    - Age only counts when stated. 25-45 is the core buying age, very young
//      or older adults score lower, minors are excluded outright.
//
//  minScore = 2 means: one strong life event on its own passes; a weaker
//  event needs a second positive signal; any strong negative sinks it.
// =====================================================================

module.exports = {
  minScore: 2,
  ignoreHashtags: true,
  maxAgeDays: 30,

  signals: [
    // ---------- Life events (the four from the brief, plus two) ----------
    {
      id: 'new_baby',
      label: 'New baby',
      weight: 3,
      sensitive: false,
      phrases: [
        'new baby', 'newborn', 'was born', 'were born', 'gave birth', 'just had our baby',
        'had our baby', 'welcomed our', 'welcome to the world',
        'new dad', 'new mom', 'became a dad', 'became a mom',
        /\b(thrilled|so happy|proud|excited) to (finally )?be a (mama|mom|mum|mother|dad|daddy|father)\b/i,
        /\bin love with (my|our) (new )?(baby|son|daughter|baby girl|baby boy)\b/i,
        // "Our baby girl arrived" counts. "My baby boy is coming home for Christmas" (a grown son)
        // and "my baby girl" (often a dog) don't, unless they arrived.
        /\bbaby #?\d\b/i, /\b(twins|triplets|son|daughter|baby|baby boy|baby girl) (arrived|is here|are here)\b/i,
      ],
    },
    {
      id: 'expecting',
      label: 'Expecting a baby',
      weight: 2,
      sensitive: false,
      // "Expecting" alone also matches "expecting snow", so it needs a baby nearby,
      // or "we're expecting" followed by !, an emoji or the end of the line.
      phrases: [
        // "Pregnant" only about themselves now: "I convinced him I was pregnant" or gossip don't count.
        /\b(i'?m|im|i am|we'?re|we’re|we are|she'?s|wife is|partner is) (\w+ )?pregnant\b/i, /\b\d+ weeks pregnant\b/i,
        'baby on the way', 'weeks along', 'nursery is done', 'gender reveal',
        /\bexpecting (a baby|a (baby )?(boy|girl)|twins|triplets|our (first|second|third) (baby|child))\b/i,
        /\b(we're|we’re|we are) expecting( again)?\s*(!|$|\p{Extended_Pictographic})/imu,
        /\b(baby|she|i|we)\b[^.!?\n]{0,10}\bdue (in|on|any day)\b/i,
        /\b(my|our|baby's|baby’s) due date\b/i,
      ],
    },
    {
      id: 'buying_house',
      label: 'Buying a house',
      weight: 2.5,
      sensitive: false,
      phrases: [
        'bought a house', 'buying a house', 'bought our first', 'first home', 'first house',
        // Not "closed on Mondays": closing needs a house after it.
        'homeowner', /\b(closed|closing) on (our|my|the|a) (new |first )?(house|home|place|condo|flat|apartment)\b/i,
        'under contract', 'got the keys', /\bgot (our )?keys to (our|my|a|the) (new )?(home|house|place|flat|apartment)\b/i,
        'mortgage', // not "new home": renters move into new homes too
      ],
    },
    {
      id: 'loss_of_parent',
      label: 'Losing a parent',
      weight: 2,
      sensitive: true,
      // Only their own parent ("my" or "our"), so film plots and "his mother passed away" don't count.
      phrases: [
        /\blost (my|our) (dad|mom|mother|father|mum)\b/i,
        /\b(my|our) (dad|mom|mother|father|mum) (just |has )?(passed|died)\b/i,
      ],
    },
    {
      id: 'starting_business',
      label: 'Starting a business',
      weight: 2,
      sensitive: false,
      // Needs someone starting one: "minding my own business" and "as a small
      // business owner" matched before and were never new businesses.
      phrases: [
        /\b(start|started|starting|open|opened|opening|launch|launched|launching) (my|our) (\w+ ){0,2}(business|company|shop|store|bakery|studio|startup|practice|cafe|café|restaurant|salon)\b/i,
        'starting a business', 'started a business', 'hired my first employee',
        'quit my job to start', 'quit corporate',
      ],
    },
    {
      id: 'getting_married',
      label: 'Getting married',
      weight: 1.5,
      sensitive: false,
      phrases: ['just got married', 'got engaged', 'just got engaged', 'our wedding', 'newlyweds', 'my fiancé', 'my fiance'],
    },

    // ---------- Boosters ----------
    {
      id: 'more_dependants',
      label: 'More dependants',
      weight: 0.5,
      sensitive: false,
      phrases: ['twins', 'triplets', 'toddler', 'second baby', 'third baby', /\bbaby #[2-9]\b/i, /\b(two|three|2|3) kids\b/i],
    },
    {
      id: 'asking_about_cover',
      label: 'Asking about life cover',
      weight: 2,
      sensitive: false,
      phrases: ['life insurance', 'term life', 'looking for quotes'],
    },

    // ---------- Signals that lower a lead ----------
    {
      id: 'unemployed',
      label: 'Unemployed',
      weight: -3,
      sensitive: false,
      phrases: ['laid off', 'lost my job', 'unemployed', 'out of work', 'got fired', 'between jobs'],
    },
    {
      id: 'money_trouble',
      label: 'Money trouble',
      weight: -2,
      sensitive: false,
      phrases: ["can't afford", 'cannot afford', 'bankrupt', 'bankruptcy', 'eviction', 'drowning in debt', 'living paycheck to paycheck'],
    },
    {
      id: 'student',
      label: 'Still a student',
      weight: -1,
      sensitive: false,
      phrases: ['in college', 'still in school', 'in high school', "parents' basement", 'parents basement'],
    },
    {
      id: 'pets',
      label: 'About a pet',
      weight: -4,
      sensitive: false,
      phrases: ['kitten', 'kittens', 'puppy', 'puppies', 'our cat', 'our dog', 'fur baby', 'furbaby', 'doggo', /🐶|🐱|🐕|🐈|🐾/u],
    },
    {
      id: 'long_ago',
      label: 'Happened long ago',
      weight: -3,
      sensitive: false,
      // "My dad passed 11 years ago today", "we bought our house back in 2012".
      phrases: [/\b(years|decades) (ago|since|later)\b/i, 'a year ago', 'anniversary of', /\bback in (19|20)\d\d\b/i, /\b(in|since) (19\d\d|200\d|201\d)\b/i],
    },
    {
      id: 'fiction_or_opinion',
      label: 'TV, film or opinion',
      weight: -2,
      sensitive: false,
      phrases: ['the show', 'episode', 'season finale', 'the finale', 'storyline', 'hot take', 'is a scam'],
    },

    {
      id: 'not_about_themselves',
      label: 'Not about themselves',
      weight: -2,
      invert: true,
      sensitive: false,
      // Real news is told in the first person. Articles, ads and tips usually aren't.
      phrases: [/\b(i|i'm|im|i've|my|me|we|we're|we've|our|us)\b/i],
    },
    {
      id: 'someone_elses_baby',
      label: "Someone else's baby",
      weight: -3,
      sensitive: false,
      // News, books and gossip: "refusing to meet his newborn", "whose father ... had a new baby".
      phrases: [
        /\b(he|she|they|his|her|their|whose|the couple)\b[^.!?\n]{0,40}\b(new baby|newborn|baby (boy|girl))\b/i,
        'autobiography', 'celebrity', 'royal baby',
      ],
    },
    {
      id: 'has_link',
      label: 'Shares a link',
      weight: -1,
      sensitive: false,
      // People announcing their own news rarely link out. Blogs and shops do.
      phrases: [/https?:\/\//i, /\bwww\./i, /\b[a-z0-9-]+\.(com|org|net|site|shop|store|blog)\b/i],
    },

    // ---------- Vetoes: not a person sharing their own news ----------
    {
      id: 'ad_or_sale',
      label: 'Ad or sale',
      weight: 0,
      veto: true,
      sensitive: false,
      phrases: [
        'for sale', 'selling', 'dm me', 'link in bio', 'shop now', 'giveaway', 'discount code', 'use code',
        'personalized', 'personalised', 'handmade', 'etsy', 'gift idea', 'baby gift', 'order now',
        'free shipping', 'in stock', 'available now', 'blog', /\b\d+ (tips|steps|ways|things)\b/i,
      ],
    },
    {
      id: 'pregnancy_loss_or_trying',
      label: 'Pregnancy loss or still trying',
      weight: 0,
      veto: true,
      includeHashtags: true,
      sensitive: false,
      // Never a lead. "I thought I was pregnant this time" once got a nursery question.
      phrases: [
        'trying to conceive', 'ttc', 'not pregnant', 'negative test',
        // "I thought for sure I was pregnant this time", "hoping we were pregnant"
        /\b(thought|hoped|hoping|wished) (for sure )?(that )?(i|we) (was|were|might be) pregnant\b/i,
        'miscarriage', 'miscarried', 'pregnancy loss', 'chemical pregnancy', 'stillborn', 'stillbirth',
        'infertility', 'lost the baby', 'lost our baby',
      ],
    },
    {
      id: 'baby_death',
      label: 'Death of a baby',
      weight: 0,
      veto: true,
      sensitive: false,
      // "Investigating the passing of a newborn" once scored as a new baby and got "Huge congratulations".
      // The death word must sit right next to the baby, so "Dad passed away before meeting my baby" and
      // "dead tired with a newborn" are not caught. No "dead" or "lost" ("lost sleep").
      phrases: [
        /\b(death|passing|loss) of (a|an|the|our|my|their|her|his) (newborn|baby|infant)\b/i,
        /\b(newborn|baby|infant) (has |had )?(died|passed away|passed)\b/i,
        'stillborn', 'stillbirth', 'sids', 'cot death', 'crib death',
      ],
    },
    {
      id: 'adult_content',
      label: 'Adult content',
      weight: 0,
      veto: true,
      includeHashtags: true,
      sensitive: false,
      // Adult posts are often only marked by a tag like #nsfw.
      phrases: [/nsfw|onlyfans/i, /\bporn/i, 'hentai', '18+'],
    },
  ],

  // Age only counts when the post states it, e.g. "I'm 34", "34M", "(38F)".
  // First band that fits is used.
  ageBands: [
    { min: 16, max: 17, weight: -10, label: 'minor' },
    { min: 18, max: 24, weight: -1.5, label: '18-24' },
    { min: 25, max: 45, weight: 1, label: '25-45' },
    { min: 46, max: 60, weight: 0, label: '46-60' },
    { min: 61, max: 99, weight: -1.5, label: '61+' },
  ],
};
