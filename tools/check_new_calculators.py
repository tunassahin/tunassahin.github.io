"""Check the robot arm, nesting and stock calculators against the Python libraries they were ported from.

    python tools/check_new_calculators.py /path/to/robot-arm-control /path/to/sheet-nest /path/to/stock-policy

Same idea as check_calculators.py: random inputs go through the library and through
the JavaScript in assets/js (with Node), and the largest relative difference per
quantity is reported. No dependencies beyond the libraries and node.
"""

import json
import math
import pathlib
import random
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path[:0] = sys.argv[1:4]
import armlab  # noqa: E402
import sheetnest  # noqa: E402
import stockpolicy  # noqa: E402

rng = random.Random(2028)
CHECKS = {}          # kind -> (cases, python results); filled below
JS = {}              # kind -> JavaScript that maps cases to results


# --- robot-arm-control ------------------------------------------------------------

def arm_case():
    u = rng.uniform
    while True:
        l1, l2 = u(0.2, 0.8), u(0.2, 0.8)
        arm = {"l1": l1, "l2": l2, "m1": u(1, 6), "m2": u(1, 5), "c1": u(0.3, 0.7) * l1, "c2": u(0.3, 0.7) * l2,
               "i1": u(0, 0.1), "i2": u(0, 0.1), "payload": rng.choice([0, u(0, 3)]), "b1": u(0, 0.5), "b2": u(0, 0.5),
               "fc1": rng.choice([0, u(0, 1)]), "fc2": rng.choice([0, u(0, 1)]), "tau1": u(60, 200), "tau2": u(25, 80)}
        a = armlab.Arm(**arm)
        pt = lambda: (lambda r, p: [r * math.cos(p), r * math.sin(p)])(u(*a.reach()), u(-math.pi, math.pi))
        c = {"arm": arm, "p0": pt(), "p1": pt(), "T": u(0.3, 1.2), "up": rng.random() < 0.5, "line": rng.random() < 0.6,
             "kind": rng.choice(armlab.CONTROLLERS), "w": u(5, 25), "k": [u(0.5, 1.5) for _ in range(3)],
             "known": rng.random() < 0.5, "rate": rng.choice([250, 500, 1000])}
        try:
            return c, arm_py(c)
        except ValueError:          # the line leaves the workspace
            continue


def arm_py(c):
    a = armlab.Arm(**c["arm"])
    if c["line"]:
        make = lambda T: armlab.LineMove(a, tuple(c["p0"]), tuple(c["p1"]), T, c["up"])
    else:
        q0, q1 = a.inverse(*c["p0"], c["up"]), a.inverse(*c["p1"], c["up"])
        make = lambda T: armlab.JointMove(q0, q1, T)
    model = a if c["known"] else armlab.Arm(**{**c["arm"], "payload": 0})
    r = armlab.simulate(a, armlab.Controller(c["kind"], model, armlab.Gains.bandwidth(c["w"], *c["k"])), make(c["T"]),
                        hold=0.3, rate=c["rate"])
    try:
        quick = armlab.fastest(a, make, 0.9)
    except ValueError:
        quick = -1.0
    s = r.settling_time(0.005)
    return {"q": [v for q in r.q[::10] for v in q], "tau": [v for q in r.tau[::10] for v in q], "error": r.error[::10],
            "max": r.max_error, "rms": r.rms_error, "sat": r.saturated, "fastest": quick, "settle": -1.0 if s is None else s}


JS["arm"] = r"""
const A = require(ROOT + "/assets/js/calc-arm.js");
out.arm = cases.arm.map((c) => {
  const a = new A.Arm(c.arm), q0 = a.inverse(...c.p0, c.up), q1 = a.inverse(...c.p1, c.up);
  const make = (T) => c.line ? new A.LineMove(a, c.p0, c.p1, T, c.up) : new A.JointMove(q0, q1, T);
  const model = c.known ? a : new A.Arm({ ...c.arm, payload: 0 });
  const r = A.simulate(a, new A.Controller(c.kind, model, A.bandwidth(c.w, ...c.k)), make(c.T), 0.3, c.rate);
  let quick; try { quick = A.fastest(a, make, 0.9); } catch (e) { quick = -1; }
  const every = (v) => v.filter((_, i) => i % 10 === 0), s = A.settlingTime(r, 0.005);
  return { q: every(r.q).flat(), tau: every(r.tau).flat(), error: every(r.error), max: r.maxError, rms: r.rmsError,
           sat: r.saturated, fastest: quick, settle: s === null ? -1 : s };
});
"""
CHECKS["arm"] = tuple(zip(*[arm_case() for _ in range(300)]))


