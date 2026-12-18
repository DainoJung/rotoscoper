import { esc } from './rules.js';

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
.thumb img,.thumb video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top}
.thumb video{opacity:0;transition:opacity .2s}.card:hover .thumb video.playing{opacity:1}
.meta{display:flex;justify-content:space-between;gap:12px;padding:12px 14px;font-size:14px}
.meta b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.meta span{color:var(--soft);white-space:nowrap}
.empty{padding:80px 0;color:var(--soft);text-align:center}
.pager{display:flex;justify-content:center;margin-top:36px}.pager a{padding:8px 16px;border:1px solid var(--line);border-radius:999px;text-decoration:none}
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:8px 0 28px}
.btn{display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:999px;border:1px solid var(--line);background:var(--card);text-decoration:none;font-size:14px;cursor:pointer;color:inherit;font:inherit}
.btn.dark{background:var(--accent);color:var(--bg);border-color:var(--accent)}
.stage{border-radius:14px;overflow:hidden;border:1px solid var(--line);background:#000;margin-bottom:44px}.stage video,.stage img{display:block;width:100%}
h2{font-size:20px;letter-spacing:-.02em;margin:0 0 18px;font-weight:620}
.sec{display:grid;grid-template-columns:200px 1fr;gap:24px;padding:22px 0;border-top:1px solid var(--line)}
.sec .label b{display:block;font-weight:600}.sec .label span{color:var(--soft);font-size:13px}
.sec .shot{position:relative;border-radius:12px;overflow:hidden;border:1px solid var(--line);background:var(--line)}
.sec .shot img,.sec .shot video{display:block;width:100%}
@media (max-width:720px){.sec{grid-template-columns:1fr}nav{display:none}}
.note{color:var(--soft);font-size:13px;margin-top:48px;padding-top:20px;border-top:1px solid var(--line);max-width:760px}
details{margin-top:10px}summary{cursor:pointer}textarea{width:100%;max-width:520px;min-height:80px;margin:8px 0;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:inherit;font:inherit}
.admin{display:grid;gap:18px}.row{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px}
.row .strip{display:flex;gap:8px;overflow-x:auto;margin:10px 0}.row .strip img{height:120px;border-radius:8px;border:1px solid var(--line)}
.flash{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin:16px 0}
`;

const HOVER = `<script>
document.querySelectorAll('[data-hover]').forEach((el) => {
  const v = el.querySelector('video');
  if (!v) return;
  const on = () => { v.preload = 'auto'; v.currentTime = 0; v.play().then(() => v.classList.add('playing')).catch(() => {}); };
  const off = () => { v.pause(); v.classList.remove('playing'); };
  el.addEventListener('mouseenter', on); el.addEventListener('mouseleave', off);
  el.addEventListener('focus', on); el.addEventListener('blur', off);
});
</script>`;

export function layout({ title, body, tab = null, head = '' }) {
  const link = (href, name, key) => `<a href="${href}" class="${tab === key ? 'on' : ''}">${name}</a>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="Websites rebuilt with rotoscoper: every page whole and section by section, with its motion and its code.">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(LOGO.replaceAll('currentColor', '#111'))}">${head}
<style>${CSS}</style></head><body>
<header class="top"><a class="brand" href="/">${LOGO}rotoscoper gallery</a>
<nav>${link('/', 'Sites', 'sites')}${link('/sections', 'Sections', 'sections')}</nav>
<a class="gh" href="https://github.com/DainoJung/rotoscoper">GitHub</a></header>
<main>${body}</main>${HOVER}</body></html>`;
}

const sectionCount = (m) => `${m.sections.length} section${m.sections.length === 1 ? '' : 's'}`;

function thumb(src, clip, alt) {
  return `<div class="thumb"><img src="${src}" alt="${esc(alt)}" loading="lazy">${clip ? `<video src="${clip}" muted loop playsinline preload="none"></video>` : ''}</div>`;
}

export function sitesPage(shares, { next }) {
  const cards = shares.map((s) => {
    const first = s.manifest.sections[0];
    return `<a class="card" href="/s/${s.id}" data-hover>${thumb(`/f/${s.id}/${first.shot}`, s.manifest.video ? `/f/${s.id}/${s.manifest.video}` : null, s.domain)}
<div class="meta"><b>${esc(s.domain)}</b><span>${sectionCount(s.manifest)}</span></div></a>`;
  }).join('');
  return layout({
    title: 'rotoscoper gallery',
    tab: 'sites',
    body: `<h1>Websites, rebuilt</h1><p class="lede">Each one was rebuilt by a coding agent with rotoscoper and shared by the person who made it. Open a site to see it whole and section by section, with its motion and its code.</p>
