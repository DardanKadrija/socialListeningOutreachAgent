// =====================================================================
//  LEAD SCORING RULES
//
//  This file is the "brain" of the filter: which signals matter, how
//  much each one is worth, and when a lead is good enough to show.
//
//  Every weight, phrase and threshold in this file is designed by hand.
//  No AI was used to choose them. The engine in engine.js only does the
//  arithmetic: it never decides what a signal is worth.
//
//  HOW SCORING WORKS
//    score = sum of the weights of every signal found in the post
//          + the weight of the age band, if the post states an age
//    A lead is shown when score >= minScore and no "veto" signal matched.
//
//  HOW A SIGNAL MATCHES
//    phrases: plain text, case-insensitive, matched as whole words.
//             "new baby" matches "New baby!" but not "renew babysitter".
//    You can also use a JavaScript RegExp, e.g. /\bjust (had|welcomed)\b/i
//
//  WEIGHT = null means "not decided yet". It counts as 0 and the UI warns.
//  Positive weights push a lead up, negative weights push it down.
//
//  sensitive: true -> the lead gets a "handle with care" flag and only a
//             gentle reply with no sales angle at all (e.g. a loss).
//  veto: true      -> if this matches, the lead is dropped no matter the score
//             (useful for spam, ads, or posts that aren't about a person).
// =====================================================================

module.exports = {
  // TODO: the lowest score a lead needs to be shown.
  minScore: null,

  signals: [
    // The four life events from the brief. Fill in phrases and weights.
    {
      id: 'new_baby',
      label: 'New baby',
      weight: null, // TODO
      sensitive: false,
      phrases: [
        // TODO, e.g. 'new baby'
      ],
    },
    {
      id: 'buying_house',
      label: 'Buying a house',
      weight: null, // TODO
      sensitive: false,
      phrases: [
        // TODO
      ],
    },
    {
      id: 'loss_of_parent',
      label: 'Losing a parent',
      weight: null, // TODO
      sensitive: true,
      phrases: [
        // TODO
      ],
    },
    {
      id: 'starting_business',
      label: 'Starting a business',
      weight: null, // TODO
      sensitive: false,
      phrases: [
        // TODO
      ],
    },

    // Signals that lower a lead (only when the post says it outright).
    {
      id: 'unemployed',
      label: 'Unemployed',
      weight: null, // TODO
      sensitive: false,
      phrases: [
        // TODO
      ],
    },

    // TODO: add your own signals here: same shape as above.
  ],

  // Age only counts when the post states it, e.g. "I'm 34", "34M", "(38F)".
  // If no age is stated, no age weight is added: we never guess.
  // Bands are checked in order; the first band that fits is used.
  ageBands: [
    // TODO, e.g. { min: 18, max: 24, weight: ?, label: '18-24' },
  ],
};
