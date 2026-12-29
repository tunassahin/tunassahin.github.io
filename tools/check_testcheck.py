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
import tempfile
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, sys.argv[1])
from gradercheck.choices import Question, contradictions, read_key  # noqa: E402
from gradercheck.__main__ import questions_of  # noqa: E402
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
    mine = [[[f.kind, list(f.rows), f.marked, len(f.note) > 0, list(f.also)] for f in contradictions([Question(t, tuple(o), k) for t, o, k in qs])] for qs in questions]
    js = "qs=>T.contradictions(qs.map(([text,options,key])=>({text,options,key}))).map(f=>[f.kind,f.rows,f.marked,f.note.length>0,f.also])"
    return compare(name, questions, mine, node(js, questions))


OPTIONS = ["5 mV", "5 MV", "5 mv", "Yes", "yes", "yes.", "No", "3-Jan", "5-10", "10-15", "Jan-15", "<5", "20%", "88 N·m", "88 kN·m", " 88  N·m ", "", "None", "STRASSE", "straße", "µ", "μ", "ısı", "İstanbul", "istanbul", "A. 5", "(A) 5", "(B) 6", "C、7", "x²", "½"]
TEXTS = ["The torque is", "The torque is:", "the  torque IS …", "How many mW?", "How many MW?", "How many mw?", "What is ½?", "", "Straße", "STRASSE", "Σας", "ΣΑΣ", "İZMİR?", "İzmir?", "izmir", "IŞIK", "Işık", "ışık", "IŞIK İ", "Maße", "Masse", "MASSE", "STRAẞE", "SINIR", "sınır", "sinir", "INCH", "inch"]


def random_test():
    return [[rng.choice(TEXTS), [rng.choice(OPTIONS) for _ in range(rng.randint(0, 5))], rng.choice([None, 0, 1, 2, 3, -1, 7])] for _ in range(rng.randint(1, 8))]


def try_keys():
    values = ["A", "b", "(C)", "(d)", "d.", "2", "02", "1.0", "2.5", "", None, ["B"], ["A", "B"], "Yes", " yes ", "12", 3, 0, "e)", "AB", "é", "3-Jan", "X", "y", "20"]
    cases = [[v, [rng.choice([*OPTIONS, "X", "Y", "e", "12", "2", "20"]) for _ in range(4)], first] for v in values for first in (0, 1) for _ in range(40)]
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


# --- files: what only the page does ------------------------------------------------------------