${cards ? `<div class="grid">${cards}</div>` : '<p class="empty">Nothing shared yet. Run <code>npx rotoscoper share</code> after a rebuild.</p>'}
${next ? `<div class="pager"><a href="?page=${next}">More</a></div>` : ''}`,
  });
}

export function sectionsPage(items, { next }) {
  const cards = items.map(({ share, section, i }) => `<a class="card" href="/s/${share.id}#section-${i}" data-hover>${thumb(`/f/${share.id}/${section.shot}`, section.clip ? `/f/${share.id}/${section.clip}` : null, section.name)}
<div class="meta"><b>${esc(section.name)}</b><span>${esc(share.domain)}</span></div></a>`).join('');
  return layout({
    title: 'Sections · rotoscoper gallery',
    tab: 'sections',
    body: `<h1>Sections</h1><p class="lede">Every section of every shared site. Hover to play its motion; open it to see the page it belongs to and get its code.</p>
${cards ? `<div class="grid">${cards}</div>` : '<p class="empty">Nothing shared yet.</p>'}
${next ? `<div class="pager"><a href="?page=${next}">More</a></div>` : ''}`,
  });
}

export function sitePage(share, { files, admin = false, flash = '' }) {
  const m = share.manifest;
  const sections = m.sections.map((s, i) => `<div class="sec" id="section-${i}"><div class="label"><b>${esc(s.name)}</b><span>Section ${i + 1} of ${m.sections.length}</span></div>
<div class="shot">${s.clip ? `<video src="${files}/${s.clip}" poster="${files}/${s.shot}" muted loop playsinline controls preload="none"></video>` : `<img src="${files}/${s.shot}" alt="${esc(s.name)}" loading="lazy">`}</div></div>`).join('');
  const review = admin ? `<form method="post" action="/admin/shares/${share.id}" class="bar"><span>Status: <b>${esc(share.status)}</b></span>
${share.status !== 'approved' ? '<button class="btn dark" name="action" value="approve">Approve</button>' : ''}
${share.status !== 'rejected' ? '<button class="btn" name="action" value="reject">Reject</button>' : ''}
<button class="btn" name="action" value="delete">Delete for good</button></form>` : '';
  return layout({
    title: `${share.domain} · rotoscoper gallery`,
    body: `${flash ? `<div class="flash">${esc(flash)}</div>` : ''}${review}<h1>${esc(share.domain)}</h1>
<p class="lede">${m.title ? `${esc(m.title)} · ` : ''}${sectionCount(m)} · ${esc(m.viewport)}</p>
<div class="bar"><a class="btn dark" href="${files}/code.tar.gz" download>Download the code · ${m.code.files} file${m.code.files === 1 ? '' : 's'}</a><a class="btn" href="${esc(m.original)}" rel="nofollow noopener" target="_blank">Open the original ↗</a></div>
${m.video ? `<div class="stage"><video src="${files}/${m.video}" poster="${files}/${m.sections[0].shot}" muted autoplay loop playsinline controls></video></div>` : ''}
<h2>Sections</h2>${sections}
<div class="note">This is a rebuild of ${esc(share.domain)}, made with rotoscoper and shared by the person who made it, for study. The original's design, text and images belong to their owners.
${admin ? '' : `<details><summary>Report this page or ask for it to be taken down</summary><form method="post" action="/api/reports"><input type="hidden" name="id" value="${share.id}"><textarea name="reason" maxlength="2000" required placeholder="What is wrong, and who you are if you own the original"></textarea><br><button class="btn">Send</button></form></details>`}</div>`,
  });
}

export function adminPage({ pending, reports, approved }) {
  const row = (s) => `<div class="row"><b>${esc(s.domain)}</b> · ${esc(s.status)} · ${new Date(s.created_at).toISOString().slice(0, 16).replace('T', ' ')} · ${s.manifest.code.files} code files
<div class="strip">${s.manifest.sections.map((x) => `<img src="/admin/f/${s.id}/${x.shot}" alt="" loading="lazy">`).join('')}</div>
<a class="btn" href="/admin/s/${s.id}">Review</a></div>`;
  return layout({
    title: 'Review · rotoscoper gallery',
    body: `<h1>Review</h1>
<h2>Waiting (${pending.length})</h2><div class="admin">${pending.map(row).join('') || '<p class="empty">Nothing waiting.</p>'}</div>
<h2 style="margin-top:40px">Reports (${reports.length})</h2><div class="admin">${reports.map((r) => `<div class="row"><a href="/admin/s/${esc(r.share_id)}">${esc(r.share_id)}</a> · ${new Date(r.created_at).toISOString().slice(0, 16).replace('T', ' ')}<p>${esc(r.reason)}</p>
<form method="post" action="/admin/reports/${r.id}"><button class="btn">Mark handled</button></form></div>`).join('') || '<p class="empty">No open reports.</p>'}</div>
<h2 style="margin-top:40px">Public (latest ${approved.length})</h2><div class="admin">${approved.map(row).join('')}</div>`,
  });
}

export function messagePage(title, text) {
  return layout({ title, body: `<h1>${esc(title)}</h1><p class="lede">${esc(text)}</p><p><a class="btn" href="/">Back to the gallery</a></p>` });
}
