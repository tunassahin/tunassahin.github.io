"""Check the in-page calculators against the Python libraries they were ported from.

    python tools/check_calculators.py /path/to/column-buckling /path/to/fatigue-life /path/to/airfoil-panel-method /path/to/beam-fem /path/to/stl-print-cost /path/to/dxf-check

Draws random inputs, runs them through the libraries and through the JavaScript in
assets/js (with Node), and reports the largest relative difference per quantity.
Needs numpy-free Python 3, scipy (for column-buckling), ezdxf (to write the random DXF files) and node.
"""

import json
import math
import pathlib
import random
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path[:0] = sys.argv[1:7]
from buckling import formulas as bf  # noqa: E402
import fatigue_life as fl  # noqa: E402
import airfoil as af  # noqa: E402
import beamfem  # noqa: E402
import stlcost  # noqa: E402
import dxfcheck  # noqa: E402
import ezdxf  # noqa: E402
from ezdxf.math import BSpline  # noqa: E402
import io  # noqa: E402
import base64  # noqa: E402
import tempfile  # noqa: E402
import numpy as np  # noqa: E402
N_AIRFOIL = 120
N_DXF = 500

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
            "Tm": rng.choice([rng.uniform(0, 2e6), rng.uniform(0, 2e6), 10 ** rng.uniform(-6, 3)]), "Mm": rng.choice([0, rng.uniform(0, 1e6)]), "Ta": rng.choice([0, rng.uniform(0, 5e5)]),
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
    """One to three random shells: apart, overlapping, touching, inside out or hollow, and sometimes with a triangle missing, doubled or turned."""
    out = [stl_shell()]
    for _ in range(rng.choice([0, 0, 1, 2])):
        t = stl_shell()
        out.append(t[:, ::-1] if rng.random() < 0.5 else t)
    if rng.random() < 0.4:                           # a hollow, and now and then a loose part in it
        c = out[0].reshape(-1, 3).mean(axis=0)
        out.append((c + 0.5 * (out[0] - c))[:, ::-1])
        if rng.random() < 0.4:
            out.append(c + 0.2 * (out[0] - c))
    if rng.random() < 0.3:                           # a copy that touches at a corner, along an edge or with a face
        size = np.ptp(out[0].reshape(-1, 3), axis=0)
        way = rng.choice([(1, 1, 1), (1, 1, 0), (1, 0, 0), (0, 0, 0)])
        t = out[0] + size * way
        out.append(t[:, ::-1] if way[1] and rng.random() < 0.5 else t)      # face to face and turned would cancel out
    t = np.concatenate(out)
    if rng.random() < 0.15:
        t = np.delete(t, rng.randrange(len(t)), axis=0)
    if rng.random() < 0.1:
        k = rng.randrange(len(t))
        t[k] = t[k, ::-1].copy()
    return t


def stl_shell():
    """A random closed shell: a box, or a UV sphere with random radius and resolution, moved and scaled."""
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
        if rng.random() < 0.2:                       # some exporters pad the end of the file
            with open(f.name, "ab") as g:
                g.write(b"\0" * rng.randint(1, 8))
        data = open(f.name, "rb").read()
        tris = stlcost.read_stl(f.name)
    opts = {"material": rng.choice(list(stlcost.MATERIALS)), "infill": rng.uniform(0, 1), "wall": rng.uniform(0.4, 3),
            "copies": rng.randint(1, 10)}
    q = stlcost.quote(tris, opts["material"], opts["infill"], opts["wall"], copies=opts["copies"])
    return ({"b64": base64.b64encode(data).decode(), **opts},
            {"volume": q.volume_mm3, "area": q.area_mm2, "mass": q.mass_g, "hours": q.hours, "price": q.price})


def dxf_curves(m, w, h, s):
    """Ellipses, elliptical arcs and splines (plain, rational, uneven knots, closed, degenerate)."""
    for _ in range(rng.choice([0, 0, 1, 3])):
        a, t = rng.uniform(1, 15) * s, rng.uniform(0, 7)
        ends = rng.choice([(0, 2 * math.pi), (0, 2 * math.pi), (rng.uniform(0, 6), rng.uniform(0, 6))])
        for _ in range(rng.choice([1, 1, 1, 2])):
            at = (rng.uniform(0, w) * s, rng.uniform(0, h) * s)
            m.add_ellipse(at, (a * math.cos(t), a * math.sin(t)), rng.choice([1, rng.uniform(0.05, 1)]), *ends,
                          dxfattribs={"extrusion": (0, 0, rng.choice([1, 1, -1]))})
    for _ in range(rng.choice([0, 0, 1, 2])):
        p, x, y = rng.randint(1, 5), rng.uniform(0, w), rng.uniform(0, h)
        n = rng.randint(p + 1, p + 7)
        pts = [((x + rng.uniform(-20, 20)) * s, (y + rng.uniform(-20, 20)) * s) for _ in range(n)]
        kind = rng.random()
        if kind < 0.3 and n > 3:
            sp = m.add_spline()
            sp.set_closed([(px, py, 0) for px, py in pts], degree=min(p, 3))
        else:
            inner = sorted(rng.uniform(0, 9) for _ in range(n - p - 1))
            curve = BSpline(pts, order=p + 1, knots=[0.0] * (p + 1) + inner + [9.0] * (p + 1) if kind < 0.7 else None,
                            weights=[rng.uniform(0.3, 3) for _ in range(n)] if rng.random() < 0.4 else None)
            for _ in range(rng.choice([1, 1, 2])):               # sometimes drawn twice
                m.add_spline().apply_construction_tool(curve)


