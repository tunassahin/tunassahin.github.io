/* Column buckling calculator: a line-by-line port of buckling/formulas.py in
   github.com/tunassahin/column-buckling. tools/check_calculators.py compares the two. */
(function (root) {
  "use strict";
  const PI = Math.PI;

  const K_THEORY = { "pinned-pinned": 1.0, "fixed-free": 2.0, "fixed-pinned": 0.6992, "fixed-fixed": 0.5 };

  function section(kind, a, b) {
    if (kind === "tube") {
      const din = a - 2 * b;
      if (!(din > 0)) throw new Error("The wall is thicker than the radius.");
      return { area: PI * (a * a - din * din) / 4, inertia: PI * (a ** 4 - din ** 4) / 64, c: a / 2 };
    }
    if (kind === "rectangle") {
      const lo = Math.min(a, b), hi = Math.max(a, b);
      return { area: a * b, inertia: hi * lo ** 3 / 12, c: lo / 2 };
    }
    return { area: PI * a * a / 4, inertia: PI * a ** 4 / 64, c: a / 2 };
  }
  const radius = (s) => Math.sqrt(s.inertia / s.area);
  const transition = (E, Sy) => Math.sqrt(2 * PI * PI * E / Sy);
  const eulerLoad = (E, I, L, K = 1) => PI * PI * E * I / (K * L) ** 2;
  const eulerStress = (E, S) => PI * PI * E / (S * S);
  const johnsonStress = (E, Sy, S) => Sy - (Sy * S / (2 * PI)) ** 2 / E;
  const criticalStress = (E, Sy, S) => (S < transition(E, Sy) ? johnsonStress(E, Sy, S) : eulerStress(E, S));

  function criticalLoad(sec, E, Sy, L, K = 1) {
    const S = K * L / radius(sec);
    return [criticalStress(E, Sy, S) * sec.area, S < transition(E, Sy) ? "johnson" : "euler"];
  }

  function secantMaxStress(P, sec, E, L, e, K = 1) {
    const r = radius(sec);
    const arg = (K * L / (2 * r)) * Math.sqrt(P / (sec.area * E));
    if (arg >= PI / 2) return Infinity;
    return P / sec.area * (1 + e * sec.c / (r * r) / Math.cos(arg));
  }

  /* Brent's method, ported from scipy/optimize/Zeros/brentq.c */
  function brentq(f, xa, xb, xtol = 1e-9, rtol = 1e-12, maxiter = 100) {
    let xpre = xa, xcur = xb, xblk = 0, fblk = 0, spre = 0, scur = 0;
    let fpre = f(xpre), fcur = f(xcur);
    if (fpre * fcur > 0) throw new Error("root not bracketed");
    if (fpre === 0) return xpre;
    if (fcur === 0) return xcur;
    for (let i = 0; i < maxiter; i++) {
      if (fpre !== 0 && fcur !== 0 && (fpre < 0) !== (fcur < 0)) {
        xblk = xpre; fblk = fpre; spre = scur = xcur - xpre;
      }
      if (Math.abs(fblk) < Math.abs(fcur)) {
        xpre = xcur; xcur = xblk; xblk = xpre;
        fpre = fcur; fcur = fblk; fblk = fpre;
      }
      const delta = (xtol + rtol * Math.abs(xcur)) / 2;
      const sbis = (xblk - xcur) / 2;
      if (fcur === 0 || Math.abs(sbis) < delta) return xcur;
      if (Math.abs(spre) > delta && Math.abs(fcur) < Math.abs(fpre)) {
        let stry;
        if (xpre === xblk) stry = -fcur * (xcur - xpre) / (fcur - fpre);
        else {
          const dpre = (fpre - fcur) / (xpre - xcur), dblk = (fblk - fcur) / (xblk - xcur);
          stry = -fcur * (fblk * dblk - fpre * dpre) / (dblk * dpre * (fblk - fpre));
        }
        if (2 * Math.abs(stry) < Math.min(Math.abs(spre), 3 * Math.abs(sbis) - delta)) { spre = scur; scur = stry; }
        else { spre = sbis; scur = sbis; }
      } else { spre = sbis; scur = sbis; }
      xpre = xcur; fpre = fcur;
      xcur += Math.abs(scur) > delta ? scur : (sbis > 0 ? delta : -delta);
      fcur = f(xcur);
    }
    return xcur;
  }

  function secantLoad(sec, E, Sy, L, e, K = 1) {
    if (e <= 0) return Math.min(criticalLoad(sec, E, Sy, L, K)[0], Sy * sec.area);
    const pTop = Math.min(eulerLoad(E, sec.inertia, L, K), Sy * sec.area) * (1 - 1e-12);
    return brentq((P) => secantMaxStress(P, sec, E, L, e, K) - Sy, 1e-9 * pTop, pTop, 1e-9, 1e-12);
  }

  function sizeRoundBar(P, n, E, Sy, L, K = 1) {
    const Pcr = n * P;
    let d = (64 * Pcr * (K * L) ** 2 / (PI ** 3 * E)) ** 0.25;
    if (K * L / (d / 4) >= transition(E, Sy)) return [d, "euler"];
    d = Math.sqrt(4 * Pcr / (PI * Sy) + 4 * Sy * (K * L) ** 2 / (PI * PI * E));
    return [d, "johnson"];
  }

  const api = { K_THEORY, section, radius, transition, eulerLoad, criticalStress, criticalLoad,
                secantMaxStress, secantLoad, sizeRoundBar, brentq };
  if (typeof module !== "undefined") module.exports = api;
  root.Buckling = api;

  /* ---------------- the widget ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, numberField, selectField, results, plot, legend } = root.Calc;

  const MATERIALS = {
    "1018": ["AISI 1018 steel, CD", 207, 370],
    "1045": ["AISI 1045 steel, CD", 207, 530],
    "s235": ["S235 structural steel", 210, 235],
    "6061": ["6061-T6 aluminium", 69, 276],
    "custom": ["Custom", null, null],
  };

  root.Calc.mount("buckling", (box) => {
    const mat = selectField("Material", Object.entries(MATERIALS).map(([k, v]) => [k, v[0]]), "1018");
    const E = numberField("Young's modulus E", 207, "GPa", { min: 1 });
    const Sy = numberField("Yield strength Sy", 370, "MPa", { min: 1 });
    const shape = selectField("Section", [["round", "Solid round bar"], ["tube", "Round tube"], ["rectangle", "Solid rectangle"]], "round");
    const a = numberField("Diameter d", 33, "mm", { min: 0 });
    const b = numberField("Wall t", 2, "mm", { min: 0 });
    const L = numberField("Length L", 1500, "mm", { min: 0 });
    const ends = selectField("Ends", [["pinned-pinned", "Pin–pin (K = 1)"], ["fixed-free", "Fixed–free (K = 2)"],
                                      ["fixed-pinned", "Fixed–pin (K = 0.7)"], ["fixed-fixed", "Fixed–fixed (K = 0.5)"]], "pinned-pinned");
    const P = numberField("Working load P", 20, "kN", { min: 0 });
    const ecc = numberField("Load offset e", 2, "mm", { min: 0 });
    const n = numberField("Design factor n", 2.5, "", { min: 1 });

    const out = el("div", { class: "calc-out", "aria-live": "polite" });
    const fig = el("div", { class: "calc-figure" });
    box.append(
      el("div", { class: "calc-grid" },
        el("fieldset", {}, el("legend", { text: "Material" }), mat.wrap, E.wrap, Sy.wrap),
        el("fieldset", {}, el("legend", { text: "Column" }), shape.wrap, a.wrap, b.wrap, L.wrap, ends.wrap),
        el("fieldset", {}, el("legend", { text: "Load" }), P.wrap, ecc.wrap, n.wrap)),
      out, fig);

    function relabel() {
      const k = shape.get();
      a.wrap.querySelector(".calc-label").textContent = k === "rectangle" ? "Width b" : k === "tube" ? "Outer diameter D" : "Diameter d";
      b.wrap.querySelector(".calc-label").textContent = k === "rectangle" ? "Depth h" : "Wall t";
      b.wrap.hidden = k === "round";
    }
    mat.input.addEventListener("change", () => {
      const m = MATERIALS[mat.get()];
      if (m[1]) { E.input.value = m[1]; Sy.input.value = m[2]; }
      update();
    });
    for (const f of [E, Sy]) f.input.addEventListener("input", () => { mat.input.value = "custom"; });
    shape.input.addEventListener("change", () => {
      const k = shape.get();
      if (k === "rectangle") { a.input.value = 40; b.input.value = 25; }
      else if (k === "tube") { a.input.value = 42; b.input.value = 3; }
      else { a.input.value = 33; }
      relabel(); update();
    });
    box.addEventListener("input", update);
    let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(update, 150); });
    relabel();
    update();

    function update() {
      out.textContent = ""; fig.textContent = "";
      const Ev = E.get() * 1e9, Syv = Sy.get() * 1e6, Lv = L.get() / 1e3, Pv = P.get() * 1e3, ev = ecc.get() / 1e3, nv = n.get();
      const K = K_THEORY[ends.get()];
      let sec;
      try {
        if (![Ev, Syv, Lv, a.get()].every((v) => v > 0) || (shape.get() !== "round" && !(b.get() > 0))) throw new Error("Enter positive values for the material, section and length.");
        sec = section(shape.get(), a.get() / 1e3, b.get() / 1e3);
      } catch (err) { out.append(el("p", { class: "calc-error", text: err.message })); return; }

      const r = radius(sec), S = K * Lv / r, S1 = transition(Ev, Syv);
      const [Pcr, branch] = criticalLoad(sec, Ev, Syv, Lv, K);
      const rows = [
        ["Slenderness KL/r", fmt(S), "", false],
        ["Transition S₁", fmt(S1), "", false],
        ["Governing", branch === "euler" ? "Euler (elastic buckling)" : "Johnson (yield first)", "", false],
        ["Critical load", fmt(Pcr / 1e3), "kN", true],
      ];
      if (Pv > 0) rows.push(["Factor of safety", fmt(Pcr / Pv), Pcr / Pv < nv ? `below n = ${fmt(nv)}` : "", true]);
      let Psec = NaN;
      if (ev > 0) {
        Psec = secantLoad(sec, Ev, Syv, Lv, ev, K);
        rows.push([`First yield with e = ${fmt(ecc.get())} mm`, fmt(Psec / 1e3), "kN", false]);
        if (Pv > 0) rows.push(["Factor of safety with offset", fmt(Psec / Pv), "", false]);
      }
      if (Pv > 0 && nv >= 1) {
        const [d, br] = sizeRoundBar(Pv, nv, Ev, Syv, Lv, K);
        rows.push([`Smallest round bar for n = ${fmt(nv)}`, fmt(d * 1e3), `mm (${br})`, false]);
      }
      out.append(results(rows));
      if (Pv > 0 && Pcr / Pv < nv) out.append(el("p", { class: "calc-warn", text: `This column carries the load with a factor of ${fmt(Pcr / Pv)}, less than the design factor ${fmt(nv)}.` }));

      // column curve in MPa against slenderness
      const sMax = Math.max(250, S * 1.15), yMax = Syv / 1e6 * 1.12;
      const euler = [], johnson = [], secant = [];
      const ratio = ev * sec.c / (r * r);
      for (let i = 1; i <= 240; i++) {
        const s = sMax * i / 240;
        euler.push([s, Math.min(eulerStress(Ev, s), 10 * Syv) / 1e6]);
        if (s <= S1) johnson.push([s, johnsonStress(Ev, Syv, s) / 1e6]);
        if (ev > 0) {
          // yield load per unit area of an equivalent column with the same e c / r^2
          const fake = { area: 1, inertia: 1, c: ratio };          // r = 1, so S = KL and e = 1
          secant.push([s, secantLoad(fake, Ev, Syv, s, 1, 1) / 1e6]);
        }
      }
      const PW = Math.max(330, Math.min(760, fig.clientWidth || 640));
      fig.append(plot({ width: PW, height: PW < 520 ? Math.round(PW * 0.78) : 360,
        x0: 0, x1: sMax, y0: 0, y1: yMax, xlabel: "Slenderness KL/r", ylabel: "Critical stress (MPa)",
        title: "Column curve with this column marked",
        series: [{ pts: euler, cls: "c2", dash: "5 4" }, { pts: johnson, cls: "c1" },
                 { pts: euler.filter((p) => p[0] >= S1), cls: "c1" }].concat(ev > 0 ? [{ pts: secant, cls: "c3" }] : []),
        marks: [{ x: S, y: Pcr / sec.area / 1e6, cls: "c1", label: `critical ${fmt(Pcr / sec.area / 1e6)} MPa` },
                Pv > 0 ? { x: S, y: Pv / sec.area / 1e6, cls: "c4", label: `working ${fmt(Pv / sec.area / 1e6)} MPa`, r: 4, below: true } : {}],
      }), legend([["c1", "Column curve (Johnson, then Euler)"], ["c2", "Euler beyond its range", true]]
        .concat(ev > 0 ? [["c3", `Secant, e c / r² = ${fmt(ratio)}`]] : []).concat(Pv > 0 ? [["c4", "Working stress P/A"]] : [])));
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
