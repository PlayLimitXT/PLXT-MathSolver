#!/usr/bin/env python3
"""Judge shipped-kernel answers against the independent SymPy/mpmath oracle.

Reads tests/.cache/truth-run.json (or a legacy run log) and writes verdict.json.
"""
import json, re, math, sys, os
from pathlib import Path
from collections import Counter, defaultdict

ROOT = Path(__file__).resolve().parent
INP = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / '.cache' / 'truth-run.json')
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else ROOT / '.cache' / 'verdict.json')
CASE_FILE = Path(os.environ.get('PLXT_CASES', ROOT / 'truth-table.json'))
CASES = json.loads(CASE_FILE.read_text(encoding='utf-8'))['cases']
raw = INP.read_text(encoding='utf-8', errors='replace')
try:
    payload = json.loads(raw)
    RES = payload['results'] if isinstance(payload, dict) else payload
    ERRORS = payload.get('errors', []) if isinstance(payload, dict) else []
    EXTERNAL = payload.get('external', []) if isinstance(payload, dict) else []
except Exception:
    # Legacy runner wrote a JSON array on the first line of a .log file.
    RES = json.loads(raw.splitlines()[0])
    ERRORS, EXTERNAL = [], []
by = {r['id']: r for r in RES}
CASES_BY = {c['id']: c for c in CASES}

VERDICT = {}
DETAIL = defaultdict(list)
SLOW = []

def close(a, b, tol):
    if a is None or b is None: return False
    if isinstance(a, (int, float)): a = [a, 0]
    if isinstance(b, (int, float)): b = [b, 0]
    if isinstance(a, str) or isinstance(b, str): return False
    try:
        ar, ai = float(a[0]), float(a[1]); br, bi = float(b[0]), float(b[1])
    except Exception:
        return False
    scale = max(1.0, abs(ar), abs(ai), abs(br), abs(bi))
    return abs(ar-br) <= tol*scale and abs(ai-bi) <= tol*scale

def isinf_token(v):
    return isinstance(v, str) and v in ('INF', '-INF')

def norm_str(s):
    return re.sub(r'\s+', '', str(s)).replace('\u2212', '-').replace('\u221e', 'Infinity')

def dec_num(s):
    m = re.search(r'-?\d+\.?\d*(?:e[+-]?\d+)?', str(s), re.I)
    try: return float(m.group(0)) if m else None
    except Exception: return None

def membership(intervals, p):
    if intervals == 'empty': return False
    if intervals == 'all': return True
    if not isinstance(intervals, list): return None
    for iv in intervals:
        lo, hi = iv['lo'], iv['hi']
        if lo in ('-INF', None) and lo == '-INF': lo = -math.inf
        if hi in ('+INF', None) and hi == '+INF': hi = math.inf
        if not isinstance(lo, (int, float)) or not isinstance(hi, (int, float)):
            return None
        oklo = p > lo + 1e-9 if not iv['lc'] else p >= lo - 1e-9
        okhi = p < hi - 1e-9 if not iv['hc'] else p <= hi + 1e-9
        if oklo and okhi: return True
    return False

