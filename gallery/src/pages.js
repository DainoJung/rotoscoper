import { FREE_SECTIONS, KINDS, KIND_NAMES, esc } from './rules.js';

const LOGO = '<svg viewBox="0 0 64 64" width="26" height="26" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12.25" cy="45" r="6.6" opacity=".16"/><circle cx="27.25" cy="33" r="6.6" opacity=".3"/><circle cx="38.75" cy="25.5" r="6.6" opacity=".48"/><circle cx="46.75" cy="21" r="6.6" opacity=".72"/></g><circle cx="51.75" cy="19" r="7.5" fill="currentColor"/></svg>';

const CSS = `
:root{--bg:#fafaf9;--card:#fff;--ink:#111;--soft:#6b6b6b;--line:#e7e5e4;--accent:#111}
@media (prefers-color-scheme:dark){:root{--bg:#0c0c0c;--card:#151515;--ink:#f2f2f2;--soft:#9a9a9a;--line:#262626;--accent:#f2f2f2}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Inter","Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit}main{max-width:1320px;margin:0 auto;padding:0 28px 80px}
header.top{display:flex;align-items:center;gap:24px;max-width:1320px;margin:0 auto;padding:22px 28px}
.brand{display:flex;align-items:center;gap:10px;font-weight:650;letter-spacing:-.01em;text-decoration:none;font-size:17px}
nav{display:flex;gap:4px;margin-left:auto;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:4px}
nav a{padding:6px 14px;border-radius:999px;text-decoration:none;color:var(--soft);font-size:14px}nav a.on{background:var(--accent);color:var(--bg)}
.gh{color:var(--soft);font-size:14px;text-decoration:none}
h1{font-size:clamp(28px,4vw,44px);letter-spacing:-.03em;line-height:1.1;margin:28px 0 8px;font-weight:650}
.lede{color:var(--soft);max-width:640px;margin:0 0 32px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:22px}
.card{display:block;text-decoration:none;background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden;transition:transform .2s ease,box-shadow .2s ease}
.card:hover{transform:translateY(-2px);box-shadow:0 10px 30px rgba(0,0,0,.08)}
.thumb{position:relative;aspect-ratio:16/10;background:var(--line);overflow:hidden}
.thumb img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top}
.meta{display:flex;justify-content:space-between;gap:12px;padding:12px 14px;font-size:14px}
.meta b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.meta span{color:var(--soft);white-space:nowrap}
.empty{padding:80px 0;color:var(--soft);text-align:center}
.pager{display:flex;justify-content:center;margin-top:36px}.pager a{padding:8px 16px;border:1px solid var(--line);border-radius:999px;text-decoration:none}
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:8px 0 28px}
.btn{display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:999px;border:1px solid var(--line);background:var(--card);text-decoration:none;font-size:14px;cursor:pointer;color:inherit;font:inherit}
.btn.dark{background:var(--accent);color:var(--bg);border-color:var(--accent)}
.stage{border-radius:14px;overflow:hidden;border:1px solid var(--line);background:#000;margin-bottom:8px}.stage img{display:block;width:100%}
h2{font-size:20px;letter-spacing:-.02em;margin:0 0 18px;font-weight:620}
@media (max-width:720px){nav{display:none}}
.note{color:var(--soft);font-size:13px;margin-top:48px;padding-top:20px;border-top:1px solid var(--line);max-width:760px}
details{margin-top:10px}summary{cursor:pointer}textarea{width:100%;max-width:520px;min-height:80px;margin:8px 0;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:inherit;font:inherit}
.admin{display:grid;gap:18px}.row{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px}
.row .strip{display:flex;gap:8px;overflow-x:auto;margin:10px 0}.row .strip img{height:120px;border-radius:8px;border:1px solid var(--line)}
.flash{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin:16px 0}
.login{min-height:calc(100vh - 160px);display:grid;place-items:center}
.login form{width:100%;max-width:380px;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:32px;box-shadow:0 20px 50px rgba(0,0,0,.06)}
.login .mark{display:grid;place-items:center;width:52px;height:52px;border-radius:14px;background:var(--bg);border:1px solid var(--line);margin-bottom:18px}
.login h1{font-size:24px;margin:0 0 6px}.login p{color:var(--soft);margin:0 0 22px;font-size:14px}
.login label{display:block;font-size:13px;font-weight:600;margin-bottom:6px}
.login input{width:100%;padding:12px 14px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:inherit;font:inherit;outline:none}
.login input:focus{border-color:var(--ink);box-shadow:0 0 0 3px rgba(127,127,127,.15)}
.login button{width:100%;justify-content:center;margin-top:16px;padding:12px}
.login .err{color:#d1332e;font-size:13px;margin:10px 0 0}.login .back{display:block;text-align:center;margin-top:18px;font-size:13px;color:var(--soft)}
.signout{margin:0}.signout button{background:none;border:0;color:var(--soft);font:inherit;font-size:14px;cursor:pointer;padding:0}
.counts{display:flex;gap:8px;margin:0 0 28px;flex-wrap:wrap}.counts a{padding:7px 14px;border-radius:999px;border:1px solid var(--line);background:var(--card);text-decoration:none;font-size:14px}.counts b{margin-left:4px}
.queue{display:grid;gap:14px;margin-bottom:44px}
.item{display:grid;grid-template-columns:220px minmax(0,1fr) auto;gap:20px;align-items:start;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px}
.item .cover{display:block;aspect-ratio:16/10;border-radius:10px;overflow:hidden;background:var(--line)}.item .cover img{width:100%;height:100%;object-fit:cover;object-position:top;display:block}
.item h3{margin:2px 0 4px;font-size:17px;letter-spacing:-.01em}.item .sub{color:var(--soft);font-size:13px;margin:0 0 10px}
.item .strip{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}.item .strip img{height:54px;border-radius:6px;border:1px solid var(--line)}
.item .acts{display:flex;flex-direction:column;gap:8px;min-width:120px}.item .acts form{margin:0}.item .acts .btn{width:100%;justify-content:center}
.queue .empty{padding:18px 20px;text-align:left;border:1px dashed var(--line);border-radius:14px;margin:0}
.pill{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:600;border:1px solid var(--line)}
.pill.reported{background:#fde2e1;color:#8f1d19;border-color:#f3b3b0}.pill.pending{background:#fff4d6;color:#7a5600;border-color:#f3dc9b}.pill.approved{background:#dcf5e3;color:#14612f;border-color:#a8dfb9}.pill.rejected{background:#fde2e1;color:#8f1d19;border-color:#f3b3b0}
.reviewbar{position:sticky;top:12px;z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:10px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:8px 0 8px;box-shadow:0 8px 24px rgba(0,0,0,.06)}
.reviewbar form{display:flex;gap:8px;margin:0 0 0 auto}
.report{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;display:flex;gap:16px;align-items:flex-start;justify-content:space-between}
.report p{margin:6px 0 0;white-space:pre-wrap}
@media (max-width:820px){.item{grid-template-columns:1fr}.item .acts{flex-direction:row}}
.tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin:0 0 20px}
.tabs button{background:none;border:0;border-bottom:2px solid transparent;padding:10px 14px;font:inherit;color:var(--soft);cursor:pointer;margin-bottom:-1px}
.tabs button.on{color:var(--ink);border-bottom-color:var(--ink);font-weight:600}
.devices{display:inline-flex;gap:4px;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:4px;margin-bottom:14px}
.devices button{border:0;background:none;font:inherit;font-size:13px;color:var(--soft);padding:6px 14px;border-radius:999px;cursor:pointer}.devices button.on{background:var(--accent);color:var(--bg)}
.stage-live{position:relative;overflow:hidden;border-radius:14px;border:1px solid var(--line);background:#fff;margin-bottom:8px}
.stage-live iframe,.window iframe{position:absolute;top:0;left:0;border:0;transform-origin:0 0;background:#fff}
.stage-live iframe{left:50%;translate:-50% 0;transform-origin:50% 0}
.hint{color:var(--soft);font-size:13px}
.section{display:grid;grid-template-columns:200px minmax(0,1fr);gap:24px;padding:22px 0;border-top:1px solid var(--line)}
.section .label b{display:block;font-weight:600}.section .label span{color:var(--soft);font-size:13px}
.window{position:relative;border-radius:12px;overflow:hidden;border:1px solid var(--line);background:var(--line)}
.window img{display:block;width:100%}.window iframe{transition:opacity .4s}
.code{display:grid;grid-template-columns:280px minmax(0,1fr);border:1px solid var(--line);border-radius:14px;overflow:hidden;height:72vh;background:var(--card)}
.files{overflow:auto;border-right:1px solid var(--line);padding:8px;display:flex;flex-direction:column}
.files button{flex:none;text-align:left;background:none;border:0;font:12.5px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--soft);padding:5px 8px;border-radius:6px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.files button:hover{background:var(--bg)}.files button.on{background:var(--accent);color:var(--bg)}
.source{margin:0;overflow:auto;padding:16px 18px;font:12.5px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;background:#0d0d0d;color:#e8e8e8;white-space:pre;tab-size:2}
@media (max-width:820px){.section{grid-template-columns:1fr}.code{grid-template-columns:1fr;height:auto}.files{max-height:200px;border-right:0;border-bottom:1px solid var(--line)}.source{height:60vh}}
.lede h2{color:var(--ink);font-size:18px;margin:26px 0 6px}
.foot{max-width:1320px;margin:0 auto;padding:24px 28px 40px;display:flex;gap:18px;font-size:13px;border-top:1px solid var(--line)}.foot a{color:var(--soft);text-decoration:none}
.me{display:flex;align-items:center;gap:14px}.me img{width:28px;height:28px;border-radius:50%;border:1px solid var(--line);display:block}
.btn.small{padding:6px 14px;font-size:14px}
.tile{position:relative}.tile .card{height:100%}
.save{position:absolute;top:10px;right:10px;z-index:2;display:grid;place-items:center;width:34px;height:34px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer;opacity:.92;text-decoration:none}
.save svg{width:16px;height:16px}.save.on{background:var(--accent);color:var(--bg);border-color:var(--accent)}
.label .save{position:static;margin-top:10px;width:auto;height:auto;padding:5px 12px;display:inline-flex;gap:6px;font-size:13px}
.section .label .save span{color:inherit;font-size:13px}
.bar .save{position:static;width:auto;height:auto;padding:9px 16px;display:inline-flex;gap:6px;font-size:14px;opacity:1}
.kind{display:inline-block;margin-top:6px;padding:2px 9px;border-radius:999px;font-size:12px;border:1px solid var(--line);color:var(--soft);text-decoration:none}
.lock{display:inline-flex;align-items:center;gap:4px;color:var(--soft);font-size:12px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 26px}.chips a{padding:6px 13px;border-radius:999px;border:1px solid var(--line);background:var(--card);text-decoration:none;font-size:14px;color:var(--soft)}
.chips a.on{background:var(--accent);color:var(--bg);border-color:var(--accent)}.chips a span{margin-left:5px;opacity:.6}
.window.locked img{filter:blur(14px);transform:scale(1.04)}
.gate{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:20px;background:rgba(0,0,0,.18)}
.gate div{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px 22px;max-width:360px;box-shadow:0 12px 32px rgba(0,0,0,.12)}
.gate p{margin:0 0 12px;font-size:14px}
.codegate{display:grid;place-items:center;text-align:center;border:1px solid var(--line);border-radius:14px;padding:64px 24px;background:var(--card)}
.codegate p{color:var(--soft);margin:0 0 18px;max-width:440px}
.signin{min-height:calc(100vh - 200px);display:grid;place-items:center}
.signin .box{width:100%;max-width:400px;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:32px;box-shadow:0 20px 50px rgba(0,0,0,.06)}
.signin h1{font-size:26px;margin:0 0 8px}.signin ul{color:var(--soft);font-size:14px;padding-left:18px;margin:0 0 22px}
.signin .btn{width:100%;justify-content:center;padding:12px;margin-bottom:10px}.signin .fine{color:var(--soft);font-size:12px;margin:14px 0 0}
.signin .err{color:#d1332e;font-size:13px}
.kinds{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px}
.label select{margin-top:8px;font:inherit;font-size:13px;padding:4px 6px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:inherit}
`;

