import { CATEGORIES, CATEGORY_NAMES, FREE_SECTIONS, KINDS, KIND_NAMES, SORTS, discoverHref, esc } from './rules.js';
import { CSS, JS } from './ui.js';
import { OWN_DAYS, PACK, PLANS, SECTION_COST, SITE_CAP, siteCost } from './credits.js';

// mori's mark: a lowercase m folded from one ribbon, the right leg parted from the second arch by a slit.
const MORI_M = 'M0 120.75V54.75L45.37 9.37A32 32 0 0 1 100 32V54.75ZM100 120.75V54.75L145.37 9.37A32 32 0 0 1 200 32V97.75A23 23 0 0 1 154 97.75V73.82L190.73 37.09A2.5 2.5 0 0 0 187.19 33.55Z';
const LOGO = `<svg class="mori-m" viewBox="0 0 200 120.75" width="30" height="18" aria-hidden="true"><path fill="currentColor" d="${MORI_M}"/></svg>`;
// The app icon: the mark reversed out of a rounded square, ink on the page's background (so it flips in dark mode).
const APP_ICON = `<svg class="mori-icon" viewBox="0 0 100 100" width="52" height="52" aria-hidden="true"><rect width="100" height="100" rx="23" fill="currentColor"/><path fill="var(--bg)" transform="translate(20 31.9) scale(.3)" d="${MORI_M}"/></svg>`;
const FAVICON = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="23" fill="#111"/><path fill="#fff" transform="translate(20 31.9) scale(.3)" d="${MORI_M}"/></svg>`)}`;

