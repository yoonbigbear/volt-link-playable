import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DOCS_DIR = path.resolve('./docs');
const ALLOWED_EXT_URL = 'https://www.youtube.com/game_api/v1';
const FILE_NAME_RE = /^[A-Za-z0-9_.-]+$/;
const FORBIDDEN_PATTERNS = [
  { name: 'localStorage', re: /\blocalStorage\b/g },
  { name: 'sessionStorage', re: /\bsessionStorage\b/g },
  { name: 'indexedDB', re: /\bindexedDB\b/g },
  { name: 'visibilitychange', re: /\bvisibilitychange\b/g },
  { name: 'document.hidden', re: /document\.hidden\b/g },
  { name: 'navigator.language', re: /navigator\.language\b/g },
  { name: 'eval(', re: /\beval\s*\(/g },
  { name: 'new Function', re: /\bnew\s+Function\s*\(/g },
  { name: 'role="dialog"', re: /role\s*=\s*["']dialog["']/gi },
  { name: 'aria-modal', re: /aria-modal/gi }
];

const files = fs.readdirSync(DOCS_DIR, { withFileTypes: true });
assert.ok(files.length > 0, 'docs/ must not be empty');
assert.ok(files.length <= 8000, 'Too many files in bundle');

let totalBytes = 0;
const indexPath = path.join(DOCS_DIR, 'index.html');
assert.ok(fs.existsSync(indexPath), 'docs/index.html must exist at bundle root');

for (const entry of files) {
  assert.ok(entry.isFile(), `Unexpected non-file entry in docs/: ${entry.name}`);
  assert.match(entry.name, FILE_NAME_RE, `Invalid bundle filename: ${entry.name}`);

  const fullPath = path.join(DOCS_DIR, entry.name);
  const stat = fs.statSync(fullPath);
  totalBytes += stat.size;
  assert.ok(stat.size < 30 * 1024 * 1024, `File exceeds 30 MiB: ${entry.name}`);

  const content = fs.readFileSync(fullPath, 'utf8');

  for (const rule of FORBIDDEN_PATTERNS) {
    assert.equal(
      rule.re.test(content),
      false,
      `Forbidden pattern "${rule.name}" found in docs/${entry.name}`
    );
    rule.re.lastIndex = 0;
  }

  // Check for any external http(s) URLs other than the official Playables SDK script
  const urlMatches = content.match(/https?:\/\/[^\s"'<>)]+/g) || [];
  for (const u of urlMatches) {
    assert.equal(
      u,
      ALLOWED_EXT_URL,
      `Disallowed external URL "${u}" found in docs/${entry.name}`
    );
  }
}

// Verify SDK loads before any other <script> in docs/index.html
const indexHtml = fs.readFileSync(indexPath, 'utf8');
const scriptTags = [...indexHtml.matchAll(/<script\b[^>]*src=["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);
assert.ok(scriptTags.length >= 2, 'Expected Playables SDK and game scripts');
assert.equal(scriptTags[0], ALLOWED_EXT_URL, `First <script> must be ${ALLOWED_EXT_URL}, got ${scriptTags[0]}`);
for (const src of scriptTags.slice(1)) {
  assert.ok(!src.startsWith('/') && !src.startsWith('http'), `Game script must use relative path: ${src}`);
}

// Verify stylesheet uses relative path
const cssLinks = [...indexHtml.matchAll(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);
for (const href of cssLinks) {
  assert.ok(!href.startsWith('/') && !href.startsWith('http'), `Stylesheet must use relative path: ${href}`);
}

// Verify required SDK hooks appear in docs/
const sdkCode = fs.readFileSync(path.join(DOCS_DIR, 'sdk.js'), 'utf8');
for (const api of [
  'firstFrameReady',
  'gameReady',
  'loadData',
  'saveData',
  'sendScore',
  'getLanguage',
  'isAudioEnabled',
  'onAudioEnabledChange',
  'onPause',
  'onResume'
]) {
  assert.ok(sdkCode.includes(api), `docs/sdk.js missing Playables API: ${api}`);
}

assert.ok(totalBytes < 15 * 1024 * 1024, `Bundle exceeds recommended 15 MiB limit (${totalBytes} bytes)`);

console.log(`PASS: ${files.length} files, ${totalBytes} bytes (${(totalBytes / 1024).toFixed(1)} KiB).`);
console.log(`PASS: SDK load order verified (${scriptTags.join(' -> ')}).`);
console.log('PASS: Zero forbidden storage/visibility/locale/eval/external-URL patterns found.');
