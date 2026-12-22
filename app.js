const KEY = 'compass';
let S = {user:'', followers:0, videos:[], campaigns:[], history:[]};
try { S = {...S, ...JSON.parse(localStorage.getItem(KEY))}; } catch {}
let tab = 'home';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const n = x => Number(x || 0).toLocaleString();
const sum = k => S.videos.reduce((t, v) => t + v[k], 0);
const rate = v => v.views ? 100 * (v.likes + v.comments + v.shares) / v.views : 0;
const today = () => new Date().toLocaleDateString('en-CA');

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { alert('Could not save. Check Safari storage settings.'); }
}
function record() {
  const row = {date: today(), followers: S.followers, likes: sum('likes')};
  S.history = [...S.history.filter(h => h.date !== row.date), row].slice(-60);
}
const field = (name, label, type = 'text', value = '') =>
  `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${type === 'number' ? 'min="0" inputmode="numeric"' : ''} required></label>`;
const stat = (label, value) => `<div class="card"><div class="big">${value}</div>${label}</div>`;

function advice() {
  if (S.videos.length < 3) return 'Add at least 3 videos to see what works.';
  const best = [...S.videos].sort((a, b) => rate(b) - rate(a))[0];
  return `“${esc(best.title)}” has your best engagement (${rate(best).toFixed(1)}%). Try a follow-up with the same hook.`;
}

const views = {
  home() {
    const h = S.history.slice(-7);
    const max = Math.max(1, ...h.map(x => x.likes));
    return `<div class="grid">${stat('Likes', n(sum('likes')))}${stat('Views', n(sum('views')))}
      ${stat('Followers', n(S.followers))}${stat('Engagement', (S.videos.length ? S.videos.reduce((t, v) => t + rate(v), 0) / S.videos.length : 0).toFixed(1) + '%')}</div>
      <h2>Next step</h2><div class="card">${advice()}</div>
      <h2>Likes over time</h2><div class="card">${h.map(x => `<label>${x.date}: ${n(x.likes)}<progress max="${max}" value="${x.likes}"></progress></label>`).join('') || 'No history yet.'}</div>`;
  },
  videos() {
    return `<form class="card" data-form="video">${field('title', 'Video title')}${field('views', 'Views', 'number')}
      ${field('likes', 'Likes', 'number')}${field('comments', 'Comments', 'number')}${field('shares', 'Shares', 'number')}
      <button>Add video</button></form>` +
      S.videos.map((v, i) => `<div class="card"><b>${esc(v.title)}</b><p>${n(v.views)} views, ${n(v.likes)} likes, ${rate(v).toFixed(1)}% engagement</p>
      <button class="quiet" data-del="videos" data-i="${i}">Delete</button></div>`).join('');
  },
  campaigns() {
    return `<form class="card" data-form="campaign">${field('name', 'Campaign name')}${field('goal', 'Number of posts to publish', 'number', 6)}
      <button>Create campaign</button></form>` +
      S.campaigns.map((c, i) => `<div class="card"><b>${esc(c.name)}</b><p>${c.done} of ${c.goal} posts published</p>
      <progress max="${c.goal}" value="${c.done}"></progress>
      <button data-post="${i}">Log a post</button> <button class="quiet" data-del="campaigns" data-i="${i}">Delete</button></div>`).join('');
  },
  settings() {
    return `<form class="card" data-form="profile">${field('user', 'TikTok username', 'text', S.user)}
      ${field('followers', 'Current followers', 'number', S.followers)}<button>Save profile</button></form>
      <form class="card" data-form="import">${field('code', 'Paste sync code (optional TikTok connection)')}<button>Import stats</button></form>`;
  }
};

function render() {
  $('#view').innerHTML = views[tab]();
  $('#who').textContent = S.user ? '@' + S.user : 'Set your username in Settings';
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.tab) { tab = b.dataset.tab; scrollTo(0, 0); }
  else if (b.dataset.del) {
    if (!confirm('Delete this?')) return;
    S[b.dataset.del].splice(+b.dataset.i, 1); record(); save();
  } else if (b.dataset.post) {
    const c = S.campaigns[+b.dataset.post]; c.done = Math.min(c.goal, c.done + 1); save();
  } else return;
  render();
});

document.addEventListener('submit', e => {
  e.preventDefault();
  const type = e.target.dataset.form;
  const d = Object.fromEntries(new FormData(e.target));
  if (type === 'video') {
    for (const k of ['views', 'likes', 'comments', 'shares']) d[k] = Math.max(0, +d[k]);
    S.videos.unshift(d); record();
  } else if (type === 'campaign') {
    S.campaigns.unshift({name: d.name, goal: Math.max(1, +d.goal), done: 0});
  } else if (type === 'profile') {
    S.user = d.user.trim().replace(/^@/, ''); S.followers = Math.max(0, +d.followers); record();
  } else {
    try {
      const x = JSON.parse(d.code);
      S.videos = x.videos.map(v => ({title: String(v.title), views: +v.views || 0, likes: +v.likes || 0, comments: +v.comments || 0, shares: +v.shares || 0}));
      S.followers = +x.followers || 0; S.user = String(x.user); record(); tab = 'home';
    } catch { return alert('That sync code is incomplete. Copy it again.'); }
  }
  save(); render();
});

render();
$('#load').classList.add('done');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
