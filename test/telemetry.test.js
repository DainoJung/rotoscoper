process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { domainOf } = require('../src/telemetry.js');

test('only a site\'s domain is ever sent, with local addresses folded into one', () => {
  assert.strictEqual(domainOf('https://www.gsap.com/docs/v3/?q=1'), 'gsap.com');
  assert.strictEqual(domainOf('http://localhost:5173/'), 'localhost');
  assert.strictEqual(domainOf('http://127.0.0.1:3000'), 'localhost');
  assert.strictEqual(domainOf('file:///Users/me/site/index.html'), null);
  assert.strictEqual(domainOf('spec/home.txt'), null);
});

test('telemetry can be turned off for good, and an environment variable turns it off too', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-telemetry-'));
  const roto = (args, env) => spawnSync(process.execPath, [path.join(__dirname, '../bin/roto.js'), 'telemetry', ...args],
    { encoding: 'utf8', env: { ...process.env, ROTO_TELEMETRY: '', DO_NOT_TRACK: '', ROTO_CONFIG_DIR: dir, ...env } }).stdout;
  assert.match(roto([]), /^telemetry is on\n\nrotoscoper sends anonymous usage data/);
  assert.match(roto(['off']), /^telemetry is off\n/);
  assert.match(roto([]), /^telemetry is off\n/);
  assert.match(roto(['on']), /^telemetry is on\n/);
  assert.match(roto([], { DO_NOT_TRACK: '1' }), /^telemetry is off \(turned off by ROTO_TELEMETRY or DO_NOT_TRACK\)/);
});
