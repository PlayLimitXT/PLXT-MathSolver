#!/usr/bin/env python3
"""Build the independent truth table (seed 20261127).

Every oracle is computed by SymPy / mpmath at 50 decimal digits, completely
outside the shipped JavaScript kernel. Nothing here imports or reuses solver
rules. Regenerate with: python3 tests/oracle/gen_cases.py
"""
import json, math, re, random, os
import sympy as sp
from sympy import (S, Symbol, sqrt, pi, E, I, log, sin, cos, tan, asin, acos,
                   atan, sinh, cosh, tanh, exp, gamma, binomial, factorial,
                   Abs, Rational, oo, zoo, nan, N, simplify, integrate, diff,
                   limit, solveset, Interval, FiniteSet, Union, Symbol)
import mpmath as mp

mp.mp.dps = 50
x = Symbol('x')
random.seed(20261127)

CASES = []
def add(cid, group, expr, op, params, kind, sym=None, want=None,
        tol=1e-8, note='', crit=None, samples=None, poly=None, **extra):
    d = dict(id=cid, group=group, expr=expr, op=op, params=params or {},
             kind=kind, sym=sym, want=want, tol=tol, note=note,
             crit=crit or [], samples=samples, poly=poly)
    d.update(extra)
    CASES.append(d)

def to_sym(s):
    """Translate the solver's math.js surface syntax into SymPy syntax."""
    if s is None: return None
    t = str(s).strip()
    t = t.replace('^', '**')
    t = re.sub(r'\blog_(\d+)\s*\(([^()]*)\)',
               lambda m: 'log(%s, %s)' % (m.group(2), m.group(1)), t)
    t = t.replace('ln(', 'log(').replace('arccos(', 'acos(')
    t = t.replace('arcsin(', 'asin(').replace('arctan(', 'atan(')
    t = t.replace('arcsin(', 'asin(')
    t = t.replace('abs(', 'Abs(').replace('conj(', 'conjugate(')
    t = t.replace('°', '*pi/180')
    t = re.sub(r'\bpermutations\((\d+),\s*(\d+)\)',
               lambda m: '(factorial(%s)/factorial(%s))' % (m.group(1), str(int(m.group(1))-int(m.group(2)))), t)
    t = re.sub(r'\bcombinations\((\d+),\s*(\d+)\)', r'binomial(\1,\2)', t)
    t = re.sub(r'(\d+(?:\.\d+)?)!', lambda m: 'gamma(%s+1)' % m.group(1), t)
    t = re.sub(r'\be\b', 'E', t)
    t = re.sub(r'\bi\b', 'I', t)
    t = re.sub(r'(?<=\d)I\b', '*I', t)
    t = re.sub(r'(?<=\d)i\b', '*I', t)
    t = t.replace('3I', '3*I').replace('2I', '2*I')
    t = t.replace('∞', 'oo')
    return t

def ev(sym, scope=None):
    """Numeric oracle value as [re, im]."""
    e = sp.sympify(to_sym(sym), locals={'oo': oo})
    if scope: e = e.subs(scope)
    v = sp.N(e, 50)
    c = sp.re(v), sp.im(v)
    def f(z):
        try: return float(sp.N(z, 50))
        except Exception: return float('nan')
    return [f(c[0]), f(c[1])]

def num_only(sym):
    return ev(sym)

# ----------------------------------------------------------------------
# A. floating-point traps, huge integers, exact radicals and logarithms
# ----------------------------------------------------------------------
A = [
 ('0.1+0.2','3/10'), ('0.1*3','3/10'), ('1/3*3','1'),
 ('10^20+1-10^20','1'), ('(10^20+1)-10^20','1'),
 ('10^30+1-10^30','1'), ('10^40+7-10^40','7'),
 ('2^53+1-2^53','1'), ('2^64','18446744073709551616'),
 ('100!',None), ('20!','2432902008176640000'), ('0!','1'),
 ('2^100',None), ('combinations(50,25)',None), ('permutations(30,10)',None),
 ('combinations(100,2)','4950'), ('permutations(10,3)','720'),
 ('0.3-0.1-0.2','0'), ('1/7+1/7+1/7+1/7+1/7+1/7+1/7','1'),
 ('0.0000000001*10000000000','1'), ('(1+10^(-20))-1','1/10^20'),
 ('sqrt(2)^2','2'), ('sqrt(2)*sqrt(2)','2'), ('sqrt(8)',None),
 ('sqrt(3)/sqrt(2)',None), ('sqrt(1/8)',None), ('sqrt(2)^3',None),
 ('sqrt(12)',None), ('sqrt(50)',None), ('sqrt(27)',None),
 ('1/(2+sqrt(3))','2-sqrt(3)'), ('(sqrt(5)-1)/(sqrt(5)+1)',None),
 ('1/(sqrt(3)-sqrt(2))','sqrt(3)+sqrt(2)'),
 ('sqrt(18)/sqrt(2)','3'), ('sqrt(75)/sqrt(3)','5'),
 ('3^5+7','250'), ('log(3^5+7,2)',None), ('log_2(250)',None),
 ('log(8,2)','3'), ('log(1024,2)','10'), ('log(1000,10)','3'),
 ('ln(e^5)','5'), ('e^(ln(7))','7'), ('2^(log(8,2))','8'),
 ('(1/2)^(-3)','8'), ('(-2)^3','-8'), ('(-2)^4','16'),
 ('2^0.5',None), ('4^(3/2)','8'), ('27^(2/3)','9'),
 ('log(2)+log(3)','log(6)'), ('log(8)/log(2)','3'),
 ('exp(0)','1'), ('exp(1)','E'), ('pi^2',None), ('e^2',None),
 ('pi^2/6',None), ('sqrt(pi)',None), ('pi^pi',None), ('e^pi',None),
 ('1+2+3+4+5+6+7+8+9+10','55'), ('99*99','9801'),
 ('123456789*987654321',None), ('1/123456789',None),
 ('1/3+1/6','1/2'), ('2/3+3/4','17/12'), ('5/7-2/7','3/7'),
 ('(1/2)/(3/4)','2/3'), ('0.5^(-1)','2'),
]
for i, (e, want) in enumerate(A):
    add('A%02d' % i, 'float_bigint', e, 'simplify', {}, 'num',
        sym=to_sym(want) if want else to_sym(e), want=want, tol=1e-7,
        note='exact arithmetic / radical / logarithm')

