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
        'had our baby', 'welcomed our', 'welcome to the world', /\b(our|my) (new )?baby (boy|girl)\b/i,
        'new dad', 'new mom', 'became a dad', 'became a mom',
        /\bbaby #?\d\b/i, /\b(twins|triplets|son|daughter|baby) (arrived|is here|are here)\b/i,
      ],
    },
    {
      id: 'expecting',
      label: 'Expecting a baby',
      weight: 2,
      sensitive: false,
      phrases: [
        'pregnant', 'expecting', 'baby on the way', 'due in', 'due date', 'weeks along',
        'nursery is done', 'gender reveal',
      ],
    },
    {
      id: 'buying_house',
      label: 'Buying a house',
      weight: 2.5,
      sensitive: false,
      phrases: [
        'bought a house', 'buying a house', 'bought our first', 'first home', 'first house',
        'homeowner', 'closed on', 'closing on', 'under contract', 'got the keys',
        'mortgage', 'new home',
      ],
    },
    {
      id: 'loss_of_parent',
      label: 'Losing a parent',
      weight: 2,
      sensitive: true,
      phrases: [
        /\blost my (dad|mom|mother|father|mum)\b/i,
        /\bmy (dad|mom|mother|father|mum) (passed|died)\b/i,
        /\b(father|mother|dad|mom|mum) passed away\b/i,
      ],
    },
    {
      id: 'starting_business',
      label: 'Starting a business',
      weight: 2,
      sensitive: false,
      phrases: [
        'my own business', 'starting a business', 'started a business', 'launched my',
        'small business owner', 'hired my first employee', 'signed the lease',
        'quit my job to start', 'quit corporate', 'running my own',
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
      phrases: ['kitten', 'kittens', 'puppy', 'puppies', 'our cat', 'our dog', 'fur baby'],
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
