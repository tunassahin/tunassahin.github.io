"""Check assets/js/testcheck-core.js ("Check your own test") against the Python it was ported from.

    python tools/check_testcheck.py /path/to/grader-check [/path/to/grade-school-math] [/path/to/EngiBench] [/path/to/AGIEval]

The same texts, questions and files go through the library and through the JavaScript (with Node): real worked solutions and real
multiple-choice files if the paths are given, and random ones put together from the pieces that such texts are made of. The findings
have to be identical, numbers equal to 1e-9.
"""

import csv
import io
import json
import math
import pathlib
import random
import re
import subprocess
import sys
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, sys.argv[1])
from gradercheck.choices import Question, contradictions, read_key  # noqa: E402
from gradercheck.steps import steps  # noqa: E402

rng = random.Random(29)
rest = [pathlib.Path(p) for p in sys.argv[2:]]


def node(js, cases):
    code = f"const cases=JSON.parse(require('fs').readFileSync(0,'utf8'));const T=require('{ROOT}/assets/js/testcheck-core.js');process.stdout.write(JSON.stringify(cases.map({js})))"
    p = subprocess.run(["node", "-e", code], input=json.dumps(cases), capture_output=True, text=True)
    if p.returncode:
        raise SystemExit(p.stderr[-3000:])
    return json.loads(p.stdout)


def close(a, b):
    return a == b or isinstance(a, float) and b is not None and math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-12)


def compare(name, cases, mine, theirs):
    bad = [(c, a, b) for c, a, b in zip(cases, mine, theirs) if len(a) != len(b) or any(not close(x, y) for r, s in zip(a, b) for x, y in zip(r, s))]
    print(f"{name}: {len(cases)} cases, {sum(map(len, mine))} findings, {len(bad)} different")
    for c, a, b in bad[:5]:
        print("   ", repr(c)[:300], "\n      Python    ", [x for x in a if x not in b][:3], "\n      JavaScript", [x for x in b if x not in a][:3])
    return len(bad)


# --- worked solutions ---------------------------------------------------------------------------

def digits(s):
    """The page shows digits of other scripts as 0 to 9."""
    return "".join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in s)


def try_steps(name, texts):
    mine = [[[digits(s.left), digits(s.right), float(s.value), float(s.stated), s.kind] for s in steps(t)] for t in texts]
    return compare(name, texts, mine, node("t=>T.steps(t).map(s=>[s.left,s.right,s.value,s.stated,s.kind])", texts))


PIECES = ["2", "3.5", "0.25", "1,250", "14, 400", "0900", "1e3", "2.5e-4", "10^3", "10^{-6}", "\\frac{3}{4}", "\\dfrac{1.5}{0.2}", "\\sqrt{16}", "√9", "²", "³", "π", "\\pi", "50%",
          "½", "٣", " kg", " m/s^2", "N", " kN·m", "°", " apples", " red apples", " hours", " min", " x ", "x", "*", " * ", "/", " / ", "+", " + ", "-", " - ", "−", "×", "·", "÷", "^", "^2", "**", "(", ")",
          "[", "]", "{", "}", ",", ".", " ", " and ", " or ", " of ", "$", "\\cdot", "\\times", "\\left(", "\\right)", "\\text{ m}", "sin(", "ln(", "exp(", "L", "R", "ß", "中", "\\quad", "\\\\", "\\n", "\n", ";", ":", "!",
          "million", "%", "€", "<", "\\boxed{", "7", "12", "100", "0.001", "8.4"]
RELATIONS = [" = ", "=", " ≈ ", "\\approx", " \\simeq ", "==", "<=", ":="]


def number():
    return rng.choice([str(rng.randint(0, 40)), f"{rng.uniform(0, 100):.{rng.randint(0, 3)}f}", f"{rng.randint(1000, 99999):,}", f"{rng.randint(1, 9)}{'0' * rng.randint(1, 4)}"])


def sum_that_nearly_works():
    a, b, op = number(), number(), rng.choice(["+", "-", "*", "/", "×", " x ", "^"])
    if op == "^":
        b = rng.choice(["2", "3", "0.5", "{1.67}", "(-1)"])
    try:
        v = eval((a + op + b).replace(",", "").replace("×", "*").replace(" x ", "*").replace("^", "**").replace("{", "(").replace("}", ")").replace(" ", ""))
    except (ZeroDivisionError, SyntaxError, OverflowError):
        v = 1
    if not isinstance(v, (int, float)) or abs(v) > 1e12:
        v = 7
    v *= rng.choice([1, 1, 1, 1.03, 0.5, 10, 1000, 60, 1.01])
    unit = rng.choice(["", "", " kg", " m", "%", " apples", " hours", "$"])
    return f"{rng.choice(['', 'So ', 'F = ', '$'])}{a}{unit if rng.random() < .3 else ''}{rng.choice(['', ' '])}{op}{rng.choice(['', ' '])}{b}{rng.choice([' = ', '=', ' ≈ '])}{v:.{rng.randint(0, 4)}f}{unit}"