# --- sheet-nest -------------------------------------------------------------------

def nest_case():
    parts = []
    for _ in range(rng.randint(1, 5)):
        n, r = rng.randint(3, 9), rng.uniform(8, 60)
        turn = sorted(rng.uniform(0, 2 * math.pi) for _ in range(n))
        if rng.random() < 0.3:                       # rectangles, whole millimetres
            a, b = rng.randint(5, 90), rng.randint(5, 60)
            poly = [[0, 0], [a, 0], [a, b], [0, b]]
        else:                                        # a star-shaped polygon, usually not convex
            poly = [[(q := rng.uniform(0.35, 1) * r) * math.cos(t), q * math.sin(t)] for t in turn]
        xs, ys = [p[0] for p in poly], [p[1] for p in poly]
        if max(xs) - min(xs) < 3 or max(ys) - min(ys) < 3 or max(b - a for a, b in zip(turn, turn[1:] + [turn[0] + 7])) > 3.1:
            poly = [[0, 0], [30, 0], [30, 12], [12, 12], [12, 30], [0, 30]]
        holes = []
        if poly[1][0] == 90 or rng.random() < 0.2:   # a frame
            poly, holes = [[0, 0], [80, 0], [80, 70], [0, 70]], [[[10, 10], [70, 10], [70, 60], [10, 60]]]
        angles = rng.choice([[0], [0, 180], [0, 90, 180, 270], [0, 45, 90, 135]])
        parts.append([poly, holes, rng.randint(1, 6), angles, rng.random() < 0.5])
    return {"parts": parts, "width": rng.uniform(130, 300), "length": rng.choice([None, rng.uniform(150, 260)]),
            "gap": rng.choice([0, 1, rng.uniform(0, 5)]), "margin": rng.choice([0, 5]), "cell": rng.choice([1, 2, 1.5]),
            "seed": rng.randint(0, 2**32 - 1), "its": rng.choice([0, 10, 40]), "boxes": rng.random() < 0.15}


def nest_py(c):
    parts = [sheetnest.Part(f"p{i}", tuple(map(tuple, o)), tuple(tuple(map(tuple, h)) for h in hs), n, tuple(a), curved)
             for i, (o, hs, n, a, curved) in enumerate(c["parts"])]
    r = sheetnest.nest(parts, c["width"], c["length"], c["gap"], c["margin"], c["cell"], c["its"], c["seed"], c["boxes"])
    return {"places": [v for p in r.placements for v in (p.x, p.y)], "which": str([[p.part, p.sheet, round(p.angle)] for p in r.placements]),
            "used": r.used, "utilisation": r.utilisation, "history": r.history}


JS["nest"] = r"""
const N = require(ROOT + "/assets/js/calc-nest.js");
out.nest = cases.nest.map((c) => {
  const parts = c.parts.map(([o, hs, n, a, curved], i) => N.part("p" + i, o, hs, n, a, curved));
  const r = N.nest(parts, { width: c.width, length: c.length, gap: c.gap, margin: c.margin, cell: c.cell, seed: c.seed, boxes: c.boxes }, c.its);
  return { places: r.placements.flatMap((p) => [p.x, p.y]), which: "[" + r.placements.map((p) => `[${p.part}, ${p.sheet}, ${p.angle}]`).join(", ") + "]",
           used: r.used, utilisation: r.utilisation, history: r.history };
});
"""
cases = [nest_case() for _ in range(300)]
CHECKS["nest"] = (cases, [nest_py(c) for c in cases])