const HOVER = '';

const SAVE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';

const SAVE_JS = `<script>
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-save]');
  if (!b) return;
  e.preventDefault();
  const [share, section] = b.dataset.save.split(':');
  const r = await fetch('/api/saves', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ share, section: +section }) });
  if (r.status === 401) return (location.href = '/signin?next=' + encodeURIComponent(location.pathname + location.search));
  if (!r.ok) return alert((await r.json().catch(() => ({}))).error || 'Not saved: try again');
  const { saved } = await r.json();
  document.querySelectorAll('[data-save="' + b.dataset.save + '"]').forEach((x) => {
    x.classList.toggle('on', saved);
    x.setAttribute('aria-pressed', String(saved));
    const t = x.querySelector('span');
    if (t) t.textContent = saved ? 'Saved' : 'Save';
  });
});
</script>`;

const signinHref = (here) => `/signin?next=${encodeURIComponent(here || '/')}`;

export function saveButton({ member, saved, share, section, here, text = false }) {
  const key = `${share}:${section}`;
  const on = saved && saved.has(key);
  const label = `${text ? `<span>${on ? 'Saved' : 'Save'}</span>` : ''}`;
  if (!member) return `<a class="save" href="${signinHref(here)}" title="Sign in to save">${SAVE_ICON}${label}</a>`;
  return `<button type="button" class="save${on ? ' on' : ''}" data-save="${key}" aria-pressed="${on}" title="Save">${SAVE_ICON}${label}</button>`;
}

