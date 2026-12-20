/**
 * runlog.js
 * A local record of every roto command run in a rebuild project, so a rebuild
 * can be looked back on: how many compare rounds each page took, how far off
 * it still was, what failed and how long things took (`roto report` reads it).
 *
 * One JSON line per command in spec/.roto/runs.jsonl, written only when the
 * folder the command runs in has a spec/ folder (the skill's layout) or
 * ROTO_LOG names a file. ROTO_LOG=0 turns it off. The file stays on this
 * machine: full URLs and file names are kept here because nothing in it is
 * sent anywhere.
 */
const fs = require('fs');
const path = require('path');

function logPath(cwd = process.cwd()) {
  const env = process.env.ROTO_LOG || '';
  if (/^(0|false|off|no)$/i.test(env)) return null;
  if (env) return path.resolve(cwd, env);
  return fs.existsSync(path.join(cwd, 'spec')) ? path.join(cwd, 'spec', '.roto', 'runs.jsonl') : null;
}

function append(record, file = logPath()) {
  if (!file) return;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, JSON.stringify(record) + '\n');
  } catch (_) { /* a read-only folder: never fail a command over its log */ }
}

function read(file = logPath()) {
  if (!file || !fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap((line) => {
    try { return [JSON.parse(line)]; } catch (_) { return []; }
  });
}

/** A failure's kind, never its message: what telemetry may carry. */
function errorKind(err) {
  const m = String((err && err.message) || err || '');
  if (/^usage: |takes comma-separated|give at least one|unknown command|Unknown option|Unexpected argument/i.test(m)) return 'usage';
  if (/timeout|timed out|Timeout \d+ms exceeded/i.test(m)) return 'timeout';
  if (/net::ERR_|ERR_NAME|ENOTFOUND|ECONNREFUSED|Navigation|navigating/i.test(m)) return 'navigation';
  if (/Cannot find module|Executable doesn't exist|browserType\.launch/i.test(m)) return 'setup';
  if (/ENOENT|no such file/i.test(m)) return 'file';
  if (/JSON|Unexpected token/i.test(m)) return 'parse';
  return 'other';
}

module.exports = { logPath, append, read, errorKind };
