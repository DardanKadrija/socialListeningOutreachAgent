// The scoring engine. It applies the rules in rules.js to a post.
// It holds no opinions of its own: all weights come from the rules file.

const { findStatedAge } = require('./age');

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Turn a phrase (string or RegExp) into a case-insensitive, whole-word RegExp.
function toRegExp(phrase) {
  if (phrase instanceof RegExp) return phrase;
  return new RegExp(`(?<![\\w])${escapeRegExp(phrase)}(?![\\w])`, 'i');
}

// Returns the first piece of text that matched, or null.
function findPhrase(text, phrases) {
  for (const phrase of phrases || []) {
    const match = text.match(toRegExp(phrase));
    if (match) return match[0];
  }
  return null;
}

function findAgeBand(age, bands) {
  return (bands || []).find((band) => age >= band.min && age <= band.max) || null;
}

function scorePost(post, rules) {
  const text = `${post.title || ''}\n${post.text || ''}`;
  const reasons = []; // what added or removed points, shown in the UI
  const warnings = [];
  let score = 0;
  let sensitive = false;
  let vetoed = false;

  for (const signal of rules.signals) {
    const evidence = findPhrase(text, signal.phrases);
    if (!evidence) continue;

    if (signal.weight === null || signal.weight === undefined) {
      warnings.push(`"${signal.label}" matched but has no weight yet`);
    }
    const weight = signal.weight ?? 0;
    score += weight;
    if (signal.sensitive) sensitive = true;
    if (signal.veto) vetoed = true;
    reasons.push({ id: signal.id, label: signal.label, weight, evidence, veto: Boolean(signal.veto) });
  }

  const stated = findStatedAge(text);
  if (stated) {
    const band = findAgeBand(stated.age, rules.ageBands);
    if (band) {
      const weight = band.weight ?? 0;
      score += weight;
      reasons.push({ id: 'age', label: `Age ${stated.age} (${band.label || `${band.min}-${band.max}`})`, weight, evidence: stated.evidence });
    }
  }

  const passes = rules.minScore !== null && rules.minScore !== undefined && !vetoed && score >= rules.minScore;

  return {
    score: Math.round(score * 100) / 100,
    reasons,
    age: stated ? stated.age : null,
    sensitive,
    vetoed,
    passes,
    warnings,
  };
}

// Problems with the rules file itself, shown at the top of the UI.
function checkRules(rules) {
  const problems = [];
  if (rules.minScore === null || rules.minScore === undefined) problems.push('minScore is not set, so no lead passes the filter yet');
  for (const s of rules.signals) {
    if (s.weight === null || s.weight === undefined) problems.push(`Signal "${s.label}" has no weight`);
    if (!s.phrases || s.phrases.length === 0) problems.push(`Signal "${s.label}" has no phrases`);
  }
  if (!rules.ageBands || rules.ageBands.length === 0) problems.push('No age bands, so stated ages are ignored');
  return problems;
}

module.exports = { scorePost, checkRules, toRegExp };