def dxf_blocks(doc, m, w, h, s):
    if rng.random() < 0.5:
        return
    b = doc.blocks.new("Hole", base_point=(rng.uniform(-3, 3) * s, 0))
    r = rng.uniform(1, 5) * s
    b.add_circle((0, 0), r)
    b.add_line((2 * r, 0), (4 * r, 0))
    b.add_arc((3 * r, 0), r, 0, 180)
    b.add_polyline2d([(0, 2 * r), (r, 2 * r), (r, 3 * r)], close=True).vertices[1].dxf.set("bulge", rng.uniform(-1, 1))
    if rng.random() < 0.3:
        b.add_text("not cut")
    outer = doc.blocks.new("GROUP")

    def place(layout, name, x, y):
        k = rng.uniform(0.4, 2)
        a = {"xscale": k * rng.choice([1, -1]), "yscale": rng.choice([k, k, rng.uniform(0.4, 2)]), "rotation": rng.choice([0, 90, rng.uniform(0, 360)])}
        if rng.random() < 0.3:
            a |= {"row_count": rng.randint(1, 3), "column_count": rng.randint(1, 3), "row_spacing": 30 * s, "column_spacing": 40 * s}
        if rng.random() < 0.2:
            a["extrusion"] = (0, 0, -1)
        layout.add_blockref(name, (x * s, y * s), dxfattribs=a)
    place(outer, "HOLE", 0, 0)
    place(outer, "hole", 15, 10)
    for _ in range(rng.randint(1, 3)):
        place(m, rng.choice(["HOLE", "GROUP", "GROUP", "MISSING"]), rng.uniform(0, w), rng.uniform(0, h))


def dxf_dimensions(m, w, h, s):
    """Rows of dimensions, with numbers typed over, left out or scaled, and other texts."""
    for _ in range(rng.randint(1, 8)):
        x, y, a = rng.uniform(0, w) * s, rng.uniform(0, h) * s, rng.uniform(1, 90) * s
        d = rng.choice([1, 1, 1, rng.uniform(0.5, 2)]) * a
        text = rng.choice(["<>", "<>", " ", "", f"{d:.0f}", f"{d:.1f}", f"{d:.2f}".replace(".", ","), f"%%c{d:.2f}", f"R{d:.2f}", f"3x{d / 3:.3f}", f"2 x %%c {d:.1f}",
                           f"\\A1;{d:.1f}", f"{{\\H0.7x;{d:.0f}}}H7", f"d1={d:.4f}", f"{d:.1f} mm", f'{d:.3f}"', "see note", "2 x 45%%d", f"({d:.0f})", f"{d:.2f}%%p0.1"])
        kw = {"text": text, "dimstyle": "Standard", "override": {"dimlfac": rng.choice([1, 1, 1, 2, 0.5, 25.4, 1 / 25.4, 10])}}
        k = rng.randrange(5)
        dim = (m.add_linear_dim(base=(x, y - 5 * s), p1=(x, y), p2=(x + a, y), angle=rng.choice([0, 0, 30]), **kw) if k == 0 else
               m.add_aligned_dim(p1=(x, y), p2=(x + 0.6 * a, y + 0.8 * a), distance=3 * s, **kw) if k == 1 else
               m.add_radius_dim(center=(x, y), radius=a, angle=40, **kw) if k == 2 else
               m.add_diameter_dim(center=(x, y), radius=a / 2, angle=40, **kw) if k == 3 else
               m.add_angular_dim_2l(base=(x, y + a), line1=((x, y), (x + a, y)), line2=((x, y), (x, y + a)), dimstyle="Standard"))
        dim.render()


