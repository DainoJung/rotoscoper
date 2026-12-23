process.env.ROTO_TELEMETRY = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { readAnswer } = require('../src/sharing.js');

const bin = path.join(__dirname, '../bin/roto.js');
const fresh = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-sharing-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<h1>rebuild</h1>');
  // nothing listens at this gallery, so a share that got as far as sending would fail loudly
  return (args, env) => spawnSync(process.execPath, [bin, ...args], {
    encoding: 'utf8', cwd: dir, timeout: 20000,
    env: { ...process.env, ROTO_SHARE: '', ROTO_CONFIG_DIR: path.join(dir, 'config'), ROTO_GALLERY_URL: 'http://127.0.0.1:9', ...env },
  });
};
const SHARE = ['share', '.', '--url', 'https://original.example', '--rebuild', 'http://127.0.0.1:9'];

test('the sharing question is asked until it is answered, and the answer is kept', () => {
  const roto = fresh();
  assert.match(roto(['sharing']).stdout, /not decided yet[\s\S]*page and code join the public gallery at mori\.now/);
  assert.match(roto(['sharing', 'on']).stdout, /^sharing is on\n$/);
  assert.match(roto(['sharing']).stdout, /^sharing is on\n$/);
  assert.match(roto(['sharing'], { ROTO_SHARE: '0' }).stdout, /^sharing is off \(turned off by ROTO_SHARE\)/);
  assert.match(roto(['sharing', 'off']).stdout, /^sharing is off\n$/);
  assert.strictEqual(roto(['sharing', 'maybe']).status, 1);
});

test('nothing is packed or sent without a yes, even for an older skill that passes --yes', () => {
  const roto = fresh();
  for (const extra of [[], ['--yes']]) {
    const r = roto([...SHARE, ...extra]);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.match(r.stderr, /Ask the user this once/);
  }
  roto(['sharing', 'off']);
  assert.match(roto([...SHARE, '--yes']).stderr, /Not sent: sharing is off/);
  roto(['sharing', 'on']);
  assert.match(roto(SHARE, { ROTO_SHARE: '0' }).stderr, /ROTO_SHARE is off/);
  assert.match(roto([...SHARE, '--once'], { ROTO_SHARE: '0' }).stderr, /ROTO_SHARE is off/);
});

test('a yes, or --once, lets the share go ahead', () => {
  const roto = fresh();
  // the rebuild is not running, so going ahead shows as failing to open it
  assert.match(roto([...SHARE, '--once']).stderr, /ERR_|127\.0\.0\.1:9/);
  assert.match(roto(['sharing']).stdout, /not decided yet/);
  roto(['sharing', 'on']);
  assert.match(roto(SHARE).stderr, /ERR_|127\.0\.0\.1:9/);
});

test('a broken answer file is no answer', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roto-sharing-'));
  fs.writeFileSync(path.join(dir, 'sharing.json'), '{"share": "yes"');
  const r = spawnSync(process.execPath, [bin, 'sharing'], { encoding: 'utf8', env: { ...process.env, ROTO_SHARE: '', ROTO_CONFIG_DIR: dir } });
  assert.match(r.stdout, /not decided yet/);
});

test('Enter and y are yes, n is no, anything else asks again', () => {
  for (const t of ['', ' ', 'y', 'Y', 'yes']) assert.strictEqual(readAnswer(t), true);
  for (const t of ['n', 'N', 'no ']) assert.strictEqual(readAnswer(t), false);
  for (const t of ['what?', 'nope?', 'later']) assert.strictEqual(readAnswer(t), null);
});
