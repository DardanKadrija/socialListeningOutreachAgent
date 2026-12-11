// Builds a reply from details in the post itself, with no AI and no API key.
//
// It looks for concrete things the person said (the baby's name, girl or boy, twins, first night home,
// the keys to a first home, the kind of business they opened, which parent they lost) and writes
// sentences around them. Each post gets its own choice of wording (picked from its id), and Redraft
// moves to the next wording, so two people with the same news don't get the same message.
//
// House rules still apply: no insurance, no links, no asks. A loss gets condolences only.

// ---------- Reading details from the post ----------

const NOT_A_NAME = new Set([
  'The', 'Our', 'My', 'Your', 'Baby', 'Him', 'Her', 'Them', 'This', 'That', 'A', 'An', 'Little', 'Mr', 'Mrs',
  'Miss', 'Ms', 'Dr', 'Everyone', 'You', 'We', 'I', 'Home', 'Today', 'Tonight', 'New', 'Me', 'Us', 'It',
]);

function cleanText(post) {
  return [post.title, post.text]
    .filter(Boolean)
    .join('\n')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\bwww\.\S+/gi, ' ')
    .replace(/#\w+/g, ' ')
    .replace(/@[\w.-]+/g, ' ');
}

function babyName(text) {
  const m = text.match(
    /\b(?:[Nn]amed (?:him|her|them)|[Nn]ame is|[Mm]eet|[Ww]elcome(?:d)?|[Ii]ntroducing|[Ss]ay hello to|[Ss]aid hello to)\s+(?:baby\s+|little\s+)?([A-Z][a-z]{1,14})\b/,
  );
  if (!m || NOT_A_NAME.has(m[1])) return null;
  return m[1];
}