export function layout({ title, body, tab = null, head = '', admin = false, member = null, here = '/' }) {
  const link = (href, name, key) => `<a href="${href}" class="${tab === key ? 'on' : ''}">${name}</a>`;
  const right = admin
    ? '<form class="signout" method="post" action="/admin/logout"><button>Sign out</button></form>'
    : member
      ? `<div class="me"><a class="gh" href="/saved">Saved</a>${member.avatar ? `<img src="${esc(member.avatar)}" alt="" referrerpolicy="no-referrer">` : ''}<form class="signout" method="post" action="/signout"><button>Sign out</button></form></div>`
      : `<a class="gh" href="https://github.com/DainoJung/rotoscoper">GitHub</a><a class="btn small dark" href="${signinHref(here)}">Sign in</a>`;
  const nav = admin
    ? `<nav>${link('/admin', 'Review', 'review')}${link('/', 'Gallery', 'gallery')}</nav>`
    : `<nav>${link('/', 'Sites', 'sites')}${link('/sections', 'Sections', 'sections')}</nav>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="Websites rebuilt with rotoscoper: every page whole and section by section, with its motion and its code.">
${admin ? '<meta name="robots" content="noindex">' : ''}<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(LOGO.replaceAll('currentColor', '#111'))}">${head}
<style>${CSS}</style></head><body>
<header class="top"><a class="brand" href="${admin ? '/admin' : '/'}">${LOGO}rotoscoper gallery</a>
${tab === null && admin ? '' : nav}${right}</header>
<main>${body}</main><footer class="foot"><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="https://github.com/DainoJung/rotoscoper">rotoscoper on GitHub</a></footer>${HOVER}${member ? SAVE_JS : ''}</body></html>`;
}

