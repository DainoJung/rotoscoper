process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { compareStats } = require('../src/compare.js');
const runlog = require('../src/runlog.js');
const { tokenUsage, sessionFiles } = require('../src/usage.js');
const { buildReport } = require('../src/report.js');

const dump = (blocks, h = 900) => `viewport 1440x900, page height 3000\n\n## hero — y0 h${h}\n${blocks.join('\n')}`;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'roto-report-'));

test('compare stats count each kind of row and the largest gap among paired blocks', () => {
  const a = dump(['H1 120,96,900x64 r0 fs56px', 'A 600,200,240x52 r999', 'DIV 100,600,300x200 r8']);
  const b = dump(['H1 120,110,900x64 r0 fs56px', 'A 600,200,240x52 r999', 'IMG 900,40,40x40 r0'], 960);
  assert.deepStrictEqual(compareStats(a, b), {
    rows: 4, off: 1, missing: 1, extra: 1, sections_missing: 0, sections_extra: 0, height_rows: 1, max_gap_px: 14,
  });
  assert.strictEqual(compareStats(a, a).rows, 0);
});

test('the run log lives in spec/.roto only where there is a spec folder, and ROTO_LOG overrides it', () => {
  const dir = tmp();
  const env = process.env.ROTO_LOG;
  delete process.env.ROTO_LOG;
  assert.strictEqual(runlog.logPath(dir), null);
  fs.mkdirSync(path.join(dir, 'spec'));
  assert.strictEqual(runlog.logPath(dir), path.join(dir, 'spec', '.roto', 'runs.jsonl'));
  process.env.ROTO_LOG = '0';
  assert.strictEqual(runlog.logPath(dir), null);
  process.env.ROTO_LOG = 'logs/r.jsonl';
  assert.strictEqual(runlog.logPath(dir), path.join(dir, 'logs', 'r.jsonl'));
  if (env === undefined) delete process.env.ROTO_LOG; else process.env.ROTO_LOG = env;
});

test('a failure is reduced to its kind', () => {
  assert.strictEqual(runlog.errorKind(new Error('page.goto: Timeout 60000ms exceeded.')), 'timeout');
  assert.strictEqual(runlog.errorKind(new Error('page.goto: net::ERR_NAME_NOT_RESOLVED at https://x.invalid/')), 'navigation');
  assert.strictEqual(runlog.errorKind(new Error('usage: roto compare <original> <rebuild>')), 'usage');
  assert.strictEqual(runlog.errorKind(new Error("ENOENT: no such file or directory, open 'spec/a.txt'")), 'file');
  assert.strictEqual(runlog.errorKind(new Error('something odd')), 'other');
});

test('every command run from a rebuild folder adds one local line, with its numbers', () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, 'spec'));
  fs.writeFileSync(path.join(dir, 'spec/a.txt'), dump(['H1 120,96,900x64 r0 fs56px']));
  fs.writeFileSync(path.join(dir, 'spec/b.txt'), dump(['H1 120,104,900x64 r0 fs56px']));
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, '../bin/roto.js'), ...args],
    { cwd: dir, encoding: 'utf8', env: { ...process.env, ROTO_LOG: '', CLAUDE_CODE_SESSION_ID: 'test-session' } });
  run('compare', 'spec/a.txt', 'spec/b.txt');
  run('compare', 'spec/a.txt', 'spec/missing.txt');
  const lines = runlog.read(path.join(dir, 'spec/.roto/runs.jsonl'));
  assert.strictEqual(lines.length, 2);
  assert.strictEqual(lines[0].ok, true);
  assert.strictEqual(lines[0].stats.rows, 1);
  assert.strictEqual(lines[0].stats.max_gap_px, 8);
  assert.strictEqual(lines[0].local.original, 'spec/a.txt');
  assert.strictEqual(lines[0].local.rebuild, 'spec/b.txt');
  assert.strictEqual(lines[0].session, 'test-session');
  assert.strictEqual(lines[1].ok, false);
  assert.strictEqual(lines[1].error_kind, 'file');
  const report = run('report', '--skip-tokens');
  assert.strictEqual(report.status, 0, report.stderr);
  assert.match(report.stdout, /\| spec\/a\.txt \| desktop \| 1 \| 1 → 1 \| 8px \|/);
  assert.match(report.stdout, /failed: 1 file/);
});

test('tokens are summed once per request, only inside the time window', () => {
  const dir = tmp();
  const projects = path.join(dir, 'projects', '-work-site');
  fs.mkdirSync(path.join(projects, 'sess-1', 'subagents'), { recursive: true });
  const line = (t, req, usage, model = 'claude-test') => JSON.stringify({ type: 'assistant', timestamp: t, requestId: req, message: { model, usage, content: [{ type: 'text', text: 'secret page text' }] } });
  const u = { input_tokens: 10, cache_creation_input_tokens: 100, cache_read_input_tokens: 1000, output_tokens: 5 };
  fs.writeFileSync(path.join(projects, 'sess-1.jsonl'), [
    line('2026-01-01T10:00:00Z', 'r1', u), line('2026-01-01T10:00:00Z', 'r1', u), // one request, two content blocks
    line('2026-01-01T10:05:00Z', 'r2', u),
    line('2026-01-01T12:00:00Z', 'r3', u), // outside the window
    '{"type":"user","message":{"content":"hi"}}',
  ].join('\n'));
  fs.writeFileSync(path.join(projects, 'sess-1', 'subagents', 'agent-x.jsonl'), line('2026-01-01T10:06:00Z', 's1', u, 'claude-small'));
  const files = sessionFiles('sess-1', [dir]);
  assert.strictEqual(files.length, 2);
  const got = tokenUsage(files, { from: Date.parse('2026-01-01T09:59:00Z'), to: Date.parse('2026-01-01T11:00:00Z') });
  assert.deepStrictEqual(got.total, { requests: 3, input: 30, cache_write: 300, cache_read: 3000, output: 15 });
  assert.deepStrictEqual(Object.keys(got.byModel).sort(), ['claude-small', 'claude-test']);
  assert.strictEqual(got.subagents, 1);
  assert.strictEqual(JSON.stringify(got).includes('secret'), false);
  assert.deepStrictEqual(sessionFiles('../etc', [dir]), []);
});

