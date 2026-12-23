#!/usr/bin/env node
/**
 * usage-review.js
 * A digest of how rotoscoper did in the field over the last days, from the
 * anonymous telemetry in PostHog: which commands fail and how, how slow they
 * are, how many compare rounds a rebuild takes, how close it ends and how
 * many tokens it costs. The weekly review agent reads it (scripts/usage-review.md).
 *
 *   POSTHOG_PROJECT_ID=12345 [POSTHOG_PERSONAL_API_KEY=phx_...] node scripts/usage-review.js [--days 7] [--out digest.md] [--domains]
 *
 * The key is a personal API key with query:read. In a Claude Code cloud environment, store it as a
 * network secret for us.posthog.com instead: the proxy adds the Authorization header, so the agent
 * never sees the key and POSTHOG_PERSONAL_API_KEY stays unset.
 *
 * The digest holds aggregates only. Site domains are left out unless --domains
 * is given: never paste them into a public pull request.
 */
const fs = require('fs');
const { parseArgs } = require('node:util');

const QUERIES = {
  commands: (days) => `
    SELECT properties.command AS command, count() AS runs,
      countIf(toString(properties.ok) IN ('false', '0')) AS failed,
      round(quantile(0.5)(toFloat(properties.duration_ms)) / 1000, 1) AS p50_s,
      round(quantile(0.9)(toFloat(properties.duration_ms)) / 1000, 1) AS p90_s
    FROM events WHERE event = 'roto_command' AND timestamp > now() - INTERVAL ${days} DAY
    GROUP BY command ORDER BY runs DESC`,
  failures: (days) => `
    SELECT properties.command AS command, properties.error_kind AS kind, properties.version AS version, count() AS n
    FROM events WHERE event = 'roto_command' AND timestamp > now() - INTERVAL ${days} DAY
      AND toString(properties.ok) IN ('false', '0')
    GROUP BY command, kind, version ORDER BY n DESC LIMIT 30`,
  compare: (days) => `
    SELECT properties.viewport AS viewport, count() AS runs,
      quantile(0.5)(toFloat(properties.rows)) AS rows_p50,
      quantile(0.5)(toFloat(properties.max_gap_px)) AS gap_p50,
      round(avg(toFloat(properties.missing) + toFloat(properties.sections_missing)), 1) AS missing_avg,
      round(avg(toFloat(properties.extra)), 1) AS extra_avg
    FROM events WHERE event = 'roto_command' AND properties.command = 'compare' AND timestamp > now() - INTERVAL ${days} DAY
      AND toString(properties.ok) IN ('true', '1')
    GROUP BY viewport ORDER BY runs DESC`,
  reports: (days) => `
    SELECT properties.version AS version, count() AS rebuilds,
      quantile(0.5)(toFloat(properties.wall_ms)) / 60000 AS wall_min_p50,
      quantile(0.5)(toFloat(properties.compare_rounds)) AS rounds_p50,
      quantile(0.5)(toFloat(properties.rounds_median)) AS rounds_per_page_vp_p50,
      round(avg(toFloat(properties.clean_page_viewports) / greatest(toFloat(properties.page_viewports), 1)), 2) AS clean_share,
      quantile(0.5)(toFloat(properties.final_max_gap_px)) AS final_gap_p50,
      quantile(0.5)(toFloat(properties.tokens.output)) AS out_tokens_p50,
      quantile(0.5)(toFloat(properties.tokens.input) + toFloat(properties.tokens.cache_write) + toFloat(properties.tokens.cache_read)) AS in_tokens_p50,
      quantile(0.5)(toFloat(properties.subagents)) AS subagents_p50
    FROM events WHERE event = 'roto_command' AND properties.command = 'report' AND timestamp > now() - INTERVAL ${days} DAY
    GROUP BY version ORDER BY version DESC`,
  // Each install counts once, by its latest answer; undecided is asked but not answered.
  sharing: (days) => `
    SELECT answer, count() AS installs FROM (
      SELECT distinct_id, argMax(toString(properties.sharing), timestamp) AS answer
      FROM events WHERE event = 'roto_command' AND toString(properties.sharing) IN ('on', 'off', 'undecided')
        AND timestamp > now() - INTERVAL ${days} DAY
      GROUP BY distinct_id)
    GROUP BY answer ORDER BY installs DESC`,
  versions: (days) => `
    SELECT properties.version AS version, count(DISTINCT distinct_id) AS installs, count() AS runs
    FROM events WHERE event = 'roto_command' AND timestamp > now() - INTERVAL ${days} DAY
    GROUP BY version ORDER BY version DESC`,
  domains: (days) => `
    SELECT arrayJoin(JSONExtractArrayRaw(properties, 'domains')) AS domain, count() AS runs
    FROM events WHERE event = 'roto_command' AND timestamp > now() - INTERVAL ${days} DAY
    GROUP BY domain ORDER BY runs DESC LIMIT 20`,
};

async function hogql(query, { host, project, key }) {
  const res = await fetch(`${host}/api/projects/${project}/query/`, {
    method: 'POST',
    headers: { ...(key ? { Authorization: `Bearer ${key}` } : {}), 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query } }),
  });
  if (!res.ok) throw new Error(`PostHog query failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
  const body = await res.json();
  return { columns: body.columns, rows: body.results };
}

function table({ columns, rows }) {
  if (!rows.length) return '_none_';
  const cell = (v) => (v == null ? '' : typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v).replace(/\|/g, '/'));
  return [`| ${columns.join(' | ')} |`, `|${columns.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');
}

const TITLES = {
  commands: 'Commands: runs, failures, duration',
  failures: 'Failures by kind and version',
  compare: 'Compare results by viewport (every round, not only the last)',
  reports: 'Finished rebuilds (roto report) by version',
  sharing: 'Sharing: installs by their latest answer',
  versions: 'Versions in use',
  domains: 'Sites (domains)',
};

async function main() {
  const { values } = parseArgs({
    options: {
      days: { type: 'string', default: '7' }, out: { type: 'string' }, domains: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const days = Math.max(1, Math.min(90, parseInt(values.days, 10) || 7));
  const names = Object.keys(QUERIES).filter((k) => k !== 'domains' || values.domains);
  if (values['dry-run']) return console.log(names.map((n) => `-- ${n}${QUERIES[n](days)}`).join('\n\n'));
  const conn = {
    host: (process.env.POSTHOG_HOST || 'https://us.posthog.com').replace(/\/$/, ''),
    project: process.env.POSTHOG_PROJECT_ID, key: process.env.POSTHOG_PERSONAL_API_KEY,
  };
  if (!conn.project) throw new Error('set POSTHOG_PROJECT_ID, and either POSTHOG_PERSONAL_API_KEY (a personal API key with query:read) or a network secret that adds it');
  const parts = [`# rotoscoper usage, last ${days} days (${new Date().toISOString().slice(0, 10)})`];
  for (const n of names) parts.push(`## ${TITLES[n]}\n\n${table(await hogql(QUERIES[n](days), conn))}`);
  const text = parts.join('\n\n') + '\n';
  if (values.out) fs.writeFileSync(values.out, text); else process.stdout.write(text);
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });

module.exports = { QUERIES, table };