function babyDetails(text) {
  const t = text.toLowerCase();
  let kind = null;
  if (/\btwins\b/.test(t)) kind = 'twins';
  else if (/\b(baby girl|our daughter|my daughter|a daughter|little girl|it'?s a girl)\b/.test(t)) kind = 'girl';
  else if (/\b(baby boy|our son|my son|a son|little boy|it'?s a boy)\b/.test(t)) kind = 'boy';
  return {
    name: babyName(text),
    kind,
    home: /\b(home from the hospital|brought (him|her|them) home|first night home|finally home|came home)\b/.test(t),
    sleep: /\b(sleep|sleepless|no sleep|tired|exhausted|night feeds?|3am|4am)\b/.test(t),
    sibling: /\b(big (brother|sister)|second (baby|child|one)|third (baby|child)|our second|baby number (two|three|2|3))\b/.test(t),
    hobby: /\b(paint|painting|knit|knitting|garden|gardening|game|gaming|run|running)\b/.exec(t)?.[1] || null,
  };
}

function houseDetails(text) {
  const t = text.toLowerCase();
  return {
    first: /\bfirst (home|house|place|flat|apartment)\b/.test(t),
    keys: /\b(got the keys|keys today|picked up the keys|we have keys)\b/.test(t),
    closed: /\b(closed on|closing day|we closed|just closed)\b/.test(t),
    moving: /\b(moving|move in|moved in|boxes|unpacking)\b/.test(t),
    project: /\b(garden|yard|kitchen|nursery|paint|renovat\w*|backyard)\b/.exec(t)?.[1] || null,
  };
}

const BUSINESS_WORDS =
  'bakery|cafe|café|coffee shop|shop|store|salon|studio|restaurant|food truck|gym|clinic|practice|agency|' +
  'company|business|brand|bar|boutique|barbershop|brewery|bookshop|bookstore|florist|nursery';

function businessDetails(text) {
  const t = text.toLowerCase();
  const m = t.match(new RegExp(`\\b(?:my|our) (?:own |new |little )?(${BUSINESS_WORDS})\\b`));
  return {
    what: m ? m[1] : null,
    opening: /\b(opening day|grand opening|opened|open(s|ing)? (today|tomorrow|this week))\b/.test(t),
    firstSale: /\b(first (customer|sale|order|client))\b/.test(t),
  };
}

function lossDetails(text) {
  const t = text.toLowerCase();
  const m = t.match(/\bmy (mom|mum|mother|dad|father|grandma|grandmother|grandpa|grandfather|nan|nana|papa)\b/);
  return { who: m ? m[1] : null };
}

// ---------- Wording ----------

// Same post, same attempt -> same wording. Next attempt -> next wording.
function picker(post, attempt) {
  let seed = 0;
  for (const ch of String(post.id || post.text || '')) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  let n = 0;
  return (options) => options[(seed + attempt + n++ * 7) % options.length];
}

function babyReply(d, pick) {
  const they = d.kind === 'twins' ? 'they' : d.kind === 'girl' ? 'she' : d.kind === 'boy' ? 'he' : 'the little one';
  const isThey = they === 'they' ? 'are they' : `is ${they}`;
  const who = d.name || (d.kind === 'twins' ? 'the twins' : d.kind === 'girl' ? 'your baby girl' : d.kind === 'boy' ? 'your baby boy' : 'your little one');

  const parts = [];
  parts.push(
    d.name
      ? pick([`Congratulations, and welcome to the world, ${d.name}!`, `${d.name} is a lovely name. Congratulations!`, `Congratulations on ${d.name}'s arrival!`])
      : d.kind === 'twins'
        ? pick(['Twins! Congratulations, that is double the joy.', 'Congratulations on the twins!'])
        : pick(['Congratulations on the new baby!', 'Huge congratulations to you and your family!', 'What wonderful news, congratulations!']),
  );
  if (d.home) parts.push(pick(['That first stretch at home is something special.', 'Being home together for the first time is such a big moment.']));
  if (d.sibling) parts.push(pick(['A new big brother or sister in the house too, what a change for everyone.', 'Going from one to two is a whole new adventure.']));
  if (d.sleep) parts.push(pick(['I hope you are grabbing sleep wherever you can.', 'The tiredness is real, but it does get easier.']));
  if (d.hobby && !d.sleep) parts.push(`Love that you are still finding a few minutes for ${d.hobby === 'game' ? 'games' : d.hobby}.`);
  parts.push(pick([`How ${isThey} settling in?`, `How are you all doing with ${who} home?`, `How are the first weeks going?`]));
  return parts.join(' ');
}

function expectingReply(d, pick) {
  const parts = [];
  parts.push(
    d.kind === 'twins'
      ? pick(['Twins on the way, congratulations!', 'Congratulations, double the joy on the way!'])
      : d.kind
        ? pick([`A little ${d.kind} on the way, congratulations!`, `Congratulations on your baby ${d.kind}!`])
        : pick(['Congratulations on the news!', 'What exciting news, congratulations!']),
  );
  if (d.sibling) parts.push('A big brother or sister in the making too.');
  parts.push(pick(['How are you feeling?', 'When is the big day?', 'Is the nursery coming together?']));
  return parts.join(' ');
}

function houseReply(d, pick) {
  const parts = [];
  if (d.first) parts.push(pick(['Your first home, congratulations! That is a huge milestone.', 'Congratulations on your first place!']));
  else if (d.keys) parts.push(pick(['Getting the keys is the best feeling. Congratulations!', 'Keys in hand, congratulations!']));
  else if (d.closed) parts.push(pick(['Congrats on closing! All that paperwork finally paid off.', 'Closing day done, congratulations!']));
  else parts.push(pick(['Congrats on the new place!', 'Congratulations on the new home!']));
  if (d.moving) parts.push(pick(['Good luck with all the boxes.', 'I hope the move goes smoothly.']));
  const project = d.project && (d.project.startsWith('renovat') ? 'renovation' : d.project === 'paint' ? 'painting' : d.project);
  parts.push(
    project
      ? pick([`Is the ${project} the first thing you will tackle?`, `What are your plans for the ${project}?`])
      : pick(['Which room are you most excited about?', 'What is the first thing you want to do in it?', 'How does it feel to have your own place?']),
  );
  return parts.join(' ');
}

function businessReply(d, pick) {
  const what = d.what && d.what !== 'business' && d.what !== 'company' ? `the ${d.what}` : 'your business';
  const parts = [];
  parts.push(
    d.opening
      ? pick([`Congratulations on opening ${what}!`, `Opening day for ${what}, that is huge. Congratulations!`])
      : pick([`Congratulations on starting ${what}! That takes real courage.`, `Good for you for starting ${what}.`]),
  );
  if (d.firstSale) parts.push(pick(['There is nothing like that first sale.', 'That first customer is a moment to remember.']));
  parts.push(pick(['What has surprised you most so far?', 'What made you decide to go for it?', what === 'your business' ? 'What are you most excited about?' : `What are you most excited about with ${what}?`]));
  return parts.join(' ');
}

function lossReply(d, pick) {
  const yourWho = d.who ? `your ${d.who}` : null;
  return yourWho
    ? pick([
        `I'm so sorry about ${yourWho}. Sending you strength in the days ahead.`,
        `I'm so sorry for the loss of ${yourWho}. Take care of yourself right now.`,
      ])
    : pick([
        "I'm so sorry for your loss. Sending you strength in the days ahead.",
        "I'm so sorry. Thinking of you and your family right now.",
      ]);
}

// ---------- Entry point ----------

function personalReply(post, scoring, attempt = 0) {
  const text = cleanText(post);
  const pick = picker(post, attempt);
  const ids = new Set(scoring.reasons.map((r) => r.id));

  if (scoring.sensitive || ids.has('loss_of_parent')) return lossReply(lossDetails(text), pick);
  if (ids.has('new_baby')) return babyReply(babyDetails(text), pick);
  if (ids.has('expecting')) return expectingReply(babyDetails(text), pick);
  if (ids.has('buying_house')) return houseReply(houseDetails(text), pick);
  if (ids.has('starting_business')) return businessReply(businessDetails(text), pick);
  return null; // nothing specific to say: the caller uses the plain template
}

module.exports = { personalReply, babyDetails, houseDetails, businessDetails, lossDetails };