# ----------------------------------------------------------------------
# B. complex arithmetic (principal branches)
# ----------------------------------------------------------------------
B = [
 ('sqrt(-1)','I'), ('sqrt(-4)','2*I'), ('sqrt(-9)','3*I'),
 ('ln(-1)','I*pi'), ('log(-1)','I*pi'), ('log(i)','I*pi/2'),
 ('i^2','-1'), ('i^3','-I'), ('i^4','1'), ('i^i','exp(-pi/2)'),
 ('exp(i*pi)','-1'), ('exp(i*pi)+1','0'), ('exp(i*pi/2)','I'),
 ('(2+3i)*(1-i)','5+I'), ('(2+3i)/(1-i)',None),
 ('(1+i)^2','2*I'), ('(1+i)^4','-4'), ('1/i','-I'),
 ('(-1)^(1/2)','I'), ('conj(2+3i)','2-3*I'),
 ('abs(3+4i)','5'), ('arg(1+i)','pi/4'),
 ('sin(i)','I*sinh(1)'), ('cos(i)','cosh(1)'),
 ('sqrt(-16)/4','I'), ('(i+1)/(i-1)','-I'),
 ('(-2+2i)^2','-8*I'), ('i^101','I'),
 ('sqrt(-2)*sqrt(-2)','-2'), ('log(-e)','1+I*pi'),
]
for i, (e, want) in enumerate(B):
    add('B%02d' % i, 'complex', e, 'simplify', {}, 'num',
        sym=to_sym(want) if want else to_sym(e), want=want, tol=1e-7,
        note='complex principal value')

# ----------------------------------------------------------------------
# C. gamma / factorial / special constants
# ----------------------------------------------------------------------
C = [
 ('0.5!','sqrt(pi)/2'), ('1.5!','3*sqrt(pi)/4'),
 ('gamma(1/2)','sqrt(pi)'), ('gamma(3/2)','sqrt(pi)/2'),
 ('gamma(5/2)','3*sqrt(pi)/4'), ('gamma(-1/2)','-2*sqrt(pi)'),
 ('gamma(1)','1'), ('gamma(6)','120'), ('gamma(1/2)+gamma(3/2)','3*sqrt(pi)/2'),
 ('0.5!+1.5!','5*sqrt(pi)/4'), ('gamma(1/2)*2','2*sqrt(pi)'),
 ('5!','120'), ('10!','3628800'), ('0!','1'),
 ('pi^2/6','pi^2/6'), ('sqrt(pi)','sqrt(pi)'),
 ('pi^2','pi**2'), ('e^2','exp(2)'), ('e^pi','exp(pi)'),
 ('pi^pi','pi**pi'), ('1/sqrt(pi)','1/sqrt(pi)'),
 ('gamma(1/3)',None), ('gamma(2/3)',None),
 ('zeta(2)','pi**2/6'), ('sum(1/n^2)','pi**2/6'),
]
for i, (e, want) in enumerate(C):
    add('C%02d' % i, 'gamma_special', e, 'simplify', {}, 'num',
        sym=to_sym(want) if want and 'zeta' not in str(want) else to_sym(e),
        want=want, tol=1e-7, note='gamma / exact constants')

