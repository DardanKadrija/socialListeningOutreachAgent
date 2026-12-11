// Review screen. Posts come from strangers, so all their text is set with
// textContent (never innerHTML) to keep it from running as code.

const $ = (sel, root = document) => root.querySelector(sel);

async function api(path, body) {
  const res = await fetch(path, body
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    : undefined);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function formatWeight(w) {
  return `${w > 0 ? '+' : ''}${w}`;
}

function formatDate(iso) {
  return iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
}

// ---------- Status bar: what's configured and what's missing in the rules ----------

async function loadStatus() {
  const s = await api('/api/status');
  const box = $('#status');
  box.textContent = `Bluesky: ${s.sources.bluesky} · Reddit: ${s.sources.reddit} · Mastodon: ${s.sources.mastodon} · Replies: ${s.aiReplies ? 'drafted by Claude' : 'built from post details'}`;
  if (s.ruleProblems.length) {
    const list = document.createElement('ul');
    for (const p of s.ruleProblems) {
      const li = document.createElement('li');
      li.textContent = p;
      list.appendChild(li);
    }
    const title = document.createElement('div');
    title.textContent = 'Scoring rules need attention (src/scoring/rules.js):';
    box.append(title, list);
  }
}

// ---------- Search ----------

let lastLeads = [];

$('#search-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = $('#search-form button');
  button.disabled = true;
  button.textContent = 'Searching…';
  try {
    const result = await api('/api/search', {
      keywords: $('#keywords').value,
      platforms: [...document.querySelectorAll('input[name=platform]:checked')].map((i) => i.value),
    });
    lastLeads = result.leads;
    showNotices(result.notices);
    renderLeads();
  } catch (err) {
    showNotices([err.message]);
  } finally {
    button.disabled = false;
    button.textContent = 'Search';
  }
});

$('#show-filtered').addEventListener('change', renderLeads);

function showNotices(notices) {
  const box = $('#notices');
  box.replaceChildren();
  for (const n of notices) {
    const div = document.createElement('div');
    div.className = 'notice';
    div.textContent = n;
    box.appendChild(div);
  }
}

function renderLeads() {
  const showFiltered = $('#show-filtered').checked;
  const passing = lastLeads.filter((l) => l.scoring.passes);
  const visible = showFiltered ? lastLeads : passing;

  $('#summary').textContent =
    `${lastLeads.length} posts found, ${passing.length} passed your scoring rules` +
    (showFiltered ? '. Showing all.' : '.');

  const list = $('#leads');
  list.replaceChildren(...visible.map(renderLead));
}

function renderLead(lead) {
  const { post, scoring } = lead;
  const card = $('#lead-template').content.firstElementChild.cloneNode(true);
  if (!scoring.passes) card.classList.add('filtered');

  const score = $('.score', card);
  score.textContent = scoring.score;
  if (!scoring.passes) score.classList.add('low');

  $('.platform', card).textContent = post.platform;
  $('.author', card).textContent = post.authorName;
  $('.context', card).textContent = post.context;
  $('.date', card).textContent = formatDate(post.createdAt);
  const open = $('.open', card);
  if (post.url) open.href = post.url; else open.remove();

  $('.sensitive', card).hidden = !scoring.sensitive;
  if (lead.contactedAt) {
    const flag = $('.contacted', card);
    flag.hidden = false;
    flag.textContent = `Already contacted on ${formatDate(lead.contactedAt)}`;
  }

  const reasons = $('.reasons', card);
  for (const r of scoring.reasons) {
    const chip = document.createElement('span');
    chip.className = `reason${r.weight < 0 ? ' neg' : ''}`;
    chip.textContent = `${r.label} ${formatWeight(r.weight)}${r.veto ? ' (veto)' : ''}`;
    chip.title = `Matched: "${r.evidence}"`;
    reasons.appendChild(chip);
  }
  if (scoring.reasons.length === 0) reasons.textContent = 'No signals matched.';

  $('.post-title', card).textContent = post.title;
  $('.post-text', card).textContent = post.text;

  // Only draft replies for leads that passed, so we don't spend effort on filtered posts.
  const replyBox = $('.reply', card);
  if (scoring.passes) {
    setupReply(card, lead);
  } else {
    replyBox.remove();
  }
  return card;
}

