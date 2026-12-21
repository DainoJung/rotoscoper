// Payments through Stripe: Checkout for the plans and for packs of extra credits, the customer portal to change or cancel,
// and a webhook that turns Stripe's events into a member's plan, seats and extra credits.
// It needs two secrets (wrangler secret put): STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET. Without them the paid buttons wait.
// Prices come from credits.js and go to Stripe inline (price_data), so there is nothing to set up in Stripe's dashboard but the webhook.
import { PACK, PLANS } from './credits.js';

export const billingOn = (env) => Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);
const LIVE = new Set(['active', 'trialing', 'past_due']);
const MAX_SEATS = 50;
const MAX_PACKS = 20;

// Stripe takes form encoding with brackets for nested fields: line_items[0][price_data][currency]=usd.
function form(params, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

async function stripe(env, path, params = null, method = params ? 'POST' : 'GET') {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, ...(params ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
    body: params ? form(params) : undefined,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Stripe ${path} answered ${res.status}: ${(body.error && body.error.message) || ''}`);
  return body;
}

const go = (to) => new Response(null, { status: 303, headers: { location: to, 'cache-control': 'no-store' } });
const accountOf = (env, id) => env.DB.prepare('SELECT id, email, plan, seats, extra_credits, stripe_customer, stripe_subscription FROM users WHERE id = ?').bind(id).first();

export async function checkout(req, env, member, origin) {
  const f = Object.fromEntries(await req.formData().catch(() => new FormData()));
  const me = await accountOf(env, member.id);
  const customer = me.stripe_customer ? { customer: me.stripe_customer } : { customer_email: me.email || undefined };
  if (f.kind === 'pack') {
    const session = await stripe(env, 'checkout/sessions', {
      mode: 'payment', ...customer, ...(me.stripe_customer ? {} : { customer_creation: 'always' }),
      client_reference_id: member.id,
      line_items: [{ quantity: 1, adjustable_quantity: { enabled: true, minimum: 1, maximum: MAX_PACKS },
        price_data: { currency: 'usd', unit_amount: PACK.price * 100, product_data: { name: `${PACK.credits} mori credits`, description: 'Extra credits for taking code on mori. They never expire.' } } }],
      metadata: { user: member.id, kind: 'pack', credits: PACK.credits },
      success_url: `${origin}/account/billing?done=pack`, cancel_url: `${origin}/pricing`,
    });
    return go(session.url);
  }
  const key = f.plan === 'team' ? 'team' : f.plan === 'pro' ? 'pro' : null;
  if (!key) return go('/pricing');
  // A member who already pays changes plan in the portal, so they never hold two subscriptions.
  if (me.stripe_subscription && me.plan !== 'free') return portal(env, member, origin);
  const plan = PLANS[key];
  const yearly = f.period !== 'monthly';
  const session = await stripe(env, 'checkout/sessions', {
    mode: 'subscription', ...customer, client_reference_id: member.id, allow_promotion_codes: true,
    line_items: [{ quantity: 1, ...(key === 'team' ? { adjustable_quantity: { enabled: true, minimum: 1, maximum: MAX_SEATS } } : {}),
      price_data: { currency: 'usd', unit_amount: (yearly ? plan.yearly * 12 : plan.monthly) * 100, recurring: { interval: yearly ? 'year' : 'month' },
        product_data: { name: `mori ${plan.name}`, description: `${plan.credits} credits a month${key === 'team' ? ' per member' : ''}` } } }],
    subscription_data: { metadata: { user: member.id, plan: key } },
    metadata: { user: member.id, kind: 'plan', plan: key },
    success_url: `${origin}/account/billing?done=plan`, cancel_url: `${origin}/pricing`,
  });
  return go(session.url);
}

export async function portal(env, member, origin) {
  const me = await accountOf(env, member.id);
  if (!me.stripe_customer) return go('/pricing');
  const session = await stripe(env, 'billing_portal/sessions', { customer: me.stripe_customer, return_url: `${origin}/account/billing` });
  return go(session.url);
}

// Stripe signs each event: t=<time>,v1=<HMAC-SHA256 of "<time>.<body>">. Older than five minutes is refused.
async function verified(req, env) {
  const body = await req.text();
  const parts = Object.fromEntries((req.headers.get('stripe-signature') || '').split(',').map((p) => p.split('=')).filter((p) => p.length === 2).map(([k, v]) => [k, v]));
  const sigs = (req.headers.get('stripe-signature') || '').split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  const t = Number(parts.t);
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > 300) return null;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.STRIPE_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  const same = (a, b) => a.length === b.length && [...a].reduce((d, c, i) => d | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0;
  if (!sigs.some((s) => same(s, hex))) return null;
  try { return JSON.parse(body); } catch { return null; }
}

async function applySubscription(env, sub) {
  let user = sub.metadata && sub.metadata.user;
  if (!user) {
    const row = await env.DB.prepare('SELECT id FROM users WHERE stripe_customer = ?').bind(sub.customer).first();
    user = row && row.id;
  }
  if (!user) return;
  const plan = sub.metadata && PLANS[sub.metadata.plan] ? sub.metadata.plan : 'pro';
  if (LIVE.has(sub.status)) {
    const seats = Math.min(MAX_SEATS, Math.max(1, (sub.items && sub.items.data && sub.items.data[0] && sub.items.data[0].quantity) || 1));
    await env.DB.prepare('UPDATE users SET plan = ?, seats = ?, stripe_subscription = ?, stripe_customer = COALESCE(stripe_customer, ?) WHERE id = ?').bind(plan, seats, sub.id, sub.customer, user).run();
  } else {
    await env.DB.prepare("UPDATE users SET plan = 'free', seats = 1, stripe_subscription = NULL WHERE id = ? AND stripe_subscription = ?").bind(user, sub.id).run();
  }
}

export async function webhook(req, env) {
  const event = await verified(req, env);
  if (!event || typeof event.id !== 'string') return new Response('bad signature', { status: 400 });
  const fresh = await env.DB.prepare('INSERT OR IGNORE INTO stripe_events (id, at) VALUES (?, ?)').bind(event.id, Date.now()).run();
  if (!fresh.meta || !fresh.meta.changes) return new Response('seen', { status: 200 });
  try {
    const o = event.data && event.data.object;
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const user = o.metadata && o.metadata.user;
      if (user && o.customer) await env.DB.prepare('UPDATE users SET stripe_customer = COALESCE(stripe_customer, ?) WHERE id = ?').bind(o.customer, user).run();
      if (user && o.metadata.kind === 'pack' && o.payment_status === 'paid') {
        const packs = Math.max(1, Math.round((o.amount_subtotal || 0) / (PACK.price * 100)));
        await env.DB.prepare('UPDATE users SET extra_credits = extra_credits + ? WHERE id = ?').bind(packs * (Number(o.metadata.credits) || PACK.credits), user).run();
      }
      if (user && o.metadata.kind === 'plan' && o.subscription) await applySubscription(env, await stripe(env, `subscriptions/${o.subscription}`));
    }
    if (event.type.startsWith('customer.subscription.')) await applySubscription(env, o);
  } catch (e) {
    // Forget the event so Stripe's retry is handled again.
    await env.DB.prepare('DELETE FROM stripe_events WHERE id = ?').bind(event.id).run();
    throw e;
  }
  return new Response('ok', { status: 200 });
}

// Deleting an account ends its subscription at once, so no one is charged for an account that is gone.
export async function cancelFor(env, member) {
  if (!billingOn(env)) return;
  const me = await accountOf(env, member.id);
  if (me && me.stripe_subscription) await stripe(env, `subscriptions/${me.stripe_subscription}`, {}, 'DELETE').catch((e) => console.error(e));
}

export const billingOf = (env, member) => accountOf(env, member.id);
