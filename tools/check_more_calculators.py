"""Check the newer in-page calculators against the Python libraries they were ported from.

    python tools/check_more_calculators.py /path/to/tolerance-stack /path/to/gcode-check /path/to/shop-scheduler

Same idea as check_calculators.py: random inputs go through the library and through
the JavaScript in assets/js (with Node), and the largest relative difference per
quantity is reported. No dependencies beyond the three libraries and node.
"""

import json
import math
import pathlib
import random
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path[:0] = sys.argv[1:4]
import tolstack  # noqa: E402
import gcodecheck  # noqa: E402
import jobshop  # noqa: E402

rng = random.Random(2027)
CHECKS = {}          # kind -> (cases, python results); filled below
JS = {}              # kind -> JavaScript that maps cases to results


# --- tolerance-stack --------------------------------------------------------------

def tolerance_exact_case():
    """No scatter at all, and a limit exactly on the gap, just inside or just outside."""
    n = rng.randint(1, 6)
    dims = [[f"p{i}", rng.randint(1, 9999) / 10, 0, 0, rng.choice([1, -1]), "normal", 1, 0] for i in range(n)]
    gap = round(sum(d[1] * d[4] for d in dims), 1) + rng.choice([0, 0, 1e-6, -1e-6])
    lsl, usl = rng.choice([(gap, gap + 1), (gap - 1, gap), (gap, None), (None, gap)])
    return {"dims": dims, "lsl": lsl, "usl": usl, "seed": 1, "n": 10}


def tolerance_case():
    n = rng.randint(1, 9)
    dims = []
    for i in range(n):
        lo = -rng.choice([0, rng.uniform(0, 0.3)])
        up = rng.choice([0, rng.uniform(0, 0.3)])
        if up == lo:
            up += 0.01
        dims.append([f"p{i}", rng.uniform(0.5, 300), up, lo, rng.choice([1, -1, rng.uniform(-2, 2)]),
                     rng.choice(tolstack.core.DISTRIBUTIONS), rng.choice([1, 1.33, rng.uniform(0.5, 2)]),
                     rng.choice([0, rng.uniform(-0.5, 0.5)])])
    r = tolstack.analyse([tolstack.Dim(*d) for d in dims])
    mid = r.mid
    lsl = rng.choice([None, mid - rng.uniform(0, 3) * r.sigma])
    usl = rng.choice([None, mid + rng.uniform(0, 3) * r.sigma])
    return {"dims": dims, "lsl": lsl, "usl": usl, "seed": rng.randint(0, 2**32 - 1), "n": 3000}


def tolerance_py(c):
    dims = [tolstack.Dim(*d) for d in c["dims"]]
    r = tolstack.analyse(dims)
    mc = tolstack.monte_carlo(dims, c["n"], c["seed"], c["lsl"], c["usl"], keep=50)
    out = {"wc_min": r.wc_min, "wc_max": r.wc_max, "rss": r.rss_half, "mean": r.mean, "sigma": r.sigma,
           "var_share": [x.variance for x in r.contributions], "wc_share": [x.worst_case for x in r.contributions],
           "mc_mean": mc.mean, "mc_sigma": mc.sigma, "mc_lo": mc.lo, "mc_hi": mc.hi, "samples": mc.samples}
    if c["lsl"] is not None or c["usl"] is not None:
        out["yield"] = tolstack.normal_yield(r, c["lsl"], c["usl"])
        k = tolstack.cpk(r, c["lsl"], c["usl"])
        out["cpk"] = k if math.isfinite(k) else ("Infinity" if k > 0 else "-Infinity")
        out["inside"] = mc.inside
    return out