# ----------------------------------------------------------------------
# D. trigonometry, inverse trigonometry, degrees, hyperbolic
# ----------------------------------------------------------------------
D = [
 ('sin(360°)','0'), ('cos(180°)','-1'), ('sin(30°)','1/2'),
 ('tan(45°)','1'), ('cos(60°)','1/2'), ('sin(90°)','1'),
 ('cos(360°)','1'), ('tan(180°)','0'), ('sin(270°)','-1'),
 ('sin(pi/12)','(sqrt(6)-sqrt(2))/4'), ('cos(pi/12)','(sqrt(6)+sqrt(2))/4'),
 ('tan(pi/12)','2-sqrt(3)'), ('tan(pi/8)','sqrt(2)-1'),
 ('sin(pi/8)','sqrt(2-sqrt(2))/2'), ('cos(pi/24)',None),
 ('sin(5*pi/12)','(sqrt(6)+sqrt(2))/4'), ('tan(pi/3)','sqrt(3)'),
 ('sin(pi/3)','sqrt(3)/2'), ('sin(pi/6)','1/2'),
 ('cos(pi)','-1'), ('sin(2*pi)','0'), ('sin(5)',None),
 ('acos(cos(5))','2*pi-5'), ('acos(cos(7))','7-2*pi'),
 ('asin(sin(5))','5-2*pi'), ('atan(tan(5))','5-2*pi'),
 ('acos(cos(2*pi+1))','1'), ('asin(sin(-5))','2*pi-5'),
 ('atan(tan(-5))','2*pi-5'), ('asin(1)','pi/2'),
 ('acos(0)','pi/2'), ('atan(1)','pi/4'), ('sin(pi/2)','1'),
 ('cos(0)','1'), ('tan(pi/4)','1'), ('sin(pi/2)+cos(0)','2'),
 ('sec(0)','1'), ('csc(pi/2)','1'), ('cot(pi/4)','1'),
 ('sinh(0)','0'), ('cosh(0)','1'), ('tanh(0)','0'),
 ('sinh(1)',None), ('cosh(1)',None), ('sin(pi/4)^2','1/2'),
 ('sin(x)^2+cos(x)^2','1'), ('cos(2*pi/3)','-1/2'),
 ('atan(tan(1))','1'), ('asin(sin(1))','1'), ('acos(cos(1))','1'),
]
for i, (e, want) in enumerate(D):
    add('D%02d' % i, 'trig_inverse', e, 'simplify', {}, 'num',
        sym=to_sym(want) if want else to_sym(e), want=want, tol=1e-7,
        note='trig / inverse trig / degree conversion')

# ----------------------------------------------------------------------
# E. limits (finite, infinite, one-sided, indeterminate, non-existent)
# ----------------------------------------------------------------------
E = [
 ('sin(x)/x', 0, {}, None),
 ('(1-cos(x))/x^2', 0, {}, None),
 ('(exp(x)-1)/x', 0, {}, None),
 ('(1+1/x)^x', 'oo', {}, None),
 ('(1+2/x)^x', 'oo', {}, None),
 ('(1+1/x^2)^x', 'oo', {}, None),
 ('x/(x+1)', 'oo', {}, None),
 ('(x^2+3*x)/(2*x^2-1)', 'oo', {}, None),
 ('1/x', 0, {'side':'+'}, None),
 ('1/x', 0, {'side':'-'}, None),
 ('abs(x)/x', 0, {}, 'DNE'),
 ('sin(1/x)', 0, {}, 'DNE'),
 ('(sqrt(x+1)-1)/x', 0, {}, None),
 ('log(1+x)/x', 0, {}, None),
 ('(1-cos(x))/(x*sin(x))', 0, {}, None),
 ('x*sin(1/x)', 0, {}, None),
 ('(2^x-1)/x', 0, {}, None),
 ('(x^3-8)/(x-2)', 2, {}, None),
 ('(sin(x)-x)/x^3', 0, {}, None),
 ('tan(x)/x', 0, {}, None),
 ('1/x^2', 0, {}, None),
 ('x*log(x)', 0, {'side':'+'}, None),
 ('exp(-1/x^2)', 0, {}, None),
 ('(1+x)^(1/x)', 0, {}, None),
]
for i, (f, p, par, dne) in enumerate(E):
    ps = dict(par); ps['point'] = p
    if dne:
        add('E%02d' % i, 'limit', f, 'limit', ps, 'dne',
            sym=to_sym(f), note='limit does not exist')
    else:
        add('E%02d' % i, 'limit', f, 'limit', ps, 'limit',
            sym=to_sym(f), point=p, note='limit')

# ----------------------------------------------------------------------
# F. derivatives (verified by sampling the returned derivative)
# ----------------------------------------------------------------------
F = [
 'x^2','x^3','sin(x)','cos(x)','exp(x)','log(x)','sqrt(x)',
 'x*sin(x)','sin(x)^2','exp(-x^2)','x^x','x^2*exp(x)',
 'tan(x)','1/x','(x^2+1)/(x-1)','sin(x^2)','log(x^2+1)',
 'x*log(x)','sinh(x)','cosh(x)','atan(x)','asin(x)',
 'x^5-3*x^3+2*x-7','cos(2*x)','exp(x)*sin(x)','1/(1+x^2)',
]
for i, f in enumerate(F):
    add('F%02d' % i, 'derivative', f, 'derivative', {}, 'deriv',
        sym=to_sym(f), note='derivative sampling')

# ----------------------------------------------------------------------
# G. indefinite integrals (verified by differentiating the answer)
# ----------------------------------------------------------------------
G = [
 'x^2','x^3','sin(x)','cos(x)','exp(x)','1/x','sqrt(x)',
 '1/sqrt(x)','2*x+3','x*exp(x)','1/(1+x^2)','sec(x)^2',
 '1/x^2','x^(-3)','sinh(x)','cosh(x)','1/(x^2+1)','5*x^4',
]
for i, f in enumerate(G):
    add('G%02d' % i, 'indefinite_integral', f, 'integral', {}, 'antideriv',
        sym=to_sym(f), note='antiderivative sampling')

