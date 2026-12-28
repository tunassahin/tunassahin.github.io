"""Check the go/no-go and the grader calculators against the Python they were ported from.

    python tools/check_eval_calculators.py /path/to/go-no-go /path/to/grader-check

Same idea as check_calculators.py: the same cases go through the library and through the JavaScript in
assets/js (with Node). Labels, verdicts and suggested changes have to be identical, numbers equal to 1e-12.
"""

import json
import math
import pathlib
import random
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path[:0] = sys.argv[1:3]
import gonogo  # noqa: E402
import gradercheck  # noqa: E402
from gradercheck import graders, units  # noqa: E402

rng = random.Random(2029)


def node(js, cases):
    code = f"const cases=JSON.parse(require('fs').readFileSync(0,'utf8'));const G=require('{ROOT}/assets/js/calc-gonogo.js'),C=require('{ROOT}/assets/js/calc-grader.js');console.log(JSON.stringify(cases.map({js})))"
    p = subprocess.run(["node", "-e", code], input=json.dumps(cases), capture_output=True, text=True)
    if p.returncode:
        raise SystemExit(p.stderr)
    return json.loads(p.stdout)


def same(a, b, path=""):
    """None if equal (numbers to 1e-12), else where they differ."""
    if isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool):
        return None if math.isclose(a, b, rel_tol=1e-12, abs_tol=1e-12) else f"{path}: {a!r} vs {b!r}"
    if isinstance(a, (list, tuple)) and isinstance(b, list):
        if len(a) != len(b):
            return f"{path}: {len(a)} vs {len(b)} items"
        return next((d for i, (x, y) in enumerate(zip(a, b)) if (d := same(x, y, f"{path}[{i}]"))), None)
    return None if a == b else f"{path}: {a!r} vs {b!r}"


# --- go-no-go: the example files, and the same questions with other numbers -------------------------

def nudge(text):
    """Multiply some givens by a random factor and draw another tolerance."""
    q = gonogo.read(text)
    lines = []
    for line in text.splitlines():
        name = line.split("=")[0].strip()
        if name in q.given and line.startswith("  ") and rng.random() < 0.6:
            line = f"  {name} = {q.given[name] * rng.choice([0.5, 0.8, 1.25, 1.7, 3]):.6g}   # {q.notes[name]}"
        if line.startswith("tolerance"):
            line = f"tolerance: {rng.choice([0.2, 0.5, 1, 2, 5])} %"
        lines.append(line)
    return "\n".join(lines)


def by_python(text):
    try:
        q = gonogo.read(text)
        g = gonogo.gauge(q)
    except ValueError as e:
        return ["error", str(e).split(" in ")[0][:30]]
    ends = [[r.label, r.kind, r.value, r.dev] for r in (*g.right, *sorted(g.wrong, key=lambda r: (round(r.dev, 9), r.label)))]
    return [g.reference, g.verdict, g.go, g.nogo, g.advice, ends, [[c.name, c.new, c.go, c.nogo] for c in gonogo.repair(q)[:5]]]


JS = """(t)=>{let q,g;try{q=G.read(t);g=G.gauge(q)}catch(e){return ['error',e.message.split(' in ')[0].slice(0,30)]}
const row=(r)=>[r.label,r.kind,r.value,r.dev];const d=(x)=>Math.round(x*1e9)/1e9;
const wrong=g.wrong.slice().sort((a,b)=>d(a.dev)-d(b.dev)||(a.label<b.label?-1:a.label>b.label?1:0));
return [g.reference,g.verdict,g.go,g.nogo,g.advice,[...g.right,...wrong].map(row),G.repair(q).slice(0,5).map(c=>[c.name,c.to,c.go,c.nogo])]}"""

files = [p.read_text() for p in sorted(pathlib.Path(sys.argv[1], "examples").glob("*/*.txt"))]
cases = files + [nudge(rng.choice(files)) for _ in range(400)]
bad = 0
for t, a, b in zip(cases, map(by_python, cases), node(JS, cases)):
    if d := same(a, b):
        bad += 1
        print("go-no-go:", d, "\n", t[:200] if bad < 3 else "")
