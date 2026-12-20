/**
 * report.js
 * `roto report`: what a rebuild took, from the run log (runlog.js) and, when
 * the agent is Claude Code, the tokens its sessions used (usage.js).
 *
 * Gives a markdown summary for the user and a numbers-only summary for
 * telemetry: no URL, path, file name or text goes into the latter.
 */
const { sessionFiles, tokenUsage } = require('./usage.js');

const LEAD_MS = 10 * 60 * 1000; // reading the skill and planning, before the first roto command
const TAIL_MS = 30 * 60 * 1000; // building and fixing after the last command of a session that has ended

const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const fmtMs = (ms) => (ms >= 3600000 ? `${(ms / 3600000).toFixed(1)} h` : ms >= 60000 ? `${Math.round(ms / 60000)} min` : `${(ms / 1000).toFixed(1)} s`);
const fmtN = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n));

/** Per original page and viewport: the compare rounds in order. */
function comparePages(records) {
  const pages = new Map();
  for (const r of records) {
    if (r.command !== 'compare' || !r.ok || !r.stats || r.stats.rows == null) continue;
    const original = (r.local && r.local.original) || '?';
    // A compare over several viewports at once keeps each viewport's numbers in local.per_viewport.
    const each = r.local && r.local.per_viewport ? Object.entries(r.local.per_viewport) : [[r.viewport || 'desktop', r.stats]];
    for (const [viewport, st] of each) {
      const key = `${original} @ ${viewport}`;
      if (!pages.has(key)) pages.set(key, { key, original, viewport, rounds: [] });
      pages.get(key).rounds.push({ ts: r.ts, rows: st.rows, gap: st.max_gap_px || 0, missing: (st.missing || 0) + (st.sections_missing || 0) });
    }
  }
  return [...pages.values()];
}

function tokensFor(records, { now = Date.now(), currentSession = null, findFiles = sessionFiles } = {}) {
  const sessions = new Map();
  for (const r of records) {
    if (!r.session) continue;
    const t = Date.parse(r.ts);
    const s = sessions.get(r.session) || { from: t, to: t };
    s.from = Math.min(s.from, t); s.to = Math.max(s.to, t);
    sessions.set(r.session, s);
  }
  if (currentSession && !sessions.has(currentSession)) sessions.set(currentSession, { from: now, to: now });
  let found = 0;
  const sum = { requests: 0, input: 0, cache_write: 0, cache_read: 0, output: 0 }, byModel = {};
  let subagents = 0;
  for (const [id, s] of sessions) {
    const u = tokenUsage(findFiles(id), { from: s.from - LEAD_MS, to: id === currentSession ? now : s.to + TAIL_MS });
    if (!u) continue;
    found += 1; subagents += u.subagents;
    for (const k of Object.keys(sum)) sum[k] += u.total[k];
    for (const [m, b] of Object.entries(u.byModel)) {
      const into = byModel[m] || (byModel[m] = { requests: 0, input: 0, cache_write: 0, cache_read: 0, output: 0 });
      for (const k of Object.keys(into)) into[k] += b[k];
    }
  }
  return found ? { sessions: found, total: sum, byModel, subagents } : null;
}

function buildReport(records, opts = {}) {
  const now = opts.now || Date.now();
  const runs = records.filter((r) => r.command !== 'report');
  if (!runs.length) return { markdown: 'The run log is empty: no roto command has run in this folder since logging started.', summary: { commands: 0 } };
  const times = runs.map((r) => Date.parse(r.ts)).filter(Number.isFinite);
  const wall = Math.max(...times) - Math.min(...times);

  const byCommand = {};
  const failures = {};
  for (const r of runs) {
    const c = byCommand[r.command] || (byCommand[r.command] = { n: 0, ms: 0, failed: 0 });
    c.n += 1; c.ms += r.ms || 0;
    if (!r.ok) { c.failed += 1; failures[r.error_kind || 'other'] = (failures[r.error_kind || 'other'] || 0) + 1; }
  }
  const pages = comparePages(runs);
  const tokens = opts.tokens === false ? null : tokensFor(runs, { now, currentSession: opts.session, findFiles: opts.findFiles });

  const md = [];
  md.push('## Rebuild report', '');
  md.push(`- ${runs.length} roto commands over ${fmtMs(wall)} (first ${new Date(Math.min(...times)).toISOString()}), ${fmtMs(runs.reduce((a, r) => a + (r.ms || 0), 0))} of it inside roto`);
  if (Object.keys(failures).length) md.push(`- failed: ${Object.entries(failures).map(([k, n]) => `${n} ${k}`).join(', ')}`);
  if (tokens) {
    const t = tokens.total;
    md.push(`- tokens (Claude Code, ${tokens.sessions} session${tokens.sessions > 1 ? 's' : ''}${tokens.subagents ? `, ${tokens.subagents} subagents` : ''}): ${fmtN(t.input + t.cache_write + t.cache_read)} in (${fmtN(t.cache_read)} from cache), ${fmtN(t.output)} out, ${t.requests} requests`);
    for (const [m, b] of Object.entries(tokens.byModel)) md.push(`  - ${m}: ${fmtN(b.input + b.cache_write + b.cache_read)} in, ${fmtN(b.output)} out`);
  } else if (opts.tokens !== false) {
    md.push('- tokens: not found (only Claude Code sessions can be read; the log records the session id when roto runs inside one)');
  }
  if (pages.length) {
    md.push('', '| Page | Viewport | Compare rounds | Rows: first → last | Largest gap now |', '|---|---|---|---|---|');
    for (const p of pages) {
      const first = p.rounds[0], last = p.rounds[p.rounds.length - 1];
      md.push(`| ${p.original} | ${p.viewport} | ${p.rounds.length} | ${first.rows} → ${last.rows} | ${last.rows ? `${last.gap}px` : 'clean'} |`);
    }
  }
  md.push('', '| Command | Runs | Time | Failed |', '|---|---|---|---|');
  for (const [c, v] of Object.entries(byCommand).sort((a, b) => b[1].ms - a[1].ms)) md.push(`| ${c} | ${v.n} | ${fmtMs(v.ms)} | ${v.failed || ''} |`);

  const last = pages.map((p) => p.rounds[p.rounds.length - 1]);
  const summary = {
    commands: runs.length, wall_ms: wall, roto_ms: runs.reduce((a, r) => a + (r.ms || 0), 0),
    command_counts: Object.fromEntries(Object.entries(byCommand).map(([k, v]) => [k, v.n])),
    command_ms: Object.fromEntries(Object.entries(byCommand).map(([k, v]) => [k, v.ms])),
    failures,
    pages: new Set(pages.map((p) => p.original)).size, page_viewports: pages.length,
    compare_rounds: pages.reduce((a, p) => a + p.rounds.length, 0),
    rounds_median: median(pages.map((p) => p.rounds.length)),
    final_rows: last.reduce((a, r) => a + r.rows, 0),
    clean_page_viewports: last.filter((r) => r.rows === 0).length,
    final_max_gap_px: last.length ? Math.max(...last.map((r) => r.gap)) : null,
    tokens: tokens ? tokens.total : null,
    models: tokens ? Object.keys(tokens.byModel) : [],
    subagents: tokens ? tokens.subagents : null,
  };
  return { markdown: md.join('\n'), summary };
}

module.exports = { buildReport, comparePages, tokensFor, LEAD_MS, TAIL_MS };
