/* Beam calculator: a port of beamfem.py in github.com/tunassahin/beam-fem
   (two-node Hermite elements, consistent UDL loads, partitioned solve).
   tools/check_calculators.py compares the two. Units: N, mm, MPa. */
(function (root) {
  "use strict";

  function elementStiffness(e, i, le) {
    const k = e * i / le ** 3;
    return [[12, 6 * le, -12, 6 * le], [6 * le, 4 * le * le, -6 * le, 2 * le * le],
            [-12, -6 * le, 12, -6 * le], [6 * le, 2 * le * le, -6 * le, 4 * le * le]].map((r) => r.map((v) => k * v));
  }
  const udlNodalLoads = (q, le) => [q * le / 2, q * le * le / 12, q * le / 2, -q * le * le / 12];

  class Beam {
    constructor(length, e, i, nElements = 20) {
      if (nElements < 1) throw new Error("need at least one element");
      Object.assign(this, { length, e, i, n: nElements, le: length / nElements, ndof: 2 * (nElements + 1) });
      this.f = new Float64Array(this.ndof);
      this.feUdl = Array.from({ length: nElements }, () => [0, 0, 0, 0]);
      this.fixed = new Map();
      this.springs = [];
    }
    node(x) {
      const k = x / this.le, j = Math.round(k);
      if (Math.abs(k - j) > 1e-9 || j < 0 || j > this.n) throw new Error(`x = ${x} is not on a node`);
      return j;
    }
    pin(x) { this.fixed.set(2 * this.node(x), 0); return this; }
    roller(x) { return this.pin(x); }
    fix(x) { const j = this.node(x); this.fixed.set(2 * j, 0); this.fixed.set(2 * j + 1, 0); return this; }
    spring(x, k) { this.springs.push([2 * this.node(x), k]); return this; }
    pointLoad(x, p) { this.f[2 * this.node(x)] += p; return this; }
    moment(x, m) { this.f[2 * this.node(x) + 1] += m; return this; }
    udl(q, x0 = 0, x1 = null) {
      x1 = x1 === null ? this.length : x1;
      for (let j = this.node(x0); j < this.node(x1); j++) {
        const fe = udlNodalLoads(q, this.le);
        for (let a = 0; a < 4; a++) { this.feUdl[j][a] += fe[a]; this.f[2 * j + a] += fe[a]; }
      }
      return this;
    }
    stiffness() {
      const K = Array.from({ length: this.ndof }, () => new Float64Array(this.ndof));
      const ke = elementStiffness(this.e, this.i, this.le);
      for (let j = 0; j < this.n; j++) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) K[2 * j + a][2 * j + b] += ke[a][b];
      for (const [d, ks] of this.springs) K[d][d] += ks;
      return K;
    }
    solve() {
      const K = this.stiffness(), fixed = [...this.fixed.keys()].sort((a, b) => a - b);
      const free = []; for (let d = 0; d < this.ndof; d++) if (!this.fixed.has(d)) free.push(d);
      const u = new Float64Array(this.ndof);
      for (const [d, v] of this.fixed) u[d] = v;
      const nf = free.length;
      const A = free.map((r) => Float64Array.from(free, (c) => K[r][c]));
      const b = Float64Array.from(free, (r) => this.f[r] - fixed.reduce((s, c) => s + K[r][c] * u[c], 0));
      // Gaussian elimination; a vanishing pivot means the supports leave a mechanism
      const scale = Math.max(...A.map((r, i) => Math.abs(r[i])));
      for (let k = 0; k < nf; k++) {
        let p = k;
        for (let i = k + 1; i < nf; i++) if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i;
        if (Math.abs(A[p][k]) < 1e-10 * scale) throw new Error("The supports leave a mechanism: add a support.");
        if (p !== k) { [A[k], A[p]] = [A[p], A[k]]; [b[k], b[p]] = [b[p], b[k]]; }
        for (let i = k + 1; i < nf; i++) {
          const f = A[i][k] / A[k][k];
          if (f === 0) continue;
          for (let j = k; j < nf; j++) A[i][j] -= f * A[k][j];
          b[i] -= f * b[k];
        }
      }
      for (let i = nf - 1; i >= 0; i--) {
        let s = b[i];
        for (let j = i + 1; j < nf; j++) s -= A[i][j] * u[free[j]];
        u[free[i]] = s / A[i][i];
      }
      const r = new Float64Array(this.ndof);
      for (let i = 0; i < this.ndof; i++) { let s = -this.f[i]; for (let j = 0; j < this.ndof; j++) s += K[i][j] * u[j]; r[i] = s; }
      const x = Array.from({ length: this.n + 1 }, (_, j) => this.length * j / this.n);
      const reactions = new Map();
      for (const d of fixed) {
        const j = d >> 1, [fz, mz] = reactions.get(x[j]) || [0, 0];
        reactions.set(x[j], d % 2 === 0 ? [fz + r[d], mz] : [fz, mz + r[d]]);
      }
      return new Result(x, Array.from({ length: this.n + 1 }, (_, j) => u[2 * j]),
                        Array.from({ length: this.n + 1 }, (_, j) => u[2 * j + 1]), reactions, this);
    }
  }

  class Result {
    constructor(x, w, theta, reactions, beam) { Object.assign(this, { x, w, theta, reactions, beam }); }
    elementEndForces() {
      const b = this.beam, ke = elementStiffness(b.e, b.i, b.le);
      return Array.from({ length: b.n }, (_, j) => {
        const d = [this.w[j], this.theta[j], this.w[j + 1], this.theta[j + 1]];
        return ke.map((row, a) => row.reduce((s, v, c) => s + v * d[c], 0) - b.feUdl[j][a]);
      });
    }
    bendingMomentNodes() {
      const f = this.elementEndForces(), m = f.map((e) => -e[1]);
      m.push(f[f.length - 1][3]);
      return m;
    }
    get maxDeflection() { let k = 0; this.w.forEach((v, j) => { if (Math.abs(v) > Math.abs(this.w[k])) k = j; }); return this.w[k]; }
  }

  const api = { Beam, elementStiffness };
  if (typeof module !== "undefined") module.exports = api;
  root.BeamFEM = api;

  /* ---------------- the widget ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, numberField, selectField, results, plot, legend } = root.Calc;
  const N_EL = 120;

  root.Calc.mount("beam", (box) => {
    const L = numberField("Span L", 3, "m", { min: 0.1, step: 0.1 });
    const E = numberField("Young's modulus E", 210, "GPa", { min: 1 });
    const I = numberField("Second moment I", 2000, "cm⁴", { min: 0.01 });
    const left = selectField("Left end", [["fixed", "Fixed"], ["pin", "Pinned"], ["free", "Free"]], "fixed");
    const right = selectField("Right end", [["fixed", "Fixed"], ["pin", "Roller"], ["free", "Free"]], "pin");
    const mid = selectField("Extra support", [["none", "None"], ["pin", "Roller at a"]], "none");
    const q = numberField("Distributed load q (down)", 10, "kN/m");
    const P = numberField("Point load P (down)", 0, "kN");
    const a = numberField("Position a of P / support", 1.5, "m", { min: 0, step: 0.1 });
    const out = el("div", { class: "calc-out", "aria-live": "polite" });
    const fig = el("div", { class: "calc-figure" });
    box.append(el("div", { class: "calc-grid" },
      el("fieldset", {}, el("legend", { text: "Beam" }), L.wrap, E.wrap, I.wrap),
      el("fieldset", {}, el("legend", { text: "Supports" }), left.wrap, right.wrap, mid.wrap),
      el("fieldset", {}, el("legend", { text: "Loads" }), q.wrap, P.wrap, a.wrap)), out, fig);
    box.addEventListener("input", update);
    box.addEventListener("change", update);
    let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(update, 150); });
    update();

    function update() {
      out.textContent = ""; fig.textContent = "";
      const Lmm = L.get() * 1e3, Emp = E.get() * 1e3, Imm = I.get() * 1e4, qv = -q.get(), Pv = -P.get() * 1e3;
      let res, b, xa;
      try {
        if (!(Lmm > 0 && Emp > 0 && Imm > 0)) throw new Error("Enter a positive span, E and I.");
        if (![q.get(), P.get(), a.get()].every(Number.isFinite)) throw new Error("Enter numbers for the loads.");
        b = new Beam(Lmm, Emp, Imm, N_EL);
        xa = Math.round(Math.min(Math.max(a.get() * 1e3, 0), Lmm) / b.le) * b.le;   // snap to the nearest node
        const sup = (kind, x) => (kind === "fixed" ? b.fix(x) : kind === "pin" ? b.pin(x) : b);
        sup(left.get(), 0); sup(right.get(), Lmm);
        if (mid.get() === "pin") b.pin(xa);
        if (qv) b.udl(qv);
        if (Pv) b.pointLoad(xa, Pv);
        res = b.solve();
      } catch (err) { out.append(el("p", { class: "calc-error", text: err.message })); return; }

      const M = res.bendingMomentNodes();
      let km = 0; M.forEach((v, j) => { if (Math.abs(v) > Math.abs(M[km])) km = j; });
      let kw = 0; res.w.forEach((v, j) => { if (Math.abs(v) > Math.abs(res.w[kw])) kw = j; });
      const rows = [
        ["Largest deflection", fmt(Math.abs(res.w[kw])), `mm at x = ${fmt(res.x[kw] / 1e3)} m`, true],
        ["Largest bending moment", fmt(Math.abs(M[km]) / 1e6), `kN·m at x = ${fmt(res.x[km] / 1e3)} m`, true],
      ];
      for (const [x, [F, Mr]] of [...res.reactions.entries()].sort((p, r) => p[0] - r[0])) {
        rows.push([`Reaction at x = ${fmt(x / 1e3)} m`, fmt(F / 1e3), Mr ? `kN, ${fmt(Mr / 1e6)} kN·m` : "kN", false]);
      }
      out.append(results(rows));
      const exact = closedForm();
      if (exact) out.append(el("p", { class: "calc-note", text: `Closed form for this case (${exact[0]}): ${fmt(exact[1])} mm. The FEM gives ${fmt(Math.abs(res.w[kw]))} mm.` }));
      if (P.get() && Math.abs(xa - a.get() * 1e3) > 1e-6) out.append(el("p", { class: "calc-note", text: `a is rounded to the nearest node: ${fmt(xa / 1e3)} m.` }));

      const w = Math.max(330, Math.min(760, fig.clientWidth || 640)), h = w < 520 ? Math.round(w * 0.62) : 260;
      const xs = res.x.map((v) => v / 1e3), wd = res.w, wMax = Math.max(...wd.map(Math.abs)) || 1, Mm = M.map((v) => v / 1e6), mMax = Math.max(...Mm.map(Math.abs)) || 1;
      const supports = [[0, left.get()], [Lmm, right.get()]].concat(mid.get() === "pin" ? [[xa, "pin"]] : []).filter((s) => s[1] !== "free");
      fig.append(
        plot({ width: w, height: h, x0: 0, x1: L.get(), y0: -wMax * 1.25, y1: wMax * 1.25, xlabel: "x (m)", ylabel: "Deflection (mm)",
               title: "Deflected shape", series: [{ pts: xs.map((x) => [x, 0]), cls: "c2" }, { pts: xs.map((x, j) => [x, wd[j]]), cls: "c3" }],
               marks: supports.map(([x]) => ({ x: x / 1e3, y: 0, cls: "c5", r: 5 })) }),
        plot({ width: w, height: h, x0: 0, x1: L.get(), y0: -mMax * 1.25, y1: mMax * 1.25, xlabel: "x (m)", ylabel: "Moment (kN·m)",
               title: "Bending moment, sagging positive", series: [{ pts: xs.map((x) => [x, 0]), cls: "c2" }, { pts: xs.map((x, j) => [x, Mm[j]]), cls: "c1" }],
               marks: [{ x: xs[km], y: Mm[km], cls: "c1", r: 4, label: `${fmt(Mm[km])} kN·m`, below: Mm[km] < 0 }] }),
        legend([["c3", "Deflection"], ["c1", "Bending moment (sagging +)"], ["c5", "Supports"]]));

      function closedForm() {
        const EI = Emp * Imm, Lq = Lmm, qq = q.get(), PP = P.get() * 1e3, l = left.get(), r = right.get();
        if (mid.get() !== "none") return null;
        if (!PP && qq) {
          if (l === "pin" && r === "pin") return ["simply supported, 5qL⁴/384EI", 5 * qq * Lq ** 4 / (384 * EI)];
          if (l === "fixed" && r === "fixed") return ["fixed both ends, qL⁴/384EI", qq * Lq ** 4 / (384 * EI)];
          if (l === "fixed" && r === "free") return ["cantilever, qL⁴/8EI", qq * Lq ** 4 / (8 * EI)];
          if (l === "fixed" && r === "pin") return ["propped cantilever, qL⁴/185EI", 0.0054160 * qq * Lq ** 4 / EI];
        }
        if (PP && !qq && l === "fixed" && r === "free" && Math.abs(xa - Lmm) < 1e-6) return ["cantilever, tip load PL³/3EI", PP * Lq ** 3 / (3 * EI)];
        if (PP && !qq && l === "pin" && r === "pin" && Math.abs(xa - Lmm / 2) < 1e-6) return ["simply supported, central load PL³/48EI", PP * Lq ** 3 / (48 * EI)];
        return null;
      }
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
