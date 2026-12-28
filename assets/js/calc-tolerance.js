/* Tolerance stack-up calculator: a line-by-line port of tolstack/core.py in
   github.com/tunassahin/tolerance-stack. tools/check_more_calculators.py compares the two
   on the same random stacks and the same Monte Carlo seed. */
(function (root) {
  "use strict";
  const DISTS = ["normal", "uniform", "triangular"];

  function dim(name, nominal, upper, lower, sens = 1, dist = "normal", cp = 1, shift = 0) {
    for (const [k, v] of Object.entries({ nominal, upper, lower, sens, cp, shift }))
      if (!Number.isFinite(v)) throw new Error(`${name}: ${k} must be a finite number`);
    if (upper < lower) throw new Error(`${name}: upper deviation is below the lower one`);
    if (!DISTS.includes(dist)) throw new Error(`${name}: unknown distribution ${dist}`);
    if (!(cp > 0)) throw new Error(`${name}: cp must be positive`);
    const half = (upper - lower) / 2, mid = nominal + (upper + lower) / 2;
    const sigma = dist === "uniform" ? half / Math.sqrt(3) : dist === "triangular" ? half / Math.sqrt(6) : half / (3 * cp);
    return { name, nominal, upper, lower, sens, dist, cp, shift, half, mid, mean: mid + shift * half, sigma };
  }

  /* how far a sum of these sizes can be off in floating point: a gap this close to a limit is on it */
  const roundingSlack = (dims) => 1e-13 * dims.reduce((s, d) => s + Math.abs(d.sens) * (Math.abs(d.nominal) + Math.abs(d.upper) + Math.abs(d.lower)), 0);

  function checkLimits(lsl, usl) {
    for (const [name, v] of [["lower", lsl], ["upper", usl]])
      if (v != null && !Number.isFinite(v)) throw new Error(`the ${name} limit must be a finite number (leave it out if there is none)`);
    if (lsl != null && usl != null && lsl > usl) throw new Error("the lower limit is above the upper one");
  }

  function analyse(dims) {
    if (!dims.length) throw new Error("the stack is empty");
    let nominal = 0, mid = 0, wc = 0, mean = 0;
    for (const d of dims) {
      nominal += d.sens * d.nominal; mid += d.sens * d.mid; wc += Math.abs(d.sens) * d.half;
      mean += d.sens * d.mean;
    }
    const rssHalf = Math.hypot(...dims.map((d) => d.sens * d.half)), sigma = Math.hypot(...dims.map((d) => d.sens * d.sigma));
    const contributions = dims.map((d) => ({ name: d.name,
      worstCase: wc > 0 ? 100 * Math.abs(d.sens) * d.half / wc : 0,
      variance: sigma > 0 ? 100 * (d.sens * d.sigma / sigma) ** 2 : 0 }));
    return { nominal, mid, wcMin: mid - wc, wcMax: mid + wc, rssHalf, mean, sigma, contributions, slack: roundingSlack(dims) };
  }

  /* erfc: power series for erf below 0.5, Lentz continued fraction above */
  function erfc(x) {
    const ax = Math.abs(x);
    let r;
    if (ax < 0.5) {
      // erf series
      let sum = ax, term = ax, x2 = ax * ax;
      for (let n = 1; n < 60; n++) { term *= -x2 / n; const add = term / (2 * n + 1); sum += add; if (Math.abs(add) < 1e-17 * Math.abs(sum)) break; }
      r = 1 - 2 / Math.sqrt(Math.PI) * sum;
    } else {
      // continued fraction (Lentz) for erfc, converges fast for ax >= 0.5
      const tiny = 1e-300; let f = ax, C = ax, D = 0;
      for (let n = 1; n < 500; n++) {
        const an = n / 2, bn = ax;
        D = bn + an * D; D = Math.abs(D) < tiny ? tiny : D; D = 1 / D;
        C = bn + an / C; C = Math.abs(C) < tiny ? tiny : C;
        const delta = C * D; f *= delta; if (Math.abs(delta - 1) < 1e-16) break;
      }
      r = Math.exp(-ax * ax) / (f * Math.sqrt(Math.PI));
    }
    return x >= 0 ? r : 2 - r;
  }
  const normCdf = (z) => 0.5 * erfc(-z / Math.SQRT2);

  function normalYield(res, lsl, usl) {
    checkLimits(lsl, usl);
    if (res.sigma === 0) return ((lsl == null || res.mean >= lsl - res.slack) && (usl == null || res.mean <= usl + res.slack)) ? 1 : 0;
    let z0 = lsl == null ? -Infinity : (lsl - res.mean) / res.sigma, z1 = usl == null ? Infinity : (usl - res.mean) / res.sigma;
    if (z0 > 0) [z0, z1] = [-z1, -z0];                         // both in the upper tail: 1 - 1 would lose it
    return Math.max(0, (z1 === Infinity ? 1 : normCdf(z1)) - (z0 === -Infinity ? 0 : normCdf(z0)));
  }

  function cpk(res, lsl, usl) {
    checkLimits(lsl, usl);
    const s = [];
    if (lsl != null) s.push(res.mean - lsl);
    if (usl != null) s.push(usl - res.mean);
    if (!s.length) throw new Error("give at least one specification limit");
    const room = Math.min(...s);
    if (res.sigma > 0) return room / (3 * res.sigma);
    return Math.abs(room) <= res.slack ? 0 : room > 0 ? Infinity : -Infinity;      // no scatter: inside, outside or exactly on a limit
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    const u32 = () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return (t ^ (t >>> 14)) >>> 0;
    };
    return { u32, uniform: () => (u32() + 0.5) / 4294967296 };
  }

  function draw(d, rng) {
    const t = d.half;
    if (d.dist === "uniform") return d.mean + t * (2 * rng.uniform() - 1);
    if (d.dist === "triangular") return d.mean + t * (rng.uniform() - rng.uniform());
    const u1 = rng.uniform(), u2 = rng.uniform();
    return d.mean + d.sigma * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  function monteCarlo(dims, n = 100000, seed = 1, lsl = null, usl = null, keep = 0) {
    if (n < 2) throw new Error("n must be at least 2");
    if (!dims.length) throw new Error("the stack is empty");
    checkLimits(lsl, usl);
    const slack = roundingSlack(dims);
    const rng = mulberry32(seed);
    let mean = 0, m2 = 0, lo = Infinity, hi = -Infinity, good = 0;
    const kept = [];
    for (let i = 0; i < n; i++) {
      let g = 0;
      const parts = dims.map((d) => draw(d, rng));
      for (let j = 0; j < dims.length; j++) g += dims[j].sens * parts[j];
      const delta = g - mean; mean += delta / (i + 1); m2 += delta * (g - mean); lo = Math.min(lo, g); hi = Math.max(hi, g);
      if ((lsl == null || g >= lsl - slack) && (usl == null || g <= usl + slack)) good++;
      if (i < keep) kept.push(g);
    }
    const v = m2 / (n - 1);
    return { n, mean, sigma: Math.sqrt(v), lo, hi, inside: (lsl != null || usl != null) ? good / n : null, samples: kept };
  }

  const api = { dim, analyse, normalYield, cpk, mulberry32, draw, monteCarlo, erfc };
  if (typeof module !== "undefined") module.exports = api;
  root.Tolerance = api;

  /* ---------------- page ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, numberField, results, plot, legend, svg } = root.Calc;

  const START = [
    ["housing depth A", 57.00, 0.10, 0.00, 1, "normal"],
    ["bearing 1 width", 15.00, 0.00, -0.12, -1, "normal"],
    ["spacer", 25.00, 0.05, -0.05, -1, "normal"],
    ["bearing 2 width", 15.00, 0.00, -0.12, -1, "normal"],
    ["retaining ring", 1.75, 0.00, -0.06, -1, "normal"],
  ];

  root.Calc.mount("tolerance", (box) => {
    const table = el("table", { class: "calc-table tol-table" });
    table.append(el("thead", {}, el("tr", {}, ...["Part", "Nominal", "Upper", "Lower", "Direction", "Distribution", ""].map((h) => el("th", { text: h })))));
    const body = el("tbody");
    table.append(body);
    const rows = [];

    function addRow(r) {
      const cell = (v, w) => el("input", { type: w ? "text" : "number", step: "any", value: v, inputmode: w ? null : "decimal", "aria-label": "" });
      const name = cell(r[0], true), nom = cell(r[1]), up = cell(r[2]), lo = cell(r[3]);
      const dir = el("select", { "aria-label": "direction" }, el("option", { value: "1", text: "opens +", selected: r[4] > 0 }), el("option", { value: "-1", text: "closes −", selected: r[4] < 0 }));
      const dist = el("select", { "aria-label": "distribution" }, ...DISTS.map((d) => el("option", { value: d, text: d, selected: d === r[5] })));
      const del = el("button", { type: "button", class: "tol-del", "aria-label": "remove part", text: "×" });
      name.setAttribute("aria-label", "part name"); nom.setAttribute("aria-label", "nominal"); up.setAttribute("aria-label", "upper deviation"); lo.setAttribute("aria-label", "lower deviation");
      const tr = el("tr", {}, el("td", {}, name), el("td", {}, nom), el("td", {}, up), el("td", {}, lo), el("td", {}, dir), el("td", {}, dist), el("td", {}, del));
      const row = { tr, get: () => {
        if ([nom, up, lo].some((f) => f.value === "")) throw new Error(`${name.value || "part"}: needs a nominal size and two deviations.`);
        return dim(name.value || "part", +nom.value, +up.value, +lo.value, +dir.value, dist.value);
      } };
      del.addEventListener("click", () => { if (rows.length > 1) { rows.splice(rows.indexOf(row), 1); tr.remove(); update(); } });
      tr.addEventListener("input", update);
      body.append(tr); rows.push(row);
    }
    START.forEach(addRow);
    const add = el("button", { type: "button", class: "btn small", text: "Add a part" });
    add.addEventListener("click", () => { addRow(["new part", 10, 0.05, -0.05, -1, "normal"]); update(); });
    const lsl = numberField("Lower limit of the gap", 0.05, "mm"), usl = numberField("Upper limit of the gap", 0.60, "mm");
    const grid = el("div", { class: "calc-grid" }, lsl.wrap, usl.wrap);
    [lsl, usl].forEach((f) => f.input.addEventListener("input", update));
    const out = el("div", { "aria-live": "polite" });
    box.append(el("div", { class: "table-wrap" }, table), add, grid, out);

    function update() {
      out.textContent = "";
      let dims;
      try { dims = rows.map((r) => r.get()); } catch (e) { out.append(el("p", { class: "calc-error", text: e.message })); return; }
      const L = Number.isFinite(lsl.get()) ? lsl.get() : null, U = Number.isFinite(usl.get()) ? usl.get() : null;
      if (L != null && U != null && L > U) { out.append(el("p", { class: "calc-error", text: "The lower limit is above the upper one." })); return; }
      const r = analyse(dims), mc = monteCarlo(dims, 50000, 7, L, U, 50000);
      const rows2 = [
        ["Nominal gap", fmt(r.nominal, 4), "mm"],
        ["Worst case", `${fmt(r.wcMin, 3)} … ${fmt(r.wcMax, 3)}`, "mm", true],
        ["RSS", `${fmt(r.mid - r.rssHalf, 3)} … ${fmt(r.mid + r.rssHalf, 3)}`, "mm", true],
        ["σ of the gap", fmt(r.sigma * 1000, 3), "µm"],
      ];
      if (L != null || U != null) {
        rows2.push(["Out of spec, normal", fmt(1e6 * (1 - normalYield(r, L, U)), 3), "ppm"]);
        rows2.push(["Out of spec, Monte Carlo", mc.inside === 1 ? "0" : fmt(1e6 * (1 - mc.inside), 3), "ppm (of 50 000)"]);
        rows2.push(["Cpk", r.sigma > 0 ? fmt(cpk(r, L, U), 3) : "–", r.sigma > 0 ? "" : "(no scatter)"]);
      }
      out.append(results(rows2));
      if (U != null && r.wcMax > U + r.slack || L != null && r.wcMin < L - r.slack) out.append(el("p", { class: "calc-warn", text: "The worst case leaves the limits: some combinations of in-tolerance parts will not fit." }));

      // histogram of the Monte Carlo gap with the bands
      const span = Math.max(r.wcMax - r.wcMin, 1e-9);
      let x0 = Math.min(r.wcMin, L ?? r.wcMin, mc.lo) - 0.1 * span, x1 = Math.max(r.wcMax, U ?? r.wcMax, mc.hi) + 0.1 * span;
      const nb = 80, w = (x1 - x0) / nb, counts = new Array(nb).fill(0);
      for (const g of mc.samples) { const k = Math.floor((g - x0) / w); if (k >= 0 && k < nb) counts[k]++; }
      const top = Math.max(...counts) * 1.32;
      const pts = [[x0, 0]];
      counts.forEach((c, k) => { pts.push([x0 + k * w, c]); pts.push([x0 + (k + 1) * w, c]); });
      pts.push([x1, 0]);
      const series = [{ pts, cls: "c1" },
        { pts: [[r.wcMin, top * 0.92], [r.wcMax, top * 0.92]], cls: "c2" },
        { pts: [[r.mid - r.rssHalf, top * 0.84], [r.mid + r.rssHalf, top * 0.84]], cls: "c3" }];
      if (L != null) series.push({ pts: [[L, 0], [L, top]], cls: "c4", dash: "5 4" });
      if (U != null) series.push({ pts: [[U, 0], [U, top]], cls: "c4", dash: "5 4" });
      const fig = el("div", { class: "calc-figure" });
      out.append(fig);
      const PW = Math.max(330, Math.min(760, fig.clientWidth || 640));
      fig.append(plot({ width: PW, height: PW < 520 ? Math.round(PW * 0.75) : 330, x0, x1, y0: 0, y1: top,
        xlabel: "Gap (mm)", ylabel: "Assemblies", series, title: "Monte Carlo histogram of the gap" }),
        legend([["c1", "50 000 random assemblies"], ["c2", "Worst case"], ["c3", "RSS"]].concat(L != null || U != null ? [["c4", "Limits", true]] : [])));

      // contributions
      const ct = el("table", { class: "calc-table" }, el("thead", {}, el("tr", {}, el("th", { text: "Part" }), el("th", { text: "Worst-case share" }), el("th", { text: "Variance share" }))));
      const cb = el("tbody");
      for (const c of r.contributions) {
        const bar = (v, cls) => el("span", { class: "tol-bar " + cls, style: `width:${Math.max(1, v).toFixed(1)}%` });
        cb.append(el("tr", {}, el("td", { text: c.name }), el("td", {}, bar(c.worstCase, "wc"), document.createTextNode(` ${fmt(c.worstCase, 3)} %`)),
          el("td", {}, bar(c.variance, "var"), document.createTextNode(` ${fmt(c.variance, 3)} %`))));
      }
      ct.append(cb);
      out.append(ct);
    }
    update();
  });
})(typeof window !== "undefined" ? window : globalThis);