test('the report follows each page and viewport over its compare rounds, and its summary holds no URL or path', () => {
  const rec = (min, original, viewport, rows, gap, extra = {}) => ({
    ts: new Date(Date.UTC(2026, 0, 1, 10, min)).toISOString(), command: 'compare', ok: true, ms: 20000, viewport,
    stats: { rows, max_gap_px: gap, missing: 0, sections_missing: 0 }, local: { original, rebuild: 'http://localhost:3000/' }, session: 's', ...extra,
  });
  const records = [
    rec(0, 'https://example.com/', 'desktop', 30, 120), rec(10, 'https://example.com/', 'desktop', 6, 9), rec(20, 'https://example.com/', 'desktop', 0, 0),
    rec(25, 'https://example.com/', 'phone', 12, 40), rec(30, 'https://example.com/', 'phone', 3, 5),
    { ts: '2026-01-01T10:31:00.000Z', command: 'measure', ok: false, ms: 60000, error_kind: 'timeout', session: 's' },
  ];
  const { markdown, summary } = buildReport(records, { now: Date.parse('2026-01-01T10:40:00Z'), findFiles: () => [], tokens: true });
  assert.match(markdown, /\| https:\/\/example\.com\/ \| desktop \| 3 \| 30 → 0 \| clean \|/);
  assert.match(markdown, /\| https:\/\/example\.com\/ \| phone \| 2 \| 12 → 3 \| 5px \|/);
  assert.strictEqual(summary.pages, 1);
  assert.strictEqual(summary.page_viewports, 2);
  assert.strictEqual(summary.compare_rounds, 5);
  assert.strictEqual(summary.rounds_median, 2.5);
  assert.strictEqual(summary.clean_page_viewports, 1);
  assert.strictEqual(summary.final_rows, 3);
  assert.strictEqual(summary.final_max_gap_px, 5);
  assert.deepStrictEqual(summary.failures, { timeout: 1 });
  assert.strictEqual(summary.wall_ms, 31 * 60000);
  assert.strictEqual(summary.tokens, null);
  assert.doesNotMatch(JSON.stringify(summary), /example|localhost|http|spec\//);
});

test('the original\'s measurement is kept 12 hours in a rebuild project, and not at all elsewhere', () => {
  const cache = require('../src/measure-cache.js');
  const dir = tmp();
  const key = { url: 'https://example.com/', viewport: 'desktop', sectionSelector: null, settleMs: 1000 };
  cache.put(key, 'dump', { cwd: dir });
  assert.strictEqual(cache.get(key, { cwd: dir }), null);
  fs.mkdirSync(path.join(dir, 'spec'));
  const t = Date.parse('2026-01-01T10:00:00Z');
  cache.put(key, 'viewport 1440x900', { cwd: dir, now: t });
  assert.strictEqual(cache.get(key, { cwd: dir, now: t + 3600e3 }).dump, 'viewport 1440x900');
  assert.strictEqual(cache.get({ ...key, viewport: 'phone' }, { cwd: dir, now: t }), null);
  assert.strictEqual(cache.get(key, { cwd: dir, now: t + 13 * 3600e3 }), null);
});

test('one compare over several viewports prints a table per viewport and logs each viewport for the report', () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, 'spec'));
  fs.writeFileSync(path.join(dir, 'spec/a.txt'), dump(['H1 120,96,900x64 r0 fs56px']));
  fs.writeFileSync(path.join(dir, 'spec/b.txt'), dump(['H1 120,106,900x64 r0 fs56px']));
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, '../bin/roto.js'), ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, ROTO_LOG: '' } });
  const r = run('compare', 'spec/a.txt', 'spec/b.txt', '--viewport', 'desktop,phone', '--out', 'spec/cmp.txt');
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout, 'desktop: 1 rows, largest gap 10px\nphone: 1 rows, largest gap 10px\n');
  assert.match(fs.readFileSync(path.join(dir, 'spec/cmp.txt'), 'utf8'), /^## desktop\n\n\| Section[\s\S]*\n## phone\n/);
  const [line] = runlog.read(path.join(dir, 'spec/.roto/runs.jsonl'));
  assert.strictEqual(line.stats.rows, 2);
  assert.strictEqual(line.stats.viewports, 2);
  const report = run('report', '--skip-tokens').stdout;
  assert.match(report, /\| spec\/a\.txt \| desktop \| 1 \| 1 → 1 \| 10px \|/);
  assert.match(report, /\| spec\/a\.txt \| phone \| 1 \| 1 → 1 \| 10px \|/);
});