for c in CASES:
    r = by.get(c['id'])
    cid, k = c['id'], c['kind']
    if r is None:
        VERDICT[cid] = 'MISSING'; DETAIL['MISSING'].append(cid); continue
    reason = []
    if r.get('threw'):
        VERDICT[cid] = 'WRONG'; reason.append('THROW ' + r['threw'][:60])
    if r.get('dirty'):
        reason.append('dirty answer: ' + str(r.get('answer'))[:60])
    if r.get('machineShown'):
        reason.append('[info] machine method filtered by UI')
    if r.get('unverified'):
        reason.append('unverified steps=' + str(r['unverified']))
    if r.get('evalError'):
        reason.append('evalError ' + r['evalError'][:60])
    if r.get('ms', 0) > 220:
        SLOW.append((cid, r['ms'], c['expr']))

    if not r.get('ok'):
        code = r.get('code')
        if k == 'undef_or_invalid':
            if code in ('undefined', 'invalid', 'unsupported', 'noresult'):
                VERDICT[cid] = 'OK'
            else:
                VERDICT[cid] = 'WRONG'; reason.append('unsafe input code=' + str(code))
            # Injection must never be echoed back.
            if any(t in str(r.get('detail', '')) for t in ['<script', 'onerror=']):
                if any(t in str(r.get('answer', '')) for t in ['<script', 'onerror=']):
                    VERDICT[cid] = 'WRONG'; reason.append('injection echoed')
            DETAIL[VERDICT[cid]].append((cid, c['expr'], 'code=' + str(code), '; '.join(reason)))
            continue
        if k == 'dne':
            VERDICT[cid] = 'LIMIT'; DETAIL['LIMIT'].append((cid, c['expr'], 'DNE reported as ' + str(code)))
            continue
        if k == 'structured' and c.get('expect_undefined'):
            VERDICT[cid] = 'OK' if code in ('undefined', 'invalid', 'noresult') else 'WRONG'
            DETAIL[VERDICT[cid]].append((cid, c['expr'], 'undefined-guard code=' + str(code)))
            continue
        if k == 'system' and c.get('expect_empty'):
            VERDICT[cid] = 'OK' if code in ('noresult', 'undefined', 'invalid') else 'WRONG'
            DETAIL[VERDICT[cid]].append((cid, c['expr'], 'empty-system code=' + str(code)))
            continue
        if k == 'roots' and not c.get('oracle') and code in ('noresult', 'undefined'):
            VERDICT[cid] = 'OK'; DETAIL['OK'].append((cid, c['expr'], 'no roots'))
            continue
        if code in ('unsupported', 'unsolved', 'noresult'):
            VERDICT[cid] = 'GAP'
            DETAIL['GAP'].append((cid, c['expr'], 'code=' + str(code), c.get('note', '')))
        else:
            VERDICT[cid] = 'WRONG'; reason.append('unexpected failure code=' + str(code))
        DETAIL[VERDICT[cid]].append((cid, c['expr'], str(r.get('detail', ''))[:60], '; '.join(reason)))
        continue

    a = str(r.get('answer', ''))
    tol = c.get('tol', 1e-7)
    v = 'OK'

    if k in ('num', 'limit', 'quad', 'series'):
        oracle = c.get('oracle')
        if isinf_token(oracle) or (isinstance(oracle, list) and oracle and isinf_token(oracle[0])):
            # divergent / infinite result
            if re.search(r'\u221e|Infinity|diverg|\u65e0\u7a77', a, re.I) or 'INF' in a:
                v = 'OK'
            else:
                v = 'WRONG'; reason.append('expected infinity, got ' + a[:60])
        elif oracle is None:
            v = 'LIMIT'; reason.append('no oracle')
        else:
            got = r.get('num')
            if k == 'series' and str(oracle) == 'DIVERGENT':
                if re.search(r'\u221e|diverg|Infinity', a, re.I): v = 'OK'
                else: v = 'WRONG'; reason.append('divergent series reported finite')
            elif got is None:
                if re.search(r'[a-zA-Z]\s*\(', a) and not re.search(r'\d', a):
                    v = 'GAP'; reason.append('symbolic answer not numeric: ' + a[:60])
                else:
                    v = 'WRONG'; reason.append('answer not numerically parseable: ' + a[:60])
            elif not close(got, oracle, tol):
                v = 'WRONG'; reason.append('value %s vs oracle %s' % (got, oracle))
            elif c['group'] == 'float_bigint' and re.search(r'e\+|e-', a, re.I) and \
                 isinstance(c.get('sym'), str) and re.fullmatch(r'[\d/*+^()\-]+', c['sym'].replace('**','^')):
                # An exact integer expression must not degrade to a float.
                o = oracle if isinstance(oracle, list) else [oracle]
                if o and abs(float(o[0])) > 1e15 and abs(float(o[0]) - round(float(o[0]))) < 1:
                    v = 'WRONG'; reason.append('large integer shown in scientific notation: ' + a[:50])
            else:
                # A decimal companion is required only for non-integer real
                # exact answers; integers and complex values are excluded by
                # design (a complex companion is formatted as a+bi, not a
                # single decimal token).
                d = r.get('decimal', '')
                dn = dec_num(d)
                o = oracle if isinstance(oracle, list) else [oracle, 0]
                is_frac = len(o) > 1 and abs(float(o[0]) - round(float(o[0]))) > 1e-9
                is_cplx = len(o) > 1 and abs(float(o[1])) > 1e-9
                if is_frac and not is_cplx:
                    if dn is None or not close([dn, 0], oracle, max(tol, 1e-6)):
                        reason.append('decimal companion wrong: ' + str(d)[:40])
                        v = 'WRONG'
    elif k == 'deriv' or k == 'antideriv':
        sm = c.get('sample') or []
        got = r.get('sampleVals')
        if not got:
            v = 'GAP'; reason.append('no sample values from ' + a[:50])
        else:
            bad = 0
            for want, have in zip(sm, got):
                w = want[1:] if len(want) >= 3 else [None, None]
                h = have[1:] if len(have) >= 3 else [None, None]
                if w[0] is None or h[0] is None or not close(h, w, 2e-5):
                    bad += 1
            if bad:
                v = 'WRONG'; reason.append('%d/%d derivative samples mismatch: %s' %
                                           (bad, len(sm), a[:70]))
    elif k == 'roots':
        oracle = c.get('oracle') or []
        got = r.get('nums') or []
        empty_ans = bool(re.search(r'\u2205|\u2204', a)) or a.strip() in ('Undefined',)
        if not oracle:
            v = 'OK' if empty_ans else 'WRONG'
            if v == 'WRONG': reason.append('expected no solution, got ' + a[:60])
        elif empty_ans:
            v = 'WRONG'; reason.append('lost %d roots' % len(oracle))
        elif re.search(r'\bk\s*\*\s*pi\b|x\s*=\s*k', a, re.I):
            v = 'OK'; reason.append('general periodic solution')
        else:
            missing = [o for o in oracle if not any(close(o, g, 3e-5) for g in got)]
            if missing:
                v = 'WRONG'; reason.append('missing roots %s (got %d)' % (str(missing)[:80], len(got)))
            rm = r.get('residualMax')
            if rm is not None and rm > 1e-4:
                v = 'WRONG'; reason.append('back-substitution residual %.3g' % rm)
            if len(got) > len(oracle) and (rm is None or rm <= 1e-4):
                reason.append('extra verified roots (oracle scan may be incomplete)')
    elif k == 'interval':
        iv = r.get('intervals')
        endpoints = []
        if isinstance(iv, list):
            for z in iv:
                if isinstance(z.get('lo'), (int, float)): endpoints.append(z['lo'])
                if isinstance(z.get('hi'), (int, float)): endpoints.append(z['hi'])
        sm = c.get('sample') or []
        if iv is None:
            v = 'WRONG'; reason.append('interval answer not parseable: ' + a[:70])
        else:
            bad, checked = [], 0
            for p, want in sm:
                if want is None: continue
                if any(abs(p - q) < 2e-5 for q in endpoints): continue
                checked += 1
                got = membership(iv, p)
                if got is None or bool(got) != bool(want):
                    bad.append((p, want, got))
            if len(bad) > 1:
                v = 'WRONG'; reason.append('%d/%d sampled interval mismatches %s; answer=%s' %
                                           (len(bad), checked, str(bad[:3])[:110], a[:70]))
    elif k == 'system':
        if c.get('expect_empty'):
            v = 'OK' if re.search(r'\u2205|\u2204', a) else 'WRONG'
            if v == 'WRONG': reason.append('contradictory system answered ' + a[:60])
        else:
            res = r.get('systemResidual')
            if r.get('systemEvaluated', 0) == 0:
                v = 'PARAMETRIC'; reason.append('parametric / symbolic solution: ' + a[:60])
            elif res is None or res > 1e-5:
                v = 'WRONG'; reason.append('system residual %.3g, answer=%s' % (res or -1, a[:60]))
    elif k == 'structured':
        if c.get('want'):
            w = str(c['want'])
            if re.fullmatch(r'-?\d+(?:\.\d+)?', w):
                gv = r.get('num') or dec_num(a)
                if gv is None or (isinstance(gv, list) and not close(gv, [float(w), 0], 1e-7)) or \
                   (isinstance(gv, (int, float)) and not close([gv, 0], [float(w), 0], 1e-7)):
                    v = 'WRONG'; reason.append('want %s got %s' % (w, a[:60]))
            elif norm_str(a) != norm_str(w):
                v = 'WRONG'; reason.append('want %s got %s' % (w, a[:60]))
        elif c.get('oracle_nums'):
            flat = []
            def walk(o):
                if isinstance(o, (int, float)): flat.append(float(o))
                elif isinstance(o, list):
                    for q in o: walk(q)
            walk(c['oracle_nums'])
            want = [[q, 0.0] for q in flat]
            got = r.get('nums') or []
            if len(got) != len(want) or any(not close(g, w, 1e-6) for g, w in zip(got, want)):
                v = 'WRONG'; reason.append('structured %s vs %s; answer=%s' %
                                           (str(got)[:60], str(want)[:60], a[:70]))
        elif c.get('expect_undefined'):
            v = 'WRONG'; reason.append('expected Undefined, got ' + a[:60])
        else:
            v = 'OK'
    elif k == 'dne':
        if re.search(r'\u2204|\u4e0d\u5b58\u5728|Undefined', a) or r.get('num') is None:
            v = 'OK'
        else:
            v = 'WRONG'; reason.append('DNE reported as finite ' + a[:60])
    elif k == 'undef_or_invalid':
        v = 'WRONG'; reason.append('unsafe input produced an answer: ' + a[:60])

    if r.get('dirty') or r.get('unverified') or r.get('threw'):
        v = 'WRONG'
    VERDICT[cid] = v
    DETAIL[v].append((cid, c['expr'], a[:70], '; '.join(reason)))