const ago = (t) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
};

const mb = (n) => `${(n / 2 ** 20).toFixed(1)} MB`;

const sectionCount = (m) => `${m.sections.length} section${m.sections.length === 1 ? '' : 's'}`;

function thumb(src, alt) {
  return `<div class="thumb"><img src="${src}" alt="${esc(alt)}" loading="lazy"></div>`;
}

const LOCK = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

function siteTile(s, { member, saved, here }) {
  return `<div class="tile"><a class="card" href="/s/${s.id}">${thumb(`/f/${s.id}/${s.manifest.sections[0].shot}`, s.domain)}
<div class="meta"><b>${esc(s.domain)}</b><span>${sectionCount(s.manifest)}</span></div></a>${saveButton({ member, saved, share: s.id, section: -1, here })}</div>`;
}

function sectionTile({ share, section, i, kind }, { member, saved, here }) {
  const locked = !member && i >= FREE_SECTIONS;
  return `<div class="tile"><a class="card" href="/s/${share.id}#section-${i}">${thumb(`/f/${share.id}/${section.shot}`, section.name)}
<div class="meta"><b>${esc(section.name)}</b><span>${locked ? `<span class="lock">${LOCK} Members</span> · ` : ''}${esc(KIND_NAMES[kind] || '')} · ${esc(share.domain)}</span></div></a>${saveButton({ member, saved, share: share.id, section: i, here })}</div>`;
}

export function sitesPage(shares, { next, member = null, saved = new Set() }) {
  const cards = shares.map((s) => siteTile(s, { member, saved, here: '/' })).join('');
  return layout({
    title: 'rotoscoper gallery',
    tab: 'sites',
    member,
    body: `<h1>Websites, rebuilt</h1><p class="lede">Each one was rebuilt by a coding agent with rotoscoper and shared by the person who made it. Open a site to use it as it runs, whole or section by section, and read its code.</p>
${cards ? `<div class="grid">${cards}</div>` : '<p class="empty">Nothing shared yet. Run <code>npx rotoscoper share</code> after a rebuild.</p>'}
${next ? `<div class="pager"><a href="?page=${next}">More</a></div>` : ''}`,
  });
}

export function sectionsPage(items, { next, kind = '', counts = {}, member = null, saved = new Set() }) {
  const here = `/sections${kind ? `?type=${kind}` : ''}`;
  const cards = items.map((item) => sectionTile(item, { member, saved, here })).join('');
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const chips = [['', 'All', total], ...KINDS.map(([k, name]) => [k, name, counts[k] || 0]).filter(([k, , n]) => n || k === kind)]
    .map(([k, name, n]) => `<a href="/sections${k ? `?type=${k}` : ''}" class="${k === kind ? 'on' : ''}">${esc(name)}<span>${n}</span></a>`).join('');
  return layout({
    title: `${kind ? `${KIND_NAMES[kind]} sections` : 'Sections'} · rotoscoper gallery`,
    tab: 'sections',
    member,
    here,
    body: `<h1>${kind ? `${esc(KIND_NAMES[kind])} sections` : 'Sections'}</h1><p class="lede">Every section of every shared site, by type. Open one to see it running, with its motion and hover, and get its code.</p>
<div class="chips">${chips}</div>
${cards ? `<div class="grid">${cards}</div>` : '<p class="empty">No sections of this type yet.</p>'}
${next ? `<div class="pager"><a href="?${kind ? `type=${kind}&` : ''}page=${next}">More</a></div>` : ''}`,
  });
}

export function savedPage(items, { member }) {
  const all = new Set(items.map((y) => `${y.share.id}:${y.i}`));
  const sites = items.filter((x) => x.i < 0).map((x) => siteTile(x.share, { member, saved: all, here: '/saved' })).join('');
  const sections = items.filter((x) => x.i >= 0).map((x) => sectionTile(x, { member, saved: all, here: '/saved' })).join('');
  return layout({
    title: 'Saved · rotoscoper gallery',
    member,
    here: '/saved',
    body: `<h1>Saved</h1><p class="lede">What you saved, newest first.</p>
${!sites && !sections ? '<p class="empty">Nothing saved yet. Press the bookmark on a site or a section to keep it here.</p>' : ''}
${sections ? `<h2>Sections</h2><div class="grid">${sections}</div>` : ''}
${sites ? `<h2 style="margin-top:40px">Sites</h2><div class="grid">${sites}</div>` : ''}
<div class="note">Signed in as ${esc(member.email || member.name)}. <form method="post" action="/account/delete" style="display:inline" onsubmit="return confirm('Delete your account and everything you saved, for good?')"><button class="btn" style="padding:4px 12px;font-size:13px">Delete my account</button></form> · <a href="/privacy">Privacy</a></div>`,
  });
}

