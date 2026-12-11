// Drafts a first reply for one lead.
//   - With ANTHROPIC_API_KEY set: Claude writes the draft, following the rules in SYSTEM_PROMPT.
//   - Without it, or if the call fails: a reply built from details in the post (personal.js),
//     or a plain template from templates.js when the post has nothing specific to use.
// Either way it is only a draft. A person reviews, edits and posts it themselves.

const templates = require('./templates');
const { personalReply } = require('./personal');
const { checkReply } = require('./guardrails');

const MODEL = 'claude-opus-5-5';

const SYSTEM_PROMPT = `You write a short first reply to a public social media post, on behalf of a real person who works as a life insurance agent.
Rules:
- Sound like a kind, ordinary person replying to a stranger's post. 1 to 3 sentences, under 60 words.
- React to the specific thing they shared. No generic flattery.
- Never mention insurance, policies, money, prices, your job, or any product. No links. No emojis. No hashtags.
- Do not ask them to DM, call or contact you.
- If the post is about a death, illness or other loss: only offer sincere condolences. Ask no questions.
- Otherwise you may end with one light, friendly question about their news.
Reply with the message text only.`;

let client = null;
function getClient() {
  if (!client) {
    const Anthropic = require('@anthropic-ai/sdk');
    client = new Anthropic();
  }
  return client;
}

function fromTemplate(scoring) {
  let text = templates.fallback;
  if (scoring.sensitive) {
    text = templates.sensitive;
  } else {
    const hit = scoring.reasons.find((r) => templates.bySignal[r.id]);
    if (hit) text = templates.bySignal[hit.id];
  }
  return text;
}

async function fromClaude(post, scoring) {
  const postText = [post.context, post.title, post.text].filter(Boolean).join('\n');
  const note = scoring.sensitive ? 'This post is about a loss. Condolences only.' : '';

  const response = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: 1000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: `${note}\nPost by ${post.authorName}:\n"""${postText}"""` }],
  });

  if (response.stop_reason === 'refusal') throw new Error('The model declined to draft this one');
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  if (!text) throw new Error('Empty draft');
  return text;
}

async function suggestReply(post, scoring, attempt = 0) {
  let text;
  let source = 'template';
  let error = null;

  if (process.env.ANTHROPIC_API_KEY) {
    try {
      text = await fromClaude(post, scoring);
      source = 'ai';
    } catch (err) {
      error = err.message;
    }
  }
  if (!text) {
    text = personalReply(post, scoring, attempt);
    if (text) source = 'details';
  }
  if (!text) text = fromTemplate(scoring);

  return { text, source, flaggedWords: checkReply(text), error };
}

module.exports = { suggestReply, fromTemplate };