TWICE = '{"question":"Q","answer":1}\n{"question":"Q","answer":2,"context":"other"}\n'
FILES = [  # name, text, {what guess() says}, the kinds of findings
    ("a.csv", "question,answer\nQ,1 mV\nQ,1 MV\n", {}, ["conflict"]),
    ("a.csv", "question,answer\nQ,1 Pa\nQ,1 pA\n", {}, ["conflict"]),
    ("a.csv", "question,answer\nQ,Yes\nQ,yes\nR,5 KG\nR,5 kg\nS,1e3\nS,1000\nT,$10\nT,10\n", {}, []),
    ("a.csv", "question,answer\nQ,10 €\nQ,10 $\n", {}, ["conflict"]),
    ("a.csv", "question,answer\nQ,10 €\nQ,10 EUR\nR,10 ₺\nR,10 TRY\nS,\"1.000,50 €\"\nS,1000.50 €\nT,1 °C\nT,274.15 K\nT,33.8 °F\n", {}, []),
    ("a.csv", "question,answer\nQ,10000000001\nQ,10000000002\nR,IĞDIR\nR,ığdır\nS,sınır\nS,sinir\n", {}, ["conflict", "conflict"]),
    ("a.csv", "question,A,B,answer\nISPARTA,a,b,A\nısparta,a,b,B\nsınır,a,b,A\nsinir,a,b,B\n", {}, ["conflict"]),
    ("a.json", '[{"question":"Q","choices":{"label":["A","C"],"text":["X","C"]},"answer":"C"},{"question":"Q","choices":{"label":["A","C"],"text":["C","X"]},"answer":"C"}]', {}, ["conflict"]),
    ("a.json", '{"train":[{"question":"Q","answer":1}],"data":{"test":[{"question":"Q","answer":2}]}}', {}, ["conflict"]),
    ("a.json", '{"train":[{"question":"Q","answer":1}],"test":[null,{"question":"Q","answer":2}]}', {}, ["conflict"]),
    ("a.json", '[{"question":"Q","answer":1},null,{"question":"Q","answer":2}]', {}, ["conflict"]),
    ("a.json", '[{"question":"Q","choices":{"label":["1","3"],"text":["red","blue"]},"answer":"2"}]', {}, ["key"]),
    ("a.json", '[{"question":"Q","choices":{"label":["A","A"],"text":["red","blue"]},"answer":"A"}]', {}, ["key"]),
    ("a.csv", "question,opb,opa,opc,answer\nQ,blue,red,red,A\n", {}, ["twice, marked"]),
    ("a.csv", "question,seçenekB,seçenekA,seçenekC,cevap\nQ,blue,red,red,A\n", {}, ["twice, marked"]),
    ("a.csv", "question,optionB,optionA,optionC,answer\nQ,blue,red,red,A\n", {}, ["twice, marked"]),
    ("a.csv", "question,B,A,C,answer\nQ,B. blue,A. red,C. red,A\n", {}, ["twice, marked"]),
    ("a.csv", "question,answer_id,correct_text\nQ,1,red\nQ,1,blue\n", {"key": "correct_text"}, ["conflict"]),
    ("a.csv", "question,solution,answer\nQ,2*8=24,24\n" + "R,,1\n" * 400, {"solution": "solution"}, ["off"]),
    ("a.csv", "question,answer\nQ,1 kg\nQ,1000 g\nQ,1001 g\n", {}, ["conflict"]),
    ("a.csv", "question_id,prompt,answer_type,answer\n1,Name?,x,A\n2,Name?,x,B\n", {"question": "prompt", "key": "answer"}, ["conflict"]),
    ("a.csv", "question,A,B,answer_idx\nQ,x,y,1\nR,x,y,0\n", {"key": "answer_idx", "first": 0}, []),
    ("a.csv", "question,A,C,answer\nQ,blue,red,B\n", {}, ["key"]),
    ("a.csv", "question,A,C,answer\nQ,blue,red,C\n", {}, []),
    ("a.csv", "question,B,A,C,answer\nQ,blue,red,red,A\n", {}, ["twice, marked"]),
    ("a.csv", "question," + ",".join(f"option_{i}" for i in range(10, 0, -1)) + ",answer\nQ,a,b,c,d,e,f,g,h,h,j,3\nR,a,b,c,d,e,f,g,h,i,,1\n", {"first": 1}, ["twice, marked", "key"]),
    ("a.csv", "question,solution,answer\nQ,2 * 8 = 24,24\n", {"solution": "solution"}, ["off"]),
    ("a.json", '{"train":[{"question":"Q","answer":1}],"test":[{"question":"Q","answer":2}]}', {}, ["conflict"]),
    ("a.json", '{"subjects":[{"id":1,"name":"x"}],"data":[{"question":"Q","answer":2}]}', {"question": "question"}, []),
    ("a.json", '{"a":{"question":"Q","answer":1},"b":{"question":"Q","answer":2}}', {}, ["conflict"]),
    ("a.csv", "soru;cevap\nİZMİR?;1\nİzmir?;2\n", {}, ["conflict"]),
    ("a.json", '[{"question":"Q","choices":{"label":["A","B"],"text":["red","blue"]},"answer":"A"}]', {"key": "answer"}, []),
    ("a.json", '[{"question":"Q","choices":{"label":["A","C"],"text":["red","blue"]},"answer":"B"}]', {}, ["key"]),
    ("a.csv", "question,answer\nMaße?,3\nMasse?,4\n", {}, []),
    ("a.csv", "question,A,B,answer\nQ,X,Y,X\n", {}, []),
    ("a.csv", "question,A,B,C,answer\nQ,10,20,20,20\nR,1,2,3,2\nR,1,2,3,1\n", {}, ["twice, marked", "conflict"]),
    ("a.csv", "frage;antwort\nWieviel?;1\nWieviel?;2\n", {"key": "antwort"}, ["conflict"]),
    ("a.jsonl", TWICE * 200, {"context": "context"}, []),
    ("a.csv", "question,answer\n" + "Q,1\nQ,2\n" * 50000, {}, ["conflict"]),
    ("a.csv", "question,A,B,answer\n" + "Q,x,y,A\nQ,x,y,B\n" * 50000, {}, ["conflict"]),
]