const icon = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
const I = {
  search: icon('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  save: icon('<path d="M6 3h12v18l-6-4-6 4z"/>'),
  arrow: icon('<path d="M5 12h14M13 6l6 6-6 6"/>', ' class="arrow"'),
  left: icon('<path d="m15 6-6 6 6 6"/>'),
  right: icon('<path d="m9 6 6 6-6 6"/>'),
  up: icon('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  copy: icon('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>', ' class="copy"'),
  check: icon('<path d="m5 12 5 5L20 7"/>', ' class="done"'),
  lock: icon('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', ' width="12" height="12"'),
  play: icon('<rect x="3" y="4" width="18" height="14" rx="2"/><path d="m10 8 5 3-5 3z"/>'),
  layers: icon('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>'),
  code: icon('<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>'),
  devices: icon('<rect x="2" y="5" width="14" height="11" rx="2"/><rect x="17" y="9" width="5" height="10" rx="1.5"/><path d="M6 20h6"/>'),
  down: icon('<path d="m6 9 6 6 6-6"/>'),
  more: icon('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', ' width="20" height="20"'),
  out: icon('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', ' width="16" height="16"'),
  flag: icon('<path d="M5 21V4h11l-2 4 2 4H5"/>', ' width="16" height="16"'),
  x: icon('<path d="M6 6l12 12M18 6 6 18"/>'),
  github: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg>',
  google: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.5 5.5 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.81Z"/><path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.88-3.02c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.95H1.26v3.11A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.27 14.28a7.2 7.2 0 0 1 0-4.56V6.61H1.26a12 12 0 0 0 0 10.78l4.01-3.11Z"/><path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.26 6.61l4.01 3.11C6.22 6.88 8.87 4.77 12 4.77Z"/></svg>',
};

const INSTALL = 'npx skills add DainoJung/rotoscoper';
const GITHUB = 'https://github.com/DainoJung/rotoscoper';
const AGENTS = ['Claude Code', 'Codex', 'Cursor', 'Gemini CLI', 'OpenCode'];

const SAVE_JS = `<script>
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-save]');
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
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
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const sectionCount = (m) => plural(m.sections.length, 'section');
const initial = (domain) => esc(String(domain || '?').replace(/^www\./, '').charAt(0) || '?');

// Agents' marks are Simple Icons (CC0, simpleicons.org), inlined so no logo service is called.
const AGENT_ICONS = {
  'Claude Code': 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
  Codex: 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z',
  Cursor: 'M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23',
  'Gemini CLI': 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81',
  OpenCode: 'M22 24H2V0h20zM17 4.8H7v14.4h10z',
};
const agentIcon = (a) => `<svg class="ag" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${AGENT_ICONS[a]}"/></svg>`;
// An image that falls back to the next source, and to the letter under it when none loads.
const pic = (src, next = '') => (src ? `<img src="${esc(src)}" alt="" loading="lazy"${next ? ` data-next="${esc(next)}"` : ''} onerror="if(this.dataset.next){this.src=this.dataset.next;this.removeAttribute('data-next')}else{this.parentNode.classList.remove('pic');this.remove()}">` : '');

// Brandfetch logos, hotlinked as Brandfetch asks (its client ID is public). A site's own icon is used when Brandfetch has none,
// and site builders' shared domains skip it, since there it would show the builder's logo.
let BRANDFETCH = '';
export const setBrandfetch = (id) => {
  BRANDFETCH = /^[A-Za-z0-9_-]{6,80}$/.test(id || '') ? id : '';
};
const BUILDERS = /(^|\.)(framer\.(website|app|ai|media|photos)|webflow\.io|vercel\.app|netlify\.app|github\.io|pages\.dev|workers\.dev|wixsite\.com|squarespace\.com|carrd\.co|notion\.site|super\.site|lovable\.app|replit\.app|web\.app|firebaseapp\.com|herokuapp\.com|onrender\.com|fly\.dev|myshopify\.com|typedream\.app|bolt\.host)$/;
const brandfetch = (domain, type = 'icon') => (BRANDFETCH && !BUILDERS.test(domain)
  ? `https://cdn.brandfetch.io/domain/${encodeURIComponent(domain)}/${type === 'icon' ? 'w/128/h/128' : 'h/64'}/fallback/404/${type}?c=${BRANDFETCH}` : '');
// Stand-ins for the headline's tiles while the library is small: the AI tools people build sites with.
const AI_LOGOS = ['chatgpt.com', 'claude.ai', 'gemini.google.com', 'cursor.com', 'v0.app', 'lovable.dev', 'perplexity.ai', 'windsurf.com', 'replit.com', 'bolt.new', 'mistral.ai', 'github.com'];
const siteName = (s) => esc(s.manifest.name || s.domain);
const tagline = (s) => {
  const { name, title = '', tagline } = s.manifest;
  if (tagline) return tagline;
  if (!name) return title;
  if (title.trim().toLowerCase() === name.toLowerCase()) return '';
  const rest = title.toLowerCase().startsWith(name.toLowerCase()) ? title.slice(name.length) : '';
  return /^\s*[|\-–—·:,]\s*\S/.test(rest) ? rest.replace(/^\s*[|\-–—·:,]\s*/, '') : title;
};
const mark = (s, base = `/f/${s.id}`) => {
  const own = s.manifest.logo ? `${base}/${s.manifest.logo}` : '';
  const brand = brandfetch(s.domain);
  return `<i class="mark${brand || own ? ' pic' : ''}">${initial(s.manifest.name || s.domain)}${brand ? pic(brand, own) : pic(own)}</i>`;
};
const agent = (a) => `<span>${agentIcon(a)}${a}</span>`;
const shot = (share, i = 0) => `/f/${share.id}/${share.manifest.sections[i].shot}`;

export function saveButton({ member, saved, share, section, here, text = false, small = false }) {
  const key = `${share}:${section}`;
  const on = saved && saved.has(key);
  const cls = `save${text ? ' text' : ''}${small ? ' small' : ''}`;
  const label = text ? `<span>${on ? 'Saved' : 'Save'}</span>` : '';
  if (!member) return `<a class="${cls}" href="${signinHref(here)}" title="Sign in to save" aria-label="Sign in to save">${I.save}${label}</a>`;
  return `<button type="button" class="${cls}${on ? ' on' : ''}" data-save="${key}" aria-pressed="${on}" title="Save" aria-label="Save">${I.save}${label}</button>`;
}

const copyCommand = (text = INSTALL) => `<button type="button" class="cmd" data-copy="${esc(text)}" aria-label="Copy the install command"><span><i>$</i> ${esc(text)}</span><b>${I.copy}${I.check}</b></button>`;

function header({ chrome, tab, member, here, admin, q, view, signin }) {
  if (admin) {
    return `<header class="hd"><div class="hd-in"><a class="brand" href="/admin">${LOGO}mori<small>review</small></a>
<nav class="hd-nav"><a href="/admin" class="${tab === 'review' ? 'on' : ''}">Review</a><a href="/discover">Library</a></nav>
<div class="hd-right">${tab === null ? '' : '<form class="signout" method="post" action="/admin/logout"><button>Sign out</button></form>'}</div></div></header>`;
  }
  const nav = (href, name, key) => `<a href="${href}" class="${tab === key ? 'on' : ''}">${name}</a>`;
  const who = member
    ? `<a class="ib" href="/saved" title="Saved" aria-label="Saved">${I.save}</a><details class="me"><summary aria-label="Account">${member.avatar ? `<img src="${esc(member.avatar)}" alt="" referrerpolicy="no-referrer">` : `<span class="av">${initial(member.name || member.email)}</span>`}</summary>
<div class="menu"><div class="who"><b>${esc(member.name || 'Signed in')}</b>${esc(member.email || '')}</div><a href="/saved">${I.save}Saved</a>${member.credits ? `<a class="cr" href="/account/billing">Credits<span>${member.credits.left} left</span></a>` : ''}<a href="/mcp">Connect your agent</a><form method="post" action="/signout"><button>Sign out</button></form></div></details>`
    : signin === false ? '' : `<a class="hd-link" href="${signinHref(here).replace('?', '?mode=login&amp;')}">Log in</a><a class="btn dark small" href="${signinHref(here)}">Sign up</a>`;
  if (chrome === 'home') {
    return `<header class="hd home"><div class="hd-in"><a class="brand" href="/">${LOGO}mori</a>
<nav class="hd-nav">${nav('/#rotoscoper', 'rotoscoper', 'rotoscoper')}${nav('/mcp', 'MCP', 'mcp')}${nav('/pricing', 'Pricing', 'pricing')}</nav>
<div class="hd-right"><button type="button" class="ib q" data-search aria-label="Search">${I.search}</button><a class="hd-icon" href="${GITHUB}" aria-label="rotoscoper on GitHub">${I.github}</a><span class="hd-sep"></span>${member ? who : `<a class="hd-link" href="/signin?mode=login&amp;next=/discover">Log in</a><a class="btn dark small join" href="/signin?next=/discover">Join for free</a>`}<button type="button" class="hd-burger" aria-label="Menu" aria-expanded="false" aria-controls="mnav"><span class="burger"><i></i><i></i></span></button></div></div></header>
<div class="mnav" id="mnav" hidden><nav class="mnav-links">${[['/discover', 'Browse the library'], ['/#rotoscoper', 'rotoscoper'], ['/mcp', 'MCP'], ['/pricing', 'Pricing'], [GITHUB, 'GitHub'], ...(member ? [['/saved', 'Saved']] : [])].map(([h, n], i) => `<a href="${h}" style="--i:${i}">${n}${I.right}</a>`).join('')}</nav>
<div class="mnav-acts">${member ? '<form method="post" action="/signout"><button class="btn line">Sign out</button></form>' : '<a class="btn dark" href="/signin?next=/discover">Join for free</a><a class="btn line" href="/signin?mode=login&amp;next=/discover">Log in</a>'}</div></div>`;
  }
  return `<header class="hd"><div class="hd-in"><a class="brand" href="/">${LOGO}mori</a>
<nav class="hd-nav">${nav('/discover', 'Discover', 'discover')}${nav('/#rotoscoper', 'rotoscoper', 'rotoscoper')}</nav>
<form class="hd-search" action="/discover" role="search">${I.search}${view === 'sections' ? '<input type="hidden" name="view" value="sections">' : ''}<input name="q" value="${esc(q || '')}" placeholder="Search sites and sections" aria-label="Search sites and sections" autocomplete="off" data-search><kbd>/</kbd></form>
<div class="hd-right"><button type="button" class="ib q" data-search aria-label="Search">${I.search}</button>${who}</div></div></header>`;
}

const SEARCH_DIALOG = `<div class="sd" hidden role="dialog" aria-modal="true" aria-label="Search"><div class="sd-back"></div><div class="sd-panel">
<form class="sd-field" action="/discover" role="search">${I.search}<input name="q" placeholder="Search sites, sections and types" autocomplete="off" aria-label="Search"><kbd>esc</kbd></form>
<div class="sd-body" role="listbox"></div></div></div>`;

const smallFooter = () => `<footer class="foot"><a href="/discover">Discover</a><a href="/#rotoscoper">rotoscoper</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="${GITHUB}">rotoscoper on GitHub</a><span>mori.now</span></footer>`;

const bigFooter = () => `<footer class="bigfoot"><nav><a href="/discover">Discover</a><a href="/discover?view=sections">Sections</a><a href="/#rotoscoper">rotoscoper</a><a href="/mcp">MCP</a><a href="/pricing">Pricing</a><a href="${GITHUB}">GitHub</a><a href="https://www.npmjs.com/package/rotoscoper">npm</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a><span>rotoscoper by mori · MIT licensed</span></nav><span class="word" aria-hidden="true">mori</span></footer>`;

export function layout({ title, body, tab = null, head = '', admin = false, member = null, here = '/', chrome = 'app', main = 'page', q = '', view = 'sites', signin = true, description = '', bare = false }) {
  const desc = description || 'rotoscoper is an agent skill that rebuilds a website from its link and measures it against the original. mori is the library of those rebuilds, running live, section by section, with their code.';
  const home = chrome === 'home';
  const content = `${header({ chrome, tab, member, here, admin, q, view, signin })}<main class="${home ? 'home' : main}">${body}</main>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:site_name" content="mori"><meta property="og:type" content="website"><meta property="og:image" content="https://mori.now/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="mori · every scroll, every hover, rebuilt to the frame"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0b0b0b" media="(prefers-color-scheme: dark)">
${admin ? '<meta name="robots" content="noindex">' : ''}<link rel="icon" href="${FAVICON}">${head}
<style>${CSS}</style></head><body>
${bare ? body : home ? `<div class="sheet">${content}</div>${bigFooter()}` : `${content}${smallFooter()}`}
${admin || bare ? '' : SEARCH_DIALOG}<button type="button" class="ib totop" aria-label="Back to top">${I.up}</button>${JS}${member ? SAVE_JS : ''}</body></html>`;
}

const ago = (t) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
};

const mb = (n) => `${(n / 2 ** 20).toFixed(1)} MB`;

function siteTile(s, { member, saved, here }) {
  const slides = s.manifest.sections.slice(0, 6);
  const many = slides.length > 1;
  return `<div class="tile sc"><div class="sc-box"><a class="sc-media" href="/s/${s.id}" aria-label="${esc(s.domain)}"><div class="sc-track">${slides.map((x, i) => `<div class="sc-slide"><img src="${shot(s, i)}" alt="${i ? '' : esc(s.domain)}" loading="lazy"></div>`).join('')}</div>${many ? `<div class="sc-dots">${slides.map((x, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}</a>
${many ? `<button type="button" class="sc-arrow prev" aria-label="Previous section" disabled>${I.left}</button><button type="button" class="sc-arrow next" aria-label="Next section">${I.right}</button>` : ''}
${saveButton({ member, saved, share: s.id, section: -1, here })}</div>
<a class="meta" href="/s/${s.id}">${mark(s)}<div><b>${siteName(s)}</b><span>${tagline(s) ? `${esc(tagline(s))} · ` : ''}${sectionCount(s.manifest)}</span></div></a></div>`;
}

function sectionTile({ share, section, i, kind }, { member, saved, here }) {
  const locked = !member && i >= FREE_SECTIONS;
  return `<div class="tile xc"><a class="xc-media" href="/s/${share.id}#section-${i}"><img src="/f/${share.id}/${section.shot}" alt="${esc(section.name)}" loading="lazy"></a>${saveButton({ member, saved, share: share.id, section: i, here })}
<a class="meta" href="/s/${share.id}#section-${i}"><div><b>${esc(section.name)}</b><span>${locked ? `<span class="lock">${I.lock} Members</span> · ` : ''}${esc(KIND_NAMES[kind] || '')} · ${siteName(share)}</span></div></a></div>`;
}

/* ---------- home ---------- */

const QUERIES = { hero: 'Hero sections', features: 'Feature grids', pricing: 'Pricing tables', faq: 'FAQ sections', footer: 'Footers', testimonials: 'Testimonials', logos: 'Logo walls', stats: 'Stats and numbers', team: 'Team pages', blog: 'Blog sections', contact: 'Contact forms', process: 'Process timelines', work: 'Work showcases', cta: 'Calls to action' };

const fill = (list, n) => (list.length ? Array.from({ length: Math.max(n, list.length) }, (_, i) => list[i % list.length]) : []);
const distinct = (list) => [...new Map(list.filter(Boolean).map((x) => [x.src, x])).values()];

const RUN = [
  ['1', 'Measured <b>9 sections</b> at desktop, tablet and phone, the intro frame by frame, scroll and hover.'],
  ['2', 'Built the header and the hero. <code>roto compare</code>: <b>14 rows</b> still off.'],
  ['3', 'Fixed those rows. Round 3: <b>no rows left</b> at any width. Next batch.'],
  ['✓', 'Shared to <b>mori.now</b>. It shows once it is reviewed.'],
];

export function homePage({ member = null, latest = [], kinds = [], categories = [], sample = [], stats = { sites: 0 } }) {
  const pics = distinct(sample);
  // The headline's three tiles turn over logos as Mobbin's turn over app icons: the library's sites first, then the AI tools
  // people build with, dealt one in three to each tile (each tile shuffles its own on the page).
  const sites = [...new Map(latest.map((s) => [s.domain, s])).values()];
  const ai = AI_LOGOS.filter((d) => !sites.some((s) => s.domain === d)).map((d) => brandfetch(d)).filter(Boolean);
  const logos = [...sites.map((s) => mark(s)), ...ai.map((src) => `<i class="mark pic"><img src="${esc(src)}" alt="" onerror="this.parentNode.remove()"></i>`)];
  const slot = (j) => {
    const mine = logos.filter((_, i) => i % 3 === j);
    if (!mine.length) return ' ';
    return `<span class="slot" style="--d:${1400 + 60 * j}ms" aria-hidden="true"><span class="slot-in"><button type="button" class="ic" tabindex="-1" aria-label="Show the next logo">${mine.join('')}</button></span></span>`;
  };
  const join = member ? '' : `<a class="btn dark" href="/signin?next=/discover">Join for free</a>`;
  const appCols = [
    ['Categories', categories.filter((c) => c.n && c.cat !== 'other').map((c) => c.name)],
    ['', categories.filter((c) => !c.n && c.cat !== 'other').map((c) => c.name)],
    ['Section types', kinds.filter((k) => k.kind !== 'other').map((k) => KIND_NAMES[k.kind])],
    ['', kinds.filter((k) => k.kind !== 'other').slice(5).map((k) => KIND_NAMES[k.kind])],
  ];
  const appCards = pics.slice(0, 18).map((x) => {
    const s = latest.find((y) => y.id === x.id);
    const name = s ? `${s.manifest.sections[x.i].name} · ${s.manifest.name || s.domain}` : '';
    return `<a href="/s/${x.id}#section-${x.i}" tabindex="-1"><span class="sh"><img src="${x.src}" alt="" loading="lazy"></span><p>${esc(name)}</p></a>`;
  }).join('');
  const sets = kinds.filter((k) => QUERIES[k.kind] && k.shots && k.shots.length).map((k) => ({ query: QUERIES[k.kind], shots: fill(k.shots, 8) }));
  const firstSet = sets[0] ? fill(sets[0].shots, 8) : [];
  const kindShot = (kind) => (kinds.find((k) => k.kind === kind) || {}).src;
  const mosaic = distinct(['hero', 'pricing', 'features', 'footer', 'faq', 'logos', 'stats', 'process', 'work'].map((k) => ({ src: kindShot(k) }))).slice(0, 4);
  const first = latest.find((s) => s.manifest.phone) || latest[0];
  // A section shot fills the Saved tile's 1.6:1 cards without zooming only when it is at least that tall: a strip of logos is not.
  const fits = (x) => {
    const s = latest.find((y) => y.id === x.id), sec = s && s.manifest.sections[x.i];
    return sec && sec.h / (parseInt(s.manifest.viewport, 10) || 1440) >= 0.6;
  };
  const tall = distinct(pics.filter(fits));
  const savedPics = [...tall.filter((x, k) => tall.findIndex((y) => y.id === x.id) === k), ...tall, ...pics.slice(3, 9)];
  const tiles = [
    ['/discover', 'Sites', `<div class="vis fan">${latest.slice(0, 3).reverse().map((s) => `<img src="${shot(s)}" alt="" loading="lazy">`).join('')}</div>`],
    ['/discover?view=sections', 'Sections', `<div class="vis"><div class="mosaic">${mosaic.map((x) => `<img src="${x.src}" alt="" loading="lazy">`).join('')}</div></div>`],
    ['/discover', 'Categories', `<div class="vis"><div class="cloud">${categories.filter((c) => c.cat !== 'other').sort((a, b) => b.n - a.n).slice(0, 12).map((c) => `<span class="${c.n ? '' : 'dim'}">${esc(c.name)}${c.n ? `<i>${c.n}</i>` : ''}</span>`).join('')}</div></div>`],
    [first ? `/s/${first.id}#live` : '/discover', 'Live, at three widths', first ? `<div class="vis devs"><img class="desk" src="${shot(first)}" alt="" loading="lazy">${first.manifest.phone ? `<img class="ph" src="/f/${first.id}/${first.manifest.phone}" alt="" loading="lazy">` : ''}</div>` : '<div class="vis"></div>'],
    [first ? `/s/${first.id}#code` : '/discover', 'The code', '<div class="vis"><div class="pane codev"><ul><li>index.html</li><li class="on">src/hero.js</li><li>src/motion.js</li><li>styles/site.css</li><li>assets/</li><li>ROTOSCOPER-NOTICE.md</li></ul><div>' + '<i style="width:62%"></i><i style="width:80%"></i><i style="width:45%"></i><i style="width:70%"></i><i style="width:58%"></i><i style="width:84%"></i><i style="width:38%"></i><i style="width:66%"></i><i style="width:74%"></i><i style="width:50%"></i>' + '</div></div></div>'],
    ['/saved', 'Saved', `<div class="vis saves">${distinct(savedPics).slice(0, 3).map((x) => `<div class="pane"><img src="${x.src}" alt="" loading="lazy"><b>${I.save}</b></div>`).join('')}</div>`],
  ];
  return layout({
    title: 'mori · every scroll, every hover, rebuilt',
    chrome: 'home',
    member,
    here: '/',
    body: `<section class="hero wrap">
<h1 class="hx" aria-label="Every scroll, every hover, rebuilt to the frame."><span class="hl" aria-hidden="true">Every${slot(0)}scroll,</span><span class="hl" aria-hidden="true">every${slot(1)}hover,</span><span class="hl" aria-hidden="true">rebuilt${slot(2)}to the frame.</span></h1>
<p class="sub">The library of websites rebuilt by coding agents with rotoscoper.<br>Each one runs live, section by section, with its code.</p>
<div class="ctas">${join}<a class="btn${member ? ' dark' : ''}" href="/discover">Browse the library ${I.arrow}</a></div>
</section>
<div class="wrap"><div class="demo" data-reveal><div class="demo-app" aria-hidden="true">
<div class="app-hd"><span class="brand">${LOGO}mori</span><nav><b>Discover</b><span>rotoscoper</span></nav><span class="app-q">${I.search}Search sites and sections</span><span class="app-me">${I.save}<i></i></span></div>
<div class="app-body"><div class="app-cols">${appCols.map(([h, list]) => `<div><h4>${h || '&nbsp;'}</h4>${list.slice(0, 5).map((x) => `<b>${esc(x)}</b>`).join('')}</div>`).join('')}</div>
<div class="app-bar"><div class="seg"><a>Sites</a><a class="on">Sections</a></div><span class="on">Latest</span><span>Most saved</span></div>
<div class="app-grid">${appCards}</div></div></div></div></div>
<div class="agents" aria-label="Works in any agent that reads Agent Skills">${AGENTS.map(agent).join('')}</div>

<section class="pb wrap"><h2 data-reveal>Rebuilding a site took guesswork.<br>Now it is measured.</h2>
<p class="says" data-reveal>Every agent can copy a screenshot. Then the scroll feels off, the intro runs late, and no one can say by how much. Every rebuild here was measured against its original until the numbers agreed.</p>
<div class="tw" data-sets="${esc(JSON.stringify(sets))}">${I.search}<span class="tw-text"></span><i class="caret"></i></div></section>
<div class="ticker"><div class="ticker-track">${[...firstSet, ...firstSet].map((x) => `<a href="/s/${x.id}#section-${x.i}" tabindex="-1"><img src="${x.src}" alt="" loading="lazy"></a>`).join('')}</div></div>

<section class="lib wrap"><h2 class="big" data-reveal>One library,<br>every part of a site.</h2>
<div class="lib-grid">${tiles.map(([href, name, vis]) => `<a class="lib-tile" href="${href}" data-reveal><b>${name}</b>${vis}</a>`).join('')}</div></section>

<section class="rs wrap" id="rotoscoper"><div><h2 class="big" data-reveal>Give your agent<br>rotoscoper.</h2>
<div class="rs-row" data-reveal>${copyCommand()}<small>Free and open source, MIT</small></div>
<div class="rs-agents" data-reveal>${AGENTS.map(agent).join('')}<span>and any agent that reads Agent Skills</span></div></div>
<div class="chat" data-reveal><div class="you">Rebuild https://example.com in this repo. Match its layout and motion on desktop, tablet and phone.</div>
${RUN.map(([n, t]) => `<div class="bot"><i>${n}</i><div>${t}</div></div>`).join('')}<small>An example run</small></div></section>

${mcpSection(kinds.find((k) => k.kind === 'pricing')?.shots || [])}

<div class="band"><div class="wrap">
<div class="proof" data-reveal><p>Partway through, one rebuild matched 23% of its original's layout. After the measure-and-fix rounds, 85%.</p>
<div class="nums"><div><b>84.5%</b><span>layout match, from 23.2%</span></div><div><b>92.7%</b><span>scroll match, from 15.9%</span></div><div><b>88.2%</b><span>timing match, from 0%</span></div></div>
<small>Kaviyan, a landing page template, early build against the finished one. <a href="${GITHUB}#benchmark">rotoscoper's benchmark</a></small></div></div></div>

<section class="end wrap"><h2 data-reveal>See how it moves.<br>Then build it.</h2><p data-reveal>rotoscoper started as a way to stop guessing at motion. mori is where the rebuilds land, for anyone to study.</p>
<div class="ctas">${join}<a class="btn${member ? ' dark' : ''}" href="/discover">Browse the library ${I.arrow}</a></div></section>`,
  });
}

/* ---------- discover ---------- */

export function discoverPage(result, { query, member = null, saved = new Set(), kinds = [], categories = [] }) {
  const { view, kind, cat, sort, q } = query;
  const here = discoverHref({ view, kind, cat, sort, q });
  const counts = result.counts;
  const total = view === 'sites' ? result.total : Object.values(counts).reduce((a, b) => a + b, 0);
  const found = kind ? counts[kind] || 0 : total;
  const noun = view === 'sites' ? 'site' : 'section';
  const cards = view === 'sites'
    ? result.shares.map((s) => siteTile(s, { member, saved, here })).join('')
    : result.items.map((x) => sectionTile(x, { member, saved, here })).join('');
  const chips = [['', 'All', total], ...KINDS.map(([k, name]) => [k, name, counts[k] || 0]).filter(([k, , n]) => n || k === kind)]
    .map(([k, name, n]) => `<a data-nav href="${discoverHref({ view, kind: k, cat, sort, q })}" class="${k === kind ? 'on' : ''}">${esc(name)}<span>${n}</span></a>`).join('');
  const sorts = SORTS[view].map(([k, name]) => `<a data-nav href="${discoverHref({ view, kind, cat, sort: k, q })}" class="${k === sort ? 'on' : ''}">${name}</a>`).join('');
  const seg = ['sites', 'sections'].map((v) => `<a data-nav href="${discoverHref({ view: v, kind, cat, sort, q })}" class="${v === view ? 'on' : ''}">${v === 'sites' ? 'Sites' : 'Sections'}</a>`).join('');
  const listed = categories.filter((c) => c.cat !== 'other').sort((a, b) => b.n - a.n);
  const catPick = `<details class="pick"><summary>${cat ? esc(CATEGORY_NAMES[cat]) : 'Category'}${I.down}</summary><div class="menu"><a data-nav href="${discoverHref({ view, kind, sort, q })}" class="${cat ? '' : 'on'}">All categories</a>${categories.filter((c) => c.n || c.cat === cat).map((c) => `<a data-nav href="${discoverHref({ view, kind, cat: c.cat, sort, q })}" class="${c.cat === cat ? 'on' : ''}">${esc(c.name)}<span>${c.n}</span></a>`).join('')}</div></details>`;
  const shown = kinds.filter((k) => k.kind !== 'other');
  const col = (title, links) => `<div class="dx-col"><h3>${title}</h3>${links.join('')}</div>`;
  const catLink = (c) => `<a href="${discoverHref({ cat: c.cat })}" class="${c.n ? '' : 'zero'}">${esc(c.name)}${c.n ? `<sup>${c.n}</sup>` : ''}</a>`;
  const kindLink = (k) => `<a href="${discoverHref({ view: 'sections', kind: k.kind })}">${esc(KIND_NAMES[k.kind])}<sup>${k.n}</sup></a>`;
  const filtered = q || kind || cat;
  const what = [cat ? CATEGORY_NAMES[cat] : '', kind ? KIND_NAMES[kind] : ''].filter(Boolean).join(' · ');
  const heading = filtered
    ? `<div class="dx-head"><h1>${q ? `“${esc(q)}”` : `${esc(what)} ${view === 'sites' ? 'sites' : 'sections'}`}</h1><p>${plural(found, noun)}${q && what ? ` in ${esc(what)}` : ''} · <a data-nav href="${discoverHref({ view })}">Clear</a></p></div>`
    : `<section class="dx-top" aria-label="Browse">${col('Categories', listed.slice(0, 5).map(catLink))}${col('', listed.slice(5, 10).map(catLink))}${col('Section types', shown.slice(0, 5).map(kindLink))}${col('', shown.slice(5, 10).map(kindLink))}</section>`;
  const empty = filtered
    ? `<div class="empty"><b>Nothing here yet</b>Try another word, category or type. <a data-nav href="${discoverHref({ view })}" style="text-decoration:underline">See everything</a></div>`
    : `<div class="empty"><b>Nothing shared yet</b>Run <code>npx rotoscoper share</code> after a rebuild.</div>`;
  const next = result.next ? `<div class="pager"><a class="btn" data-more href="${discoverHref({ view, kind, cat, sort, q, page: result.next })}">Load more</a></div>` : '';
  const title = `${q ? `“${q}” · ` : ''}${what ? `${what} ` : ''}${view === 'sites' ? 'Sites' : 'Sections'} · Discover · mori`;
  return layout({
    title,
    tab: 'discover',
    member,
    here,
    main: 'app',
    q,
    view,
    description: 'Websites rebuilt with rotoscoper, running live, whole or section by section: browse by category and section type, and search.',
    body: `<div id="library">${heading}
<div class="dx-bar"><div class="seg">${seg}</div><span class="vr"></span><nav class="sorts" aria-label="Sort">${sorts}</nav>${catPick}<span class="dx-count">${plural(found, noun)}</span></div>
<div class="chips" aria-label="Section type">${chips}</div>
${cards ? `<div class="grid" id="results">${cards}</div>` : `<div id="results"></div>${empty}`}${next}</div>`,
  });
}

export function savedPage(items, { member }) {
  const all = new Set(items.map((y) => `${y.share.id}:${y.i}`));
  const sites = items.filter((x) => x.i < 0).map((x) => siteTile(x.share, { member, saved: all, here: '/saved' })).join('');
  const sections = items.filter((x) => x.i >= 0).map((x) => sectionTile(x, { member, saved: all, here: '/saved' })).join('');
  return layout({
    title: 'Saved · mori',
    member,
    here: '/saved',
    main: 'app',
    body: `<div class="dx-head"><h1>Saved</h1><p>What you saved, newest first.</p></div>
${!sites && !sections ? '<div class="empty"><b>Nothing saved yet</b>Press the bookmark on a site or a section to keep it here. <a href="/discover" style="text-decoration:underline">Browse the library</a></div>' : ''}
${sections ? `<h2 style="margin-top:12px">Sections</h2><div class="grid">${sections}</div>` : ''}
${sites ? `<h2 style="margin-top:48px">Sites</h2><div class="grid">${sites}</div>` : ''}
<div class="note">Signed in as ${esc(member.email || member.name)}. <form method="post" action="/account/delete" style="display:inline" onsubmit="return confirm('Delete your account and everything you saved, for good?')"><button class="btn small line">Delete my account</button></form> · <a href="/privacy">Privacy</a></div>`,
  });
}

export function termsPage({ member }) {
  return layout({
    title: 'Terms · mori',
    member,
    here: '/terms',
    body: `<h1>Terms</h1><div class="prose">
<h2>What the gallery is</h2><p>mori is a collection of websites rebuilt with rotoscoper, each sent by the person who rebuilt it, for study and reference.</p>
<h2>Sending a rebuild</h2><p>Using the rotoscoper skill means you agree that the rebuilds it finishes are sent here, for study and reference; you can keep one out by saying so or by setting <code>ROTO_SHARE=0</code>. What you send must hold no one's private data or secrets, and must not be made to deceive anyone. Every share is reviewed before it goes public. The gallery may refuse, hide or remove anything at any time, and refuses a domain whose owner asked to stay out.</p>
<h2>Using what is here</h2><p>The rebuilds and their code are for study and reference. Each original's design, images, fonts, videos, text and logos belong to its owners, and the gallery gives you no right to them: replace them with your own before you publish anything made from a rebuild. Do not use the gallery to copy a site and pass it off as yours.</p>
<h2>Taking a page down</h2><p>If you own a site shown here, press "Report this page" on its page and say so. The page is hidden at once, removed once checked, and its domain can be refused from then on.</p>
<h2>Accounts</h2><p>Signing in is free, and you can delete your account at any time from the Saved page. What the gallery keeps is on the <a href="/privacy">privacy</a> page.</p>
<h2>No warranty</h2><p>The gallery and everything in it come as they are, with no warranty, and the gallery is not liable for how anyone uses them.</p>
<p>Questions go to <a href="${GITHUB}/issues">rotoscoper's issues on GitHub</a>.</p></div>`,
  });
}

// Pricing. Plans give credits each month; taking a site's code costs credits (credits.js holds the numbers).
// Free is what runs today; Pro, Team and extra credits are announced without checkout, so their buttons wait.
const PLAN_CARDS = [
  { key: 'free', for: 'For trying it out', unit: 'forever', cta: 'join',
    head: '', list: [`${plural(PLANS.free.credits, 'credit')} a month to try it`, 'Every site and section, live and searchable', 'Save sites and sections', 'mori MCP for your agents', 'rotoscoper skill, free and open source'] },
  { key: 'pro', for: 'For people who build with agents', unit: 'per month', tag: 'Popular',
    head: 'Everything in Free, plus', list: [`${plural(PLANS.pro.credits, 'credit')} a month`, ['Collections to sort what you save', 'Soon'], ['Early access to new rebuilds', 'Soon']] },
  { key: 'team', for: 'For teams and studios', unit: 'per member/month',
    head: 'Everything in Pro, plus', list: [`${plural(PLANS.team.credits, 'credit')} a month per member`, ['Invite teammates', 'Soon'], ['Shared collections and notes', 'Soon'], ['One bill for the team', 'Soon']] },
];
const PRICE_FAQ = [
  ['What is a credit?', `A section's code (a hero, a pricing table, a footer) costs ${plural(SECTION_COST, 'credit')}: its markup and just the CSS it needs, in one file. A whole site's code costs ${plural(SECTION_COST, 'credit')} per section, at most ${plural(SITE_CAP * SECTION_COST, 'credit')}. It is the same on mori and through the MCP, and what you take stays open to you for ${OWN_DAYS} days. Searching, screenshots, the live views and saving use no credits.`],
  ['Why credits and not unlimited?', 'Each rebuild is someone\'s careful work, measured against its original. Credits let you take what you need for a project while keeping the library from being copied off in bulk.'],
  ['Do credits carry over?', `A plan's monthly credits renew on the 1st of each month (UTC) and unused ones do not carry over. Extra credits never expire and are spent after the monthly ones.`],
  ['How do I change or cancel my plan?', 'From <a href="/account/billing">your account</a>: change plan, seats or card, or cancel, and the plan runs to the end of what you paid for.'],
  ['What does Team add?', `${plural(PLANS.team.credits, 'credit')} a month for each member you pay for, in one pool, and one bill. Inviting teammates into the pool comes soon.`],
  ['What is the mori MCP?', 'A server your coding agent connects to, so it can search the library, look at sections and read a rebuild\'s code while it builds. It is on every plan and spends the same credits. <a href="/mcp">Set it up</a>.'],
  ['Is rotoscoper free?', 'Yes. rotoscoper is MIT licensed and runs inside your own coding agent, so the model it uses is billed by your agent, not by mori. Sharing a rebuild with <code>roto share</code> is free too.'],
];

export function pricingPage({ member = null, billing = false }) {
  const price = (p, k) => `$${p[k]}`;
  const item = (x) => {
    const [text, tag] = Array.isArray(x) ? x : [x, ''];
    return `<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg><span>${text}</span>${tag ? `<em>${tag}</em>` : ''}</li>`;
  };
  const mine = member && member.credits ? member.credits.plan : null;
  const cls = (c) => `btn${c.tag ? ' dark' : ' line'}`;
  const cta = (c) => {
    if (c.cta === 'join') return member ? `<a class="btn line" href="/discover">${mine === 'free' ? 'Your plan · browse' : 'Browse the library'}</a>` : '<a class="btn line" href="/signin?next=/discover">Join for free</a>';
    if (!billing) return `<button type="button" class="${cls(c)}" disabled>Coming soon</button>`;
    if (!member) return `<a class="${cls(c)}" href="/signin?next=/pricing">Get ${PLANS[c.key].name}</a>`;
    if (mine === c.key) return '<form method="post" action="/billing/portal"><button class="btn line">Your plan · manage</button></form>';
    return `<form method="post" action="/billing/checkout"><input type="hidden" name="kind" value="plan"><input type="hidden" name="plan" value="${c.key}"><input type="hidden" name="period" value="yearly" data-period><button class="${cls(c)}">${mine && mine !== 'free' ? 'Switch' : 'Get'} ${PLANS[c.key].name}</button></form>`;
  };
  const packCta = !billing ? '<button type="button" class="btn line" disabled>Coming soon</button>'
    : member ? '<form method="post" action="/billing/checkout"><input type="hidden" name="kind" value="pack"><button class="btn line">Buy credits</button></form>' : '<a class="btn line" href="/signin?next=/pricing">Buy credits</a>';
  const cards = PLAN_CARDS.map((c) => {
    const p = PLANS[c.key];
    return `<div class="plan${c.tag ? ' hot' : ''}" data-reveal><div class="plan-top"><h3>${p.name}${c.tag ? `<i>${c.tag}</i>` : ''}</h3><p>${c.for}</p></div>
<div class="plan-price"><b data-yearly="${price(p, 'yearly')}" data-monthly="${price(p, 'monthly')}">${price(p, 'yearly')}</b><span>${c.unit}${p.yearly ? '<small data-yearly="billed yearly" data-monthly="billed monthly">billed yearly</small>' : ''}</span></div>
${cta(c)}${c.head ? `<h4>${c.head}</h4>` : ''}<ul>${c.list.map(item).join('')}</ul></div>`;
  }).join('');
  const save = Math.max(...['pro', 'team'].map((k) => Math.round((1 - PLANS[k].yearly / PLANS[k].monthly) * 100)));
  const steps = [
    ['Free', 'Search and look', 'Every site and section, with screenshots and live views.'],
    [plural(SECTION_COST, 'credit'), 'Take a section', 'Its markup and the CSS it needs, ready to drop into your page.'],
    [`Up to ${SITE_CAP}`, 'Or the whole site', `${plural(SECTION_COST, 'credit')} per section, never more than ${plural(SITE_CAP * SECTION_COST, 'credit')}, every file included.`],
    [`${OWN_DAYS} days`, 'Keep it open', 'Take it again, download it or let your agent read it, at no cost.'],
  ];
  return layout({
    title: 'Pricing · mori',
    chrome: 'home',
    member,
    here: '/pricing',
    tab: 'pricing',
    description: `mori is free to browse. Taking a site's code costs a credit, and every plan, the free one too, gives credits each month.`,
    body: `<section class="pr wrap"><h1 class="pr-h">Build like<br>the original.</h1>
<p class="sub">Browse for free. Take a section's code for ${plural(SECTION_COST, 'credit')}.<br>Every plan gives credits each month.</p>
<div class="pr-bill" role="group" aria-label="Billing"><div class="seg"><button type="button" class="on" data-bill="yearly" aria-pressed="true">Yearly</button><button type="button" data-bill="monthly" aria-pressed="false">Monthly</button></div><span>Save up to ${save}% yearly</span></div>
<div class="plans">${cards}</div>
<div class="pack" data-reveal><div><b>Extra credits</b><span>${plural(PACK.credits, 'credit')} for $${PACK.price}, on any plan. They never expire.</span></div>${packCta}</div>
<p class="pr-note">${billing ? 'Prices in US dollars, before any tax. Payments by Stripe; cancel any time from your account.' : 'Prices in US dollars. Paid plans and extra credits open soon: nothing is charged today.'}</p></section>
<section class="pr-how wrap"><h2 class="big" data-reveal>How credits work</h2><div class="how">${steps.map(([tag, h, p]) => `<div data-reveal><i>${tag}</i><b>${h}</b><p>${p}</p></div>`).join('')}</div></section>
<section class="pr-faq wrap"><h2 class="big" data-reveal>Questions</h2><div class="faq">${PRICE_FAQ.map(([q, a]) => `<details data-reveal><summary>${q}<i class="pm" aria-hidden="true"></i></summary><p>${a}</p></details>`).join('')}</div></section>
<section class="end wrap"><h2 data-reveal>See how it moves.<br>Then build it.</h2><div class="ctas"><a class="btn dark" href="/discover">Browse the library ${I.arrow}</a></div></section>`,
  });
}

export function billingPage({ member, account, billing, done }) {
  const c = member.credits;
  const plan = PLANS[c.plan];
  const thanks = done === 'plan' ? 'Thank you. Your plan starts as soon as Stripe confirms the payment, usually within a few seconds: refresh if it does not show yet.'
    : done === 'pack' ? 'Thank you. Your credits arrive as soon as Stripe confirms the payment, usually within a few seconds.' : '';
  return layout({
    title: 'Billing · mori',
    member,
    here: '/account/billing',
    body: `<div class="bill">${thanks ? `<div class="flash">${thanks}</div>` : ''}<h1>Plan and credits</h1>
<div class="bill-grid"><div><span>Plan</span><b>${plan.name}${c.plan === 'team' ? ` · ${plural(c.seats, 'seat')}` : ''}</b></div><div><span>Credits left</span><b>${c.left}</b><small>${c.monthly} of ${c.allowance} this month, ${c.extra} extra</small></div><div><span>Monthly credits renew</span><b>${new Date(c.resets).toISOString().slice(0, 10)}</b></div></div>
<div class="bill-acts">${account.stripe_customer && billing ? '<form method="post" action="/billing/portal"><button class="btn dark">Manage plan and payment</button></form>' : '<a class="btn dark" href="/pricing">See plans</a>'}${billing ? '<form method="post" action="/billing/checkout"><input type="hidden" name="kind" value="pack"><button class="btn line">Buy extra credits</button></form>' : ''}</div>
<p class="hint">A section's code costs ${plural(SECTION_COST, 'credit')}, a whole site's at most ${plural(SITE_CAP * SECTION_COST, 'credit')}. <a href="/pricing">How credits work</a></p>
<p class="hint">Account id <code>${esc(account.id)}</code>: give it when you write to us about a payment.</p></div>`,
  });
}

export function privacyPage({ member }) {
  return layout({
    title: 'Privacy · mori',
    member,
    here: '/privacy',
    body: `<h1>Privacy</h1><div class="prose">
<p>When you sign in with GitHub or Google, the gallery keeps your name, email address and picture from that account, the sites and sections you save, and which rebuilds' code you took and when (to count your credits). When you connect an agent to the mori MCP, it keeps which app you allowed, and its sign-in tokens only as one-way hashes. It uses them only to run your account. It sells and shares none of it, and sends you no email.</p>
<p>When you send a rebuild with <code>roto share</code>, the gallery keeps what you send and a one-way hash of your network address, to limit how much one place can send. Nothing is public until it is reviewed.</p>
<p>The gallery sets only the cookies that keep you signed in. It has no ads and no trackers.</p>
<p>You can delete your account and everything kept about it at any time from the <a href="/saved">Saved</a> page. Questions go to <a href="${GITHUB}/issues">rotoscoper's issues on GitHub</a>.</p></div>`,
  });
}

// The sign-in page's logo row, as Mobbin's: grey wordmarks, or the icon and name when Brandfetch is off or has none.
const WORDMARKS = [['Claude Code', 'claude.ai'], ['Codex', 'openai.com'], ['Cursor', 'cursor.com'], ['Gemini CLI', 'google.com']];
const wordmark = ([a, domain]) => {
  const src = brandfetch(domain, 'logo');
  const plain = `${agentIcon(a)}${esc(a)}`;
  return src ? `<span class="wm" title="${esc(a)}"><img src="${src}" alt="${esc(a)}" loading="lazy" onerror="this.parentNode.innerHTML=this.parentNode.dataset.plain" ></span>`.replace('class="wm"', `class="wm" data-plain="${esc(plain)}"`) : `<span class="wm">${plain}</span>`;
};

export function signinPage({ providers, next, failed, shots = [], login = false, email = null, error = null }) {
  const icons = { github: I.github, google: I.google };
  const by = new Map(providers.map((p) => [p.key, p]));
  const button = (key, cls, hint = null) => (by.has(key) ? `<a class="pbtn ${cls}" href="/auth/${key}?next=${encodeURIComponent(next)}${hint ? `&amp;hint=${encodeURIComponent(hint)}` : ''}"><span>${icons[key]}Continue with ${esc(by.get(key).name)}</span></a>` : '');
  const there = `/signin?${login ? '' : 'mode=login&'}next=${encodeURIComponent(next)}`;
  const pics = distinct(shots);
  const rows = pics.length ? Array.from({ length: 10 }, (_, r) => {
    const turn = (r * 5) % pics.length;
    const row = fill(pics.slice(turn).concat(pics.slice(0, turn)), 6).slice(0, 6);
    return `<div class="su-row ${r % 2 ? 'su-bwd' : 'su-fwd'}">${row.map((x) => `<div class="su-tile"><img src="${x.src}" alt="" loading="lazy" draggable="false"></div>`).join('')}</div>`;
  }).join('') : '';
  const none = providers.length ? '' : '<p class="su-err">Sign-in is not switched on yet.</p>';
  // Step two, for an address that is not a Gmail one: which account it belongs to.
  const auth = email
    ? `<div class="su-auth"><div class="su-who"><span>${esc(email)}</span><a href="${esc(`/signin?${login ? 'mode=login&' : ''}next=${encodeURIComponent(next)}`)}">Change</a></div>
<section class="su-oauth">${button('google', 'pbtn-line', email)}${button('github', 'pbtn-dark')}</section>${none}
<p class="su-terms">By continuing, you agree to mori’s <a href="/terms">Terms of Service</a> and <a href="/privacy">Privacy Policy</a>.</p></div>`
    : `<div class="su-auth">${failed || error ? `<p class="su-err">${esc(error || 'That sign-in did not go through. Try again.')}</p>` : ''}
<section class="su-oauth">${button('google', 'pbtn-line')}${button('github', 'pbtn-line')}</section>${none}
<div class="su-or"><hr><span>or</span><hr></div>
<form class="su-form" method="post" action="/signin" novalidate><input type="hidden" name="next" value="${esc(next)}">${login ? '<input type="hidden" name="mode" value="login">' : ''}
<input class="su-input" type="email" name="email" placeholder="Enter email address" aria-label="Email" autocomplete="email" autofocus required>
<button type="submit" class="pbtn pbtn-dark"><span>Continue</span></button>
<p class="su-terms">By continuing, you agree to mori’s <a href="/terms">Terms of Service</a> and <a href="/privacy">Privacy Policy</a>.</p></form></div>`;
  return layout({
    title: `${login ? 'Log in' : 'Sign up'} · mori`,
    here: next,
    bare: true,
    body: `<main class="su"><section class="su-left"><div class="su-in">
<a class="su-logo" href="/" aria-label="mori home">${LOGO}</a>
<div><h1 class="su-h">${login ? 'Log in to mori' : 'Create your free account'}</h1>
<p class="su-sub">${email ? 'Continue with the account this address belongs to.' : login ? 'Welcome back. Continue with the account you joined with.' : 'Create your free account to see every rebuild running live, section by section. No credit card required.'}</p></div>
${auth}
<p class="su-login">${login ? `Don’t have an account? <a href="${esc(there)}">Sign up</a>` : `Already have an account? <a href="${esc(there)}">Log in</a>`}</p>
<div class="su-trust"><p>Rebuilds made with</p><div class="su-logos">${WORDMARKS.map(wordmark).join('')}</div></div>
</div></section>
<section class="su-right" aria-hidden="true"><div class="su-rows">${rows}</div></section></main>`,
  });
}

/* ---------- one rebuild ---------- */

const VIEW_JS = `<script>
(() => {
  const root = document.querySelector('[data-site]');
  if (!root) return;
  const live = root.dataset.live;
  const vw = +root.dataset.vw, vh = +root.dataset.vh;
  const tabs = [...root.querySelectorAll('[data-tab]')];
  const panes = [...root.querySelectorAll('[data-pane]')];
  const tools = [...root.querySelectorAll('[data-for]')];
  const fit = (box, frame, width, height) => {
    const scale = Math.min(1, box.clientWidth / width);
    frame.style.width = width + 'px';
    frame.style.height = height + 'px';
    frame.style.transform = 'scale(' + scale + ')';
    return scale;
  };

  let liveOn = false;
  const startLive = () => {
    const stage = root.querySelector('.stage-live');
    if (liveOn || !stage || !live) return;
    liveOn = true;
    const frame = stage.querySelector('iframe');
    const dev = stage.querySelector('.dev');
    const view = stage.querySelector('.dev-view');
    let size = [vw, vh];
    // what the frame around the page takes, [width, height]: the browser bar, or a bezel (and the phone's status bar).
    // Kept in step with .dev in ui.js; read from here, not measured, because the frame is mid-transition when it changes.
    const chrome = { desktop: [0, 41], tablet: [32, 32], phone: [22, 56] };
    const layout = () => {
      const cs = getComputedStyle(stage);
      const [chromeW, chromeH] = chrome[dev.dataset.kind] || chrome.desktop;
      const aw = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - chromeW;
      const ah = innerHeight - 200 - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - chromeH;
      const tall = dev.dataset.kind !== 'desktop';
      const scale = Math.min(1, aw / size[0], tall ? Math.max(ah, 360) / size[1] : 1);
      view.style.width = Math.round(size[0] * scale) + 'px';
      view.style.height = Math.round(size[1] * scale) + 'px';
      frame.style.width = size[0] + 'px';
      frame.style.height = size[1] + 'px';
      frame.style.transform = 'scale(' + scale + ')';
    };
    let swap;
    root.querySelectorAll('[data-device]').forEach((b) => b.addEventListener('click', () => {
      if (b.classList.contains('on')) return;
      root.querySelectorAll('[data-device]').forEach((x) => x.classList.toggle('on', x === b));
      size = b.dataset.device.split('x').map(Number);
      clearTimeout(swap);
      stage.classList.add('swapping');
      swap = setTimeout(() => {
        dev.dataset.kind = b.dataset.kind;
        layout();
        swap = setTimeout(() => stage.classList.remove('swapping'), 380);
      }, 140);
    }));
    frame.src = live;
    addEventListener('resize', layout);
    layout();
  };
  const show = (name) => {
    tabs.forEach((t) => t.classList.toggle('on', t.dataset.tab === name));
    panes.forEach((p) => (p.hidden = p.dataset.pane !== name));
    tools.forEach((t) => (t.hidden = t.dataset.for !== name));
    if (name === 'live') startLive();
    if (name === 'code') loadCode();
  };
  const first = live ? 'live' : 'sections';
  tabs.forEach((t) => t.addEventListener('click', () => { show(t.dataset.tab); history.replaceState(null, '', t.dataset.tab === first ? location.pathname + location.search : '#' + t.dataset.tab); }));

  // the type picker hides the sections of other types
  const secs = [...root.querySelectorAll('.sec')];
  const count = root.querySelector('[data-count]');
  root.querySelectorAll('[data-kind-pick]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.kindPick;
    secs.forEach((s) => (s.hidden = k && s.dataset.kind !== k));
    root.querySelectorAll('[data-kind-pick]').forEach((x) => x.classList.toggle('on', x === b));
    const pick = b.closest('details');
    pick.querySelector('summary b').textContent = b.dataset.name;
    pick.open = false;
    if (count) count.textContent = secs.filter((s) => !s.hidden).length + ' sections';
  }));

  // one section at a time, running, in a viewer
  const vwr = document.querySelector('.vw');
  let at = -1, close = null;
  const openSection = (box, sec) => {
    if (!live) return null;
    const y = +sec.dataset.y;
    const frame = document.createElement('iframe');
    frame.title = 'Live section';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups');
    frame.style.opacity = '0';
    frame.src = live;
    box.appendChild(frame);
    let shift = 0;
    const layout = () => { frame.style.transform = 'scale(' + fit(box, frame, vw, vh) + ') translateY(' + -shift + 'px)'; };
    layout();
    addEventListener('resize', layout);
    const placed = (e) => {
      if (e.source !== frame.contentWindow || !e.data) return;
      if (typeof e.data.rotoAt === 'number') { shift = Math.max(0, y - e.data.rotoAt); layout(); }
      if (typeof e.data.rotoWheel === 'number') vwr.querySelector('.vw-stage').scrollBy(0, e.data.rotoWheel);
    };
    addEventListener('message', placed);
    let ready = 0;
    frame.addEventListener('load', () => {
      frame.contentWindow.postMessage({ rotoSection: { y, h: +sec.dataset.h } }, new URL(live).origin);
      ready = setTimeout(() => (frame.style.opacity = '1'), 1500);
    });
    return () => { clearTimeout(ready); removeEventListener('resize', layout); removeEventListener('message', placed); frame.remove(); };
  };
  // a section's own code, shown in the viewer: the file when it is open to you, otherwise what taking it costs
  const codeText = new Map();
  const kb = (n) => (n >= 1024 ? Math.round(n / 1024) + ' KB' : n + ' bytes');
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const showCode = (sec, i) => {
    const stage = vwr.querySelector('.vw-stage');
    if (!sec.hasAttribute('data-code-open')) {
      stage.innerHTML = root.querySelector('template.code-gate').innerHTML.replace('NEXT', encodeURIComponent(location.pathname + '#section-' + i + '-code')).replace('IDX', i).replace('SIZE', kb(+sec.dataset.codeSize || 0));
      return;
    }
    const name = sec.dataset.code.split('/').pop();
    stage.innerHTML = '<div class="vw-code"><div class="vw-code-bar"><span>' + esc(name) + ' · ' + kb(+sec.dataset.codeSize || 0) + ' · markup and CSS</span><button type="button" class="btn small" data-copy-code>Copy</button><a class="btn small" href="' + sec.dataset.code + '" download="' + esc(name) + '">Download</a></div><pre class="source">Loading…</pre></div>';
    const out = stage.querySelector('pre');
    const fill = (t) => { out.textContent = t; };
    if (codeText.has(i)) return fill(codeText.get(i));
    fetch(sec.dataset.code).then((r) => (r.ok ? r.text() : Promise.reject(r.status))).then((t) => { codeText.set(i, t); if (at === i) fill(t); }).catch(() => fill('The code could not be loaded: try again.'));
  };
  const setMode = (sec, i, mode) => {
    const seg = vwr.querySelector('.vw-mode');
    seg.hidden = !sec.dataset.code;
    seg.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    if (seg._place) seg._place(true);
    if (mode === 'code') {
      if (close) close();
      close = null;
      showCode(sec, i);
    }
    history.replaceState(null, '', '#section-' + i + (mode === 'code' ? '-code' : ''));
  };
  const view = (i, mode) => {
    const sec = secs[i];
    if (!sec || !vwr) return;
    if (close) close();
    close = null;
    at = i;
    const locked = sec.hasAttribute('data-locked');
    vwr.querySelector('.vw-name').textContent = sec.dataset.name;
    vwr.querySelector('.vw-sub').textContent = sec.dataset.sub;
    const save = sec.querySelector('.save');
    vwr.querySelector('.vw-save').innerHTML = save ? save.outerHTML.replace('class="save', 'class="save text') : '';
    const t = vwr.querySelector('.vw-save span');
    if (!t && save) vwr.querySelector('.vw-save .save').insertAdjacentHTML('beforeend', '<span>' + (save.classList.contains('on') ? 'Saved' : 'Save') + '</span>');
    const stage = vwr.querySelector('.vw-stage');
    const h = Math.min(+sec.dataset.h, vh);
    const maxW = Math.min(stage.clientWidth || innerWidth, (innerHeight - 140) * vw / h);
    stage.innerHTML = '<div class="window' + (locked ? ' locked' : '') + '" style="aspect-ratio:' + vw + '/' + h + ';max-width:' + Math.max(320, Math.round(maxW)) + 'px"><img src="' + sec.dataset.shot + '" alt=""></div>';
    const box = stage.firstChild;
    if (locked) box.insertAdjacentHTML('beforeend', root.querySelector('template.gate').innerHTML.replace('NEXT', encodeURIComponent(location.pathname + '#section-' + i)));
    else close = openSection(box, sec);
    vwr.querySelector('.vw-nav.prev').disabled = !secs.slice(0, i).some((s) => !s.hidden);
    vwr.querySelector('.vw-nav.next').disabled = !secs.slice(i + 1).some((s) => !s.hidden);
    vwr.hidden = false;
    document.body.classList.add('locked');
    setMode(sec, i, mode === 'code' && sec.dataset.code ? 'code' : 'preview');
  };
  const step = (d) => { for (let i = at + d; i >= 0 && i < secs.length; i += d) if (!secs[i].hidden) return view(i); };
  const shut = () => {
    if (close) close();
    close = null;
    vwr.hidden = true;
    document.body.classList.remove('locked');
    history.replaceState(null, '', location.pathname + location.search);
  };
  if (vwr) {
    secs.forEach((s, i) => s.querySelector('.shot').addEventListener('click', () => view(i)));
    vwr.querySelector('.vw-back').addEventListener('click', shut);
    vwr.querySelector('.vw-x').addEventListener('click', shut);
    vwr.querySelector('.vw-nav.prev').addEventListener('click', () => step(-1));
    vwr.querySelector('.vw-nav.next').addEventListener('click', () => step(1));
    vwr.querySelector('.vw-mode').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]');
      if (!b || b.classList.contains('on')) return;
      if (b.dataset.mode === 'code') setMode(secs[at], at, 'code'); else view(at);
    });
    vwr.addEventListener('click', (e) => {
      const b = e.target.closest('[data-copy-code]');
      if (!b || !codeText.has(at)) return;
      navigator.clipboard.writeText(codeText.get(at)).then(() => { b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1500); });
    });
    secs.forEach((s, i) => { const b = s.querySelector('[data-code-view]'); if (b) b.addEventListener('click', () => view(i, 'code')); });
    addEventListener('keydown', (e) => {
      if (vwr.hidden) return;
      if (e.key === 'Escape') shut();
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
  }

  const hash = location.hash.match(/^#section-([0-9]+)(-code)?$/);
  if (location.hash === '#live' || location.hash === '#preview') show('live');
  else if (location.hash === '#code') show('code');
  else if (location.hash === '#sections' || hash) show('sections');
  else show(first);
  if (hash) view(+hash[1], hash[2] ? 'code' : 'preview');

  // taking the code spends a credit, then the page opens on its code
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-take]');
    if (!b || b.disabled) return;
    b.disabled = true;
    fetch('/api/take', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ share: b.dataset.take, section: +(b.dataset.section || -1) }) }).then((r) => {
      const i = +(b.dataset.section || -1);
      if (r.ok && i >= 0 && secs[i]) {
        secs[i].setAttribute('data-code-open', '');
        const card = secs[i].querySelector('[data-code-view]');
        if (card) { card.classList.add('on'); card.lastChild.textContent = 'Code'; }
        r.json().then((d) => { document.querySelectorAll('[data-take-note]').forEach((n) => { n.textContent = 'You have ' + d.left + ' credit' + (d.left === 1 ? '' : 's') + ' left.'; }); });
        if (at === i && !vwr.hidden) showCode(secs[i], i);
        return;
      }
      if (r.ok) { location.hash = '#code'; location.reload(); return; }
      b.disabled = false;
      const note = document.querySelector('[data-take-note]');
      const msg = r.status === 402 ? 'You have no credits left this month. <a href="/pricing">Get more</a>' : 'That did not work: try again.';
      if (note) note.innerHTML = msg; else if (r.status === 402) location.href = '/pricing';
      if (note) { show('code'); }
    }).catch(() => { b.disabled = false; });
  });

  let loaded = false;
  function loadCode() {
    if (loaded || !root.dataset.source) return;
    loaded = true;
    const list = root.querySelector('.files'), out = root.querySelector('.source');
    fetch(root.dataset.source).then((r) => r.json()).then(({ files }) => {
      const pick = (f, el) => {
        list.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el));
        if (el) el.scrollIntoView({ block: 'nearest' });
        out.textContent = f.text === null ? 'This file is not shown here (binary or large). Download the code to get it.' : f.text;
        out.scrollTop = 0;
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
    }).catch(() => { out.textContent = 'The code could not be loaded.'; });
  }
})();
</script>`;

export function sitePage(share, { files, admin = false, live = null, flash = '', kinds = [], member = null, saved = new Set(), more = [], open: took = { site: false, sections: new Set() } }) {
  const m = share.manifest;
  const [vw, vh] = m.viewport.split('x').map(Number);
  const here = `/s/${share.id}`;
  const open = admin || Boolean(member);
  const cat = share.category || 'other';
  const kindPick = (i) => `<select name="kind-${i}" form="kinds" aria-label="Section type">${KINDS.map(([k, name]) => `<option value="${k}"${k === kinds[i] ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select>`;
  // A section's own code: open to admins and to whoever took it or the whole site; the rest see what it costs.
  const isOpen = (i) => admin || took.site || took.sections.has(i);
  const sizeOf = (name) => (share.files.find((f) => f.name === name) || {}).size || 0;
  const secCode = (s, i) => (s.code ? `<button type="button" class="sc${isOpen(i) ? ' on' : ''}" data-code-view="${i}">${I.code}${isOpen(i) ? 'Code' : `Code · ${plural(SECTION_COST, 'credit')}`}</button>` : '');
  const secAttrs = (s, i) => (s.code ? ` data-code="${files}/${s.code}" data-code-size="${sizeOf(s.code)}"${isOpen(i) ? ' data-code-open' : ''}` : '');
  const sections = m.sections.map((s, i) => {
    const locked = !open && i >= FREE_SECTIONS;
    const kind = kinds[i] || 'other';
    return `<div class="sec" id="section-${i}" data-y="${s.y}" data-h="${s.h}" data-kind="${kind}" data-name="${esc(s.name)}" data-sub="${esc(KIND_NAMES[kind])} · section ${i + 1} of ${m.sections.length}" data-shot="${files}/${s.shot}"${secAttrs(s, i)}${locked ? ' data-locked' : ''}>
<button type="button" class="shot" aria-label="Open ${esc(s.name)}"><img src="${files}/${s.shot}" alt="${esc(s.name)}" loading="lazy"><span class="badge">${esc(KIND_NAMES[kind])}</span>${locked ? `<span class="lockb">${I.lock} Sign in to see it running</span>` : ''}</button>
${admin ? '' : saveButton({ member, saved, share: share.id, section: i, here })}
<div class="label"><b>${esc(s.name)}</b><span>${i + 1} of ${m.sections.length}</span>${secCode(s, i)}</div>${admin ? `<div class="label">${kindPick(i)}</div>` : ''}</div>`;
  }).join('');
  const present = KINDS.filter(([k]) => kinds.includes(k));
  const typePick = `<details class="pick" data-for="sections"><summary><b>All types</b>${I.down}</summary><div class="menu"><button type="button" class="on" data-kind-pick="" data-name="All types">All types<span>${m.sections.length}</span></button>${present.map(([k, name]) => `<button type="button" data-kind-pick="${k}" data-name="${esc(name)}">${esc(name)}<span>${kinds.filter((x) => x === k).length}</span></button>`).join('')}</div></details>`;
  const kindForm = admin ? `<form id="kinds" class="kinds" method="post" action="/admin/shares/${share.id}"><input type="hidden" name="action" value="kinds"><label class="hint">Category <select name="category">${CATEGORIES.map(([k, name]) => `<option value="${k}"${k === cat ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></label><span class="hint">and each section's type below, then</span><button class="btn dark small">Save</button></form>` : '';
  const review = admin ? `<div class="reviewbar"><a class="btn small" href="/admin">← All shares</a><span class="pill ${esc(share.status)}">${esc(share.status)}</span><span class="hint">sent ${ago(share.created_at)}</span>
<form method="post" action="/admin/shares/${share.id}"><input type="hidden" name="back" value="/admin/s/${share.id}">
${share.status !== 'approved' ? '<button class="btn dark small" name="action" value="approve">Approve</button>' : ''}
${share.status !== 'rejected' ? '<button class="btn small" name="action" value="reject">Reject</button>' : ''}
<button class="btn small" name="action" value="delete" onclick="return confirm('Delete this share and its files for good?')">Delete</button>
<button class="btn small" name="action" value="block" onclick="return confirm('Delete this share and refuse every future share of ' + this.dataset.domain + '?')" data-domain="${esc(share.domain)}">Delete and block the domain</button></form></div>` : '';
  const devices = [['Desktop', `${vw}x${vh}`], ['Tablet', '810x1080'], ['Phone', '390x844']];
  const preview = live
    ? `<div class="stage-live"><div class="dev" data-kind="desktop"><div class="dev-bar" aria-hidden="true"><i></i><i></i><i></i><span class="dev-url">${I.lock}${esc(share.domain)}</span></div><div class="dev-status" aria-hidden="true"><b>9:41</b><span class="dev-island"></span><span class="dev-sig"><i></i><i></i><i></i><i></i></span></div><div class="dev-view"><iframe title="${esc(share.domain)} running live" sandbox="allow-scripts allow-same-origin allow-popups"></iframe></div></div></div>`
    : `<div class="stage"><img src="${files}/${m.sections[0].shot}" alt="" loading="lazy"></div><p class="hint">The live view is not switched on for this gallery yet.</p>`;
  const fileCount = plural(m.code.files, 'file');
  const has = admin || took.site;
  const cost = plural(siteCost(share), 'credit');
  const anySection = m.sections.some((s) => s.code);
  const left = member && member.credits ? member.credits.left : 0;
  const get = has ? `<a class="btn" href="${files}/code.tar.gz" download>${I.down}Download the code</a>`
    : member ? `<button type="button" class="btn" data-take="${share.id}" data-section="-1">${I.down}Get the whole code · ${cost}</button>` : `<a class="btn" href="${signinHref(here)}">Sign in to get the code</a>`;
  const codeGate = member
    ? `<div class="codegate"><div><h2>Take the whole code</h2><p>Use ${cost} to read all ${fileCount} of this rebuild here and download them, every section included. It stays open to you for ${OWN_DAYS} days.${anySection ? ` For one part of the page, take just that section's code for ${plural(SECTION_COST, 'credit')} from the Sections tab.` : ''}</p><button type="button" class="btn dark" data-take="${share.id}" data-section="-1">Take the whole code · ${cost}</button><p class="hint" data-take-note>${left ? `You have ${plural(left, 'credit')} left. <a href="/pricing">How credits work</a>` : 'You have no credits left this month. <a href="/pricing">Get more</a>'}</p></div></div>`
    : `<div class="codegate"><div><h2>Read the code</h2><p>Sign in free to read all ${fileCount} of this rebuild here and download them. Every account gets ${plural(PLANS.free.credits, 'credit')} a month.</p><a class="btn dark" href="${signinHref(here)}">Sign in</a></div></div>`;
  const report = admin ? '' : `<details class="more-menu"><summary aria-label="More">${I.more}</summary><div class="menu">${live ? `<a href="${esc(live)}" target="_blank" rel="noopener">${I.out}Open it full screen</a>` : ''}<a href="${esc(m.original)}" target="_blank" rel="noopener nofollow">${I.out}Visit the original</a><a href="#report" onclick="document.getElementById('report').open=true">${I.flag}Report this page</a></div></details>`;
  const moreHtml = !admin && more.length ? `<div class="more"><h2>More rebuilds</h2><div class="grid">${more.map((s) => siteTile(s, { member, saved, here })).join('')}</div></div>` : '';
  const codeGateSection = !member
    ? `<div class="vw-gate"><div><h3>This section's code</h3><p>Its markup and only the CSS it needs, in one file you can paste into your page. Sign in free: every account gets ${plural(PLANS.free.credits, 'credit')} a month to try it.</p><a class="btn dark" href="/signin?next=NEXT">Sign in</a></div></div>`
    : `<div class="vw-gate"><div><h3>Take this section's code</h3><p>Its markup and only the CSS it needs, in one file (SIZE). Yours to read, copy and download for ${OWN_DAYS} days.</p><button type="button" class="btn dark" data-take="${share.id}" data-section="IDX">Take it · ${plural(SECTION_COST, 'credit')}</button><p class="hint" data-take-note>${left ? `You have ${plural(left, 'credit')} left.` : 'You have no credits left this month. <a href="/pricing">Get more</a>'}</p></div></div>`;
  const gate = `<template class="code-gate">${codeGateSection}</template><template class="gate"><div class="gate"><div><p>Sign in free to see all ${m.sections.length} sections running.</p><a class="btn dark" href="/signin?next=NEXT">Sign in</a></div></div></template>`;
  return layout({
    title: `${m.name ? `${m.name} (${share.domain})` : share.domain} · mori`,
    admin,
    member,
    here,
    main: 'app',
    tab: admin ? 'review' : null,
    description: `A rebuild of ${share.domain} made with rotoscoper: running live, ${sectionCount(m)}, with its code.`,
    body: `${flash ? `<div class="flash">${esc(flash)}</div>` : ''}${review}<div data-site data-live="${esc(live || '')}" data-vw="${vw}" data-vh="${vh}"${has ? ` data-source="${files}/${m.source}"` : ''}>
<div class="ap">${mark(share, files)}
<h1>${siteName(share)}${tagline(share) ? ` <span>— ${esc(tagline(share))}</span>` : ''}</h1>
<dl class="ap-meta"><div><dt>Original</dt><dd><a href="${esc(m.original)}" target="_blank" rel="noopener nofollow">${esc(share.domain)}</a></dd></div><div><dt>Category</dt><dd><a href="${discoverHref({ cat })}">${esc(CATEGORY_NAMES[cat])}</a></dd></div><div><dt>Sections</dt><dd>${m.sections.length}</dd></div><div><dt>Code</dt><dd>${fileCount}</dd></div><div><dt>Rebuilt at</dt><dd>${esc(m.viewport.replace('x', ' × '))}</dd></div>${m.cli ? `<div><dt>rotoscoper</dt><dd>${esc(m.cli)}</dd></div>` : ''}</dl>
<div class="ap-acts">${admin ? '' : saveButton({ member, saved, share: share.id, section: -1, here, text: true }).replace('class="save text', 'class="save text dark')}${get}${report}</div></div>
<div class="ap-bar"><div class="tabs"><button type="button" data-tab="live"${live ? ' class="on"' : ''}>Live</button><button type="button" data-tab="sections"${live ? '' : ' class="on"'}>Sections</button><button type="button" data-tab="code">Code</button></div>
${live ? typePick.replace('data-for="sections"', 'data-for="sections" hidden') : typePick}${live ? `<div class="devices" data-for="live" style="margin:0">${devices.map(([n, d], i) => `<button type="button" data-device="${d}" data-kind="${n.toLowerCase()}" class="${i ? '' : 'on'}">${n}</button>`).join('')}</div>` : ''}
<div class="ap-count" data-for="sections"${live ? ' hidden' : ''}>Showing<b data-count>${sectionCount(m)}</b></div></div>
<div data-pane="live"${live ? '' : ' hidden'}>${preview}</div>
<div data-pane="sections"${live ? ' hidden' : ''}>${kindForm}<div class="secs">${sections}</div></div>
<div data-pane="code" hidden>${has ? '<div class="code"><div class="files"></div><pre class="source">Loading…</pre></div>' : codeGate}</div>
${gate}</div>${moreHtml}
<div class="vw" hidden role="dialog" aria-modal="true" aria-label="Section"><div class="vw-back"></div><div class="vw-panel"><div class="vw-top"><div><b class="vw-name"></b><span class="vw-sub"></span></div><div class="vw-acts"><div class="seg vw-mode" hidden><button type="button" class="on" data-mode="preview">Preview</button><button type="button" data-mode="code">Code</button></div><span class="vw-save"></span><button type="button" class="ib vw-x" aria-label="Close">${I.x}</button></div></div><div class="vw-stage"></div></div>
<button type="button" class="vw-nav prev" aria-label="Previous section">${I.left}</button><button type="button" class="vw-nav next" aria-label="Next section">${I.right}</button></div>
<div class="note">This is a rebuild of ${esc(share.domain)}, made with rotoscoper and shared by the person who made it, for study and reference. The original's design, images, fonts, text and logos belong to their owners: replace them with your own before you publish anything made from this code (<a href="/terms">terms</a>). Forms and anything that needs a server do not work in the live view.
${admin ? '' : `<details id="report"><summary>Report this page or ask for it to be taken down (it is hidden at once)</summary><form method="post" action="/api/reports"><input type="hidden" name="id" value="${share.id}"><textarea name="reason" maxlength="2000" required placeholder="What is wrong, and who you are if you own the original"></textarea><br><button class="btn small">Send</button></form></details>`}</div>${VIEW_JS}`,
  });
}

/* ---------- review ---------- */

export function adminPage({ pending, reports, approved, reported = [], blocked = [], members = { count: 0, recent: [] } }) {
  const act = (s, action, label, cls = '') => `<form method="post" action="/admin/shares/${s.id}"><input type="hidden" name="back" value="/admin"><button class="btn small ${cls}" name="action" value="${action}">${label}</button></form>`;
  const item = (s) => {
    const m = s.manifest;
    const size = s.files.reduce((n, f) => n + f.size, 0);
    return `<div class="item"><a class="cover" href="/admin/s/${s.id}"><img src="/admin/f/${s.id}/${m.sections[0].shot}" alt="" loading="lazy"></a>
<div><h3>${esc(s.domain)} <span class="pill ${esc(s.status)}">${esc(s.status)}</span></h3>
<p class="sub">${m.title ? `${esc(m.title)} · ` : ''}${m.sections.length} sections · ${m.code.files} code files · ${mb(size)} · sent ${ago(s.created_at)} · ${s.terms_at ? 'agreed to the terms' : 'sent before the terms'}</p>
<div class="strip">${m.sections.map((x) => `<img src="/admin/f/${s.id}/${x.shot}" alt="" loading="lazy" title="${esc(x.name)}">`).join('')}</div></div>
<div class="acts"><a class="btn small" href="/admin/s/${s.id}">Open</a>${s.status === 'approved' ? act(s, 'reject', 'Take down')
    : s.status === 'reported' ? `${act(s, 'approve', 'Show it again')}${act(s, 'block', 'Delete and block', 'dark')}`
      : `${act(s, 'approve', 'Approve', 'dark')}${act(s, 'reject', 'Reject')}`}</div></div>`;
  };
  const report = (r) => `<div class="report"><div><a href="/admin/s/${esc(r.share_id)}">${esc(r.share_id)}</a> <span class="hint">· ${ago(r.created_at)}</span><p>${esc(r.reason)}</p></div>
<form method="post" action="/admin/reports/${r.id}"><button class="btn small">Mark handled</button></form></div>`;
  return layout({
    title: 'Review · mori',
    admin: true,
    tab: 'review',
    body: `<h1>Review</h1><p class="lede">What people send stays hidden until you approve it.</p>
<div class="counts"><a href="#waiting">Waiting<b>${pending.length}</b></a><a href="#reports">Reports<b>${reports.length}</b></a><a href="#hidden">Hidden after a report<b>${reported.length}</b></a><a href="#public">Public<b>${approved.length}</b></a><a href="#members">Members<b>${members.count}</b></a></div>
<h2 id="waiting">Waiting</h2><div class="queue">${pending.map(item).join('') || '<p class="empty">Nothing waiting.</p>'}</div>
<h2 id="reports">Reports</h2><div class="queue">${reports.map(report).join('') || '<p class="empty">No open reports.</p>'}</div>
<h2 id="hidden">Hidden after a report</h2><p class="hint" style="margin:-10px 0 14px">A report hides its page at once. Show it again, or delete it and refuse the domain from now on.</p><div class="queue">${reported.map(item).join('') || '<p class="empty">Nothing hidden.</p>'}</div>
<h2 id="public">Public</h2><div class="queue">${approved.map(item).join('') || '<p class="empty">Nothing public yet.</p>'}</div>
<h2 id="blocked">Blocked domains</h2><div class="queue">${blocked.map((b) => `<div class="report"><div><b>${esc(b.domain)}</b> <span class="hint">· blocked ${ago(b.at)}</span></div><form method="post" action="/admin/blocked/${encodeURIComponent(b.domain)}"><button class="btn small">Unblock</button></form></div>`).join('') || '<p class="empty">No domain is blocked.</p>'}</div>
<h2 id="members">Members · ${members.count}</h2><div class="queue">${members.recent.map((u) => `<div class="report"><div><b>${esc(u.name || '(no name)')}</b> <span class="hint">· ${esc(u.email || 'no email')} · ${esc(u.providers || '')} · joined ${ago(u.created_at)}</span></div></div>`).join('') || '<p class="empty">No members yet.</p>'}</div>`,
  });
}

export function loginPage({ error = '' }) {
  return layout({
    title: 'Sign in · mori review',
    admin: true,
    body: `<div class="login"><form method="post" action="/admin/login">${APP_ICON}
<h1>Review shares</h1><p>Sign in to approve what people send to the gallery.</p>
<label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" autofocus required>
${error ? `<p class="err">${esc(error)}</p>` : ''}<button class="btn dark">Sign in</button><a class="back" href="/">Back to mori</a></form></div>`,
  });
}

/* ---------- MCP ---------- */

export const MCP_URL = 'https://mori.now/mcp';
const codeBlock = (text, label = 'Copy') => `<button type="button" class="cmd blk" data-copy="${esc(text)}" aria-label="${esc(label)}"><span>${esc(text)}</span><b>${I.copy}${I.check}</b></button>`;
const CLIENTS = [
  ['Claude Code', 'Run this, then type /mcp in Claude Code and sign in.', `claude mcp add --transport http mori ${MCP_URL}`],
  ['Codex', 'Run this; Codex opens mori to sign in.', `codex mcp add mori --url ${MCP_URL}`],
  ['Cursor', 'Add this to ~/.cursor/mcp.json, then sign in from Cursor\'s MCP settings.', JSON.stringify({ mcpServers: { mori: { url: MCP_URL } } }, null, 2)],
  ['VS Code', 'Run this, then start the server from the MCP list and sign in.', `code --add-mcp '${JSON.stringify({ name: 'mori', type: 'http', url: MCP_URL })}'`],
  ['Gemini CLI', 'Run this, then /mcp auth mori in Gemini CLI.', `gemini mcp add --transport http mori ${MCP_URL}`],
  ['Claude', 'In Claude, open Settings, then Connectors, choose Add custom connector and paste this address.', MCP_URL],
];
const MCP_TOOLS = [
  ['search_sites', 'Find rebuilt sites by name, domain or category.', 'Free'],
  ['search_sections', 'Find heroes, pricing tables, footers and more across every site.', 'Free'],
  ['get_section', 'See a section\'s screenshot and where it sits on its page.', 'Free'],
  ['list_site_files', 'See a site\'s source files before taking them.', 'Free'],
  ['get_section_code', `Take one section's code: its markup and the CSS it needs. Open for ${OWN_DAYS} days.`, plural(SECTION_COST, 'credit')],
  ['read_site_files', `Read a whole site's code, every file. ${plural(SECTION_COST, 'credit')} per section, at most ${SITE_CAP}.`, `Up to ${SITE_CAP}`],
  ['get_credits', 'Check what is left this month.', 'Free'],
];

// An agent using the mori MCP, played step by step like the rotoscoper chat.
function agentDemo(shots = []) {
  const pics = shots.slice(0, 3).map((x) => `<img src="${x.src}" alt="" loading="lazy">`).join('');
  const steps = [
    ['⌕', '<code>search_sections</code> type: pricing, category: AI', '<b>12 pricing sections</b> from AI sites.' + (pics ? `<span class="mc-shots">${pics}</span>` : '')],
    ['◫', '<code>get_section</code>', 'Three tiers, a yearly switch, the middle plan raised.'],
    ['◇', `<code>get_section_code</code> · ${plural(SECTION_COST, 'credit')}`, `Took the section's <b>markup and CSS</b>. ${plural(PLANS.free.credits - SECTION_COST, 'credit')} left.`],
    ['✓', 'Built', 'Your pricing section, in your styles, moving like the original.'],
  ];
  return `<div class="chat mc" data-reveal><div class="you">Build our pricing section the way the best AI sites do theirs.</div>
${steps.map(([i, head, t]) => `<div class="bot"><i>${i}</i><div><span class="mc-call">${head}</span>${t}</div></div>`).join('')}<small>An example with the mori MCP</small></div>`;
}

export function mcpSection(shots = []) {
  return `<section class="rs mcs wrap" id="mcp"><div><h2 class="big" data-reveal>Give your agents<br>access to mori.</h2>
<div class="rs-row" data-reveal><a class="btn dark" href="/mcp">Connect MCP ${I.arrow}</a><small>On every plan · search free, ${plural(SECTION_COST, 'credit')} per section's code</small></div>
<div class="mc-agents" data-reveal>${AGENTS.map((a) => `<span title="${esc(a)}">${agentIcon(a)}</span>`).join('')}</div></div>
${agentDemo(shots)}</section>`;
}

export function mcpPage({ member = null, shots = [] }) {
  const tabs = CLIENTS.map(([name], i) => `<button type="button" data-t="${i}" class="${i ? '' : 'on'}">${esc(name)}</button>`).join('');
  const panes = CLIENTS.map(([, how, code], i) => `<div data-p="${i}"${i ? ' hidden' : ''}><p>${esc(how)}</p>${codeBlock(code)}</div>`).join('');
  const faq = [
    ['What is the mori MCP?', 'An MCP server: a standard way for coding agents to use outside tools. Once connected, your agent can search the mori library, look at sections and read a rebuild\'s code without you leaving the editor.'],
    ['Which agents work with it?', 'Any agent that connects to remote MCP servers with sign-in: Claude Code, Claude, Codex, Cursor, VS Code, Gemini CLI and more. The address is the same for all of them.'],
    ['How are credits spent?', `Searching and looking at sections is free. A section's code costs ${plural(SECTION_COST, 'credit')} and a whole site's ${plural(SECTION_COST, 'credit')} per section, at most ${SITE_CAP}, the same as on mori; what your agent takes stays open to you for ${OWN_DAYS} days. Every account gets ${plural(PLANS.free.credits, 'credit')} a month to try it; <a href="/pricing">plans</a> give more.`],
    ['Will my agent spend credits without asking?', 'The server tells agents to ask you before taking code you did not ask for, and every answer says how many credits are left. You can ask your agent for get_credits at any time.'],
    ['How do I disconnect it?', 'Remove mori from your agent\'s MCP settings. To end every connection at once, use Disconnect agents below while signed in.'],
    ['Can I use the code?', 'Rebuilds are for study and reference. The originals\' designs, images, fonts, text and logos belong to their owners: replace them with your own before you publish anything made from this code (<a href="/terms">terms</a>).'],
  ];
  return layout({
    title: 'MCP · mori',
    chrome: 'home',
    member,
    here: '/mcp',
    tab: 'mcp',
    description: 'The mori MCP server lets coding agents search every rebuilt site and section, see them, and read their code while they build.',
    body: `<section class="mh wrap"><div><h1 class="pr-h">The library,<br>inside your agent.</h1>
<p class="sub">The mori MCP server lets your coding agent search every rebuilt site and section, see them, and read their code while it builds.</p>
<div class="ctas"><a class="btn dark" href="#setup">Connect your agent</a><a class="btn" href="/pricing">See plans</a></div>
<p class="mh-note">On every plan. Search is free; a section's code costs ${plural(SECTION_COST, 'credit')}.</p></div>
${agentDemo(shots)}</section>
<section class="mt wrap"><h2 class="big" data-reveal>What your agent can do</h2><div class="tools">${MCP_TOOLS.map(([name, text, tag]) => `<div data-reveal><code>${name}</code><p>${text}</p><em class="${tag === 'Free' ? 'free' : ''}">${tag}</em></div>`).join('')}</div></section>
<section class="mt wrap"><h2 class="big" data-reveal>Ask for what you need.</h2><div class="asks">${['Find pricing sections from AI sites and build ours in the same layout.', 'Show me three SaaS heroes that animate on scroll.', 'Read how the Relay rebuild does its sticky header and do the same here.', 'Pull a footer with a newsletter form and fit it to our styles.', 'Which rebuilds have a bento grid? Show me the best one.', 'How many credits do I have left?'].map((q) => `<span data-reveal>${esc(q)}</span>`).join('')}</div></section>
<section class="ms wrap" id="setup"><h2 class="big" data-reveal>Set up in a minute.</h2><p class="sub">No API key: your agent signs in to mori in the browser.</p>
<div class="steps"><div class="step" data-reveal><i>1</i><div><b>Have a mori account</b><p>Free, with ${plural(PLANS.free.credits, 'credit')} a month.</p>${member ? `<span class="ok">Signed in as ${esc(member.email || member.name)}</span>` : '<a class="btn dark small" href="/signin?next=/mcp%23setup">Join for free</a>'}</div></div>
<div class="step" data-reveal><i>2</i><div><b>Add mori to your agent</b><div class="ctabs" data-tabs><div class="seg">${tabs}</div>${panes}</div></div></div>
<div class="step" data-reveal><i>3</i><div><b>Allow it</b><p>Your agent opens mori in the browser. Choose Allow, and it is connected.</p></div></div></div>
${member ? '<form class="ms-off" method="post" action="/account/agents/disconnect"><button class="btn line small">Disconnect agents</button><span>Ends every agent\'s connection to your account.</span></form>' : ''}</section>
<section class="pr-faq wrap"><h2 class="big" data-reveal>Questions</h2><div class="faq">${faq.map(([q, a]) => `<details data-reveal><summary>${q}<i class="pm" aria-hidden="true"></i></summary><p>${a}</p></details>`).join('')}</div></section>
<section class="end wrap"><h2 data-reveal>Your agent is guessing.<br>It does not have to.</h2><div class="ctas"><a class="btn dark" href="#setup">Connect your agent</a><a class="btn" href="/discover">Browse the library</a></div></section>`,
  });
}

export function consentPage({ member, client, fields, credits }) {
  const host = (() => { try { const u = new URL(fields.redirect_uri); return u.protocol.startsWith('http') ? u.host : u.protocol.replace(':', ''); } catch { return ''; } })();
  return layout({
    title: 'Connect to mori',
    member,
    signin: false,
    body: `<div class="signin"><div class="box consent">${APP_ICON}<h1>Connect ${esc(client.name)}?</h1>
<p class="lede">It will be able to search mori and look at sections for you, and take code, which spends your credits: ${plural(SECTION_COST, 'credit')} per section, at most ${SITE_CAP} for a whole site. You have ${plural(credits.left, 'credit')} left.</p>
<ul><li>Signed in as <b>${esc(member.email || member.name)}</b></li><li>It returns to <b>${esc(host)}</b></li></ul>
<form method="post" action="/oauth/authorize">${Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join('')}
<button class="btn dark" name="decision" value="allow">Allow</button><button class="btn line" name="decision" value="deny">Cancel</button></form>
<p class="hint">Only allow apps you started connecting yourself.</p></div></div>`,
  });
}

export function messagePage(title, text, { member = null } = {}) {
  return layout({ title: `${title} · mori`, member, body: `<div class="signin"><div class="box">${APP_ICON}<h1>${esc(title)}</h1><p class="lede" style="margin:0 auto 28px">${esc(text)}</p><a class="btn dark" href="/discover">Browse the library</a></div></div>` });
}
