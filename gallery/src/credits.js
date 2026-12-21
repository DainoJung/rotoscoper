// Credits meter code, the one thing worth taking from mori: search, screenshots and the live views stay free.
// Taking a site's code costs SITE_COST credits, on the web or through MCP, and that site's code stays open to you for OWN_DAYS.
// Each plan gives credits every calendar month (UTC); unused ones do not carry over. Extra credits (bought, or given) never expire and are spent last.
// Prices and allowances are first guesses: change them here and the pricing page follows.
export const SITE_COST = 1;
export const OWN_DAYS = 30;
export const PLANS = {
  free: { name: 'Free', credits: 10, yearly: 0, monthly: 0 },
  pro: { name: 'Pro', credits: 150, yearly: 10, monthly: 12 },
  team: { name: 'Team', credits: 300, yearly: 16, monthly: 20 },
};
export const PACK = { credits: 50, price: 5 };
const DAY = 24 * 3600 * 1000;

export const planOf = (member) => PLANS[member && member.plan] || PLANS.free;
export const monthStart = (now = Date.now()) => {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
};
export const nextMonth = (now = Date.now()) => {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
};

export async function creditsOf(env, member) {
  const row = await env.DB.prepare('SELECT u.plan, u.extra_credits AS extra, (SELECT COALESCE(SUM(cost - extra), 0) FROM credit_uses c WHERE c.user_id = u.id AND c.at >= ?) AS used FROM users u WHERE u.id = ?')
    .bind(monthStart(), member.id).first();
  const plan = PLANS[row && row.plan] ? row.plan : 'free';
  const monthly = Math.max(0, PLANS[plan].credits - ((row && row.used) || 0));
  const extra = (row && row.extra) || 0;
  return { plan, allowance: PLANS[plan].credits, monthly, extra, left: monthly + extra, resets: nextMonth() };
}

export async function owns(env, member, shareId) {
  if (!member) return false;
  const row = await env.DB.prepare('SELECT 1 AS x FROM credit_uses WHERE user_id = ? AND share_id = ? AND at > ? LIMIT 1').bind(member.id, shareId, Date.now() - OWN_DAYS * DAY).first();
  return Boolean(row);
}

// Takes a site's code for a member: free when they took it in the last OWN_DAYS, otherwise SITE_COST credits.
// The check and the charge are one transaction, so two requests at once cannot spend the same credit.
export async function takeCode(env, member, shareId, via) {
  if (await owns(env, member, shareId)) return { ok: true, charged: 0, ...(await creditsOf(env, member)) };
  const before = await creditsOf(env, member);
  if (before.left < SITE_COST) return { ok: false, charged: 0, ...before };
  const id = crypto.randomUUID();
  const now = Date.now();
  const start = monthStart(now);
  const allowance = PLANS[before.plan].credits;
  // How much of the cost the monthly allowance cannot cover comes from extra credits.
  const fromExtra = `MAX(0, ? - MAX(0, ? - (SELECT COALESCE(SUM(cost - extra), 0) FROM credit_uses WHERE user_id = ? AND at >= ?)))`;
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO credit_uses (id, user_id, share_id, at, cost, extra, via) SELECT ?, ?, ?, ?, ?, ${fromExtra}, ?
      WHERE ${fromExtra} <= (SELECT extra_credits FROM users WHERE id = ?)
      AND NOT EXISTS (SELECT 1 FROM credit_uses WHERE user_id = ? AND share_id = ? AND at > ?)`)
      .bind(id, member.id, shareId, now, SITE_COST, SITE_COST, allowance, member.id, start, via, SITE_COST, allowance, member.id, start, member.id, member.id, shareId, now - OWN_DAYS * DAY),
    env.DB.prepare('UPDATE users SET extra_credits = extra_credits - COALESCE((SELECT extra FROM credit_uses WHERE id = ?), 0) WHERE id = ?').bind(id, member.id),
  ]);
  const after = await creditsOf(env, member);
  const ok = await owns(env, member, shareId);
  return { ok, charged: ok ? SITE_COST : 0, ...after };
}
