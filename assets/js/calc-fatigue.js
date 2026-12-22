/* Shaft fatigue calculator: a port of fatigue_life (endurance.py, criteria.py, shaft.py)
   in github.com/tunassahin/fatigue-life, plus the shoulder-sizing loop of
   examples/shaft_shoulder.py. tools/check_calculators.py compares the two. */
(function (root) {
  "use strict";
  const PI = Math.PI;

  const SURFACE = { ground: [1.58, -0.085], machined: [4.51, -0.265], "cold-drawn": [4.51, -0.265],
                    "hot-rolled": [57.7, -0.718], "as-forged": [272.0, -0.995] };
  const LOAD = { bending: 1.0, axial: 0.85, torsion: 0.59 };
  const RELIABILITY = { "0.5": 1.0, "0.9": 0.897, "0.95": 0.868, "0.99": 0.814, "0.999": 0.753,
                        "0.9999": 0.702, "0.99999": 0.659, "0.999999": 0.62 };

  const rotatingBeam = (Sut) => (Sut <= 1400 ? 0.5 * Sut : 700);
  function surfaceFactor(Sut, finish) { const [a, b] = SURFACE[finish]; return a * Sut ** b; }
  function sizeFactor(d, load = "bending") {
    if (load === "axial") return 1;
    if (!(d >= 2.79 && d <= 254)) throw new Error("The size factor fit is valid for 2.79 to 254 mm.");
    return d <= 51 ? 1.24 * d ** -0.107 : 1.51 * d ** -0.157;
  }
  function enduranceLimit(Sut, { finish = "machined", d = null, load = "bending", reliability = "0.5" } = {}) {
    const SeP = rotatingBeam(Sut), ka = surfaceFactor(Sut, finish), kb = d === null ? 1 : sizeFactor(d, load);
    const kc = LOAD[load], ke = RELIABILITY[String(reliability)];
    return { Se_prime: SeP, ka, kb, kc, kd: 1, ke, Se: ka * kb * kc * 1 * ke * SeP };
  }
  function neuberConstant(Sut, load = "bending") {
    const s = Sut / 6.894757;
    if (!(s >= 50 && s <= 250)) throw new Error("The notch-sensitivity fit is valid for Sut from 345 to 1700 MPa.");
    const sa = load === "torsion" ? 0.190 - 2.51e-3 * s + 1.35e-5 * s * s - 2.67e-8 * s ** 3
                                  : 0.246 - 3.08e-3 * s + 1.51e-5 * s * s - 2.67e-8 * s ** 3;
    return sa * Math.sqrt(25.4);
  }
  const notchSensitivity = (Sut, r, load = "bending") => 1 / (1 + neuberConstant(Sut, load) / Math.sqrt(r));
  const kfOf = (Kt, q) => 1 + q * (Kt - 1);

  function groups(Ma, Ta, Mm, Tm, Kf, Kfs) {
    return [Math.sqrt(4 * (Kf * Ma) ** 2 + 3 * (Kfs * Ta) ** 2), Math.sqrt(4 * (Kf * Mm) ** 2 + 3 * (Kfs * Tm) ** 2)];
  }
  function deGoodmanDiameter({ n, Se, Sut, Ma = 0, Ta = 0, Mm = 0, Tm = 0, Kf = 1, Kfs = 1 }) {
    const [A, B] = groups(Ma, Ta, Mm, Tm, Kf, Kfs);
    if (A === 0 && B === 0) throw new Error("Enter at least one moment or torque.");
    return (16 * n / PI * (A / Se + B / Sut)) ** (1 / 3);
  }
  function vonMises({ d, Ma = 0, Ta = 0, Mm = 0, Tm = 0, Kf = 1, Kfs = 1 }) {
    const [A, B] = groups(Ma, Ta, Mm, Tm, Kf, Kfs), k = 16 / (PI * d ** 3);
    return [k * A, k * B];
  }
  const goodman = (sa, sm, Se, Sut) => (sm < 0 ? Se / sa : 1 / (sa / Se + sm / Sut));
  const soderberg = (sa, sm, Se, Sy) => (sm < 0 ? Se / sa : 1 / (sa / Se + sm / Sy));
  function gerber(sa, sm, Se, Sut) {
    if (sm <= 0) return Se / sa;
    if (sa === 0) return Sut / sm;
    const z = 2 * sm * Se / (Sut * sa);       // the form without cancellation at small mean stress
    return 2 * (Se / sa) / (1 + Math.sqrt(1 + z * z));
  }
  const asmeElliptic = (sa, sm, Se, Sy) => (sm < 0 ? Se / sa : 1 / Math.sqrt((sa / Se) ** 2 + (sm / Sy) ** 2));
  const langer = (sa, sm, Sy) => Sy / (sa + Math.abs(sm));

  /* The shoulder loop of examples/shaft_shoulder.py: Kf and kb depend on d, so iterate. */
  function sizeShoulder({ Sut, n, Ma = 0, Ta = 0, Mm = 0, Tm = 0, Kt, Kts, rOverD = 0.1, finish = "machined",
                          reliability = "0.5", dGuess = 30, tol = 1e-6 }) {
    let d = dGuess;
    for (let it = 0; it < 50; it++) {
      const r = rOverD * d;
      const Kf = kfOf(Kt, notchSensitivity(Sut, r, "bending"));
      const Kfs = kfOf(Kts, notchSensitivity(Sut, r, "torsion"));
      const end = enduranceLimit(Sut, { finish, d, load: "bending", reliability });
      const dNew = deGoodmanDiameter({ n, Se: end.Se, Sut, Ma, Ta, Mm, Tm, Kf, Kfs });
      if (Math.abs(dNew - d) < tol) return { d: dNew, Kf, Kfs, Se: end.Se, factors: end, iterations: it + 1 };
      d = dNew;
    }
    throw new Error("The diameter did not converge.");
  }

  const api = { enduranceLimit, sizeFactor, surfaceFactor, notchSensitivity, deGoodmanDiameter, vonMises,
                goodman, soderberg, gerber, asmeElliptic, langer, sizeShoulder };
  if (typeof module !== "undefined") module.exports = api;
  root.Fatigue = api;

  /* ---------------- the widget ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, numberField, selectField, results, plot, legend } = root.Calc;

  const STEELS = {
    "1020": ["AISI 1020, CD", 470, 390],
    "1040": ["AISI 1040, CD", 590, 490],
    "1050": ["AISI 1050, CD", 690, 580],
    "4140": ["AISI 4140, Q&T", 1080, 900],
    "custom": ["Custom steel", null, null],
  };

  root.Calc.mount("fatigue", (box) => {
    const steel = selectField("Steel", Object.entries(STEELS).map(([k, v]) => [k, v[0]]), "1050");
    const Sut = numberField("Ultimate strength Sut", 690, "MPa", { min: 345, max: 1700 });
    const Sy = numberField("Yield strength Sy", 580, "MPa", { min: 1 });
    const finish = selectField("Surface", [["ground", "Ground"], ["machined", "Machined or CD"], ["hot-rolled", "Hot-rolled"], ["as-forged", "As forged"]], "machined");
    const rel = selectField("Reliability", [["0.5", "50 %"], ["0.9", "90 %"], ["0.99", "99 %"], ["0.999", "99.9 %"]], "0.5");
    const Ma = numberField("Alternating moment Ma", 140, "N·m", { min: 0 });
    const Tm = numberField("Steady torque Tm", 120, "N·m", { min: 0 });
    const Mm = numberField("Steady moment Mm", 0, "N·m", { min: 0 });
    const Ta = numberField("Alternating torque Ta", 0, "N·m", { min: 0 });
    const Kt = numberField("Kt, bending", 1.7, "", { min: 1, step: 0.05 });
    const Kts = numberField("Kts, torsion", 1.5, "", { min: 1, step: 0.05 });
    const rd = numberField("Fillet radius r/d", 0.1, "", { min: 0.005, step: 0.01 });
    const n = numberField("Design factor n", 1.5, "", { min: 1, step: 0.1 });

    const out = el("div", { class: "calc-out", "aria-live": "polite" });
    const fig = el("div", { class: "calc-figure" });
    box.append(
      el("div", { class: "calc-grid" },
        el("fieldset", {}, el("legend", { text: "Material" }), steel.wrap, Sut.wrap, Sy.wrap, finish.wrap, rel.wrap),
        el("fieldset", {}, el("legend", { text: "Loads at the shoulder" }), Ma.wrap, Tm.wrap, Mm.wrap, Ta.wrap),
        el("fieldset", {}, el("legend", { text: "Shoulder" }), Kt.wrap, Kts.wrap, rd.wrap, n.wrap)),
      out, fig);
    steel.input.addEventListener("change", () => {
      const s = STEELS[steel.get()];
      if (s[1]) { Sut.input.value = s[1]; Sy.input.value = s[2]; }
      update();
    });
    for (const f of [Sut, Sy]) f.input.addEventListener("input", () => { steel.input.value = "custom"; });
    box.addEventListener("input", update);
    let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(update, 150); });
    box.addEventListener("change", (e) => { if (e.target !== steel.input) update(); });
    update();

    function update() {
      out.textContent = ""; fig.textContent = "";
      const S = Sut.get(), Y = Sy.get();
      const loads = { Ma: Ma.get() * 1e3, Tm: Tm.get() * 1e3, Mm: Mm.get() * 1e3, Ta: Ta.get() * 1e3 };
      let res;
      try {
        if (!(S > 0 && Y > 0 && Y < S)) throw new Error("Enter Sy below Sut.");
        if (!(Kt.get() >= 1 && Kts.get() >= 1 && rd.get() > 0 && n.get() >= 1)) throw new Error("Kt and Kts are at least 1, r/d is positive and n is at least 1.");
        res = sizeShoulder({ Sut: S, n: n.get(), ...loads, Kt: Kt.get(), Kts: Kts.get(), rOverD: rd.get(),
                             finish: finish.get(), reliability: rel.get() });
      } catch (err) { out.append(el("p", { class: "calc-error", text: err.message })); return; }

      const [sa, sm] = vonMises({ d: res.d, ...loads, Kf: res.Kf, Kfs: res.Kfs });
      const dStatic = (16 * n.get() / (PI * Y) * Math.sqrt(4 * (loads.Ma + loads.Mm) ** 2 + 3 * (loads.Ta + loads.Tm) ** 2)) ** (1 / 3);
      const f = res.factors;
      out.append(results([
        ["Minimum diameter (DE-Goodman)", fmt(res.d), "mm", true],
        ["Static yield alone would give", fmt(dStatic), "mm", false],
        ["Fatigue needs", `${fmt((res.d / dStatic - 1) * 100, 2)} %`, "more diameter", false],
        ["Endurance limit Se", fmt(res.Se), "MPa", true],
        ["Kf, Kfs at the fillet", `${fmt(res.Kf)}, ${fmt(res.Kfs)}`, "", false],
        ["σa′, σm′ (von Mises)", `${fmt(sa)}, ${fmt(sm)}`, "MPa", false],
      ]));
      out.append(el("p", { class: "calc-note", text:
        `Se = ka·kb·kc·ke·Se′ = ${fmt(f.ka)} × ${fmt(f.kb)} × ${fmt(f.kc)} × ${fmt(f.ke)} × ${fmt(f.Se_prime)} MPa. ` +
        `Converged in ${res.iterations} iterations, because kb and the notch sensitivity both depend on d.` }));
      const crit = [["Goodman", goodman(sa, sm, res.Se, S)], ["Gerber", gerber(sa, sm, res.Se, S)],
                    ["ASME elliptic", asmeElliptic(sa, sm, res.Se, Y)], ["Soderberg", soderberg(sa, sm, res.Se, Y)],
                    ["First-cycle yield (Langer)", langer(sa, sm, Y)]];
      const tbl = el("table", { class: "calc-table" }, el("thead", {}, el("tr", {}, el("th", { text: "Criterion at this diameter" }), el("th", { text: "Factor of safety" }))));
      const tb = el("tbody");
      for (const [name, v] of crit) tb.append(el("tr", {}, el("td", { text: name }), el("td", { text: fmt(v) })));
      tbl.append(tb); out.append(tbl);

      // Haigh diagram: alternating against mean stress
      const N = 160, xMax = S * 1.05, yMax = Math.max(res.Se, sa) * 1.25;
      const line = (fn) => Array.from({ length: N + 1 }, (_, i) => { const x = xMax * i / N; return [x, fn(x)]; });
      const PW = Math.max(330, Math.min(760, fig.clientWidth || 640));
      fig.append(plot({ width: PW, height: PW < 520 ? Math.round(PW * 0.78) : 360,
        x0: 0, x1: xMax, y0: 0, y1: yMax, xlabel: "Mean stress σm′ (MPa)", ylabel: "Alternating stress σa′ (MPa)",
        title: "Haigh diagram with the operating point",
        series: [
          { pts: line((x) => (x <= S ? res.Se * (1 - x / S) : NaN)), cls: "c1" },
          { pts: line((x) => (x <= S ? res.Se * (1 - (x / S) ** 2) : NaN)), cls: "c2" },
          { pts: line((x) => (x <= Y ? res.Se * Math.sqrt(Math.max(0, 1 - (x / Y) ** 2)) : NaN)), cls: "c3" },
          { pts: line((x) => (x <= Y ? Y - x : NaN)), cls: "c4", dash: "5 4" },
          { pts: [[0, 0], [xMax, sm > 0 ? sa / sm * xMax : yMax * 10]], cls: "c5", dash: "2 4" },
        ],
        marks: [{ x: sm, y: sa, cls: "c5", label: `n = ${fmt(n.get())} at d = ${fmt(res.d)} mm` }],
      }), legend([["c1", "Goodman"], ["c2", "Gerber"], ["c3", "ASME elliptic"], ["c4", "Langer yield", true], ["c5", "Load line", true]]));
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
