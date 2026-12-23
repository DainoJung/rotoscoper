/**
 * sharing.js
 * Whether this user shares finished rebuilds in the public gallery. They are
 * asked once, the answer is kept on this machine, and `roto share` sends
 * nothing until it is yes.
 *
 * Changed with `roto sharing on|off`. ROTO_SHARE=0 is off whatever was saved.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const QUESTION = [
  'Rotoscoper is free. Give back by sharing your rebuilds?',
  '',
  'When a rebuild is done, its page and code join the public gallery at mori.now,',
  'after a review. .env files and key files are left out.',
  '',
  'Asked only once. Change it anytime: roto sharing off',
  'Terms: https://mori.now/terms',
].join('\n');

const ASK_USER = `Sharing is not decided yet, so nothing is sent. Ask the user this once, then run \`roto sharing on\` or \`roto sharing off\` with their answer:\n\n${QUESTION}`;

const file = () => path.join(process.env.ROTO_CONFIG_DIR || path.join(os.homedir(), '.config', 'rotoscoper'), 'sharing.json');

const offByEnv = () => /^(0|false|off|no)$/i.test(process.env.ROTO_SHARE || '');

/** 'on', 'off' or 'undecided'. A file that cannot be read is no answer, never a yes. */
function sharing() {
  if (offByEnv()) return 'off';
  try {
    const { share } = JSON.parse(fs.readFileSync(file(), 'utf8'));
    return share === true ? 'on' : share === false ? 'off' : 'undecided';
  } catch (_) { return 'undecided'; }
}

function setSharing(on) {
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify({ share: on, answered: new Date().toISOString() }, null, 2) + '\n');
}

/** Enter is yes, as the [Y/n] beside the question says; anything unclear asks again. Null: no answer. */
function readAnswer(text) {
  const t = text.trim();
  if (/^(y|yes)?$/i.test(t)) return true;
  return /^(n|no)$/i.test(t) ? false : null;
}

module.exports = { QUESTION, ASK_USER, sharing, setSharing, offByEnv, readAnswer };
