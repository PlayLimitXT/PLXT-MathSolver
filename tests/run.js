/* Round 24 runner: execute the whole truth table inside the shipped page,
   collect answers plus machine-checkable evidence, then let Python compare
   against the independent SymPy / mpmath oracle. */
/* Execute every truth-table case inside the real page. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const ROOT = path.resolve(__dirname, '..');
const URL = process.env.PLXT_URL ||
  pathToFileURL(path.join(ROOT, 'index.html')).href;
const CASE_FILE = process.env.PLXT_CASES || path.join(__dirname, 'truth-table.json');
const CASES = JSON.parse(fs.readFileSync(CASE_FILE, 'utf-8')).cases;
const OUT = process.env.PLXT_RESULTS || path.join(__dirname, '.cache', 'truth-run.json');
const CHROME = process.env.PLXT_CHROME ||
  (fs.existsSync('/usr/local/bin/chromium') ? '/usr/local/bin/chromium' : undefined);

(async () => {
  const b = await chromium.launch({ executablePath: CHROME,
    headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
  const errs = [], ext = [];
  p.on('pageerror', e => errs.push('PAGE ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  p.on('request', r => { if (!r.url().startsWith('file://')) ext.push(r.url()); });
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForTimeout(700);

  const results = await p.evaluate((cases) => {
    const K = window.PLXT.solver, math = window.math;
    const U = '\u2212', X = '\u00d7', D = '\u00f7', PI = '\u03c0', INF = '\u221e';

    function clean(t) {
      return String(t == null ? '' : t)
        .replace(/\u2212/g, '-').replace(/\u00d7/g, '*').replace(/\u00f7/g, '/')
        .replace(/\u03c0/g, 'pi').replace(/\u221e/g, 'Infinity')
        .replace(/\bln\s*\(/g, 'log(')
        .replace(/\u2248/g, '=').replace(/\s+/g, ' ')
        .trim();
    }
    function cplx(v) {
      if (v == null) return null;
      if (typeof v === 'number') return isFinite(v) ? [v, 0] : null;
      if (typeof v === 'object' && typeof v.re === 'number' && typeof v.im === 'number')
        return [v.re, v.im];
      if (v && typeof v.valueOf === 'function') {
        try { const q = v.valueOf(); if (typeof q === 'number') return [q, 0]; } catch (e) {}
      }
      return null;
    }
    function numOf(t) {
      let s = clean(t);
      if (!s) return null;
      // numeric literals with radix prefixes
      if (/^0[bBoOxX][0-9a-fA-F]+$/.test(s)) {
        const v = Number.parseInt(s.replace(/^0[oO]/, '0o').replace(/^0[bB]/, '0b'), 8);
        return isFinite(v) ? [v, 0] : null;
      }
      try {
        const v = math.evaluate(s);
        return cplx(v);
      } catch (e) {
        // A trailing "+ C" / "- C" is an integration constant, not a value.
        const s2 = s.replace(/\s*\+\s*C\s*$/, '').replace(/\s*-\s*C\s*$/, '');
        if (s2 !== s) { try { return cplx(math.evaluate(s2)); } catch (e2) {} }
        return null;
      }
    }
    function listNums(t) {
      let s = clean(t);
      const out = [];
      // solution set: {a, b} / a, b
      s = s.replace(/^\{/, '').replace(/\}$/, '');
      // assignments: x = 1, y = 2
      if (/[A-Za-z]\s*=/.test(s)) {
        const re = /=\s*([^,;]+)/g; let m;
        while ((m = re.exec(s)) !== null) {
          const v = numOf(m[1]); if (v) out.push(v);
        }
        if (out.length) return out;
      }
      // split on top-level commas
      let depth = 0, last = 0, parts = [];
      for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (c === '(' || c === '[' || c === '{') depth++;
        else if (c === ')' || c === ']' || c === '}') depth--;
        else if (c === ',' && depth === 0) { parts.push(s.slice(last, i)); last = i + 1; }
      }
      parts.push(s.slice(last));
      for (const q of parts) {
        const v = numOf(q);
        if (v) out.push(v);
      }
      return out;
    }
    function parseIntervals(t) {
      const s = clean(t).replace(/\s/g, '');
      if (!s) return null;
      if (/\u2205|\u2204/.test(s) || /^Undefined$/i.test(s)) return 'empty';
      if (/^\u211d$/.test(s)) return 'all';
      if (/\{/.test(s) && !/\u222a/.test(s)) {
        // single point set {a}
        const v = numOf(s.replace(/^\{/, '').replace(/\}$/, ''));
        return v ? [{ lo: v[0], hi: v[0], lc: true, hc: true }] : null;
      }
      const chunks = s.split('\u222a');
      const out = [];
      for (const ch of chunks) {
        const m = /^([\[\(])(.*),(.*)([\]\)])$/.exec(ch);
        if (!m) {
          // nested commas: locate the top-level comma
          let d = 0, cut = -1;
          for (let i = 1; i < ch.length - 1; i++) {
            const c = ch[i];
            if (c === '(' || c === '[') d++;
            else if (c === ')' || c === ']') d--;
            else if (c === ',' && d === 0) { cut = i; break; }
          }
          if (cut < 0) return null;
          const open = ch[0], close = ch[ch.length - 1];
          const a = ch.slice(1, cut), bb = ch.slice(cut + 1, ch.length - 1);
          const lo = /^-Infinity$/.test(a) ? '-INF' : (numOf(a) || [NaN])[0];
          const hi = /^\+?Infinity$/.test(bb) ? '+INF' : (numOf(bb) || [NaN])[0];
          if (typeof lo !== 'number' && lo !== '-INF') return null;
          if (typeof hi !== 'number' && hi !== '+INF') return null;
          out.push({ lo, hi, lc: open === '[', hc: close === ']' });
          continue;
        }
        const a = m[2], bb = m[3];
        const lo = /^-Infinity$/.test(a) ? '-INF' : (numOf(a) || [NaN])[0];
        const hi = /^\+?Infinity$/.test(bb) ? '+INF' : (numOf(bb) || [NaN])[0];
        if (typeof lo !== 'number' && lo !== '-INF') return null;
        if (typeof hi !== 'number' && hi !== '+INF') return null;
        out.push({ lo, hi, lc: m[1] === '[', hc: m[4] === ']' });
      }
      return out;
    }
    function sampleExpr(t, xs, derive) {
      let s = clean(t).replace(/\s*\+\s*C\s*$/, '').replace(/\s*-\s*C\s*$/, '');
      s = s.replace(/^\{/, '').replace(/\}$/, '');
      let node;
      try { node = math.parse(s); } catch (e) { return null; }
      if (derive) { try { node = math.derivative(node, 'x'); } catch (e) { return null; } }
      const comp = node.compile();
      return xs.map(px => {
        try {
          const v = comp.evaluate({ x: px });
          const c = cplx(v);
          return c ? [px, c[0], c[1]] : [px, null, null];
        } catch (e) { return [px, null, null]; }
      });
    }

    function normParams(p) {
      const q = {};
      for (const k in (p || {})) {
        let v = p[k];
        if (v === 'inf' || v === 'oo' || v === '+inf' || v === 'INF') v = Infinity;
        else if (v === '-inf' || v === '-oo' || v === '-INF') v = -Infinity;
        else if (v === 'pi') v = Math.PI;
        else if (v === 'pi/2') v = Math.PI / 2;
        else if (v === '-pi') v = -Math.PI;
        q[k] = v;
      }
      return q;
    }
    function structuredNums(t) {
      const s = clean(t).replace(/\u03bb\s*=\s*/g, '').replace(/[{}]/g, '');
      const out = [];
      const re = /-?\d+(?:\.\d+)?(?:\/\d+)?/g;
      let m;
      while ((m = re.exec(s)) !== null) {
        const v = numOf(m[0]);
        if (v) out.push(v);
      }
      return out;
    }
    return cases.map(c => {
      const t0 = performance.now();
      let r, threw = null;
      try { r = K.solve({ op: c.op, expr: c.expr, params: normParams(c.params) }); }
      catch (e) { threw = String(e && e.message || e).slice(0, 120); r = null; }
      const ms = performance.now() - t0;
      const base = { id: c.id, ms: Math.round(ms * 100) / 100, threw };
      if (!r) return Object.assign(base, { ok: false, code: 'THROW' });
      if (!r.ok) return Object.assign(base, { ok: false, code: r.code, detail: r.detail });
      const a = String(r.answer);
      const flat = K.flatten((r.methods || []).reduce((q, m) => q.concat(m.steps || []), []));
      const out = Object.assign(base, {
        ok: true, answer: a, decimal: r.decimal || '', topic: r.topic,
        notes: r.notes || [], steps: flat.length,
        machineShown: (r.methods || []).some(m => m.machine && (m.steps || []).length),
        unverified: flat.filter(s => s.payload && s.payload.verified === false).length,
        noEvidence: flat.filter(s => !(s.payload && s.payload.evidence && s.payload.evidence.length)).length,
        dirty: /NaN|undefined|null|\bInfinity\b\s*[+\-*/]|<script|onerror=/i.test(a) ||
               /[a-z]{4,}\s*\(/.test(a) && /combinations|permutations/.test(a),
        num: null, nums: [], intervals: null, sampleVals: null,
        residualMax: null
      });
      try {
        if (c.kind === 'deriv' || c.kind === 'antideriv') {
          out.sampleVals = sampleExpr(a, (c.sample || []).map(s => s[0]),
                                      c.kind === 'antideriv');
        } else if (c.kind === 'interval') {
          out.intervals = parseIntervals(a);
        } else if (c.kind === 'roots') {
          out.nums = listNums(a);
          // independent back-substitution residual at each returned root
          const eq = c.expr.split('=');
          if (eq.length === 2) {
            let mx = 0;
            for (const [re, im] of out.nums) {
              try {
                const sc = {};
                ['x','y','z','t','n','a','b','c','k'].forEach(v => { sc[v] = math.complex(re, im); });
                const v = math.evaluate('(' + clean(eq[0]) + ')-(' + clean(eq[1]) + ')', sc);
                const z = math.abs(v);
                if (isFinite(z)) mx = Math.max(mx, z);
                else mx = 1e9;
              } catch (e) { mx = 1e9; }
            }
            out.residualMax = mx;
          }
        } else if (c.kind === 'structured') {
          out.nums = structuredNums(a);
          out.exact = a.replace(/\s/g, '');
        } else if (c.kind === 'system') {
          out.nums = listNums(a);
          const groups = clean(a).replace(/^\{/, '').replace(/\}$/, '').split(';');
          let best = 1e9, evaluated = 0, scopeKeys = [];
          for (const grp of groups) {
            const scope = {};
            const re = /([A-Za-z][A-Za-z0-9_]*)\s*=\s*([^,;}]+)/g;
            let m;
            while ((m = re.exec(grp)) !== null) {
              const v = numOf(m[2]);
              if (v) scope[m[1]] = math.complex(v[0], v[1]);
            }
            if (!Object.keys(scope).length) continue;
            let mx = 0, cnt = 0;
            for (const part of c.expr.split(';')) {
              const eq = part.split('=');
              if (eq.length !== 2) continue;
              try {
                const q = math.evaluate('(' + clean(eq[0]) + ')-(' + clean(eq[1]) + ')', scope);
                const z = math.abs(q);
                if (isFinite(z)) { mx = Math.max(mx, z); cnt++; }
                else mx = 1e9;
              } catch (e) { mx = 1e9; }
            }
            if (cnt && mx < best) { best = mx; evaluated = cnt; scopeKeys = Object.keys(scope); }
          }
          out.systemResidual = best;
          out.systemEvaluated = evaluated;
          out.systemScope = scopeKeys;
        } else {
          out.num = numOf(a);
        }
      } catch (e) { out.evalError = String(e.message).slice(0, 100); }
      return out;
    });
  }, CASES);

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ url: URL, results: results,
    errors: errs, external: ext }));
  console.log('cases=' + results.length +
    ' ok=' + results.filter(r => r.ok).length +
    ' errors=' + errs.length + ' external=' + ext.length);
  console.log('results -> ' + OUT);
  await b.close();
})();