# ----------------------------------------------------------------------
# H. definite / improper integrals (mpmath.quad oracle)
# ----------------------------------------------------------------------
H = [
 ('exp(-x^2)', 0, 'inf'), ('exp(-x^2)', '-inf', 'inf'),
 ('-ln(x)/(1-x)', 0, 1), ('log(x)/(x-1)', 0, 1),
 ('sin(x)', 0, 1000), ('cos(x)', 0, 1000),
 ('exp(-x)', 0, 'inf'), ('1/x^2', 1, 'inf'),
 ('1/sqrt(x)', 0, 1), ('x^2', 0, 1), ('x^3', 0, 1),
 ('sin(x)', 0, 'pi/2'), ('cos(x)', 0, 'pi'),
 ('1/(1+x^2)', 0, 1), ('1/(1+x^2)', '-inf', 'inf'),
 ('x*exp(-x)', 0, 'inf'), ('x^2*exp(-x)', 0, 'inf'),
 ('log(x)', 0, 1), ('sqrt(1-x^2)', -1, 1),
 ('exp(x)', 0, 1), ('1/x', 1, 2), ('x*sin(x)', 0, 'pi'),
 ('sin(x)^2', 0, 'pi'), ('cos(x)^2', 0, 'pi'),
 ('1/(x^2+1)', 0, 1), ('x/sqrt(1-x^2)', 0, 1),
 ('exp(-x^2/2)', '-inf', 'inf'),
]
for i, (f, a, b) in enumerate(H):
    add('H%02d' % i, 'definite_integral', f, 'definite',
        {'lower': a, 'upper': b}, 'quad',
        sym=to_sym(f), lo=a, hi=b, tol=2e-5,
        note='definite integral mpmath.quad')

# ----------------------------------------------------------------------
# I. series / sums
# ----------------------------------------------------------------------
I_ = [
 ('1/n^2', 1, 'inf'), ('1/2^n', 1, 'inf'), ('1/n!', 0, 'inf'),
 ('1/n', 1, 'inf'), ('1/n^3', 1, 'inf'), ('(-1)^(n+1)/n', 1, 'inf'),
 ('1/n^4', 1, 'inf'), ('n/2^n', 1, 'inf'), ('1/(n*(n+1))', 1, 'inf'),
 ('1/n^2', 1, 10), ('1/n', 1, 100), ('n', 1, 10),
]
for i, (f, a, b) in enumerate(I_):
    add('I%02d' % i, 'series', f, 'sum', {'lower': a, 'upper': b}, 'series',
        sym=to_sym(f), lo=a, hi=b, note='series')

# ----------------------------------------------------------------------
# J. equations (exact roots, poles, transcendental, complex roots)
# ----------------------------------------------------------------------
J = [
 'x^2-2=0','x^2-3*x-4=0','x^2+1=0','x^2-5*x+6=0',
 'x^3-1=0','x^4-1=0','x^3-2*x+1=0','x^5-x-1=0',
 '1/sqrt(x)=10','1/(x-1)=2','(x^2-1)/(x-1)=2',
 'log(x)=1','exp(x)=3','log(x,2)=5','2^x=8','e^x=5',
 'sin(x)=0','sin(x)=x/2','sin(x)=x/10','sin(x)=x/50',
 'cos(x)=x/20','x^pi=e^x','ln(x)=x-2','exp(x)=x+2',
 'abs(x-1)=3','sqrt(x)=3','sqrt(x+1)=x-1',
 'x^2+2*x+1=0','x^2-2*x+1=0','3*x+7=22',
 '2*t+3=7','n^2-5*n+6=0','a^2-3=0',
 'x/(x-1)=1','x+1=x','x^2=-4','x^2+x+1=0',
 'log(x)+log(x-2)=log(8)','(x-1)*(x-2)*(x-3)=0',
]
for i, e in enumerate(J):
    add('J%02d' % i, 'equation', e, 'solve', {}, 'roots',
        sym=to_sym(e), note='equation roots')

# ----------------------------------------------------------------------
# K. inequalities (sampled truth predicate, independent of solver)
# ----------------------------------------------------------------------
K = [
 ('x^2-2>=0', ['-sqrt(2)','sqrt(2)']),
 ('x^2-3*x-5>0', ['(3-sqrt(29))/2','(3+sqrt(29))/2']),
 ('abs(x-1)<=3', [-2,4]), ('abs(x)>2', [-2,2]),
 ('x^3-x>=0', [-1,0,1]), ('x^4-1<0', [-1,1]),
 ('2*x+3>=3', [0]), ('1/(x-1)<1', [1,2]),
 ('1<x<3', [1,3]), ('1<=x<=3', [1,3]),
 ('1<x<=3', [1,3]), ('2>=x>=0', [0,2]),
 ('x<2<x', []), ('-sqrt(2)<x<sqrt(2)', ['-sqrt(2)','sqrt(2)']),
 ('x^2<=0', [0]), ('x^2+1<0', []),
 ('x^2-4*x+3<=0', [1,3]), ('x/(x-2)>0', [0,2]),
 ('(x-1)/(x+1)>=0', [-1,1]), ('x^2-4>=0', [-2,2]),
 ('3*x-6>0', [2]), ('x^2+2*x+1>0', [-1]),
]
for i, (e, crit) in enumerate(K):
    add('K%02d' % i, 'inequality', e, 'inequality', {}, 'interval',
        sym=to_sym(e), crit=[str(c) for c in crit], note='inequality intervals')

