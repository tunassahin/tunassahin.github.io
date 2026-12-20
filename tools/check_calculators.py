"""Check the in-page calculators against the Python libraries they were ported from.

    python tools/check_calculators.py /path/to/column-buckling /path/to/fatigue-life /path/to/airfoil-panel-method /path/to/beam-fem /path/to/stl-print-cost

Draws random inputs, runs them through the libraries and through the JavaScript in
assets/js (with Node), and reports the largest relative difference per quantity.
Needs numpy-free Python 3, scipy (for column-buckling) and node.
"""

import json
import math
import pathlib
import random
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path[:0] = [sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5]]
from buckling import formulas as bf  # noqa: E402
import fatigue_life as fl  # noqa: E402
import airfoil as af  # noqa: E402
import beamfem  # noqa: E402
import stlcost  # noqa: E402
import base64  # noqa: E402
import tempfile  # noqa: E402
import numpy as np  # noqa: E402
N_AIRFOIL = 120

rng = random.Random(2026)
N = 2000


def buckling_case():
    kind = rng.choice(["round", "tube", "rectangle"])
    a = rng.uniform(0.008, 0.08)
    b = rng.uniform(0.001, a / 2.2) if kind == "tube" else rng.uniform(0.005, 0.08)
    return {"kind": kind, "a": a, "b": b, "E": rng.uniform(60e9, 215e9), "Sy": rng.uniform(200e6, 900e6),
            "L": rng.uniform(0.1, 4.0), "end": rng.choice(list(bf.K_THEORY)), "e": rng.choice([0, rng.uniform(1e-4, 0.01)]),
            "P": rng.uniform(1e3, 2e5), "n": rng.uniform(1.2, 4)}


def buckling_py(c):
    sec = {"round": lambda: bf.Section.round_bar(c["a"]), "tube": lambda: bf.Section.tube(c["a"], c["b"]),
           "rectangle": lambda: bf.Section.rectangle(c["a"], c["b"])}[c["kind"]]()
    K = bf.K_THEORY[c["end"]]
    pcr, branch = bf.critical_load(sec, c["E"], c["Sy"], c["L"], K)
    d, dbranch = bf.size_round_bar(c["P"], c["n"], c["E"], c["Sy"], c["L"], K)
    return {"Pcr": pcr, "branch": branch, "Psec": bf.secant_load(sec, c["E"], c["Sy"], c["L"], c["e"], K),
            "d": d, "dbranch": dbranch}


FINISHES = ["ground", "machined", "hot-rolled", "as-forged"]


def fatigue_case():
    return {"Sut": rng.uniform(360, 1650), "n": rng.uniform(1.2, 3), "Ma": rng.uniform(1e4, 2e6),
            "Tm": rng.uniform(0, 2e6), "Mm": rng.choice([0, rng.uniform(0, 1e6)]), "Ta": rng.choice([0, rng.uniform(0, 5e5)]),
            "Kt": rng.uniform(1.2, 2.8), "Kts": rng.uniform(1.1, 2.2), "rOverD": rng.uniform(0.02, 0.2),
            "finish": rng.choice(FINISHES), "reliability": rng.choice(["0.5", "0.9", "0.99", "0.999"])}


