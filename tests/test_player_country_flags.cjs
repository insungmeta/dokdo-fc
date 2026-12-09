const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../assets/player-country-flags.js'), 'utf8');
const sandbox = {window: {}, URLSearchParams, location:{search:'?lang=en'}};
vm.runInNewContext(src, sandbox);
assert.equal(sandbox.window.dokdoCountryFlag('Unlisted'), '');
vm.runInNewContext(src.replace('const declarations = [];', `const declarations = [
  ['Specimen-JP', 'JP'], ['Specimen-KR', 'KR'], ['Conflicting', 'KR'],
  ['CONFLICTING', 'US'], ['Malformed', 'not-a-code'], ['Unassigned','ZZ']
];`), sandbox);
const flag = sandbox.window.dokdoCountryFlag;
assert.match(flag(' specimen-jp '), /aria-label="Japan".*🇯🇵/);
assert.match(flag('Specimen-KR', 'ko'), /aria-label="대한민국".*🇰🇷/);
for (const name of ['Unlisted','Conflicting','Malformed','Unassigned','constructor']) assert.equal(flag(name), '');
console.log('Player country flag checks passed');
