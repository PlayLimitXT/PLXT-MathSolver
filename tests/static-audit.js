/* Dependency-free repository audit. Runs in CI with plain Node.
   Verifies syntax, local assets, i18n parity, DOM references, brand policy,
   version consistency and documentation links. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const problems = [];
const notes = [];
const fail = (msg) => problems.push(msg);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf-8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const relFiles = (dir, suffix) => {
  const base = path.join(ROOT, dir);
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base).filter(f => f.endsWith(suffix)).map(f => path.join(dir, f));
};

/* 1. Required repository manifest. */
const manifest = [
  'index.html', 'package.json', 'LICENSE', 'README.md', 'README.en.md',
  'CHANGELOG.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md',
  'RELEASE_SUMMARY.md', '.gitignore', '.gitattributes', '.editorconfig',
  '.github/workflows/ci.yml', '.github/ISSUE_TEMPLATE/bug_report.md',
  '.github/ISSUE_TEMPLATE/feature_request.md', '.github/PULL_REQUEST_TEMPLATE.md',
  'docs/ARCHITECTURE.md', 'docs/TESTING.md', 'tests/README.md',
  'tests/static-audit.js', 'tests/run.js', 'tests/judge.py', 'tests/e2e.js',
  'tests/ai.js', 'js/ai.js',
  'tests/truth-table.json', 'tests/oracle/gen_cases.py',
  'assets/brand.svg', 'LICENSES/katex-MIT.txt', 'LICENSES/mathjs-Apache-2.0.txt',
  'vendor/mathjs/math.min.js', 'vendor/katex/katex.min.js', 'vendor/katex/katex.min.css'
];
manifest.forEach(f => { if (!exists(f)) fail('missing required file: ' + f); });
notes.push('manifest files: ' + manifest.length);

/* 2. First-party JavaScript must parse and stay clean. */
const jsFiles = relFiles('js', '.js');
const html = read('index.html');
const firstPartyTexts = [];
jsFiles.forEach(f => {
  const src = read(f);
  try { new vm.Script(src, { filename: f }); }
  catch (e) { fail('syntax error in ' + f + ': ' + e.message); }
  firstPartyTexts.push([f, src]);
});
const cssFiles = relFiles('css', '.css').concat(['vendor/katex/katex.min.css']);
cssFiles.forEach(f => firstPartyTexts.push([f, read(f)]));
firstPartyTexts.push(['index.html', html]);

