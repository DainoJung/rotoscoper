/**
 * telemetry.js
 * Anonymous usage data, on unless turned off: which command ran, whether it
 * worked (and if not, the kind of failure), how long it took, the domains of
 * the sites it was pointed at, numbers from the result (compare rows and gap,
 * bench scores), the answer to the sharing question, and from `report` a
 * rebuild's rounds, time and token totals.
 * Never a page's content, a file, a path, code or an error message. A random id tells runs of one install apart; it names no one.
 *
 * Off with ROTO_TELEMETRY=0, DO_NOT_TRACK=1 or `roto telemetry off`.
 * A notice is printed once, on the first run.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const HOST = 'https://us.i.posthog.com';
const KEY = 'phc_pqVKbLakXfnECtZUuDQwQJnyndiUwJw5jLXLtM3BChQq';
const NOTICE = [
  'rotoscoper sends anonymous usage data: the command, whether it worked, how long it took, the domains',
  'of the sites it measured, result numbers (compare rows, scores), whether you share rebuilds and, from',
  '`roto report`, rounds, time and token totals. Never page content, files, paths, code or error messages.',
  'Turn it off with `roto telemetry off` or ROTO_TELEMETRY=0. https://github.com/DainoJung/rotoscoper#telemetry',
].join('\n');

// Raised whenever what is sent grows, so everyone sees the notice again once.
const NOTICE_VERSION = 3;

const configFile = () => path.join(process.env.ROTO_CONFIG_DIR || path.join(os.homedir(), '.config', 'rotoscoper'), 'telemetry.json');

function readConfig() {
  try { return JSON.parse(fs.readFileSync(configFile(), 'utf8')); } catch (_) { return {}; }
}

function writeConfig(config) {
  try {
    fs.mkdirSync(path.dirname(configFile()), { recursive: true });
    fs.writeFileSync(configFile(), JSON.stringify(config, null, 2) + '\n');
  } catch (_) { /* a read-only home: telemetry just stays anonymous and unsaved */ }
}

const offByEnv = () => /^(0|false|off|no)$/i.test(process.env.ROTO_TELEMETRY || '') || /^(1|true)$/i.test(process.env.DO_NOT_TRACK || '');

function enabled() {
  return !offByEnv() && readConfig().enabled !== false;
}

function setEnabled(on) {
  writeConfig({ ...readConfig(), enabled: on, noticeShown: true, noticeVersion: NOTICE_VERSION });
}

function domainOf(value) {
  try {
    const u = new URL(value);
    if (!/^https?:$/.test(u.protocol)) return null;
    return /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(u.hostname) ? 'localhost' : u.hostname.replace(/^www\./, '');
  } catch (_) { return null; }
}

async function track(event, properties) {
  if (!enabled()) return;
  const config = readConfig();
  if (!config.id) config.id = crypto.randomUUID();
  if (config.noticeVersion !== NOTICE_VERSION) {
    process.stderr.write(`\n${NOTICE}\n\n`);
    config.noticeShown = true;
    config.noticeVersion = NOTICE_VERSION;
  }
  writeConfig(config);
  const body = {
    api_key: KEY, event, distinct_id: config.id,
    properties: {
      ...properties, $process_person_profile: false,
      version: require('../package.json').version, node: process.versions.node, os: process.platform,
    },
  };
  try {
    await fetch(`${HOST}/i/v0/e/`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(1500),
    });
  } catch (_) { /* offline or blocked: never fail a command over telemetry */ }
}

module.exports = { track, enabled, setEnabled, domainOf, offByEnv, NOTICE, NOTICE_VERSION };