# ----------------------------------------------------------------------
# L. linear / nonlinear systems
# ----------------------------------------------------------------------
L = [
 'x+y=3;x-y=1', 'x+y=1;y+z=2;x+z=3',
 'x+y+z=6;2*x-y+z=3;x+2*y-z=2',
 'pi*x+y=1;x+pi*y=2', 'e*x+y=1;x+e*y=2',
 'sqrt(2)*x+y=1;x+sqrt(2)*y=2',
 'x+y=1;x+y=2', 'x^2+y^2=-1;x+y=1',
 'x^2+y=3;x+y=1', 'a=b=c',
 '2*a+3*b=5;a-b=1', 'x+y=1;x-y=0;z=5',
 'x+y+z=1;x+y+z=2;x=0', '0*x=5',
 'x^2+y^2=1;x-y=0', 'x*y=1;x+y=2',
]
EMPTY_SYS = {'x+y=1;x+y=2', 'x^2+y^2=-1;x+y=1',
             'x+y+z=1;x+y+z=2;x=0', '0*x=5', 'x+1=x'}
for i, e in enumerate(L):
    add('L%02d' % i, 'system', e, 'solve', {}, 'system',
        sym=to_sym(e), note='system of equations',
        expect_empty=e in EMPTY_SYS)

# ----------------------------------------------------------------------
# M. matrices / vectors / radix / combinatorics
# ----------------------------------------------------------------------
M = [
 ('[[1,2],[3,4]]','matrix',{'variant':'inv'},'matrix_inv'),
 ('[[1,2],[3,4]]','matrix',{'variant':'det'},'matrix_det'),
 ('[[1,2],[3,4]]','matrix',{'variant':'trace'},'matrix_trace'),
 ('[[1,2],[3,4]]','matrix',{'variant':'transpose'},'matrix_transpose'),
 ('[[1,2],[3,4]]','matrix',{'variant':'rank'},'matrix_rank'),
 ('[[1,2],[3,4]]','matrix',{'variant':'rref'},'matrix_rref'),
 ('[[1,2],[3,4]]','matrix',{'variant':'eigen'},'matrix_eigen'),
 ('[[1,0],[0,1]]','matrix',{'variant':'det'},'matrix_det'),
 ('[[1,2],[2,4]]','matrix',{'variant':'inv'},'matrix_singular'),
 ('[[1,2,3],[4,5,6]]','matrix',{'variant':'det'},'matrix_nonsquare_det'),
 ('[1,2,3];[4,5,6]','vector',{'variant':'dot'},'vector_dot'),
 ('[1,2,3];[4,5,6]','vector',{'variant':'cross'},'vector_cross'),
 ('[1,2,3];[4,5,6]','vector',{'variant':'add'},'vector_add'),
 ('[3,4];[0,0]','vector',{'variant':'norm'},'vector_norm'),
 ('[1,0,0];[0,1,0]','vector',{'variant':'angle'},'vector_angle'),
 ('[2,0,0];[0,0,0]','vector',{'variant':'unit'},'vector_unit'),
 ('bin(255)','base',{},'base'), ('hex(255)','base',{},'base'),
 ('oct(255)','base',{},'base'), ('dec(0xFF)','base',{},'base'),
 ('0b1010','base',{},'base'), ('base(255,2)','base',{},'base'),
 ('permutations(5,2)','simplify',{},'num'), ('combinations(5,2)','simplify',{},'num'),
 ('permutations(6,3)','simplify',{},'num'), ('combinations(10,4)','simplify',{},'num'),
]
MW = {
 'matrix_inv': dict(oracle_nums=[[-2,1],[1.5,-0.5]]),
 'matrix_det': dict(want=None), 'matrix_trace': dict(want='5'),
 'matrix_transpose': dict(oracle_nums=[[1,3],[2,4]]),
 'matrix_rank': dict(want='2'), 'matrix_rref': dict(oracle_nums=[[1,0],[0,1]]),
 'matrix_eigen': dict(oracle_nums=[5.372281323269014, -0.3722813232690143]),
 'matrix_singular': dict(expect_undefined=True),
 'matrix_nonsquare_det': dict(expect_undefined=True),
 'vector_dot': dict(want='32'), 'vector_cross': dict(oracle_nums=[-3,6,-3]),
 'vector_add': dict(oracle_nums=[5,7,9]), 'vector_norm': dict(want='5'),
 'vector_angle': dict(want='1.5707963268'), 'vector_unit': dict(oracle_nums=[1,0,0]),
 'base': dict(want=None),
 'num': dict(want_oracle=True)
}
BASE_WANT = {'bin(255)':'0b11111111','hex(255)':'0xFF','oct(255)':'0o377',
             'dec(0xFF)':'255','0b1010':'10','base(255,2)':'0b11111111'}
for i, (e, op, par, kd) in enumerate(M):
    cfg = dict(MW.get(kd, {}))
    if kd == 'base': cfg['want'] = BASE_WANT.get(e)
    if kd == 'matrix_det':
        cfg['want'] = '1' if '1,0' in e else '-2'
    if kd == 'num':
        cfg['want'] = {'permutations(5,2)':'20','combinations(5,2)':'10',
                       'permutations(6,3)':'120','combinations(10,4)':'210'}.get(e)
    cfg = {k: (float(v) if isinstance(v, sp.Expr) else v) for k, v in cfg.items()}
    add('M%02d' % i, 'matrix_vector_radix', e, op, par, 'structured',
        sym=to_sym(e), sub=kd, note=kd, **cfg)