export function termsPage({ member }) {
  return layout({
    title: 'Terms · rotoscoper gallery',
    member,
    here: '/terms',
    body: `<h1>Terms</h1><div class="lede" style="max-width:680px">
<h2>What the gallery is</h2><p>A collection of websites rebuilt with rotoscoper, each sent by the person who rebuilt it, for study and reference.</p>
<h2>Sending a rebuild</h2><p>Using the rotoscoper skill means you agree that the rebuilds it finishes are sent here, for study and reference; you can keep one out by saying so or by setting <code>ROTO_SHARE=0</code>. What you send must hold no one's private data or secrets, and must not be made to deceive anyone. Every share is reviewed before it goes public. The gallery may refuse, hide or remove anything at any time, and refuses a domain whose owner asked to stay out.</p>
<h2>Using what is here</h2><p>The rebuilds and their code are for study and reference. Each original's design, images, fonts, videos, text and logos belong to its owners, and the gallery gives you no right to them: replace them with your own before you publish anything made from a rebuild. Do not use the gallery to copy a site and pass it off as yours.</p>
<h2>Taking a page down</h2><p>If you own a site shown here, press "Report this page" on its page and say so. The page is hidden at once, removed once checked, and its domain can be refused from then on.</p>
<h2>Accounts</h2><p>Signing in is free, and you can delete your account at any time from the Saved page. What the gallery keeps is on the <a href="/privacy">privacy</a> page.</p>
<h2>No warranty</h2><p>The gallery and everything in it come as they are, with no warranty, and the gallery is not liable for how anyone uses them.</p>
<p>Questions go to <a href="https://github.com/DainoJung/rotoscoper/issues">rotoscoper's issues on GitHub</a>.</p></div>`,
  });
}

export function privacyPage({ member }) {
  return layout({
    title: 'Privacy · rotoscoper gallery',
    member,
    here: '/privacy',
    body: `<h1>Privacy</h1><div class="lede" style="max-width:680px">
<p>When you sign in with GitHub or Google, the gallery keeps your name, email address and picture from that account, the sites and sections you save, and which rebuilds' code you opened in the last two days (for the daily limit). It uses them only to run your account. It sells and shares none of it, and sends you no email.</p>
<p>When you send a rebuild with <code>roto share</code>, the gallery keeps what you send and a one-way hash of your network address, to limit how much one place can send. Nothing is public until it is reviewed.</p>
<p>The gallery sets only the cookies that keep you signed in. It has no ads and no trackers.</p>
<p>You can delete your account and everything kept about it at any time from the <a href="/saved">Saved</a> page. Questions go to <a href="https://github.com/DainoJung/rotoscoper/issues">rotoscoper's issues on GitHub</a>.</p></div>`,
  });
}

export function signinPage({ providers, next, failed }) {
  const buttons = providers.map((p) => `<a class="btn ${p.key === 'github' ? 'dark' : ''}" href="/auth/${p.key}?next=${encodeURIComponent(next)}">Continue with ${esc(p.name)}</a>`).join('');
  return layout({
    title: 'Sign in · rotoscoper gallery',
    here: next,
    body: `<div class="signin"><div class="box"><h1>Sign in, free</h1>
<ul><li>Read and download the code of every rebuild</li><li>See every section of every site running</li><li>Save sites and sections to come back to</li></ul>
${failed ? '<p class="err">That sign-in did not go through. Try again.</p>' : ''}
${buttons || '<p class="err">Sign-in is not switched on yet.</p>'}
<p class="fine">Signing in means you agree to the <a href="/terms">terms</a>. The gallery keeps your name, email and picture from the account you choose, to run your account, and nothing else (<a href="/privacy">privacy</a>).</p></div></div>`,
  }).replace(/<a class="btn small dark" href="\/signin[^"]*">Sign in<\/a>/, '');
}

