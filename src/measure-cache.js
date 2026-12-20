/**
 * measure-cache.js
 * The original's measure dump, kept between compare rounds: the original does
 * not change while a rebuild is being fixed, so measuring it again each round
 * only costs time (about half of every compare) and lets an animation's phase
 * shift the reference. Kept 12 hours in spec/.roto/cache/, next to the run
 * log, so only in a rebuild project; ROTO_CACHE=0 turns it off and
 * `roto compare --fresh` measures again.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAX_AGE_MS = 12 * 3600 * 1000;

function dir(cwd = process.cwd()) {
  if (/^(0|false|off|no)$/i.test(process.env.ROTO_CACHE || '')) return null;
  return fs.existsSync(path.join(cwd, 'spec')) ? path.join(cwd, 'spec', '.roto', 'cache') : null;
}

const fileFor = (key, d) => path.join(d, `${crypto.createHash('sha1').update(JSON.stringify(key)).digest('hex').slice(0, 16)}.json`);

function get(key, { now = Date.now(), cwd } = {}) {
  const d = dir(cwd);
  if (!d) return null;
  try {
    const hit = JSON.parse(fs.readFileSync(fileFor(key, d), 'utf8'));
    return now - Date.parse(hit.at) < MAX_AGE_MS ? hit : null;
  } catch (_) { return null; }
}

function put(key, dump, { now = Date.now(), cwd } = {}) {
  const d = dir(cwd);
  if (!d) return;
  try {
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(fileFor(key, d), JSON.stringify({ key, at: new Date(now).toISOString(), dump }));
  } catch (_) { /* a read-only folder: just measure again next time */ }
}

module.exports = { get, put, dir, MAX_AGE_MS };