def random_text():
    if rng.random() < 0.6:
        return rng.choice([". ", "\n", ", ", " so ", " = "]).join(sum_that_nearly_works() for _ in range(rng.randint(1, 4)))
    return "".join(rng.choice(RELATIONS) if rng.random() < 0.18 else rng.choice(PIECES) for _ in range(rng.randint(3, 25)))


# --- multiple choice ----------------------------------------------------------------------------

def try_choices(name, questions):
    mine = [[[f.kind, list(f.rows), f.marked, len(f.note) > 0] for f in contradictions([Question(t, tuple(o), k) for t, o, k in qs])] for qs in questions]
    js = "qs=>T.contradictions(qs.map(([text,options,key])=>({text,options,key}))).map(f=>[f.kind,f.rows,f.marked,f.note.length>0])"
    return compare(name, questions, mine, node(js, questions))


OPTIONS = ["5 mV", "5 MV", "5 mv", "Yes", "yes", "yes.", "No", "3-Jan", "5-10", "10-15", "Jan-15", "<5", "20%", "88 N·m", "88 kN·m", " 88  N·m ", "", "None", "STRASSE", "straße", "µ", "μ", "ısı", "İstanbul", "istanbul", "A. 5", "(A) 5", "(B) 6", "C、7", "x²", "½"]
TEXTS = ["The torque is", "The torque is:", "the  torque IS …", "How many mW?", "How many MW?", "How many mw?", "What is ½?", "", "Straße", "STRASSE", "Σας", "ΣΑΣ"]


def random_test():
    return [[rng.choice(TEXTS), [rng.choice(OPTIONS) for _ in range(rng.randint(0, 5))], rng.choice([None, 0, 1, 2, 3, -1, 7])] for _ in range(rng.randint(1, 8))]


def try_keys():
    values = ["A", "b", "(C)", "(d)", "d.", "2", "02", "1.0", "2.5", "", None, ["B"], ["A", "B"], "Yes", " yes ", "12", 3, 0, "e)", "AB", "é", "3-Jan"]
    cases = [[v, [rng.choice(OPTIONS) for _ in range(4)], first] for v in values for first in (0, 1) for _ in range(40)]
    mine = [[[read_key(v, tuple(o), first)]] for v, o, first in cases]
    return compare("keys", cases, mine, node("([v,o,f])=>[[T.readKey(v,o,f)]]", cases))


def try_csv():
    def cell():
        return "".join(rng.choice(["a", "b", " ", ",", '"', "\n", ";", "é", "1", "'"]) for _ in range(rng.randint(0, 6)))
    cases, mine = [], []
    for _ in range(3000):
        rows = [["q", "a", "b"]] + [["x" + cell(), cell(), cell()] for _ in range(rng.randint(1, 5))]
        f = io.StringIO()
        csv.writer(f, lineterminator=rng.choice(["\n", "\r\n"])).writerows(rows)
        cases.append(f.getvalue())
        mine.append([[r["q"], r["a"], r["b"]] for r in csv.DictReader(io.StringIO(f.getvalue(), newline=""))])
    return compare("CSV files", cases, mine, node("t=>T.readCSV(t).map(r=>[r.q,r.a,r.b])", cases))


bad = try_steps("random texts", [random_text() for _ in range(60000)]) + try_choices("random tests", [random_test() for _ in range(20000)]) + try_keys() + try_csv()
for p in rest:
    if (p / "grade_school_math/data").exists():
        rows = [json.loads(x) for n in ("train", "test") for x in (p / f"grade_school_math/data/{n}.jsonl").read_text(encoding="utf-8").splitlines()]
        bad += try_steps("GSM8K", [re.sub(r"<<.*?>>", "", r["answer"]) for r in rows]) + try_steps("GSM8K with its marks", [r["answer"] for r in rows])
    if (f := p / "Level1_2/Level1&2_dataset.csv").exists():
        csv.field_size_limit(2**31 - 1)
        rows = list(csv.DictReader(f.open(encoding="utf-8-sig", newline="")))
        for name in ("answer", "rewritten_answer", "problem"):
            bad += try_steps(f"EngiBench, {name}", [r[name] for r in rows])
        js = "([t,n])=>T.readFile('x.csv',require('fs').readFileSync(t,'utf8')).map(r=>[r[n]])"
        bad += compare("EngiBench, the file itself", ["answer", "rewritten_answer"], [[[r[n]] for r in rows] for n in ("answer", "rewritten_answer")], node(js, [[str(f), n] for n in ("answer", "rewritten_answer")]))
    if (p / "data/v1_1").exists():
        tests = []
        for f in sorted((p / "data/v1_1").glob("*.jsonl")):
            rows = [json.loads(x) for x in f.read_text(encoding="utf-8").splitlines() if x.strip()]
            if rows and rows[0].get("options"):
                tests.append([[(r.get("passage") or "") + "\n" + r["question"], r["options"], read_key(r["label"], tuple(r["options"]))] for r in rows])
        bad += try_choices("AGIEval", tests)
sys.exit(bad > 0)