def dxf_case():
    """A random plate: rounded or plain outline, round/polygon/bulged holes, sometimes a slot with
    a gap, a duplicate or overlapping line, a mirrored arc, an island, other units; ellipses, splines, dimensions and
    blocks (turned, mirrored, stretched, nested, in arrays) in the versions that have them."""
    doc = ezdxf.new(rng.choice(["R12", "R2000", "R2010"]))
    units = rng.choice([4, 4, 4, 1, 5, None])
    if units:
        doc.header["$INSUNITS"] = units
    s = {1: 1 / 25.4, 5: 0.1}.get(units, 1.0)
    m = doc.modelspace()
    w, h = rng.uniform(60, 300), rng.uniform(40, 200)
    r = rng.choice([0, rng.uniform(1, min(w, h) / 4)])
    b = math.tan(math.pi / 8) if r else 0
    pts = [(r, 0, 0), (w - r, 0, b), (w, r, 0), (w, h - r, b), (w - r, h, 0), (r, h, b), (0, h - r, 0), (0, r, b)] if r \
        else [(0, 0, 0), (w, 0, 0), (w, h, 0), (0, h, 0)]
    if doc.dxfversion == "AC1009":
        pl = m.add_polyline2d([(x * s, y * s) for x, y, _ in pts], close=True)
        for v, (_, _, bb) in zip(pl.vertices, pts):
            v.dxf.bulge = bb
    else:
        m.add_lwpolyline([(x * s, y * s, bb) for x, y, bb in pts], format="xyb", close=True)
    for _ in range(rng.randint(0, 25)):
        cx, cy = rng.uniform(0, w), rng.uniform(0, h)
        kind = rng.random()
        rr = rng.uniform(0.3, 12)
        if kind < 0.5:
            m.add_circle((cx * s, cy * s), rr * s)
            if rng.random() < 0.1:                   # exported twice
                m.add_circle((cx * s, cy * s), rr * s)
        elif kind < 0.8:
            n = rng.randint(3, 8)
            poly = [(cx + rr * math.cos(2 * math.pi * k / n), cy + rr * math.sin(2 * math.pi * k / n), rng.choice([0, rng.uniform(-0.5, 0.5)])) for k in range(n)]
            if doc.dxfversion == "AC1009":
                m.add_polyline2d([(x * s, y * s) for x, y, _ in poly], close=True)
            else:
                m.add_lwpolyline([(x * s, y * s, bb) for x, y, bb in poly], format="xyb", close=rng.random() < 0.9)
        else:
            L, g = rng.uniform(5, 40), rng.choice([0, 0, rng.uniform(0.02, 1)])
            m.add_line((cx * s, (cy - rr) * s), ((cx + L) * s, (cy - rr) * s))
            m.add_arc(((cx + L) * s, cy * s), rr * s, -90, 90)
            m.add_line(((cx + L) * s, (cy + rr) * s), ((cx + g) * s, (cy + rr) * s))
            m.add_arc((cx * s, cy * s), rr * s, 90, 270, dxfattribs={"extrusion": (0, 0, -1)} if rng.random() < 0.3 else {})
    if rng.random() < 0.3:
        m.add_line((0, 0), (w * s * rng.uniform(0.2, 1), 0))
    if rng.random() < 0.3:                           # a rectangle that may run over the edge
        x, y, a, b = rng.uniform(-10, w), rng.uniform(-10, h), rng.uniform(5, 60), rng.uniform(5, 60)
        for (x0, y0), (x1, y1) in (((x, y), (x + a, y)), ((x + a, y), (x + a, y + b)), ((x + a, y + b), (x, y + b)), ((x, y + b), (x, y))):
            m.add_line((x0 * s, y0 * s), (x1 * s, y1 * s))
    if rng.random() < 0.2:
        m.add_circle((w * s / 2, h * s / 2), min(w, h) * s / 3)
        m.add_circle((w * s / 2, h * s / 2), min(w, h) * s / 6)
    if rng.random() < 0.4:                           # a hole that touches the right edge, or runs over it by a hair
        rr = rng.uniform(1, h / 5)
        m.add_circle(((w - rr + rng.choice([0, 0.005, 0.02, 0.05])) * s, rng.uniform(2 * rr, h - 2 * rr) * s), rr * s)
    dxf_blocks(doc, m, w, h, s)
    if doc.dxfversion != "AC1009":
        dxf_curves(m, w, h, s)
    if rng.random() < 0.6:
        dxf_dimensions(m, w, h, s)
    f = io.StringIO()
    doc.write(f)
    data = f.getvalue()
    opts = {"thickness": rng.uniform(0.5, 6), "material": rng.choice(list(dxfcheck.FEEDS)), "pierce": rng.uniform(0, 2),
            "rapid": rng.uniform(5000, 40000), "hole_factor": rng.uniform(0.5, 2), "web_factor": rng.uniform(0.5, 2)}
    if opts["thickness"] > 5:
        opts["thickness"] = 4.9
    rep = dxfcheck.check(dxfcheck.read_dxf(data), dxfcheck.Settings(**opts))
    py = {"cut": rep.cut_length, "travel": rep.travel, "total": rep.time["total"], "feed": rep.feed,
          "areas": [p["area"] for p in rep.parts] or [0.0], "bbox": list(rep.bbox),
          "kinds": ",".join(i.kind for i in rep.issues), "order": ",".join(map(str, rep.order)),
          "roles": ",".join(c.role for c in rep.contours), "edges": ",".join(str(len(c.edges)) for c in rep.contours),
          "said": " | ".join([i.message.split(") ", 1)[-1] for i in rep.issues if i.kind.startswith("dimension")] + rep.notes),
          "read": str(sorted(rep.entities.items()) + sorted(rep.skipped.items())),
          # outlines that touch in several places have a web of 0 mm at each: which one is named is round-off
          "where": [v for i in rep.issues if i.x == i.x and not i.message.startswith("Web of 0 mm") for v in (i.x, i.y)] or [0.0]}
    return ({"text": data, **opts}, py)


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
const DX = require(process.argv[1] + "/assets/js/calc-dxf.js");
out.dxf = cases.dxf.map((c) => {
  const r = DX.check(DX.readDxf(c.text), { thickness: c.thickness, material: c.material, pierce: c.pierce, rapid: c.rapid,
                                         holeFactor: c.hole_factor, webFactor: c.web_factor });
  const where = r.issues.filter((i) => i.x === i.x && !i.message.startsWith("Web of 0 mm")).flatMap((i) => [i.x, i.y]);
  return { cut: r.cutLength, travel: r.travel, total: r.time.total, feed: r.feed, areas: r.parts.length ? r.parts.map((p) => p.area) : [0],
           bbox: r.bbox, kinds: r.issues.map((i) => i.kind).join(","), order: r.order.join(","),
           roles: r.contours.map((c) => c.role).join(","), edges: r.contours.map((c) => c.edges.length).join(","),
           said: [...r.issues.filter((i) => i.kind.startsWith("dimension")).map((i) => i.message.split(") ").slice(i.message.includes(") ") ? 1 : 0).join(") ")), ...r.notes].join(" | "),
           read: "[" + [r.entities, r.skipped].flatMap((o) => Object.entries(o).sort((a, b) => (a[0] < b[0] ? -1 : 1))).map(([k, n]) => `('${k}', ${n})`).join(", ") + "]", where: where.length ? where : [0] };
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
    dc = [dxf_case() for _ in range(N_DXF)]
    ac = []
    for _ in range(N_AIRFOIL):
        c = airfoil_case()
        ac.append((c, airfoil_py(c)))
    js = json.loads(subprocess.run(["node", "-e", JS, str(ROOT)], input=json.dumps(
        {"buckling": [c for c, _ in bc], "fatigue": [c for c, _ in fc], "airfoil": [c for c, _ in ac], "beam": [c for c, _ in bm], "stl": [c for c, _ in sc], "dxf": [c for c, _ in dc]}),
        capture_output=True, text=True, check=True).stdout)

    worst, mismatched = {}, 0
    for kind, pairs in (("buckling", bc), ("fatigue", fc), ("airfoil", ac), ("beam", bm), ("stl", sc), ("dxf", dc)):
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
                    if v != j[k]:
                        print(f"  {kind}.{k}: {v[:200]!r} != {j[k][:200]!r}")
                    continue
                # Cl and Cm of a symmetric section at 0 deg are round-off around zero
                rel = abs(v - j[k]) / max(abs(v), 1e-6 if kind == "airfoil" else 1e-300)
                worst[f"{kind}.{k}"] = max(worst.get(f"{kind}.{k}", 0.0), rel)
    print(f"{N} buckling cases, {N} fatigue cases, {N_AIRFOIL} airfoil analyses, {len(bm)} beams, {len(sc)} STL files and {len(dc)} DXF drawings")
    for k, v in sorted(worst.items()):
        print(f"  {k:20s} max relative difference {v:.1e}")
    print(f"  branch or failure mismatches: {mismatched}")
    # The airfoil and beam solves go through dense linear systems (numpy's LAPACK against a plain
    # Gaussian elimination), so they agree to the conditioning of the matrix, not to the last bit.
    # A beam on one pin and a soft spring next to it is nearly a mechanism: there it is only 1e-5.
    tol = {k: (1e-4 if k.startswith("beam") else 1e-6 if k.startswith("airfoil") else 1e-9) for k in worst}
    ok = mismatched == 0 and all(worst[k] < tol[k] for k in worst)
    print("OK" if ok else "MISMATCH")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