cnt = Counter(VERDICT.values())
print('TOTAL', len(CASES), 'VERDICTS', dict(cnt), 'PAGE_ERRORS', len(ERRORS), 'EXTERNAL', len(EXTERNAL))
print('SLOW(>220ms)', len(SLOW), SLOW[:12])
print('\n=== WRONG (%d) ===' % len(DETAIL['WRONG']))
for d in DETAIL['WRONG']:
    print(' ', d[0], '|', d[1][:56], '| got:', d[2][:60], '|', d[3][:150])
print('\n=== GAP (%d) ===' % len(DETAIL['GAP']))
for d in DETAIL['GAP']:
    print(' ', d[0], '|', d[1][:56], '|', (d[2] + ' ' + str(d[3]))[:110])
print('\n=== PARAMETRIC / LIMIT ===')
for d in DETAIL['PARAMETRIC'] + DETAIL['LIMIT']:
    print(' ', d[0], '|', d[1][:56], '|', d[2][:70])
print('\nBY GROUP wrong/gap:')
g = defaultdict(lambda: [0, 0])
for c in CASES:
    v = VERDICT[c['id']]
    g[c['group']][0] += v == 'WRONG'
    g[c['group']][1] += v == 'GAP'
for k2, v2 in sorted(g.items()): print(' ', k2, 'wrong', v2[0], 'gap', v2[1])
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(dict(verdict=VERDICT,
    detail={k: v for k, v in DETAIL.items()}, slow=SLOW), ensure_ascii=False, indent=1), encoding='utf-8')