const forbidden = [
  [/\bconsole\.(log|debug|warn|error|info)\s*\(/, 'console call'],
  [/\bdebugger\b/, 'debugger statement'],
  [/\b(TODO|FIXME|XXX|HACK)\b/, 'unresolved marker'],
  [/\/data\/workspace|\/home\/[a-z]+\/|\/tmp\//, 'absolute sandbox path'],
  [/file:\/\/\//, 'file:// URL in source'],
  [/\beval\s*\(/, 'eval'],
  [/document\.write\s*\(/, 'document.write'],
  [/\b(alert|confirm|prompt)\s*\(/, 'blocking dialog'],
  [/https?:\/\/(?!www\.w3\.org\/2000\/svg)/i, 'remote URL in runtime source']
];
firstPartyTexts.forEach(([f, src]) => {
  forbidden.forEach(([re, label]) => {
    if (re.test(src)) fail(f + ': ' + label);
  });
  /* Comments are English by project convention. */
  const comments = src.match(/\/\*[\s\S]*?\*\/|(?<![\w:])[^\n]*\/\/[^\n]*/g) || [];
  comments.forEach(c => {
    if (/[\u4e00-\u9fff]/.test(c)) fail(f + ': Chinese characters in a comment');
  });
});
notes.push('first-party sources scanned: ' + firstPartyTexts.length);

/* 3. Every local asset referenced by HTML or CSS must exist. */
const refRe = /(?:src|href)\s*=\s*"([^"]+)"/g;
let m;
while ((m = refRe.exec(html)) !== null) {
  const u = m[1];
  if (/^(https?:|data:|#|mailto:)/.test(u)) continue;
  if (!exists(u.split('#')[0])) fail('index.html references missing asset: ' + u);
}
cssFiles.forEach(f => {
  const src = read(f);
  const re = /url\(\s*['"]?([^'")]+)['"]?\s*\)/g;
  let q;
  while ((q = re.exec(src)) !== null) {
    const u = q[1];
    if (/^(data:|https?:)/.test(u)) continue;
    const target = path.join(path.dirname(f), u.split('#')[0]);
    if (!exists(target)) fail(f + ' references missing asset: ' + u);
  }
});

/* 4. i18n dictionaries must be identical; all literal keys must resolve. */
const i18n = read('js/i18n.js');
function dictKeys(lang) {
  const marker = lang + ': {';
  const i = i18n.indexOf(marker);
  if (i < 0) { fail('missing i18n dictionary: ' + lang); return new Set(); }
  let seg = i18n.slice(i + marker.length);
  const cuts = [seg.indexOf('\n    en: {'), seg.indexOf('\n    zh: {'), seg.indexOf('\n  };')]
    .filter(x => x > 0);
  if (cuts.length) seg = seg.slice(0, Math.min(...cuts));
  const keys = new Set();
  const re = /'([A-Za-z0-9_.\-]+)'\s*:/g;
  let k;
  while ((k = re.exec(seg)) !== null) keys.add(k[1]);
  return keys;
}
const zh = dictKeys('zh'), en = dictKeys('en');
const onlyZh = [...zh].filter(k => !en.has(k));
const onlyEn = [...en].filter(k => !zh.has(k));
if (onlyZh.length) fail('i18n keys only in zh: ' + onlyZh.slice(0, 8).join(', '));
if (onlyEn.length) fail('i18n keys only in en: ' + onlyEn.slice(0, 8).join(', '));
const dataKeys = [...html.matchAll(/data-i18n="([^"]+)"/g)].map(x => x[1]);
dataKeys.forEach(k => { if (!zh.has(k)) fail('data-i18n key missing: ' + k); });
const tKeys = new Set();
jsFiles.forEach(f => {
  const src = read(f);
  let q; const re = /I\.t\(\s*'([A-Za-z0-9_.\-]+)'/g;
  while ((q = re.exec(src)) !== null) if (!q[1].endsWith('.')) tKeys.add(q[1]);
});
[...tKeys].forEach(k => { if (!zh.has(k)) fail('I.t() key missing: ' + k); });
notes.push('i18n keys: zh=' + zh.size + ' en=' + en.size +
           ', data-i18n=' + dataKeys.length + ', I.t literals=' + tKeys.size);

/* 5. DOM ids referenced with $('id') must exist in HTML or be created at runtime. */
const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(x => x[1]));
const dynamicIds = new Set(['plotCanvas', 'aiPlotCanvas', 'graphCoord', 'btnGrid', 'btnRoots',
  'btnResetView', 'btnZoomIn', 'btnZoomOut', 'overlayInput', 'legendSecondary',
  'latexPreviewKey', 'tmpTextarea']);
const refs = new Set();
jsFiles.forEach(f => {
  const src = read(f);
  let q;
  const re1 = /\$\('([^']+)'\)/g;
  while ((q = re1.exec(src)) !== null) refs.add(q[1]);
  const re2 = /getElementById\('([^']+)'\)/g;
  while ((q = re2.exec(src)) !== null) refs.add(q[1]);
});
[...refs].forEach(id => {
  if (!htmlIds.has(id) && !dynamicIds.has(id)) fail('unresolved DOM id: ' + id);
});
notes.push('DOM ids: html=' + htmlIds.size + ' referenced=' + refs.size);

/* 6. Fixed brand policy and SVG hygiene. */
const svg = read('assets/brand.svg');
if (!/PLXT MathSolver/.test(html)) fail('fixed product name missing from index.html');
if (/btnLogo|js\/logo\.js|logoModal/.test(html)) fail('logo customisation surface present');
if (!/<title>PLXT MathSolver<\/title>/.test(html)) fail('fixed <title> missing');
if (!svg.includes('http://www.w3.org/2000/svg')) fail('brand.svg missing W3C SVG namespace');
/* Every SVG shipped in the repository (brand, favicon, badges) must be a
   namespace-correct, script-free document. */
const svgFiles = ['assets/brand.svg', 'assets/favicon.svg']
  .concat(fs.readdirSync(path.join(ROOT, 'docs/badges'))
    .filter(f => f.endsWith('.svg')).map(f => 'docs/badges/' + f));
svgFiles.forEach(f => {
  const t = read(f);
  if (!t.includes('http://www.w3.org/2000/svg')) fail(f + ': missing W3C SVG namespace');
  if (/<script|onload=|onerror=|<image|<foreignObject/i.test(t)) fail(f + ': unsafe SVG content');
});
notes.push('SVG files validated: ' + svgFiles.length);
if (/btnLogo|logo\.js/.test(jsFiles.map(f => read(f)).join('\n'))) fail('logo.js residue in JS');

/* 7. Version consistency. */
const vm2 = /<meta name="plxt-version" content="([^"]+)"/.exec(html);
const pkg = JSON.parse(read('package.json'));
if (!vm2) fail('plxt-version meta missing');
else if (vm2[1] !== pkg.version) fail('version mismatch: html=' + vm2[1] + ' package=' + pkg.version);
if (pkg.dependencies && Object.keys(pkg.dependencies).length)
  fail('runtime dependencies are not allowed');
notes.push('version: ' + pkg.version + ', runtime dependencies: 0');

/* 8. Every image in the documentation must resolve. */
const mdFiles = ['README.md', 'README.en.md', 'CHANGELOG.md', 'CONTRIBUTING.md',
  'SECURITY.md', 'CODE_OF_CONDUCT.md', 'RELEASE_SUMMARY.md',
  'docs/ARCHITECTURE.md', 'docs/TESTING.md', 'tests/README.md'];
let images = 0;
mdFiles.forEach(f => {
  if (!exists(f)) return;
  const src = read(f);
  const found = [];
  let q;
  const reMd = /!\[[^\]]*\]\(([^)\s]+)/g;
  while ((q = reMd.exec(src)) !== null) found.push(q[1]);
  const reHtml = /<img[^>]+src="([^"]+)"/g;
  while ((q = reHtml.exec(src)) !== null) found.push(q[1]);
  found.forEach(u => {
    if (/^(https?:|data:|#)/.test(u)) return;
    images++;
    const target = path.normalize(path.join(path.dirname(f), u));
    if (!exists(target)) fail(f + ': broken image link ' + u);
  });
});
notes.push('documentation images checked: ' + images);

/* 8b. Relative markdown / anchor links must point at real files. */
let docLinks = 0;
mdFiles.forEach(f => {
  if (!exists(f)) return;
  const src = read(f);
  const targets = [];
  let q;
  const reLink = /\]\(([^)\s]+)\)/g;
  while ((q = reLink.exec(src)) !== null) targets.push(q[1]);
  const reAnchor = /<a\s+href="([^"]+)"/g;
  while ((q = reAnchor.exec(src)) !== null) targets.push(q[1]);
  targets.forEach(u => {
    if (/^(https?:|mailto:|#|data:)/.test(u)) return;
    const file = u.split('#')[0];
    if (!file) return;
    docLinks++;
    if (!exists(path.normalize(path.join(path.dirname(f), file))))
      fail(f + ': broken documentation link ' + u);
  });
});
notes.push('documentation links checked: ' + docLinks);

/* 9. Font inventory (offline guarantee). */
const fonts = fs.readdirSync(path.join(ROOT, 'vendor/katex/fonts')).filter(f => f.endsWith('.woff2'));
if (fonts.length < 20) fail('incomplete local font set: ' + fonts.length);
notes.push('local fonts: ' + fonts.length);

/* Report. */
notes.forEach(n => console.log('  - ' + n));
if (problems.length) {
  console.error('\nAUDIT_FAILED (' + problems.length + ')');
  problems.forEach(p => console.error('  ! ' + p));
  process.exit(1);
}
console.log('\nAUDIT_OK — ' + notes.length + ' checks passed');