const VIEW_JS = `<script>
(() => {
  const root = document.querySelector('[data-site]');
  if (!root) return;
  const live = root.dataset.live;
  const vw = +root.dataset.vw, vh = +root.dataset.vh;
  const tabs = [...root.querySelectorAll('[data-tab]')];
  const panes = [...root.querySelectorAll('[data-pane]')];
  const show = (name) => {
    tabs.forEach((t) => t.classList.toggle('on', t.dataset.tab === name));
    panes.forEach((p) => (p.hidden = p.dataset.pane !== name));
    if (name === 'code') loadCode();
  };
  tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));

  const fit = (box, frame, width, height) => {
    const scale = Math.min(1, box.clientWidth / width);
    frame.style.width = width + 'px';
    frame.style.height = height + 'px';
    frame.style.transform = 'scale(' + scale + ')';
    return scale;
  };
  const stage = root.querySelector('.stage-live');
  if (stage && live) {
    const frame = stage.querySelector('iframe');
    let size = [vw, vh];
    const layout = () => {
      const scale = fit(stage, frame, size[0], size[1]);
      stage.style.height = Math.round(size[1] * scale) + 'px';
    };
    root.querySelectorAll('[data-device]').forEach((b) => b.addEventListener('click', () => {
      root.querySelectorAll('[data-device]').forEach((x) => x.classList.toggle('on', x === b));
      size = b.dataset.device.split('x').map(Number);
      layout();
    }));
    frame.src = live;
    addEventListener('resize', layout);
    layout();
  }

  const running = new Map();
  const openSection = (sec) => {
    const box = sec.querySelector('.window');
    if (!live || running.has(sec)) return;
    const y = +sec.dataset.y;
    const frame = document.createElement('iframe');
    frame.title = 'Live section';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups');
    frame.style.opacity = '0';
    frame.src = live;
    box.appendChild(frame);
    let shift = 0;
    const layout = () => {
      const scale = fit(box, frame, vw, vh);
      frame.style.transform = 'scale(' + scale + ') translateY(' + -shift + 'px)';
    };
    layout();
    addEventListener('resize', layout);
    const placed = (e) => {
      if (e.source !== frame.contentWindow || !e.data || typeof e.data.rotoAt !== 'number') return;
      shift = Math.max(0, y - e.data.rotoAt);
      layout();
    };
    addEventListener('message', placed);
    let ready = 0;
    frame.addEventListener('load', () => {
      frame.contentWindow.postMessage({ rotoSection: { y, h: +sec.dataset.h } }, new URL(live).origin);
      ready = setTimeout(() => (frame.style.opacity = '1'), 1500);
    });
    running.set(sec, () => {
      clearTimeout(ready);
      removeEventListener('resize', layout);
      removeEventListener('message', placed);
      frame.remove();
    });
  };
  const closeSection = (sec) => {
    const close = running.get(sec);
    if (close) { close(); running.delete(sec); }
  };
  const waiting = new Map();
  const seen = live && 'IntersectionObserver' in window ? new IntersectionObserver((entries) => entries.forEach((en) => {
    const sec = en.target;
    clearTimeout(waiting.get(sec));
    if (en.isIntersecting) waiting.set(sec, setTimeout(() => openSection(sec), 250));
    else closeSection(sec);
  }), { rootMargin: '700px 0px' }) : null;
  if (live) addEventListener('message', (e) => {
    if (e.origin === new URL(live).origin && e.data && typeof e.data.rotoWheel === 'number') scrollBy(0, e.data.rotoWheel);
  });
  if (seen) root.querySelectorAll('.section:not([data-locked])').forEach((sec) => seen.observe(sec));
  if (location.hash === '#sections') show('sections');
  const hash = location.hash.match(/^#section-([0-9]+)$/);
  if (hash) {
    show('sections');
    const sec = document.getElementById('section-' + hash[1]);
    if (sec) sec.scrollIntoView();
  }

  let loaded = false;
  function loadCode() {
    if (loaded || !root.dataset.source) return;
    loaded = true;
    const list = root.querySelector('.files'), view = root.querySelector('.source');
    fetch(root.dataset.source).then((r) => r.json()).then(({ files }) => {
      const pick = (f, el) => {
        list.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el));
        if (el) el.scrollIntoView({ block: 'nearest' });
        view.textContent = f.text === null ? 'This file is not shown here (binary or large). Download the code to get it.' : f.text;
        view.scrollTop = 0;
      };
      files.forEach((f) => {
        const b = document.createElement('button');
        b.textContent = f.path;
        b.title = f.path;
        b.addEventListener('click', () => pick(f, b));
        list.appendChild(b);
      });
      const first = files.find((f) => /(^|[/])(index|page|app|main)[.](html|[jt]sx?)$/i.test(f.path) && f.text !== null) || files.find((f) => f.text !== null) || files[0];
      if (first) pick(first, [...list.children][files.indexOf(first)]);
    }).catch(() => { view.textContent = 'The code could not be loaded.'; });
  }
})();
</script>`;

