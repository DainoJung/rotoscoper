/**
 * usage.js
 * Tokens an agent spent on a rebuild, read from the agent's own session
 * record. Only Claude Code keeps one where a command can find it: each
 * session is a JSONL file under ~/.claude/projects/<folder>/<session-id>.jsonl,
 * with the session's subagents under <session-id>/subagents/. Every assistant
 * message carries the API's usage numbers.
 *
 * Only those numbers are read: no message text leaves this function.
 * A message's content blocks are written as separate lines that repeat the
 * same usage, so lines are counted once per request id.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

function configDirs() {
  const dirs = [process.env.CLAUDE_CONFIG_DIR, process.env.ORCA_CLAUDE_CONFIG_DIR, path.join(os.homedir(), '.claude')];
  return [...new Set(dirs.filter(Boolean))];
}

/** The session's own file and its subagents' files, or [] when it cannot be found. */
function sessionFiles(sessionId, dirs = configDirs()) {
  if (!sessionId || !/^[\w-]+$/.test(sessionId)) return [];
  for (const dir of dirs) {
    const projects = path.join(dir, 'projects');
    if (!fs.existsSync(projects)) continue;
    for (const folder of fs.readdirSync(projects)) {
      const main = path.join(projects, folder, `${sessionId}.jsonl`);
      if (!fs.existsSync(main)) continue;
      const subDir = path.join(projects, folder, sessionId, 'subagents');
      const subs = fs.existsSync(subDir) ? fs.readdirSync(subDir).filter((f) => f.endsWith('.jsonl')).map((f) => path.join(subDir, f)) : [];
      return [main, ...subs];
    }
  }
  return [];
}

const EMPTY = () => ({ requests: 0, input: 0, cache_write: 0, cache_read: 0, output: 0 });

/**
 * Sum the usage of every request made between from and to (ms since epoch).
 * Returns { total, byModel, subagents } or null when no file was found.
 */
function tokenUsage(files, { from = 0, to = Infinity } = {}) {
  if (!files.length) return null;
  const total = EMPTY(), byModel = {};
  let subagents = 0;
  for (const file of files) {
    const seen = new Set();
    let used = false;
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      if (!line.includes('"usage"')) continue;
      let row;
      try { row = JSON.parse(line); } catch (_) { continue; }
      const msg = row.message;
      if (row.type !== 'assistant' || !msg || !msg.usage) continue;
      const t = Date.parse(row.timestamp);
      if (!(t >= from && t <= to)) continue;
      const key = row.requestId || msg.id || row.uuid;
      if (seen.has(key)) continue;
      seen.add(key);
      used = true;
      const u = msg.usage;
      const model = msg.model || 'unknown';
      for (const bucket of [total, byModel[model] || (byModel[model] = EMPTY())]) {
        bucket.requests += 1;
        bucket.input += u.input_tokens || 0;
        bucket.cache_write += u.cache_creation_input_tokens || 0;
        bucket.cache_read += u.cache_read_input_tokens || 0;
        bucket.output += u.output_tokens || 0;
      }
    }
    if (used && file.includes(`${path.sep}subagents${path.sep}`)) subagents += 1;
  }
  return { total, byModel, subagents };
}

module.exports = { sessionFiles, tokenUsage, configDirs };
