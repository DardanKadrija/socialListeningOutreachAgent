// Reply templates, used when no ANTHROPIC_API_KEY is set (and as a safety net if the AI call fails).
// Edit these freely. We don't use the person's name: most handles aren't real names.
//
// House rules for every first message (from our assumptions, see WRITEUP.md):
//   - Written in an agent's own voice, like a person, not a company.
//   - No insurance pitch, no links, no prices in the first message.
//   - Sensitive moments (a loss) get sympathy only. No ask of any kind.

module.exports = {
  // Keyed by signal id from rules.js. The first matched signal with a template wins.
  bySignal: {
    new_baby:
      'Congratulations! Those first weeks are a blur of joy and no sleep. Wishing you and your family lots of rest and a smooth start. How are you all holding up?',
    buying_house:
      'Congrats on the new place! That is a huge milestone. Hope the move goes smoothly. Is there a project you are most excited to start on?',
    starting_business:
      'That takes real courage. Congratulations on getting it off the ground. What has been the most surprising part so far?',
  },

  // Used for any lead flagged sensitive. Sympathy only.
  sensitive:
    "I'm so sorry for your loss. Sending you strength in the days ahead. Take care of yourself.",

  // Used when no signal-specific template fits.
  fallback:
    'Thanks for sharing this. Wishing you all the best with everything ahead.',
};
