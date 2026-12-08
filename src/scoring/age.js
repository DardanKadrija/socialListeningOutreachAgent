// Finds an age only when the author states their own age outright.
// It returns null when there is no clear statement. It never guesses.
//
// Recognised forms:
//   "I'm 34", "I am 34", "I'm a 34 year old"
//   "34 years old" / "34yo" right after "I'm" / "I am" / "as a"
//   Reddit-style tags: "34M", "(34F)", "[34 m]", "M34"
//
// Not counted (on purpose): "my 45 year old dad", "32 weeks pregnant", "2 kids".

const PATTERNS = [
  // I'm 34 / I am 34 / I'm a 34 year old   (but not "I'm 32 weeks ...")
  /\b(?:i'?m|i am)\s+(?:a\s+)?(\d{2})(?!\d)(?!\s*(?:%|k\b|lbs?|kg|weeks?|wks?|months?|days?|hours?|minutes?|mins?|times?|x\b|th\b))/i,
  // as a 34 year old
  /\bas an?\s+(\d{2})\s*(?:-|\s)?(?:yo|y\/o|years?[-\s]old)\b/i,
  // 34M / (34F) / [34 m]
  /(?:^|[\s(\[])(\d{2})\s?[mf](?=[\s)\],.!?]|$)/i,
  // M34 / F34
  /(?:^|[\s(\[])[mf](\d{2})(?=[\s)\],.!?]|$)/i,
];

const MIN_AGE = 16;
const MAX_AGE = 99;

function findStatedAge(text) {
  for (const pattern of PATTERNS) {
    const match = String(text || '').match(pattern);
    if (match) {
      const age = Number(match[1]);
      if (age >= MIN_AGE && age <= MAX_AGE) {
        return { age, evidence: match[0].trim() };
      }
    }
  }
  return null;
}

module.exports = { findStatedAge };