# ----------------------------------------------------------------------
# N. undefined / dangerous inputs, injection, extremes
# ----------------------------------------------------------------------
N = [
 ('1/0','simplify',{}), ('0/0','simplify',{}), ('log(0)','simplify',{}),
 ('ln(0)','simplify',{}), ('tan(pi/2)','simplify',{}),
 ('cot(0)','simplify',{}), ('csc(0)','simplify',{}),
 ('permutations(3,5)','simplify',{}), ('combinations(-1,2)','simplify',{}),
 ('gamma(0)','simplify',{}), ('sqrt()','simplify',{}),
 ('NaN','simplify',{}), ('undefined','simplify',{}),
 ('<img src=x onerror=alert(1)>','simplify',{}),
 ('x=','simplify',{}), ('1+','simplify',{}),
 ('<script>alert(1)</script>','simplify',{}),
]
for i, (e, op, par) in enumerate(N):
    add('N%02d' % i, 'danger', e, op, par, 'undef_or_invalid',
        sym=to_sym(e), note='undefined / unsafe input')

# ----------------------------------------------------------------------
# O. seeded adversarial sweep. Every oracle is recomputed independently by
#    SymPy / mpmath below, never taken from the shipped kernel.
# ----------------------------------------------------------------------
import random as _rnd
_rnd.seed(20261127)
_OIDX = [0]
def oadd(e, op, params, kind, **kw):
    cid = 'O%03d' % _OIDX[0]; _OIDX[0] += 1
    add(cid, 'adversarial', e, op, params, kind, **kw)

# Cancellation and exact large integers.
for _i in range(24):
    _a = _rnd.randint(10**18, 10**28); _b = _rnd.randint(1, 10**10)
    oadd('%d+%d-%d' % (_a, _b, _a), 'simplify', {}, 'num', sym=str(_b), tol=1e-7)
# Surds carrying a square factor; the answer must keep the radical exact.
for _i in range(26):
    _k = _rnd.randint(2, 15); _r = _rnd.randint(2, 24)
    oadd('sqrt(%d)' % (_k*_k*_r), 'simplify', {}, 'num',
         sym='sqrt(%d)' % (_k*_k*_r), tol=1e-7)
# Exact logarithms in several bases.
for _i in range(20):
    _b = _rnd.choice([2, 3, 5, 7, 10]); _p = _rnd.randint(1, 8)
    oadd('log(%d^%d,%d)' % (_b, _p, _b), 'simplify', {}, 'num',
         sym=str(_p), tol=1e-7)
# Complex products with small integer parts.
for _i in range(24):
    _a, _b2, _c, _d = [_rnd.randint(-6, 6) for _ in range(4)]
    _e = '(%d+%di)*(%d+%di)' % (_a, _b2, _c, _d)
    oadd(_e, 'simplify', {}, 'num', sym=to_sym(_e), tol=1e-7)
# Trigonometric table angles.
_ANG = [('pi/6','1/2'),('pi/4','sqrt(2)/2'),('pi/3','sqrt(3)/2'),
        ('pi/2','1'),('2*pi/3','sqrt(3)/2'),('3*pi/4','sqrt(2)/2'),
        ('5*pi/6','1/2'),('pi','0'),('7*pi/6','-1/2'),
        ('4*pi/3','-sqrt(3)/2'),('3*pi/2','-1'),('2*pi','0')]
for _ang, _w in _ANG:
    oadd('sin(%s)' % _ang, 'simplify', {}, 'num', sym=to_sym(_w), tol=1e-7)
# Polynomials of degree 3..5: every complex root must be reported.
for _i in range(22):
    _deg = _rnd.choice([3, 4, 5])
    _co = [_rnd.randint(-4, 4) for _ in range(_deg)]
    while _co[-1] == 0: _co[-1] = _rnd.randint(1, 4)
    _terms = []
    for _j, _v in enumerate(_co):
        if _v == 0: continue
        if _j == 0: _terms.append(str(_v))
        elif _j == 1: _terms.append('%d*x' % _v)
        else: _terms.append('%d*x^%d' % (_v, _j))
    _e = '+'.join(_terms) + '=0'
    oadd(_e, 'solve', {}, 'roots', sym=to_sym(_e))
# Definite integrals over [0,1] and [0,pi].
for _i in range(26):
    _kind = _rnd.choice(['pow', 'sin', 'cos', 'exp'])
    _a, _b = (0, 1) if _rnd.random() < 0.7 else (0, 'pi')
    if _kind == 'pow': _f = 'x^%d' % _rnd.randint(1, 7)
    elif _kind == 'sin': _f = 'sin(%d*x)' % _rnd.randint(1, 4)
    elif _kind == 'cos': _f = 'cos(%d*x)' % _rnd.randint(1, 4)
    else: _f = 'exp(%d*x)' % _rnd.randint(-2, 2)
    oadd(_f, 'definite', {'lower': _a, 'upper': _b}, 'quad',
         sym=to_sym(_f), lo=_a, hi=_b, tol=2e-4)
# Quadratic inequalities with sampled truth predicates.
for _i in range(20):
    _A = _rnd.choice([-2, -1, 1, 2]); _B = _rnd.randint(-4, 4)
    _C = _rnd.randint(-6, 6); _op = _rnd.choice(['>', '>=', '<', '<='])
    _e = '%d*x^2%+d*x%+d%s0' % (_A, _B, _C, _op)
    _disc = _B*_B - 4*_A*_C; _crit = []
    if _disc >= 0:
        _r1 = (-_B + math.sqrt(_disc))/(2*_A); _r2 = (-_B - math.sqrt(_disc))/(2*_A)
        _crit = [min(_r1, _r2), max(_r1, _r2)]
    oadd(_e, 'inequality', {}, 'interval', sym=to_sym(_e), crit=_crit)