def nest_file_case():
    """Parts from DXF files: true arcs, ends that don't quite meet, holes, far from the origin."""
    files = []
    for _ in range(rng.randint(1, 3)):
        w, h, r = rng.uniform(20, 70), rng.uniform(20, 50), rng.uniform(2, 8)
        x, y, d = rng.choice([0, 0, rng.uniform(-1e6, 1e6)]), rng.uniform(-50, 50), rng.choice([0, rng.uniform(0, 0.009)])
        line = lambda *q: "0\nLINE\n8\n0\n10\n{!r}\n20\n{!r}\n11\n{!r}\n21\n{!r}\n".format(*q)
        text = line(x + r, y, x + w + d, y) + line(x + w, y, x + w, y + h) + line(x + w, y + h, x, y + h) + line(x, y + h, x, y + r)
        text += f"0\nARC\n8\n0\n10\n{x + r!r}\n20\n{y + r!r}\n40\n{r!r}\n50\n180\n51\n270\n"
        text += f"0\nCIRCLE\n8\n0\n10\n{x + w / 2!r}\n20\n{y + h / 2!r}\n40\n{r!r}\n"
        files.append(["0\nSECTION\n2\nENTITIES\n" + text + "0\nENDSEC\n0\nEOF\n", rng.randint(1, 4)])
    return {"files": files, "angles": rng.choice([[0], [0, 90, 180, 270], [0, 30, 200]]), "width": rng.uniform(100, 200), "gap": rng.choice([0, 2]),
            "seed": rng.randint(0, 2**32 - 1)}


def nest_file_py(c):
    import tempfile
    parts = []
    for text, n in c["files"]:
        with tempfile.NamedTemporaryFile("w", suffix=".dxf", delete=False) as f:
            f.write(text)
        parts += sheetnest.parts_from_dxf(f.name, n, tuple(c["angles"]), "p")
        pathlib.Path(f.name).unlink()
    r = sheetnest.nest(parts, c["width"], None, c["gap"], 5, 1.0, 10, c["seed"])
    return {"places": [v for p in r.placements for v in (p.x, p.y)], "used": r.used, "utilisation": r.utilisation, "history": r.history,
            "slack": [p.slack for p in parts], "area": [p.area for p in parts]}


JS["nestfile"] = r"""
const D = require(ROOT + "/assets/js/calc-dxf.js"), NF = require(ROOT + "/assets/js/calc-nest.js");
out.nestfile = cases.nestfile.map((c) => {
  const parts = c.files.flatMap(([text, n]) => NF.partsOf(D.check(D.readDxf(text)), "p", n, c.angles));
  const r = NF.nest(parts, { width: c.width, gap: c.gap, margin: 5, cell: 1, seed: c.seed }, 10);
  return { places: r.placements.flatMap((p) => [p.x, p.y]), used: r.used, utilisation: r.utilisation, history: r.history, slack: parts.map((p) => p.slack), area: parts.map(NF.area) };
});
"""
cases = [nest_file_case() for _ in range(100)]
CHECKS["nestfile"] = (cases, [nest_file_py(c) for c in cases])


# --- stock-policy -----------------------------------------------------------------

def stock_case():
    mean = 10 ** rng.uniform(-0.7, 2.3)
    return {"mean": mean, "sd": mean * rng.choice([0, rng.uniform(0.2, 1), rng.uniform(1, 2.5)]), "lead": rng.randint(0, 15),
            "lead_sd": rng.choice([0, rng.uniform(0, 3)]), "q": max(1, round(mean * rng.uniform(1, 60))), "fill": rng.uniform(0.7, 0.999),
            "order": rng.uniform(5, 100), "hold": rng.uniform(0.1, 20), "seed": rng.randint(0, 2**32 - 1),
            "history": rng.choice([None, None, [rng.randint(0, 9) for _ in range(rng.randint(10, 40))]])}


