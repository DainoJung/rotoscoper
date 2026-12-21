import { Refused, cookieOf, randomHex, safeNext, sameText, sha256 } from './rules.js';

const DAY = 24 * 3600 * 1000;
const SESSION_DAYS = 90;
export const MEMBER_COOKIE = '__Host-roto_member';
const STATE_COOKIE = '__Host-roto_oauth';
export const CODE_SITES_PER_DAY = 40;

// Calls to the outside world go to a stand-in server under test.
export const at = (env, real) => {
  if (!env.OAUTH_TEST_ORIGIN) return real;
  const u = new URL(real);
  return `${env.OAUTH_TEST_ORIGIN}/${u.host}${u.pathname}`;
};

async function call(url, init) {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return body;
}

export const PROVIDERS = {
  github: {
    name: 'GitHub',
    ready: (env) => Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
    authorize: (env, { state, redirect }) => `${at(env, 'https://github.com/login/oauth/authorize')}?${new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID, redirect_uri: redirect, scope: 'read:user user:email', state, allow_signup: 'true',
    })}`,
    async profile(env, { code, redirect }) {
      const token = await call(at(env, 'https://github.com/login/oauth/access_token'), {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: redirect }),
      });
      if (!token.access_token) throw new Refused(400, 'GitHub did not sign you in: try again');
      const headers = { authorization: `Bearer ${token.access_token}`, accept: 'application/vnd.github+json', 'user-agent': 'rotoscoper-gallery' };
      const user = await call(at(env, 'https://api.github.com/user'), { headers });
      const emails = await call(at(env, 'https://api.github.com/user/emails'), { headers }).catch(() => []);
      const email = Array.isArray(emails) ? emails.find((e) => e.primary && e.verified)?.email : null;
      return { subject: String(user.id), email: email || null, name: user.name || user.login || '', avatar: user.avatar_url || '' };
    },
  },
  google: {
    name: 'Google',
    ready: (env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    authorize: (env, { state, redirect, challenge, hint }) => `${at(env, 'https://accounts.google.com/o/oauth2/v2/auth')}?${new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirect, response_type: 'code', scope: 'openid email profile', state,
      code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account', ...(hint ? { login_hint: hint } : {}),
    })}`,
    async profile(env, { code, redirect, verifier }) {
      const token = await call(at(env, 'https://oauth2.googleapis.com/token'), {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: redirect,
        }),
      });
      if (!token.access_token) throw new Refused(400, 'Google did not sign you in: try again');
      const user = await call(at(env, 'https://openidconnect.googleapis.com/v1/userinfo'), { headers: { authorization: `Bearer ${token.access_token}` } });
      return { subject: String(user.sub), email: user.email_verified ? user.email : null, name: user.name || '', avatar: user.picture || '' };
    },
  },
};

// An address typed on the sign-in page. It is never stored: it only picks the way in and is handed to Google as a hint.
export const emailOf = (v) => {
  const e = String(v || '').trim().toLowerCase();
  return e.length <= 254 && /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/.test(e) ? e : null;
};
export const GOOGLE_MAIL = /@(gmail|googlemail)\.com$/;

export const readyProviders = (env) => Object.entries(PROVIDERS).filter(([, p]) => p.ready(env)).map(([key, p]) => ({ key, name: p.name }));

const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const challengeOf = async (verifier) => base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
const redirectOf = (env, url, key) => `${env.GALLERY_ORIGIN || url.origin}/auth/${key}/callback`;
const cookie = (name, value, maxAge, sameSite = 'Lax') => `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=${sameSite}; Max-Age=${maxAge}`;

const go = (to, cookies = []) => {
  const headers = new Headers({ location: to, 'cache-control': 'no-store' });
  for (const c of cookies) headers.append('set-cookie', c);
  return new Response(null, { status: 303, headers });
};

export async function startSignIn(env, url, key) {
  const provider = PROVIDERS[key];
  if (!provider || !provider.ready(env)) return null;
  const state = randomHex(16);
  const verifier = randomHex(32);
  const next = safeNext(url.searchParams.get('next'));
  const hint = emailOf(url.searchParams.get('hint'));
  const to = provider.authorize(env, { state, redirect: redirectOf(env, url, key), challenge: await challengeOf(verifier), hint });
  return go(to, [cookie(STATE_COOKIE, `${key}.${state}.${verifier}.${encodeURIComponent(next)}`, 600)]);
}

