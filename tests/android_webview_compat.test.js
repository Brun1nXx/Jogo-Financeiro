const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const manifest = fs.readFileSync(path.join(root, 'android', 'AndroidManifest.xml'), 'utf8');
const minimumSdk = Number(manifest.match(/android:minSdkVersion="(\d+)"/)[1]);
const source = fs.readdirSync(path.join(root, 'js'))
  .filter((file) => file.endsWith('.js'))
  .map((file) => fs.readFileSync(path.join(root, 'js', file), 'utf8'))
  .join('\n');

assert.strictEqual(minimumSdk, 24, 'This compatibility check targets Android 7.0 / WebView 51');
[
  [/\basync\s*\(/, 'async functions'],
  [/\bawait\b/, 'await expressions'],
  [/\?\?(?:\s|[A-Za-z_$({])/, 'nullish coalescing'],
  [/\?\.\s*[A-Za-z_$]/, 'optional chaining'],
  [/\{\s*\.\.\./, 'object spread'],
  [/\*\*\s*[\w(]/, 'exponentiation operator'],
  [/Object\.(?:entries|fromEntries)\s*\(/, 'newer Object methods'],
  [/\bcatch\s*\{/, 'optional catch binding'],
].forEach(([pattern, feature]) => {
  assert.doesNotMatch(source, pattern, `${feature} is unsupported by the minimum Android WebView`);
});

console.log('Android minimum-WebView compatibility checks passed.');
