// Credits meter code, the one thing worth taking from mori: search, screenshots and the live views stay free.
// A section's code costs SECTION_COST; a whole site's costs SECTION_COST per section, at most SITE_CAP sections' worth.
// What you take stays open to you for OWN_DAYS (a whole site opens every section of it), on the web and through MCP alike.
// Each plan gives credits every calendar month (UTC), times its seats; unused ones do not carry over.
// Extra credits (bought in packs) never expire and are spent after the monthly ones.
// Prices and allowances are first guesses: change them here and the pricing page and checkout follow.
export const SECTION_COST = 1;
export const SITE_CAP = 5;
export const OWN_DAYS = 30;
export const PLANS = {
  free: { name: 'Free', credits: 3, yearly: 0, monthly: 0 },
  pro: { name: 'Pro', credits: 150, yearly: 10, monthly: 12 },
  team: { name: 'Team', credits: 300, yearly: 16, monthly: 20 },
};
export const PACK = { credits: 50, price: 5 };
const DAY = 24 * 3600 * 1000;

export const siteCost = (share) => Math.min(share.manifest.sections.length, SITE_CAP) * SECTION_COST;
export const monthStart = (now = Date.now()) => {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
};
export const nextMonth = (now = Date.now()) => {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
};

export async function creditsOf(env, member) {
  const row = await env.DB.prepare('SELECT u.plan, u.seats, u.extra_credits AS extra, (SELECT COALESCE(SUM(cost - extra), 0) FROM credit_uses c WHERE c.user_id = u.id AND c.at >= ?) AS used FROM users u WHERE u.id = ?')
    .bind(monthStart(), member.id).first();
  const plan = PLANS[row && row.plan] ? row.plan : 'free';
  const seats = plan === 'team' ? Math.max(1, (row && row.seats) || 1) : 1;
  const allowance = PLANS[plan].credits * seats;
  const monthly = Math.max(0, allowance - ((row && row.used) || 0));
  const extra = (row && row.extra) || 0;
  return { plan, seats, allowance, monthly, extra, left: monthly + extra, resets: nextMonth() };
}

// Whether a member may read a section's code (section >= 0) or the whole site's (section -1) without paying again.
export async function owns(env, member, shareId, section = -1) {
  if (!member) return false;
  const row = await env.DB.prepare('SELECT 1 AS x FROM credit_uses WHERE user_id = ? AND share_id = ? AND (section = -1 OR section = ?) AND at > ? LIMIT 1')
    .bind(member.id, shareId, section, Date.now() - OWN_DAYS * DAY).first();
  return Boolean(row);
}

// The sections of a site a member has open, and whether the whole site is.
export async function openOf(env, member, shareId) {
  if (!member) return { site: false, sections: new Set() };
  const { results } = await env.DB.prepare('SELECT DISTINCT section FROM credit_uses WHERE user_id = ? AND share_id = ? AND at > ?').bind(member.id, shareId, Date.now() - OWN_DAYS * DAY).all();
  const all = results.map((r) => r.section);
  return { site: all.includes(-1), sections: new Set(all.filter((x) => x >= 0)) };
}

// Takes a section's code (section >= 0) or a whole site's (section -1) for a member: free when it is already open to them.
// The check and the charge are one transaction, so two requests at once cannot spend the same credit.
export async function takeCode(env, member, share, section, via) {
  const cost = section === -1 ? siteCost(share) : SECTION_COST;
  if (await owns(env, member, share.id, section)) return { ok: true, charged: 0, cost, ...(await creditsOf(env, member)) };
  const before = await creditsOf(env, member);
  if (before.left < cost) return { ok: false, charged: 0, cost, ...before };
  const id = crypto.randomUUID();
  const now = Date.now();
  const start = monthStart(now);
  // How much of the cost the monthly allowance cannot cover comes from extra credits.
  const fromExtra = 'MAX(0, ? - MAX(0, ? - (SELECT COALESCE(SUM(cost - extra), 0) FROM credit_uses WHERE user_id = ? AND at >= ?)))';
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO credit_uses (id, user_id, share_id, section, at, cost, extra, via) SELECT ?, ?, ?, ?, ?, ?, ${fromExtra}, ?
      WHERE ${fromExtra} <= (SELECT extra_credits FROM users WHERE id = ?)
      AND NOT EXISTS (SELECT 1 FROM credit_uses WHERE user_id = ? AND share_id = ? AND (section = -1 OR section = ?) AND at > ?)`)
      .bind(id, member.id, share.id, section, now, cost, cost, before.allowance, member.id, start, via, cost, before.allowance, member.id, start, member.id, member.id, share.id, section, now - OWN_DAYS * DAY),
    env.DB.prepare('UPDATE users SET extra_credits = extra_credits - COALESCE((SELECT extra FROM credit_uses WHERE id = ?), 0) WHERE id = ?').bind(id, member.id),
  ]);
  const after = await creditsOf(env, member);
  const ok = await owns(env, member, share.id, section);
  return { ok, charged: ok ? cost : 0, cost, ...after };
}