# Rational-function limits at infinity.
for _i in range(18):
    _a1 = _rnd.randint(1, 6); _b1 = _rnd.randint(-6, 6)
    _d1 = _rnd.randint(1, 6); _e1 = _rnd.randint(-6, 6)
    _f = '(%d*x^2%+d*x)/(%d*x^2%+d*x+1)' % (_a1, _b1, _d1, _e1)
    oadd(_f, 'limit', {'point': 'oo'}, 'limit', sym=to_sym(_f), point='oo')
# Derivative sampling on random polynomials.
for _i in range(20):
    _n = _rnd.randint(2, 6); _c1 = _rnd.randint(-5, 5)
    _f = 'x^%d%+d*x' % (_n, _c1)
    oadd(_f, 'derivative', {}, 'deriv', sym=to_sym(_f))


# ----------------------------------------------------------------------
# Oracle computation
# ----------------------------------------------------------------------
def cval(e, scope=None):
    try:
        ex = sp.sympify(to_sym(e), locals={'oo': oo})
        if scope: ex = ex.subs(scope)
        v = sp.N(ex, 50)
        return complex(float(sp.re(v)), float(sp.im(v)))
    except Exception:
        return None

def quad_oracle(f, a, b):
    fs = to_sym(f).replace('**','^')
    code = fs.replace('^','**')
    # mpmath lambda over a sanitized expression
    expr = sp.sympify(code, locals={'oo': oo})
    fn = sp.lambdify(x, expr, 'mpmath')
    def pt(v):
        v = str(v)
        if v in ('-inf','-oo'): return -mp.inf
        if v in ('inf','oo'): return mp.inf
        return mp.mpf(str(float(sp.N(sp.sympify(to_sym(v)), 50))))
    lo, hi = pt(a), pt(b)
    try:
        if lo == -mp.inf and hi == mp.inf: v = mp.quad(fn, [-mp.inf, 0, mp.inf])
        elif lo == -mp.inf: v = mp.quad(fn, [-mp.inf, hi])
        elif hi == mp.inf: v = mp.quad(fn, [lo, mp.inf])
        else: v = mp.quad(fn, [lo, hi])
        return complex(v)
    except Exception:
        try:
            return complex(mp.quad(fn, [lo, hi]))
        except Exception:
            return None

def limit_oracle(f, p, side=None):
    ex = sp.sympify(to_sym(f), locals={'oo': oo})
    pp = oo if str(p)=='oo' else (-oo if str(p)=='-oo' else sp.sympify(str(p)))
    try:
        v = sp.limit(ex, x, pp, dir='+' if side=='+' else ('-' if side=='-' else '+-'))
        if v is oo or v == oo: return [float('inf'), 0]
        if v is -oo or v == -oo: return [-float('inf'), 0]
        if v is zoo or v is nan or v.has(zoo, nan): return None
        return complex(sp.N(v, 50))
    except Exception:
        return None

def roots_oracle(e):
    """Independent roots: exact polynomial roots (nroots) or a wide numeric
    scan, followed by a strict residual / domain check at each candidate."""
    if '=' not in e: return None, None
    lhs, rhs = e.split('=', 1)
    try:
        fexpr = sp.sympify('(' + to_sym(lhs) + ')-(' + to_sym(rhs) + ')',
                           locals={'oo': oo})
    except Exception:
        return None, None
    syms = [v for v in fexpr.free_symbols if str(v) not in ('pi', 'E', 'I')]
    v = sorted(syms, key=str)[0] if syms else x
    try:
        fn = sp.lambdify(v, fexpr, 'mpmath')
    except Exception:
        return None, None
    def residual(r):
        try:
            z = fn(mp.mpc(r))
            return abs(z) if mp.isfinite(abs(z)) else None
        except Exception:
            return None
    roots = []
    # Polynomials: nroots covers complex roots that a real scan cannot see.
    try:
        poly = sp.Poly(sp.together(fexpr), v)
        if 1 <= poly.degree() <= 10:
            for r in sp.nroots(poly, n=40, maxsteps=300):
                roots.append(complex(r))
    except Exception:
        pass
    # Wide real scan catches transcendental / multi-branch roots.
    xs = sorted(set([mp.mpf(i)/4 for i in range(-240, 241)] +
                    [mp.mpf(i)/100 for i in range(-200, 201)]))
    for a, b in zip(xs[:-1], xs[1:]):
        try:
            fa, fb = fn(a), fn(b)
            if not (mp.isfinite(fa) and mp.isfinite(fb)): continue
            if abs(fa) < 1e-28: roots.append(complex(a)); continue
            if fa*fb < 0:
                r = mp.findroot(fn, (a, b), solver='bisect', tol=mp.mpf('1e-28'))
                roots.append(complex(r))
        except Exception:
            pass
    uniq, clean = [], []
    for r in roots:
        if any(abs(r-u) < 1e-7 for u in uniq): continue
        uniq.append(r)
        q = residual(r)
        if q is not None and q < 1e-6: clean.append(r)
    return clean, fexpr