async function userFor(env, key, profile) {
  const now = Date.now();
  const known = await env.DB.prepare('SELECT user_id FROM identities WHERE provider = ? AND subject = ?').bind(key, profile.subject).first();
  let id = known && known.user_id;
  if (!id && profile.email) {
    const same = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(profile.email).first();
    id = same && same.id;
  }
  const writes = [];
  if (!id) {
    id = randomHex(8);
    writes.push(env.DB.prepare('INSERT INTO users (id, email, name, avatar, created_at, seen_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, profile.email, profile.name.slice(0, 120), profile.avatar.slice(0, 500), now, now));
  } else {
    writes.push(env.DB.prepare('UPDATE users SET name = ?, avatar = ?, seen_at = ? WHERE id = ?').bind(profile.name.slice(0, 120), profile.avatar.slice(0, 500), now, id));
  }
  if (!known) writes.push(env.DB.prepare('INSERT INTO identities (provider, subject, user_id) VALUES (?, ?, ?)').bind(key, profile.subject, id));
  await env.DB.batch(writes);
  return id;
}

export async function finishSignIn(req, env, url, key) {
  const provider = PROVIDERS[key];
  if (!provider || !provider.ready(env)) return null;
  const [was, state, verifier, ...rest] = cookieOf(req, STATE_COOKIE).split('.');
  let back = '/';
  try {
    back = safeNext(decodeURIComponent(rest.join('.') || '%2F'));
  } catch {}
  const clear = cookie(STATE_COOKIE, '', 0);
  const code = url.searchParams.get('code');
  if (was !== key || !state || !sameText(state, url.searchParams.get('state') || '') || !code) {
    return go(`/signin?next=${encodeURIComponent(back)}&failed=1`, [clear]);
  }
  let profile;
  try {
    profile = await provider.profile(env, { code, redirect: redirectOf(env, url, key), verifier });
  } catch (e) {
    console.error(e);
    return go(`/signin?next=${encodeURIComponent(back)}&failed=1`, [clear]);
  }
  const userId = await userFor(env, key, profile);
  const token = randomHex(32);
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), userId, Date.now() + SESSION_DAYS * DAY).run();
  return go(back, [clear, cookie(MEMBER_COOKIE, token, SESSION_DAYS * 86400)]);
}

export async function memberOf(req, env) {
  const token = cookieOf(req, MEMBER_COOKIE);
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  return env.DB.prepare('SELECT u.id, u.email, u.name, u.avatar FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?')
    .bind(await sha256(token), Date.now()).first();
}

export async function signOut(req, env) {
  const token = cookieOf(req, MEMBER_COOKIE);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  return go('/', [cookie(MEMBER_COOKIE, '', 0)]);
}

export async function deleteMember(req, env, member) {
  await env.DB.batch(['sessions', 'saves', 'downloads', 'identities'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(member.id))
    .concat(env.DB.prepare('DELETE FROM users WHERE id = ?').bind(member.id)));
  return go('/', [cookie(MEMBER_COOKIE, '', 0)]);
}

export async function allowCode(env, member, shareId) {
  const since = Date.now() - DAY;
  const seen = await env.DB.prepare('SELECT COUNT(DISTINCT share_id) AS n, SUM(share_id = ?) AS here FROM downloads WHERE user_id = ? AND at > ?').bind(shareId, member.id, since).first();
  if (seen.here) return true;
  if (seen.n >= CODE_SITES_PER_DAY) return false;
  await env.DB.prepare('INSERT INTO downloads (user_id, share_id, at) VALUES (?, ?, ?)').bind(member.id, shareId, Date.now()).run();
  return true;
}

export async function savedOf(env, member, shareIds = null) {
  if (!member) return new Set();
  const { results } = shareIds
    ? await env.DB.prepare(`SELECT share_id, section FROM saves WHERE user_id = ? AND share_id IN (${shareIds.map(() => '?').join(',') || "''"})`).bind(member.id, ...shareIds).all()
    : await env.DB.prepare('SELECT share_id, section FROM saves WHERE user_id = ?').bind(member.id).all();
  return new Set(results.map((r) => `${r.share_id}:${r.section}`));
}

export async function toggleSave(env, member, share, section) {
  if (!Number.isInteger(section) || section < -1 || section >= share.manifest.sections.length) throw new Refused(400, 'no such section');
  const gone = await env.DB.prepare('DELETE FROM saves WHERE user_id = ? AND share_id = ? AND section = ?').bind(member.id, share.id, section).run();
  if (gone.meta.changes) return false;
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM saves WHERE user_id = ?').bind(member.id).first();
  if (count.n >= 5000) throw new Refused(429, 'you have saved 5000 things: remove some first');
  await env.DB.prepare('INSERT INTO saves (user_id, share_id, section, at) VALUES (?, ?, ?, ?)').bind(member.id, share.id, section, Date.now()).run();
  return true;
}