JS["tolerance"] = r"""
const T = require(ROOT + "/assets/js/calc-tolerance.js");
out.tolerance = cases.tolerance.map((c) => {
  const dims = c.dims.map((d) => T.dim(...d));
  const r = T.analyse(dims), mc = T.monteCarlo(dims, c.n, c.seed, c.lsl, c.usl, 50);
  const o = { wc_min: r.wcMin, wc_max: r.wcMax, rss: r.rssHalf, mean: r.mean, sigma: r.sigma,
              var_share: r.contributions.map((x) => x.variance), wc_share: r.contributions.map((x) => x.worstCase),
              mc_mean: mc.mean, mc_sigma: mc.sigma, mc_lo: mc.lo, mc_hi: mc.hi, samples: mc.samples };
  if (c.lsl !== null || c.usl !== null) { o.yield = T.normalYield(r, c.lsl, c.usl); const k = T.cpk(r, c.lsl, c.usl); o.cpk = Number.isFinite(k) ? k : String(k); o.inside = mc.inside; }
  return o;
});
"""
cases = [tolerance_case() for _ in range(1000)] + [tolerance_exact_case() for _ in range(300)]
CHECKS["tolerance"] = (cases, [tolerance_py(c) for c in cases])


# --- gcode-check ------------------------------------------------------------------