print(f"go-no-go: {len(cases)} questions, {bad} differ")

# --- grader-check: every reply of the list, in three layouts, and random quantities ------------------

LAYOUTS = ("The {of} is {answer}.", "The {of} is $\\boxed{{answer}}$.", "Some work: 3 × 4 = 12.\n\n{answer}")
cases = [[gradercheck.write(c, w), c.ref.text, c.ref.unit] for w in LAYOUTS for c in gradercheck.CASES]
symbols = ["N·m", "kN", "MPa", "m/s²", "kg/m³", "W/(m²·K)", "mm", "rpm", "Hz", "µm", "kJ", "N/mm", "°C", "Nmm", "kNm", "deg", "psi", "W/m²°C", "L/min", "mcg", "meq/L", "micromol/L", "mg", "mL/hr", "mEq/L", "mmol/L", "mIU/L", "mmHg", "cc", "mOsm/kg", "mg/dose", "secs", "mg/kg/day", "‰", "%", "(m/s)·s", "(m/s)^2", "(kg·m/s)/s"]
for _ in range(3000):
    x, u, v = rng.uniform(1, 10) * 10 ** rng.randint(-4, 5), rng.choice(symbols), rng.choice(symbols)
    s = rng.choice([f"{x:.4g}", f"{x:.3e}", f"{x:,.2f}", f"{x:.3f}".replace(".", ","), f"{x:.0f} or {2 * x:.0f}", f"{x:.0f}-{x + 1:.0f}", f"about {x:.3g}", f"< {x:.3g}",
                    f"{x:,.1f}".replace(",", " ").replace(".", ","), f"{x:.4f}".replace(".", ","), f"10^{rng.randint(-4, 5)}", f"{x:.3g} × 10 ^ {rng.randint(-3, 3)}",
                    f"{x:.3g} {rng.choice(symbols)} or {x:.3g}", f"{x:.3g} {rng.choice(symbols)}{rng.choice(['/', ' per ', ' / '])}{rng.randint(1, 9)}"])
    cases.append([f"{rng.choice(['', 'X = ', 'So the final answer is ', '**'])}{s} {u}", f"{x:.4g}", rng.choice([w for w in (u, v) if w not in ("mOsm/kg", "mg/dose")] or ["mg"])])

for _ in range(3000):                                       # dots and commas, one or two of them, English and Turkish way
    x, u = round(10 ** rng.uniform(0, 7), 3), rng.choice(["N·m", "kN", "mm", "mg"])
    d = lambda v: (lambda t: rng.choice([t, t.replace(",", "_").replace(".", ",").replace("_", "."), t.replace(",", "{,}"), t.replace(",", "")]))(f"{v:,.{rng.randrange(4)}f}")
    s = d(x) + rng.choice(["", "", " × 10³", "e2"]) + f" {u}" + rng.choice(["", "", f" or {d(x)} {u}", f" ({d(x / 1000)} {u})", f"/{d(5)} mL"])
    cases.append([s, repr(rng.choice([x, x, x * 1000, x / 1000])), u])


def grades(reply, number, unit):
    v, w = units.grade(reply, float(number), unit), units.grade(reply, float(number), unit, decimal_comma=True)
    return [v.kind, v.note, w.kind, w.note, graders.contains(reply, number, unit), graders.last_number(reply, number, unit), graders.last_number_with_exponent(reply, number, unit)]


js = node("([r,n,u])=>{const v=C.grade(r,parseFloat(n),u),w=C.grade(r,parseFloat(n),u,0.02,true);return [v.kind,v.note,w.kind,w.note,C.contains(r,n),C.lastNumber(r,n),C.lastWithExponent(r,n)]}", cases)
wrong = 0
for c, b in zip(cases, js):
    if d := same(grades(*c), b):
        wrong += 1
        if wrong < 8:
            print("grader-check:", d, c)
print(f"grader-check: {len(cases)} replies, {wrong} differ")
sys.exit(bool(bad or wrong))