// ---------- Reply review ----------

async function draft(card, lead, attempt = 0) {
  const textarea = $('textarea', card);
  textarea.value = 'Drafting…';
  let reply;
  try {
    reply = await api('/api/reply', { post: lead.post, scoring: lead.scoring, attempt });
  } catch (err) {
    textarea.value = '';
    $('.reply-source', card).textContent = `(could not draft a reply: ${err.message}. Write one yourself or press Redraft.)`;
    return;
  }
  textarea.value = reply.text;
  $('.reply-source', card).textContent =
    reply.source === 'ai'
      ? '(drafted by Claude, please review)'
      : reply.source === 'details'
        ? '(written from details in the post, please review)'
        : '(from template)';
  showFlagged(card, reply.flaggedWords);
}

function showFlagged(card, words) {
  const warn = $('.warn', card);
  warn.hidden = words.length === 0;
  warn.textContent = `Check before posting. Contains: ${words.join(', ')}`;
}

function setupReply(card, lead) {
  const textarea = $('textarea', card);
  draft(card, lead);

  textarea.addEventListener('input', debounce(async () => {
    const { flaggedWords } = await api('/api/check-reply', { text: textarea.value });
    showFlagged(card, flaggedWords);
  }, 400));

  $('.copy', card).addEventListener('click', async () => {
    await navigator.clipboard.writeText(textarea.value);
    $('.copy', card).textContent = 'Copied';
    if (lead.post.url) window.open(lead.post.url, '_blank', 'noopener');
  });

  $('.mark', card).addEventListener('click', async () => {
    await api('/api/contacts', {
      postId: lead.post.id,
      platform: lead.post.platform,
      author: lead.post.author,
      url: lead.post.url,
      message: textarea.value,
      score: lead.scoring.score,
    });
    lead.contactedAt = new Date().toISOString();
    card.classList.add('done');
    $('.mark', card).disabled = true;
    $('.mark', card).textContent = 'Contacted';
  });

  if (lead.contactedAt) {
    $('.mark', card).disabled = true;
    $('.mark', card).textContent = 'Contacted';
  }

  let attempts = 0;
  $('.redraft', card).addEventListener('click', () => draft(card, lead, ++attempts));
  $('.skip', card).addEventListener('click', () => card.remove());
}

function debounce(fn, ms) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
}

// ---------- Contact log ----------

async function loadLog() {
  const rows = await api('/api/contacts');
  const body = $('#log-rows');
  body.replaceChildren(...rows.map((c) => {
    const tr = document.createElement('tr');
    const person = document.createElement('td');
    if (c.url) {
      const a = document.createElement('a');
      a.href = c.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = c.author;
      person.appendChild(a);
    } else {
      person.textContent = c.author;
    }
    const cells = [new Date(c.contactedAt).toLocaleString(), c.platform, null, c.score ?? '', c.message];
    for (const value of cells) {
      if (value === null) { tr.appendChild(person); continue; }
      const td = document.createElement('td');
      td.textContent = value;
      tr.appendChild(td);
    }
    return tr;
  }));
  if (rows.length === 0) body.innerHTML = '<tr><td colspan="5">No one contacted yet.</td></tr>';
}

// ---------- Tabs ----------

for (const tab of document.querySelectorAll('.tab')) {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
    $('#tab-search').hidden = tab.dataset.tab !== 'search';
    $('#tab-log').hidden = tab.dataset.tab !== 'log';
    if (tab.dataset.tab === 'log') loadLog();
  });
}

loadStatus();