def gcode_case():
    L = [rng.choice(["G21 G90", "G21 G90 G17", "G90"])]
    x = y = 0.0
    for _ in range(rng.randint(3, 40)):
        r = rng.random()
        if r < 0.3:
            x, y = rng.uniform(-60, 60), rng.uniform(-60, 60)
            L.append(f"G1 X{x:.3f} Y{y:.3f} Z{rng.uniform(-3, 3):.3f} F{rng.choice([300, 1200, 3000, 6000, 9000])}"
                     + (f" E{rng.uniform(0, 2):.4f}" if rng.random() < 0.3 else ""))
        elif r < 0.45:
            x, y = rng.uniform(-60, 60), rng.uniform(-60, 60)
            L.append(f"G0 X{x:.3f} Y{y:.3f}" + (f" Z{rng.uniform(-2, 5):.3f}" if rng.random() < 0.5 else ""))
        elif r < 0.65:                                   # IJ arc, sometimes with a wrong end point
            i, j = rng.uniform(-20, 20), rng.uniform(-20, 20)
            cx, cy, rad = x + i, y + j, math.hypot(i, j)
            a = rng.uniform(-math.pi, math.pi)
            ex, ey = cx + rad * math.cos(a), cy + rad * math.sin(a)
            if rng.random() < 0.15:
                ex += rng.uniform(-1, 1)
            L.append(f"{rng.choice(['G2', 'G3'])} X{ex:.4f} Y{ey:.4f} I{i:.4f} J{j:.4f}"
                     + (f" Z{rng.uniform(-3, 3):.3f}" if rng.random() < 0.2 else ""))
            x, y = ex, ey
        elif r < 0.72:
            x2, y2 = rng.uniform(-60, 60), rng.uniform(-60, 60)
            R = rng.uniform(0.3, 1.5) * math.hypot(x2 - x, y2 - y) * rng.choice([1, -1])
            L.append(f"{rng.choice(['G2', 'G3'])} X{x2:.4f} Y{y2:.4f} R{R:.4f}")
            x, y = x2, y2
        elif r < 0.77:
            L.append(f"G4 P{rng.randint(0, 900)}")
        elif r < 0.81:
            L.append(rng.choice(["G91", "G90", "M83", "M82", "G92 E0", "G92 X0 Y0", "G28 Z", "G18", "G17", "M3 S9000", "G81 X1", "M999"]))
            x = y = 0.0
        elif r < 0.825:                                  # what real files are full of besides moves
            L.append(rng.choice([
                "(a; b) G1 X1 F100", "G1 X2 (not closed", "#1=5", "G1 X[#1+2] Y5", "M201 X500 Y500 Z100 E5000", "M205 X8 Y8",
                "M117 Layer X10 of 20", "$H", "START_PRINT BED_TEMP=60", "EXCLUDE_OBJECT_START NAME=a1", "G4 P0.5", "G4 P1.", "G4 S1.5",
                "G98 G81 X5 Y5 Z-3 R2 F100\nX10\nY12\nG80", "G99 G83 X5 Y5 Z-3 R1 Q1\nG91\nX3\nG90\nG80\nX4", "G10 L20 P1 X0 Y0 Z0",
                "G38.2 Z-20 F50\nG92 Z1", "G33 Z-5 K1", "G5 X3 Y4 I1 J1 P0 Q1", "G90.1\nG2 X3 Y4 I1 J1\nG91.1", "M8 X3 Y4", "G43 H1 Z15",
                "G28 X12 Z4", "G91 G28 Z0\nG90", "G28 X Y", "G1 X9 F600 G4 P0.5", "G4 X2", "G1 X1 5 Y 2 F600", "G2 X3 Y4 I1 J1 P3", "G3 I4 P2 F600",
                "G2 I3 P1.5", "/G0 X3", "/2 G1 X1 F100", "X-", "G1 X1,50", "G1 X5 X6", "G1 X2..5", "G1 X1e-05", "G1 X5E-2 F600", "G43.1 Z20", "G68 X1 Y1 R30",
                "G91 G81 X6 R1 Z-2 L3 F100\nG80\nG90", "G0 Z9\nG99 G81 X10 R2 Z-1 F100\nX20\nG98 X22\nG80", "G81 X1 L0.5\nG80", "M0", "T2 M6", "M0 Insert X10",
                "M98 P\"x10.g\"", "M3 $1 S100", "o100 sub", "G2 X3 R9 I1", "G90.1\nG2 X3 I1\nG91.1", "G1 G28 X3", "%", "M109 S200", "G2 X0.0005 I7", "\u00a0G1 X4"]))
            if rng.random() < 0.02:
                L.append(rng.choice(["M30", "M2", "G1 X3 M30"]))
            x = y = 0.0
        elif r < 0.85:
            L.append(f"G1 E{rng.uniform(-1, 1):.3f} F2400")
        elif r < 0.9:
            L.append(f"N{rng.randint(1, 999)} G1 X{rng.uniform(-60, 60):.2f} (comment) ; tail *{rng.randint(0, 99)}")
        else:
            L.append(f"G20\nG1 X{rng.uniform(-2, 2):.4f} Y{rng.uniform(-2, 2):.4f} F{rng.uniform(5, 200):.2f}\nG21")
    mc = {"accel": rng.choice([100, 500, 2000]), "jd": rng.choice([0.005, 0.01, 0.05]), "rapid": rng.choice([3000, 9000]),
          "max_feed": rng.choice([3000, 6000, 12000])}
    return {"text": "\n".join(L) + "\n", "mc": mc, "env": [-50, 50], "stock": rng.choice([0.0, None])}


def gcode_py(c):
    mc = gcodecheck.Machine(c["mc"]["accel"], c["mc"]["jd"], c["mc"]["rapid"], c["mc"]["max_feed"])
    r = gcodecheck.check(c["text"], mc, gcodecheck.Envelope(x=tuple(c["env"])), c["stock"])
    p = r.plan
    return {"time": p.time, "naive": p.naive, "feed": p.feed_length, "rapid": p.rapid_length, "dwell": p.dwell,
            "issues": [f"{i.line}:{i.kind}" + (i.message if i.kind in ("unsupported", "unreadable", "arc-turns") else "") for i in r.issues], "bbox": list(r.bbox_all or [0]),
            "extrusion": r.extrusion, "layers": r.layers, "arcs": r.arcs, "nseg": len(p.segments),
            "v_entry": [s.v_entry for s in p.segments] or [0.0]}


