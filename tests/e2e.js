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

  console.log(JSON.stringify({ rows, ui, errors, external }, null, 1));
  await b.close();
})();