def fatigue_py(c):
    d = 30.0
    for it in range(50):
        r = c["rOverD"] * d
        Kf = fl.fatigue_stress_concentration(c["Kt"], fl.notch_sensitivity(c["Sut"], r, "bending"))
        Kfs = fl.fatigue_stress_concentration(c["Kts"], fl.notch_sensitivity(c["Sut"], r, "torsion"))
        Se = fl.endurance_limit(c["Sut"], finish=c["finish"], d=d, load="bending",
                                reliability=float(c["reliability"]))["Se"]
        d_new = fl.de_goodman_diameter(n=c["n"], Se=Se, Sut=c["Sut"], Ma=c["Ma"], Ta=c["Ta"], Mm=c["Mm"],
                                       Tm=c["Tm"], Kf=Kf, Kfs=Kfs)
        if abs(d_new - d) < 1e-6:
            sa, sm = fl.von_mises_stresses(d=d_new, Ma=c["Ma"], Ta=c["Ta"], Mm=c["Mm"], Tm=c["Tm"], Kf=Kf, Kfs=Kfs)
            Sy = 0.8 * c["Sut"]
            return {"d": d_new, "Kf": Kf, "Kfs": Kfs, "Se": Se, "sa": sa, "sm": sm,
                    "goodman": fl.safety_factor(sa, sm, Se=Se, Sut=c["Sut"], Sy=Sy, criterion="goodman"),
                    "gerber": fl.safety_factor(sa, sm, Se=Se, Sut=c["Sut"], Sy=Sy, criterion="gerber"),
                    "asme": fl.safety_factor(sa, sm, Se=Se, Sut=c["Sut"], Sy=Sy, criterion="asme-elliptic"),
                    "soderberg": fl.safety_factor(sa, sm, Se=Se, Sut=c["Sut"], Sy=Sy, criterion="soderberg"),
                    "langer": fl.langer_yield(sa, sm, Sy)}
        d = d_new
    return None


def airfoil_case():
    m = rng.choice([0, rng.randint(1, 6)])
    code = f"{m}{rng.randint(2, 6) if m else 0}{rng.randint(6, 21):02d}"
    return {"code": code, "alpha": round(rng.uniform(-4, 10) * 2) / 2, "re": rng.choice([1e6, 3e6, 6e6, 9e6]),
            "trip": rng.choice([None, None, 0.05])}


def airfoil_py(c):
    r = af.analyse(c["code"], c["alpha"], c["re"], 200, c["trip"])
    nan = lambda v: -1.0 if math.isnan(v) else v
    return {"cl": r.cl, "cd": r.cd, "cm": r.cm, "xt_upper": nan(r.upper.x_transition),
            "xt_lower": nan(r.lower.x_transition), "attached": str(r.attached)}


def beam_case():
    n = rng.choice([10, 40, 120])
    L = rng.uniform(500, 8000)
    sup = rng.choice([("fixed", "free"), ("pin", "pin"), ("fixed", "pin"), ("fixed", "fixed"), ("pin", "free"), ("free", "fixed")])
    mid = rng.randint(1, n - 1)
    supports = list(sup) + [rng.choice(["none", "pin"])]
    return {"n": n, "L": L, "E": rng.uniform(7e4, 2.1e5), "I": rng.uniform(1e5, 1e8), "sup": supports, "mid": mid,
            "q": rng.uniform(-30, 30), "P": rng.uniform(-5e4, 5e4), "a": rng.randint(0, n),
            "k": rng.choice([0, rng.uniform(10, 1e4)])}