JS["gcode"] = r"""
const G = require(ROOT + "/assets/js/calc-gcode.js");
out.gcode = cases.gcode.map((c) => {
  const mc = { ...G.MACHINE, accel: c.mc.accel, junctionDeviation: c.mc.jd, rapid: c.mc.rapid, maxFeed: c.mc.max_feed };
  const r = G.check(c.text, mc, { x: c.env }, c.stock), p = r.plan;
  return { time: p.time, naive: p.naive, feed: p.feedLength, rapid: p.rapidLength, dwell: p.dwell,
           issues: r.issues.map((i) => `${i.line}:${i.kind}` + (["unsupported", "unreadable", "arc-turns"].includes(i.kind) ? i.message : "")), bbox: r.bboxAll || [0], extrusion: r.extrusion,
           layers: r.layers, arcs: r.arcs, nseg: p.segments.length, v_entry: p.segments.length ? p.segments.map((s) => s.vEntry) : [0] };
});
"""
cases = [gcode_case() for _ in range(1500)]
CHECKS["gcode"] = (cases, [gcode_py(c) for c in cases])


# --- shop-scheduler ---------------------------------------------------------------

def schedule_case():
    n, m = rng.randint(2, 9), rng.randint(1, 6)
    jobs = []
    for _ in range(n):
        k = rng.randint(1, m + 1)
        jobs.append([[rng.randrange(m), rng.choice([0, rng.randint(1, 30), rng.randint(1, 99)])] for _ in range(k)])
    if all(p == 0 for o in jobs for _, p in o):
        jobs[0][0][1] = 5
    total = sum(p for o in jobs for _, p in o)
    due = [rng.randint(0, total) for _ in range(n)] if rng.random() < 0.8 else None
    return {"jobs": jobs, "due": due, "seed": rng.randint(0, 2**32 - 1), "iters": rng.choice([50, 200, 400])}


def schedule_py(c):
    inst = jobshop.Instance([[tuple(o) for o in j] for j in c["jobs"]], c["due"])
    out = {}
    for r in jobshop.RULES:
        if r in ("EDD", "CR") and c["due"] is None:
            continue
        s = jobshop.dispatch(inst, r)
        out[r] = s.makespan
        out[r + "_seq"] = str([[list(o) for o in q] for q in s.sequences])
    for obj in (["makespan", "tardiness"] if c["due"] is not None else ["makespan"]):
        b, h = jobshop.tabu_search(inst, iterations=c["iters"], seed=c["seed"], objective=obj)
        out["tabu_" + obj] = h
        out["tabu_" + obj + "_seq"] = str([[list(o) for o in q] for q in b.sequences])
        out["tabu_" + obj + "_flow"] = b.metrics()["mean_flow"]
    out["lb"] = inst.lower_bound()
    return out


JS["schedule"] = r"""
const S = require(ROOT + "/assets/js/calc-schedule.js");
const seqStr = (s) => "[" + s.sequences.map((q) => "[" + q.map((o) => `[${o[0]}, ${o[1]}]`).join(", ") + "]").join(", ") + "]";
out.schedule = cases.schedule.map((c) => {
  const inst = S.instance(c.jobs, c.due), o = {};
  for (const r of Object.keys(S.RULES)) {
    if ((r === "EDD" || r === "CR") && c.due === null) continue;
    const s = S.dispatch(inst, r); o[r] = s.makespan; o[r + "_seq"] = seqStr(s);
  }
  for (const obj of c.due !== null ? ["makespan", "tardiness"] : ["makespan"]) {
    const [b, h] = S.tabuSearch(inst, null, c.iters, null, c.seed, 1500, obj);
    o["tabu_" + obj] = h; o["tabu_" + obj + "_seq"] = seqStr(b); o["tabu_" + obj + "_flow"] = S.metrics(b).meanFlow;
  }
  o.lb = S.lowerBound(inst);
  return o;
});
"""
cases = [schedule_case() for _ in range(300)]
CHECKS["schedule"] = (cases, [schedule_py(c) for c in cases])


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