def try_columns():
    """The same random files through questions_of() of the command line and through the page: names, labels, keys in any order."""
    names = [["A", "B", "C"], ["option_b", "option_a", "option_c"], ["opc", "opa", "opb"], ["option_2", "option_1", "option_3"], ["A", "C", "D"], ["x", "why", "z"], ["seçenekB", "seçenekA", "seçenekC"], ["1", "3", "4"]]
    texts = ["red", "blue", "A", "C", "X", "10", "20", "2", "B. red", "A. red", "C. red", "A. blue", ""]
    keys = ["A", "b", "(C)", "D", "X", "1", "2", "3", "0", "20", "red", ["B"], ["C"], None, "9" * 310, 2, 1.0]
    cases, mine = [], []
    with tempfile.TemporaryDirectory() as folder:
        path = pathlib.Path(folder) / "t.json"
        for _ in range(8000):
            cols, form, first, rows = rng.choice(names), rng.choice(["columns", "labels", "record", "list", "number"]), rng.choice([0, 1]), []
            for _ in range(rng.randint(1, 4)):
                o, k = [rng.choice(texts) for _ in cols], rng.choice(keys)
                row = {"q": rng.choice(["Q", "IŞIK", "ışık"]), "k": k}
                row.update(dict(zip(cols, o)) if form == "columns" else {"o": {"label": cols if rng.random() < .9 else ["A", "A", "B"], "text": o} if form == "labels" else dict(zip(cols, o)) if form == "record" else o if form == "list" else 4})
                rows.append(row)
            options = cols if form == "columns" else ["o"]
            path.write_text(json.dumps(rows))
            mine.append([[f.kind, list(f.rows), f.marked, list(f.also)] for f in contradictions(questions_of(str(path), "q", ",".join(options), "k", first))])
            cases.append([rows, options, first])
    js = "([rows,options,first])=>T.contradictions(T.questionsOf(T.readFile('a.json',JSON.stringify(rows)),{question:'q',context:'',key:'k',options,first})).map(f=>[f.kind,f.rows,f.marked,f.also])"
    return compare("options by name", cases, mine, node(js, cases))


def try_files():
    js = """([name, t]) => { const rows = T.readFile(name, t), c = T.guess(rows), out = [];
      if (c.question && c.key) for (const f of c.options.length ? T.contradictions(T.questionsOf(rows, c)) : T.repeated(rows.map((r) => T.whole(r, c)), rows.map((r) => T.text(r[c.key])))) out.push(f.kind + (f.marked ? ", marked" : ""));
      if (c.solution) for (const r of rows) for (const s of T.steps(T.text(r[c.solution]))) if (s.kind !== "ok") out.push(s.kind);
      return [c, out]; }"""
    bad = 0
    for (name, t, columns, kinds), (c, got) in zip(FILES, node(js, [f[:2] for f in FILES])):
        if got != kinds or any(c[k] != v for k, v in columns.items()):
            bad += 1
            print("   ", repr(t[:100]), "\n      expected", columns, kinds, "\n      got     ", {k: c[k] for k in columns}, got)
    print(f"files: {len(FILES)} cases, {bad} different")
    return bad


bad = try_files() + try_columns() + try_steps("random texts", [random_text() for _ in range(60000)]) + try_choices("random tests", [random_test() for _ in range(20000)]) + try_keys() + try_csv()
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
