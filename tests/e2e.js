/* End-to-end GUI verification of the shipped kernel. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const ROOT = path.resolve(__dirname, '..');
const URL = process.env.PLXT_URL ||
  pathToFileURL(path.join(ROOT, 'index.html')).href;
const CHROME = process.env.PLXT_CHROME ||
  (fs.existsSync('/usr/local/bin/chromium') ? '/usr/local/bin/chromium' : undefined);
(async () => {
  const b = await chromium.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox','--disable-dev-shm-usage'] });
  const errors = [], external = [];
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
  p.on('pageerror', e => errors.push('PAGE ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  p.on('request', r => { if (!r.url().startsWith('file://')) external.push(r.url()); });
  await p.goto(URL, { waitUntil: 'load' }); await p.waitForTimeout(700);

  const rows = await p.evaluate(() => {
    const T = window.__PLXT_TEST__;
    const cases = [
      ['100!', 'simplify', {}], ['zeta(2)', 'simplify', {}],
      ['x^3-1=0', 'solve', {}], ['sin(x)=x/50', 'solve', {}],
      ['(-1)^(n+1)/n', 'sum', { lower: 1, upper: Infinity }],
      ['log(x)', 'definite', { lower: 0, upper: 1 }],
      ['x^2-3*x-5>0', 'inequality', {}], ['sqrt(8)', 'simplify', {}],
      ['exp(-x^2)', 'definite', { lower: 0, upper: Infinity }],
      ['(-2+2i)^2', 'simplify', {}], ['sin(pi/2)+cos(0)', 'simplify', {}],
      ['x^(1/2)', 'integral', {}], ['1/(x^2+1)', 'integral', {}]
    ];
    return cases.map(([e, op, params]) => {
      T.load(e, op, params);
      const card = document.getElementById('answerMath');
      const approx = document.getElementById('answerApprox');
      const steps = document.getElementById('stepsSection');
      const errCard = document.getElementById('errorCard');
      const text = (card.innerText || '').replace(/\s+/g, ' ').trim();
      const stepText = steps.hidden ? '' : (steps.innerText || '');
      return { e, op,
        nodes: card.querySelectorAll('.m-node').length,
        kerr: card.querySelectorAll('.katex-error, .m-error').length,
        plain: card.classList.contains('plain-answer'),
        linear: /sqrt\(|combinations\(|permutations\(|Infinity|NaN|undefined/.test(text),
        answer: text.slice(0, 90),
        approx: approx.hidden ? '' : approx.innerText.trim().slice(0, 50),
        errShown: !errCard.hidden,
        stepsHidden: steps.hidden,
        machineLeak: /BRACKET_ROOTS|CAS_ROOT_ORACLE|CLASSIFY_THEN_ORACLE|sampling plan|bisect/i.test(stepText),
        dirty: /NaN|undefined|null/.test(text)
      };
    });
  });

  // UI state: language, theme, fixed brand, keypad, steps toggle, graph.
  const ui = await p.evaluate(() => {
    const before = { lang: document.documentElement.lang, theme: document.documentElement.getAttribute('data-theme'),
      logo: document.getElementById('brandLogo').getAttribute('src') };
    document.getElementById('langBtn').click();
    document.getElementById('themeBtn').click();
    const after = { lang: document.documentElement.lang, theme: document.documentElement.getAttribute('data-theme'),
      logo: document.getElementById('brandLogo').getAttribute('src'),
      answerLabel: document.querySelector('.answer-label').textContent };
    document.getElementById('langBtn').click();
    document.getElementById('themeBtn').click();
    return { before, after, unchangedBrand: before.logo === after.logo };
  });

  /* Turn the collected diagnostics into a real gate: any typesetting error,
     error card, machine-step leak, dirty token, missing formula node, broken
     brand lock or runtime/network anomaly fails the run with a non-zero exit. */
  const failed = [];
  rows.forEach(r => {
    if (r.kerr) failed.push(r.e + ': katex error');
    if (r.errShown) failed.push(r.e + ': error card shown');
    if (r.machineLeak) failed.push(r.e + ': machine steps leaked');
    if (r.dirty) failed.push(r.e + ': dirty token (NaN/undefined/null)');
    if (r.linear) failed.push(r.e + ': raw LaTeX / Infinity / undefined in answer');
    if (!r.nodes) failed.push(r.e + ': no formula nodes rendered');
  });
  if (!ui.unchangedBrand) failed.push('brand changed on theme/language toggle');
  if (ui.after.lang !== 'en' || ui.after.theme !== 'dark') {
    failed.push('language/theme toggle did not apply before snapshot');
  }
  errors.forEach(e => failed.push('runtime: ' + e));
  external.forEach(u => failed.push('external request: ' + u));

  console.log(JSON.stringify({ rows, ui, errors, external, failed }, null, 1));
  await b.close();
  if (failed.length) {
    console.error('\nE2E_FAILED (' + failed.length + ')');
    failed.forEach(f => console.error('  ! ' + f));
    process.exit(1);
  }
  console.log('\nE2E_OK — ' + rows.length + ' GUI cases passed');
})();