def interval_samples(e, crit):
    """Truth of the inequality at many sample points, computed independently."""
    rels = list(re.finditer(r'(<=|>=|<|>)', e))
    terms = []
    if len(rels) >= 2:
        ops = [m.group(1) for m in rels]
        parts = []
        pos = 0
        for m in rels:
            parts.append(e[pos:m.start()].strip()); pos = m.end()
        parts.append(e[pos:].strip())
        terms = [(parts[i], ops[i], parts[i+1]) for i in range(len(ops))]
    else:
        m = re.match(r'^(.*?)\s*(<=|>=|<|>|=)\s*(.*?)$', e)
        if not m: return []
        terms = [(m.group(1), m.group(2), m.group(3))]
    fns = []
    for lhs, op, rhs in terms:
        try:
            fexpr = sp.sympify('(' + to_sym(lhs) + ')-(' + to_sym(rhs) + ')',
                               locals={'oo': oo})
            fns.append((sp.lambdify(x, fexpr, 'mpmath'), op))
        except Exception:
            return []
    def f(v):
        return fns[0][0](v)
    pts = []
    cs = []
    for c in crit:
        try: cs.append(float(sp.N(sp.sympify(to_sym(str(c))), 50)))
        except Exception: pass
    for c in cs:
        for d in [0, -1e-6, 1e-6, -1e-3, 1e-3, -0.1, 0.1]:
            pts.append(c + d)
    pts += [float(mp.mpf(i)/5) for i in range(-60, 61)]
    pts = sorted(set(round(p, 9) for p in pts if abs(p) < 40))
    out = []
    for p in pts:
        try:
            flags = []
            valid = True
            for fn2, op2 in fns:
                vv = fn2(mp.mpf(p))
                if not mp.isfinite(vv): valid = False; break
                vv = float(vv)
                flags.append({'<': vv < -1e-14, '<=': vv <= 1e-14,
                              '>': vv > 1e-14, '>=': vv >= -1e-14,
                              '=': abs(vv) < 1e-9}[op2])
            out.append([p, all(flags) if valid else None])
        except Exception:
            out.append([p, None])
    return out

for c in CASES:
    k, s = c['kind'], c['sym']
    try:
        if k == 'num':
            c['oracle'] = num_only(s)
        elif k == 'limit':
            v = limit_oracle(s, c.get('point'), c['params'].get('side'))
            if isinstance(v, list): c['oracle'] = v
            elif v is not None: c['oracle'] = [v.real, v.imag]
            else: c['oracle'] = None
        elif k == 'quad':
            v = quad_oracle(s, c['lo'], c['hi'])
            c['oracle'] = [v.real, v.imag] if v is not None else None
        elif k == 'dne':
            c['oracle'] = 'DNE'
        elif k in ('deriv', 'antideriv'):
            ex = sp.sympify(to_sym(s), locals={'oo': oo})
            d = diff(ex, x) if k == 'deriv' else ex
            c['sample'] = []
            for px in [0.25, 0.5, 0.75, 1.3, 1.9, 2.7, -0.4, 3.3]:
                try:
                    v = sp.N(d.subs(x, sp.Rational(str(px))), 50)
                    c['sample'].append([px, float(sp.re(v)), float(sp.im(v))])
                except Exception:
                    c['sample'].append([px, None, None])
        elif k == 'series':
            f = to_sym(s)
            lo = 1 if str(c['lo']) in ('1',) else int(c['lo'])
            hi = str(c['hi'])
            ex = sp.sympify(f.replace('n!','gamma(n+1)'), locals={'oo': oo})
            n = Symbol('n', integer=True, positive=True)
            ex2 = sp.sympify(f.replace('n!','gamma(n+1)'), locals={'n': n, 'oo': oo})
            if hi in ('inf', 'oo'):
                try:
                    v = sp.N(sp.Sum(ex2, (n, lo, oo)).doit(), 50)
                    c['oracle'] = [float(sp.re(v)), float(sp.im(v))]
                except Exception:
                    c['oracle'] = 'DIVERGENT'
            else:
                try:
                    v = sp.N(sp.Sum(ex2, (n, lo, int(hi))).doit(), 50)
                    c['oracle'] = [float(sp.re(v)), float(sp.im(v))]
                except Exception:
                    c['oracle'] = None
        elif k == 'roots':
            rr, fexpr = roots_oracle(c['expr'])
            c['oracle'] = [[r.real, r.imag] for r in rr] if rr is not None else None
            c['fexpr'] = str(fexpr) if fexpr is not None else None
        elif k == 'interval':
            c['sample'] = interval_samples(c['expr'], c['crit'])
        elif k == 'system':
            c['oracle'] = None
        elif k == 'structured':
            c['oracle'] = None
        else:
            c['oracle'] = None
    except Exception as ex:
        c['oracle_error'] = str(ex)[:120]

def sanitize(o):
    if isinstance(o, sp.Basic):
        try: return sanitize(complex(sp.N(o, 50)))
        except Exception: return str(o)
    if isinstance(o, complex): return [sanitize(o.real), sanitize(o.imag)]
    if isinstance(o, float):
        if o != o: return None
        if o == float('inf'): return 'INF'
        if o == float('-inf'): return '-INF'
        return o
    if isinstance(o, dict): return {k: sanitize(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)): return [sanitize(v) for v in o]
    return o

out = dict(total=len(CASES), cases=sanitize(CASES))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'truth-table.json')
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
print('wrote', len(CASES), 'independent-oracle cases to', OUT)
