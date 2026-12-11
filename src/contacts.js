// A simple log of who was contacted, when, where and with what message.
// Stored in data/contacts.json (ignored by git, since it holds people's handles).

const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, '..', 'data', 'contacts.json');

function readAll() {
  if (!fs.existsSync(FILE)) return [];
  return JSON.parse(fs.readFileSync(FILE, 'utf8'));
}

function writeAll(contacts) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(contacts, null, 2));
}

function add({ postId, platform, author, url, message, score, reviewer }) {
  if (!postId || !message) throw new Error('postId and message are required');
  const contacts = readAll();
  const entry = {
    postId,
    platform,
    author,
    url: url || null,
    message,
    score: score ?? null,
    reviewer: reviewer || null,
    contactedAt: new Date().toISOString(),
  };
  contacts.push(entry);
  writeAll(contacts);
  return entry;
}

// "platform:author" -> latest contact, so search results can say "already contacted".
function byAuthor() {
  const map = {};
  for (const c of readAll()) map[`${c.platform}:${c.author}`] = c;
  return map;
}

module.exports = { readAll, add, byAuthor };