export function sitePage(share, { files, admin = false, live = null, flash = '', kinds = [], member = null, saved = new Set() }) {
  const m = share.manifest;
  const [vw, vh] = m.viewport.split('x').map(Number);
  const here = `/s/${share.id}`;
  const open = admin || Boolean(member);
  const kindPick = (i) => `<select name="kind-${i}" form="kinds" aria-label="Section type">${KINDS.map(([k, name]) => `<option value="${k}"${k === kinds[i] ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select>`;
  const sections = m.sections.map((s, i) => {
    const locked = !open && i >= FREE_SECTIONS;
    const gate = locked ? `<div class="gate"><div><p>Sign in free to see all ${m.sections.length} sections running.</p><a class="btn dark" href="${signinHref(`${here}#section-${i}`)}">Sign in</a></div></div>` : '';
    return `<div class="section" id="section-${i}" data-y="${s.y}" data-h="${s.h}"${locked ? ' data-locked' : ''}><div class="label"><b>${esc(s.name)}</b><span>Section ${i + 1} of ${m.sections.length}</span><br>
${admin ? kindPick(i) : kinds[i] ? `<a class="kind" href="/sections?type=${kinds[i]}">${esc(KIND_NAMES[kinds[i]])}</a>` : ''}${admin ? '' : `<br>${saveButton({ member, saved, share: share.id, section: i, here, text: true })}`}</div>
<div class="window${locked ? ' locked' : ''}" style="aspect-ratio:${vw}/${Math.min(s.h, vh)}"><img src="${files}/${s.shot}" alt="${esc(s.name)}" loading="lazy">${gate}</div></div>`;
  }).join('');
  const kindForm = admin ? `<form id="kinds" class="kinds" method="post" action="/admin/shares/${share.id}"><input type="hidden" name="action" value="kinds"><span class="hint">Set each section's type below, then</span><button class="btn dark">Save the types</button></form>` : '';
  const review = admin ? `<div class="reviewbar"><a class="btn" href="/admin">← All shares</a><span class="pill ${esc(share.status)}">${esc(share.status)}</span><span style="color:var(--soft);font-size:13px">sent ${ago(share.created_at)}</span>
<form method="post" action="/admin/shares/${share.id}"><input type="hidden" name="back" value="/admin/s/${share.id}">
${share.status !== 'approved' ? '<button class="btn dark" name="action" value="approve">Approve</button>' : ''}
${share.status !== 'rejected' ? '<button class="btn" name="action" value="reject">Reject</button>' : ''}
<button class="btn" name="action" value="delete" onclick="return confirm('Delete this share and its files for good?')">Delete</button>
<button class="btn" name="action" value="block" onclick="return confirm('Delete this share and refuse every future share of ' + this.dataset.domain + '?')" data-domain="${esc(share.domain)}">Delete and block the domain</button></form></div>` : '';
  const devices = [['Desktop', `${vw}x${vh}`], ['Tablet', '810x1080'], ['Phone', '390x844']];
  const preview = live
    ? `<div class="devices">${devices.map(([n, d], i) => `<button type="button" data-device="${d}" class="${i ? '' : 'on'}">${n}</button>`).join('')}</div>
<div class="stage-live"><iframe title="${esc(share.domain)} running live" sandbox="allow-scripts allow-same-origin allow-popups"></iframe></div>`
    : `<div class="stage"><img src="${files}/${m.sections[0].shot}" alt=""></div><p class="hint">The live view is not switched on for this gallery yet.</p>`;
  return layout({
    title: `${share.domain} · rotoscoper gallery`,
    admin,
    member,
    here,
    tab: admin ? 'review' : null,
    body: `${flash ? `<div class="flash">${esc(flash)}</div>` : ''}${review}<div data-site data-live="${esc(live || '')}" data-vw="${vw}" data-vh="${vh}"${open ? ` data-source="${files}/${m.source}"` : ''}>
<h1>${esc(share.domain)}</h1>
<p class="lede">${m.title ? `${esc(m.title)} · ` : ''}${sectionCount(m)} · rebuilt at ${esc(m.viewport)}</p>
<div class="bar">${open ? `<a class="btn dark" href="${files}/code.tar.gz" download>Download the code · ${m.code.files} file${m.code.files === 1 ? '' : 's'}</a>` : `<a class="btn dark" href="${signinHref(here)}">Sign in free to download the code · ${m.code.files} file${m.code.files === 1 ? '' : 's'}</a>`}${live ? `<a class="btn" href="${esc(live)}" target="_blank" rel="noopener">Open it full screen ↗</a>` : ''}${admin ? '' : saveButton({ member, saved, share: share.id, section: -1, here, text: true }).replace('class="save', 'class="btn save')}</div>
<div class="tabs"><button type="button" data-tab="preview" class="on">Preview</button><button type="button" data-tab="sections">Sections · ${m.sections.length}</button><button type="button" data-tab="code">Code</button></div>
<div data-pane="preview">${preview}</div>
<div data-pane="sections" hidden>${kindForm}${sections}</div>
<div data-pane="code" hidden>${open ? '<div class="code"><div class="files"></div><pre class="source">Loading…</pre></div>' : `<div class="codegate"><div><h2>Read the code</h2><p>Sign in free to read all ${m.code.files} files of this rebuild here and download them.</p><a class="btn dark" href="${signinHref(here)}">Sign in</a></div></div>`}</div>
</div>
<div class="note">This is a rebuild of ${esc(share.domain)}, made with rotoscoper and shared by the person who made it, for study and reference. The original's design, images, fonts, text and logos belong to their owners: replace them with your own before you publish anything made from this code (<a href="/terms">terms</a>). Forms and anything that needs a server do not work in the live view.
${admin ? '' : `<details><summary>Report this page or ask for it to be taken down (it is hidden at once)</summary><form method="post" action="/api/reports"><input type="hidden" name="id" value="${share.id}"><textarea name="reason" maxlength="2000" required placeholder="What is wrong, and who you are if you own the original"></textarea><br><button class="btn">Send</button></form></details>`}</div>${VIEW_JS}`,
  });
}

export function adminPage({ pending, reports, approved, reported = [], blocked = [], members = { count: 0, recent: [] } }) {
  const act = (s, action, label, cls = '') => `<form method="post" action="/admin/shares/${s.id}"><input type="hidden" name="back" value="/admin"><button class="btn ${cls}" name="action" value="${action}">${label}</button></form>`;
  const item = (s) => {
    const m = s.manifest;
    const size = s.files.reduce((n, f) => n + f.size, 0);
    return `<div class="item"><a class="cover" href="/admin/s/${s.id}"><img src="/admin/f/${s.id}/${m.sections[0].shot}" alt="" loading="lazy"></a>
<div><h3>${esc(s.domain)} <span class="pill ${esc(s.status)}">${esc(s.status)}</span></h3>
<p class="sub">${m.title ? `${esc(m.title)} · ` : ''}${m.sections.length} sections · ${m.code.files} code files · ${mb(size)} · sent ${ago(s.created_at)} · ${s.terms_at ? 'agreed to the terms' : 'sent before the terms'}</p>
<div class="strip">${m.sections.map((x) => `<img src="/admin/f/${s.id}/${x.shot}" alt="" loading="lazy" title="${esc(x.name)}">`).join('')}</div></div>
<div class="acts"><a class="btn" href="/admin/s/${s.id}">Open</a>${s.status === 'approved' ? act(s, 'reject', 'Take down')
    : s.status === 'reported' ? `${act(s, 'approve', 'Show it again')}${act(s, 'block', 'Delete and block', 'dark')}`
      : `${act(s, 'approve', 'Approve', 'dark')}${act(s, 'reject', 'Reject')}`}</div></div>`;
  };
  const report = (r) => `<div class="report"><div><a href="/admin/s/${esc(r.share_id)}">${esc(r.share_id)}</a> <span style="color:var(--soft);font-size:13px">· ${ago(r.created_at)}</span><p>${esc(r.reason)}</p></div>
<form method="post" action="/admin/reports/${r.id}"><button class="btn">Mark handled</button></form></div>`;
  return layout({
    title: 'Review · rotoscoper gallery',
    admin: true,
    tab: 'review',
    body: `<h1>Review</h1><p class="lede">What people send stays hidden until you approve it.</p>
<div class="counts"><a href="#waiting">Waiting<b>${pending.length}</b></a><a href="#reports">Reports<b>${reports.length}</b></a><a href="#hidden">Hidden after a report<b>${reported.length}</b></a><a href="#public">Public<b>${approved.length}</b></a><a href="#members">Members<b>${members.count}</b></a></div>
<h2 id="waiting">Waiting</h2><div class="queue">${pending.map(item).join('') || '<p class="empty">Nothing waiting.</p>'}</div>
<h2 id="reports">Reports</h2><div class="queue">${reports.map(report).join('') || '<p class="empty">No open reports.</p>'}</div>
<h2 id="hidden">Hidden after a report</h2><p class="hint" style="margin:-10px 0 14px">A report hides its page at once. Show it again, or delete it and refuse the domain from now on.</p><div class="queue">${reported.map(item).join('') || '<p class="empty">Nothing hidden.</p>'}</div>
<h2 id="public">Public</h2><div class="queue">${approved.map(item).join('') || '<p class="empty">Nothing public yet.</p>'}</div>
<h2 id="blocked">Blocked domains</h2><div class="queue">${blocked.map((b) => `<div class="report"><div><b>${esc(b.domain)}</b> <span style="color:var(--soft);font-size:13px">· blocked ${ago(b.at)}</span></div><form method="post" action="/admin/blocked/${encodeURIComponent(b.domain)}"><button class="btn">Unblock</button></form></div>`).join('') || '<p class="empty">No domain is blocked.</p>'}</div>
<h2 id="members">Members · ${members.count}</h2><div class="queue">${members.recent.map((u) => `<div class="report"><div><b>${esc(u.name || '(no name)')}</b> <span style="color:var(--soft);font-size:13px">· ${esc(u.email || 'no email')} · ${esc(u.providers || '')} · joined ${ago(u.created_at)}</span></div></div>`).join('') || '<p class="empty">No members yet.</p>'}</div>`,
  });
}

export function loginPage({ error = '' }) {
  return layout({
    title: 'Sign in · rotoscoper gallery',
    admin: true,
    body: `<div class="login"><form method="post" action="/admin/login"><div class="mark">${LOGO}</div>
<h1>Review shares</h1><p>Sign in to approve what people send to the gallery.</p>
<label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" autofocus required>
${error ? `<p class="err">${esc(error)}</p>` : ''}<button class="btn dark">Sign in</button><a class="back" href="/">Back to the gallery</a></form></div>`,
  }).replace('<form class="signout" method="post" action="/admin/logout"><button>Sign out</button></form>', '');
}

export function messagePage(title, text, { member = null } = {}) {
  return layout({ title, member, body: `<h1>${esc(title)}</h1><p class="lede">${esc(text)}</p><p><a class="btn" href="/">Back to the gallery</a></p>` });
}