def stock_py(c):
    sp = stockpolicy
    m, sd = sp.lead_time_demand(c["mean"], c["sd"], c["lead"], c["lead_sd"])
    m0, sd0 = sp.lead_time_demand(c["mean"], c["sd"], c["lead"], c["lead_sd"], False)
    s = math.ceil(m + sd)
    r = sp.simulate(s, c["q"], c["mean"], c["sd"], c["lead"], c["lead_sd"], 3000, c["seed"], c["history"], 200)
    return {"m": [m, sd, m0, sd0], "s": sp.reorder_point(c["q"], m, sd, fill=c["fill"]) if sd else 0.0, "eoq": sp.eoq(c["mean"] * 250, c["order"], c["hold"]),
            "fill": sp.fill_rate(s, c["q"], m, sd), "sim_fill": r.fill_rate, "cycle": r.cycle_service, "stock": r.stock,
            "counts": str([r.orders, r.out_days]), "trace": r.trace, "loss": [sp.loss(z / 7) for z in range(-30, 31)]}


JS["stock"] = r"""
const P = require(ROOT + "/assets/js/calc-stock.js");
out.stock = cases.stock.map((c) => {
  const [m, sd] = P.leadTimeDemand(c.mean, c.sd, c.lead, c.lead_sd), [m0, sd0] = P.leadTimeDemand(c.mean, c.sd, c.lead, c.lead_sd, false), s = Math.ceil(m + sd);
  const r = P.simulate(s, c.q, c.mean, c.sd, c.lead, { leadSd: c.lead_sd, days: 3000, seed: c.seed, history: c.history, keep: 200 });
  return { m: [m, sd, m0, sd0], s: sd ? P.reorderPoint(c.q, m, sd, c.fill) : 0, eoq: P.eoq(c.mean * 250, c.order, c.hold), fill: P.fillRate(s, c.q, m, sd),
           sim_fill: r.fillRate, cycle: r.cycleService, stock: r.stock, counts: `[${r.orders}, ${r.outDays}]`, trace: r.trace,
           loss: Array.from({ length: 61 }, (_, z) => P.loss((z - 30) / 7)) };
});
"""
cases = [stock_case() for _ in range(500)]
CHECKS["stock"] = (cases, [stock_py(c) for c in cases])


def compare(kind, py, js, worst):
    """Numbers: relative difference; lists: against the list's scale; strings: must match."""
    bad = 0
    for k, v in py.items():
        w = js.get(k)
        key = f"{kind}.{k}"
        if isinstance(v, str) or isinstance(v, bool) or v is None:
            bad += v != w
            continue
        if isinstance(v, list):
            if not isinstance(w, list) or len(v) != len(w):
                bad += 1
                continue
            if v and isinstance(v[0], str):
                bad += v != w
                continue
            scale = max([abs(a) for a in v] + [1e-300])
            rel = max((abs(a - b) for a, b in zip(v, w)), default=0.0) / scale
        else:
            if w is None:
                bad += 1
                continue
            rel = 0.0 if v == w else abs(v - w) / max(abs(v), 1e-12)
        worst[key] = max(worst.get(key, 0.0), rel)
    return bad


def main():
    script = "const ROOT = process.argv[1];\nconst cases = JSON.parse(require('fs').readFileSync(0, 'utf8'));\nconst out = {};\n"
    script += "".join(JS[k] for k in CHECKS) + "\nprocess.stdout.write(JSON.stringify(out));\n"
    payload = json.dumps({k: c for k, (c, _) in CHECKS.items()}, allow_nan=True)
    res = subprocess.run(["node", "-e", script, str(ROOT)], input=payload, capture_output=True, text=True)
    if res.returncode:
        sys.exit(res.stderr)
    js = json.loads(res.stdout)
    worst, bad = {}, 0
    for kind, (cs, pys) in CHECKS.items():
        for py, j in zip(pys, js[kind]):
            bad += compare(kind, py, j, worst)
        print(f"{kind}: {len(cs)} cases")
    for k, v in sorted(worst.items()):
        print(f"  {k:28s} max relative difference {v:.1e}")
    print(f"  mismatches (strings, lengths, missing values): {bad}")
    if bad or max(worst.values()) > 1e-9:
        sys.exit(1)


if __name__ == "__main__":
    main()