def beam_py(c):
    b = beamfem.Beam(c["L"], c["E"], c["I"], c["n"])
    xs = lambda j: c["L"] * j / c["n"]
    for kind, j in ((c["sup"][0], 0), (c["sup"][1], c["n"]), (c["sup"][2], c["mid"])):
        if kind == "fixed":
            b.fix(xs(j))
        elif kind == "pin":
            b.pin(xs(j))
    if c["k"]:
        b.spring(xs(c["mid"] // 2), c["k"])
    b.udl(c["q"])
    b.point_load(xs(c["a"]), c["P"])
    r = b.solve()
    reac = [v for x in sorted(r.reactions) for v in r.reactions[x]]
    return {"w": list(map(float, r.w)), "theta": list(map(float, r.theta)), "reac": reac,
            "m": list(map(float, r.bending_moment_nodes()))}


def stl_mesh():
    """A random closed mesh: a box, or a UV sphere with random radius and resolution, moved and scaled."""
    if rng.random() < 0.4:
        t = stlcost.box_mesh(rng.uniform(1, 80), rng.uniform(1, 80), rng.uniform(1, 80))
    else:
        r, nu, nv = rng.uniform(2, 40), rng.randint(6, 40), rng.randint(4, 30)
        pts = lambda i, j: (r * math.sin(math.pi * j / nv) * math.cos(2 * math.pi * i / nu),
                            r * math.sin(math.pi * j / nv) * math.sin(2 * math.pi * i / nu), r * math.cos(math.pi * j / nv))
        tris = []
        for i in range(nu):
            for j in range(nv):
                a, b, c, d = pts(i, j), pts(i + 1, j), pts(i + 1, j + 1), pts(i, j + 1)
                if j > 0:
                    tris.append((a, b, c))
                if j < nv - 1:
                    tris.append((a, c, d))
        t = np.array(tris, float)
    return t + np.array([rng.uniform(-50, 50) for _ in range(3)])


def stl_case():
    with tempfile.NamedTemporaryFile(suffix=".stl") as f:
        mesh = stl_mesh()
        (stlcost.write_binary_stl if rng.random() < 0.5 else stlcost.write_ascii_stl)(f.name, mesh)
        data = open(f.name, "rb").read()
        tris = stlcost.read_stl(f.name)
    opts = {"material": rng.choice(list(stlcost.MATERIALS)), "infill": rng.uniform(0, 1), "wall": rng.uniform(0.4, 3),
            "copies": rng.randint(1, 10)}
    q = stlcost.quote(tris, opts["material"], opts["infill"], opts["wall"], copies=opts["copies"])
    return ({"b64": base64.b64encode(data).decode(), **opts},
            {"volume": q.volume_mm3, "area": q.area_mm2, "mass": q.mass_g, "hours": q.hours, "price": q.price})


JS = r"""
const B = require(process.argv[1] + "/assets/js/calc-buckling.js");
const F = require(process.argv[1] + "/assets/js/calc-fatigue.js");
const cases = JSON.parse(require("fs").readFileSync(0, "utf8"));
const A = require(process.argv[1] + "/assets/js/calc-airfoil.js");
const out = { buckling: [], fatigue: [], airfoil: [] };
const nan = (v) => (Number.isNaN(v) ? -1 : v);
const SC = require(process.argv[1] + "/assets/js/calc-stl.js");
out.stl = cases.stl.map((c) => {
  const b = Buffer.from(c.b64, "base64"), T = SC.readStl(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const q = SC.estimate(T, { material: c.material, infill: c.infill, wall: c.wall, copies: c.copies });
  return { volume: q.volume, area: q.area, mass: q.mass, hours: q.hours, price: q.price };
});
const BF = require(process.argv[1] + "/assets/js/calc-beam.js");
out.beam = [];
for (const c of cases.beam) {
  const b = new BF.Beam(c.L, c.E, c.I, c.n), xs = (j) => c.L * j / c.n;
  for (const [kind, j] of [[c.sup[0], 0], [c.sup[1], c.n], [c.sup[2], c.mid]]) { if (kind === "fixed") b.fix(xs(j)); else if (kind === "pin") b.pin(xs(j)); }
  if (c.k) b.spring(xs(Math.floor(c.mid / 2)), c.k);
  b.udl(c.q); b.pointLoad(xs(c.a), c.P);
  let r; try { r = b.solve(); } catch (e) { out.beam.push(null); continue; }
  const reac = [...r.reactions.entries()].sort((p, q) => p[0] - q[0]).flatMap((e) => e[1]);
  out.beam.push({ w: r.w, theta: r.theta, reac, m: r.bendingMomentNodes() });
}
for (const c of cases.airfoil) {
  const r = A.analyse(c.code, c.alpha, c.re, 200, c.trip);
  out.airfoil.push({ cl: r.cl, cd: r.cd, cm: r.cm, xt_upper: nan(r.upper.xTransition), xt_lower: nan(r.lower.xTransition),
                     attached: r.attached ? "True" : "False" });
}
for (const c of cases.buckling) {
  const sec = B.section(c.kind, c.a, c.b), K = B.K_THEORY[c.end];
  const [Pcr, branch] = B.criticalLoad(sec, c.E, c.Sy, c.L, K);
  const [d, dbranch] = B.sizeRoundBar(c.P, c.n, c.E, c.Sy, c.L, K);
  out.buckling.push({ Pcr, branch, Psec: B.secantLoad(sec, c.E, c.Sy, c.L, c.e, K), d, dbranch });
}
for (const c of cases.fatigue) {
  let r;
  try { r = F.sizeShoulder(c); } catch (e) { out.fatigue.push(null); continue; }
  const [sa, sm] = F.vonMises({ d: r.d, Ma: c.Ma, Ta: c.Ta, Mm: c.Mm, Tm: c.Tm, Kf: r.Kf, Kfs: r.Kfs });
  const Sy = 0.8 * c.Sut;
  out.fatigue.push({ d: r.d, Kf: r.Kf, Kfs: r.Kfs, Se: r.Se, sa, sm, goodman: F.goodman(sa, sm, r.Se, c.Sut),
    gerber: F.gerber(sa, sm, r.Se, c.Sut), asme: F.asmeElliptic(sa, sm, r.Se, Sy), soderberg: F.soderberg(sa, sm, r.Se, Sy),
    langer: F.langer(sa, sm, Sy) });
}
process.stdout.write(JSON.stringify(out));
"""


def main():
    bc, fc = [], []
    while len(bc) < N:
        c = buckling_case()
        try:
            bc.append((c, buckling_py(c)))
        except ValueError:
            pass
    while len(fc) < N:
        c = fatigue_case()
        try:
            r = fatigue_py(c)
        except ValueError:          # size factor outside 2.79-254 mm etc.
            continue
        if r:
            fc.append((c, r))
    bm = []
    while len(bm) < 500:
        c = beam_case()
        try:
            bm.append((c, beam_py(c)))
        except (ValueError, ZeroDivisionError):     # mechanism: the library refuses it too
            pass
    sc = [stl_case() for _ in range(300)]
    ac = []
    for _ in range(N_AIRFOIL):
        c = airfoil_case()
        ac.append((c, airfoil_py(c)))
    js = json.loads(subprocess.run(["node", "-e", JS, str(ROOT)], input=json.dumps(
        {"buckling": [c for c, _ in bc], "fatigue": [c for c, _ in fc], "airfoil": [c for c, _ in ac], "beam": [c for c, _ in bm], "stl": [c for c, _ in sc]}),
        capture_output=True, text=True, check=True).stdout)

    worst, mismatched = {}, 0
    for kind, pairs in (("buckling", bc), ("fatigue", fc), ("airfoil", ac), ("beam", bm), ("stl", sc)):
        for (c, py), j in zip(pairs, js[kind]):
            if j is None:
                mismatched += 1
                continue
            for k, v in py.items():
                if isinstance(v, list):         # nodal vectors: compare against the vector's scale
                    scale = max(max(map(abs, v)), 1e-300)
                    rel = max(abs(a - b) for a, b in zip(v, j[k])) / scale if len(v) == len(j[k]) else math.inf
                    worst[f"{kind}.{k}"] = max(worst.get(f"{kind}.{k}", 0.0), rel)
                    continue
                if isinstance(v, str):
                    mismatched += v != j[k]
                    continue
                # Cl and Cm of a symmetric section at 0 deg are round-off around zero
                rel = abs(v - j[k]) / max(abs(v), 1e-6 if kind == "airfoil" else 1e-300)
                worst[f"{kind}.{k}"] = max(worst.get(f"{kind}.{k}", 0.0), rel)
    print(f"{N} buckling cases, {N} fatigue cases, {N_AIRFOIL} airfoil analyses, {len(bm)} beams and {len(sc)} STL files")
    for k, v in sorted(worst.items()):
        print(f"  {k:20s} max relative difference {v:.1e}")
    print(f"  branch or failure mismatches: {mismatched}")
    # The airfoil and beam solves go through dense linear systems (numpy's LAPACK against a plain
    # Gaussian elimination), so they agree to the conditioning of the matrix, not to the last bit.
    tol = {k: (1e-6 if k.startswith(("airfoil", "beam")) else 1e-9) for k in worst}
    ok = mismatched == 0 and all(worst[k] < tol[k] for k in worst)
    print("OK" if ok else "MISMATCH")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
