// Words a first message should not contain. The UI warns the reviewer if the
// draft (or their edit) includes any of them. It warns; it does not block.
// Edit this list to match your compliance guidelines.

const BLOCKED_WORDS = [
  'insurance',
  'policy',
  'premium',
  'coverage',
  'quote',
  'beneficiary',
  'life cover',
  'term life',
  'whole life',
  'http',
  'www.',
  'dm me',
  'call me',
];

function checkReply(text) {
  const lower = String(text || '').toLowerCase();
  return BLOCKED_WORDS.filter((w) => lower.includes(w));
}

module.exports = { checkReply, BLOCKED_WORDS };
