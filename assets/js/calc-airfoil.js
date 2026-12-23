/* Airfoil calculator: a port of airfoil.py in github.com/tunassahin/airfoil-panel-method
   (linear-strength vortex panels + Thwaites / Michel / Head / Squire-Young).
   tools/check_calculators.py compares the two. Chord 1, free-stream speed 1. */
(function (root) {
  "use strict";
  const PI = Math.PI;

  function naca4(code, nPanels = 160) {
    if (!/^\d{4}$/.test(code)) throw new Error("Enter a 4-digit NACA code, such as 2412.");
    const m = +code[0] / 100, p = +code[1] / 10, t = +code.slice(2) / 100;
    if (t <= 0) throw new Error("The last two digits are the thickness and must be above 00.");
    if (m > 0 && p === 0) throw new Error("A cambered section needs a camber position (second digit) above 0.");
    const half = nPanels / 2, xu = [], yu = [], xl = [], yl = [];
    for (let i = 0; i <= half; i++) {
      const x = 0.5 * (1 - Math.cos(PI * i / half));
      const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.1260 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
      let yc = 0, dyc = 0;
      if (m > 0) {
        if (x < p) { yc = m / (p * p) * (2 * p * x - x * x); dyc = 2 * m / (p * p) * (p - x); }
        else { yc = m / (1 - p) ** 2 * (1 - 2 * p + 2 * p * x - x * x); dyc = 2 * m / (1 - p) ** 2 * (p - x); }
      }
      const th = Math.atan(dyc);
      xu.push(x - yt * Math.sin(th)); yu.push(yc + yt * Math.cos(th));
      xl.push(x + yt * Math.sin(th)); yl.push(yc - yt * Math.cos(th));
    }
    const X = [], Y = [];
    for (let i = half; i >= 0; i--) { X.push(xl[i]); Y.push(yl[i]); }
    for (let i = 1; i <= half; i++) { X.push(xu[i]); Y.push(yu[i]); }
    return { X, Y };
  }

  /* Gaussian elimination with partial pivoting (A is an array of rows; modified in place). */
  function solve(A, b) {
    const n = b.length;
    for (let k = 0; k < n; k++) {
      let piv = k;
      for (let i = k + 1; i < n; i++) if (Math.abs(A[i][k]) > Math.abs(A[piv][k])) piv = i;
      if (piv !== k) { [A[k], A[piv]] = [A[piv], A[k]]; [b[k], b[piv]] = [b[piv], b[k]]; }
      const Ak = A[k];
      for (let i = k + 1; i < n; i++) {
        const Ai = A[i], f = Ai[k] / Ak[k];
        if (f === 0) continue;
        for (let j = k; j < n; j++) Ai[j] -= f * Ak[j];
        b[i] -= f * b[k];
      }
    }
    const x = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let s = b[i];
      for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j];
      x[i] = s / A[i][i];
    }
    return x;
  }

  function solveInviscid({ X, Y }, alphaDeg) {
    const a = alphaDeg * PI / 180, n = X.length - 1;
    const xc = [], yc = [], S = [], th = [];
    for (let j = 0; j < n; j++) {
      xc.push(0.5 * (X[j] + X[j + 1])); yc.push(0.5 * (Y[j] + Y[j + 1]));
      const dx = X[j + 1] - X[j], dy = Y[j + 1] - Y[j];
      S.push(Math.hypot(dx, dy)); th.push(Math.atan2(dy, dx));
    }
    const AN = Array.from({ length: n + 1 }, () => new Float64Array(n + 1));
    const AT = Array.from({ length: n }, () => new Float64Array(n + 1));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        let CN1, CN2, CT1, CT2;
        if (i === j) { CN1 = -1; CN2 = 1; CT1 = 0.5 * PI; CT2 = 0.5 * PI; }
        else {
          const xi = xc[i] - X[j], eta = yc[i] - Y[j], thi = th[i], thj = th[j], Sj = S[j];
          const A = -xi * Math.cos(thj) - eta * Math.sin(thj), B = xi * xi + eta * eta;
          const C = Math.sin(thi - thj), D = Math.cos(thi - thj), E = xi * Math.sin(thj) - eta * Math.cos(thj);
          const F = Math.log1p((Sj * Sj + 2 * A * Sj) / B), G = Math.atan2(E * Sj, B + A * Sj);
          const P = xi * Math.sin(thi - 2 * thj) + eta * Math.cos(thi - 2 * thj);
          const Q = xi * Math.cos(thi - 2 * thj) - eta * Math.sin(thi - 2 * thj);
          CN2 = D + 0.5 * Q * F / Sj - (A * C + D * E) * G / Sj;
          CN1 = 0.5 * D * F + C * G - CN2;
          CT2 = C + 0.5 * P * F / Sj + (A * D - C * E) * G / Sj;
          CT1 = 0.5 * C * F - D * G - CT2;
        }
        AN[i][j] += CN1; AN[i][j + 1] += CN2;
        AT[i][j] += CT1; AT[i][j + 1] += CT2;
      }
    }
    const rhs = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) rhs[i] = Math.sin(th[i] - a);
    AN[n].fill(0); AN[n][0] = 1; AN[n][n] = 1;              // Kutta condition
    const g = solve(AN.map((r) => Float64Array.from(r)), rhs);
    const vt = [], cp = [];
    for (let i = 0; i < n; i++) {
      let s = Math.cos(th[i] - a);
      for (let j = 0; j <= n; j++) s += AT[i][j] * g[j];
      vt.push(s); cp.push(1 - s * s);
    }
    const gamma = Array.from(g, (v) => 2 * PI * v);
    const xmin = Math.min(...X), chord = Math.max(...X) - xmin;
    let circ = 0, fx = 0, fy = 0, cm = 0;
    const xref = xmin + 0.25 * chord;
    for (let j = 0; j < n; j++) {
      circ += 0.5 * (gamma[j] + gamma[j + 1]) * S[j];
      const nx = -Math.sin(th[j]), ny = Math.cos(th[j]);
      fx += -cp[j] * nx * S[j]; fy += -cp[j] * ny * S[j];
      cm += -cp[j] * S[j] * (-(xc[j] - xref) * ny + yc[j] * nx);
    }
    fx /= chord; fy /= chord;
    return { xc, yc, length: S, theta: th, gamma, vt, cp, alphaDeg, chord,
             cl: 2 * circ / chord, clPressure: fy * Math.cos(a) - fx * Math.sin(a), cm: cm / (chord * chord) };
  }

  /* ---- boundary layer ---- */
  const LAM_SEP = -0.09, X_END = 0.99, TURB_SEP_H = 2.4;
  function thwaites(lam) {
    return lam >= 0 ? [2.61 - 3.75 * lam + 5.24 * lam * lam, 0.22 + 1.57 * lam - 1.8 * lam * lam]
                    : [2.088 + 0.0731 / (lam + 0.14), 0.22 + 1.402 * lam + 0.018 * lam / (lam + 0.107)];
  }
  const h1OfH = (H) => (H <= 1.6 ? 3.3 + 0.8234 * (H - 1.1) ** -1.287 : 3.3 + 1.5501 * (H - 0.6778) ** -3.064);
  function hOfH1(H1) { H1 = Math.max(H1, 3.3 + 1e-6); return H1 >= 5.3 ? 0.86 * (H1 - 3.3) ** -0.777 + 1.1 : 1.1538 * (H1 - 3.3) ** -0.326 + 0.6778; }
  const cfLT = (H, ret) => 0.246 * 10 ** (-0.678 * H) * Math.max(ret, 1) ** -0.268;
  const michel = (ret, rex) => ret > 1.174 * (1 + 22400 / Math.max(rex, 1)) * Math.max(rex, 1) ** 0.46;

  function gradient(f, s) {                     // numpy.gradient, unequal spacing, edge_order 1
    const n = f.length, g = new Array(n);
    g[0] = (f[1] - f[0]) / (s[1] - s[0]);
    g[n - 1] = (f[n - 1] - f[n - 2]) / (s[n - 1] - s[n - 2]);
    for (let i = 1; i < n - 1; i++) {
      const hd = s[i] - s[i - 1], hs = s[i + 1] - s[i];
      g[i] = (hd * hd * f[i + 1] + (hs * hs - hd * hd) * f[i] - hs * hs * f[i - 1]) / (hs * hd * (hd + hs));
    }
    return g;
  }
  function interp(x, xs, ys) {                  // numpy.interp
    const n = xs.length;
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] <= x) lo = mid; else hi = mid; }
    return ys[lo] + (x - xs[lo]) * (ys[hi] - ys[lo]) / (xs[hi] - xs[lo]);
  }

  function march(s, ueIn, re, forceAt = null) {
    const n = s.length, nu = 1 / re;
    const ue = ueIn.map((v) => Math.max(v, 1e-8)), due = gradient(ue, s);
    const theta = new Array(n).fill(0), H = new Array(n).fill(0), cf = new Array(n).fill(0), turb = new Array(n).fill(false);
    const out = { s, ue, theta, H, cf, turbulent: turb, xTransition: NaN, xSeparation: NaN, laminarBubble: false };
    const integral = [0];
    for (let i = 1; i < n; i++) integral.push(integral[i - 1] + 0.5 * (ue[i] ** 5 + ue[i - 1] ** 5) * (s[i] - s[i - 1]));
    const ueMax = Math.max(...ue);
    let k = 0, broke = false;
    for (k = 0; k < n; k++) {
      if (k === 0) {
        if (ue[0] > 1e-3 * ueMax) continue;
        theta[0] = Math.sqrt(0.075 * nu / Math.max(due[0], 1e-6));
      } else theta[k] = Math.sqrt(0.45 * nu * integral[k] / ue[k] ** 6);
      const lam = theta[k] ** 2 * due[k] / nu;
      const [Hk, lk] = thwaites(lam);
      H[k] = Hk; cf[k] = 2 * nu * lk / (ue[k] * theta[k]);
      if (k === 0) continue;
      const ret = ue[k] * theta[k] / nu, rex = ue[k] * s[k] / nu;
      const tripped = forceAt !== null && s[k] >= forceAt;
      if (lam < LAM_SEP) { out.laminarBubble = true; broke = true; break; }
      if (michel(ret, rex) || tripped) { broke = true; break; }
    }
    if (!broke) return out;
    out.xTransition = k;
    H[k] = 1.4;
    let y = [theta[k], ue[k] * theta[k] * h1OfH(1.4)];
    const rhs = (si, y) => {
      const u = interp(si, s, ue), du = interp(si, s, due);
      const th = Math.max(y[0], 1e-12), h1 = Math.min(y[1] / (u * th), 1e3);
      const h = hOfH1(h1), c = cfLT(h, u * th / nu);
      return [[0.5 * c - (h + 2) * th / u * du, u * 0.0306 * Math.max(h1 - 3.0, 1e-6) ** -0.6169], h, c];
    };
    for (let j = k; j < n; j++) {
      turb[j] = true;
      if (j > k) {
        const s0 = s[j - 1], ds = s[j] - s[j - 1];
        const add = (a, b, f) => [a[0] + f * b[0], a[1] + f * b[1]];
        const [k1] = rhs(s0, y), [k2] = rhs(s0 + ds / 2, add(y, k1, ds / 2));
        const [k3] = rhs(s0 + ds / 2, add(y, k2, ds / 2)), [k4] = rhs(s0 + ds, add(y, k3, ds));
        y = [y[0] + ds / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), y[1] + ds / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])];
        y[0] = Math.max(y[0], 1e-12);
      }
      const [, h, c] = rhs(s[j], y);
      theta[j] = y[0]; H[j] = h; cf[j] = c;
      if (h > TURB_SEP_H && Number.isNaN(out.xSeparation)) out.xSeparation = j;
    }
    return out;
  }

  function squireYoung(surf) {
    const m = surf.theta.length - 1, h = Math.min(surf.H[m], 2.5);
    return 2 * surf.theta[m] * surf.ue[m] ** ((h + 5) / 2);
  }

  function splitSurfaces(inv) {
    const vt = inv.vt, n = vt.length, sign = vt.map(Math.sign), changes = [];
    for (let i = 0; i < n - 1; i++) if (sign[i + 1] - sign[i] > 0) changes.push(i);
    if (!changes.length) throw new Error("stagnation point not found");
    let le = 0;
    for (let i = 1; i < n; i++) if (inv.xc[i] < inv.xc[le]) le = i;
    let i = changes[0];
    for (const c of changes) if (Math.abs(c - le) < Math.abs(i - le)) i = c;
    const frac = -vt[i] / (vt[i + 1] - vt[i]), seg = 0.5 * (inv.length[i] + inv.length[i + 1]);
    const sCp = [0];
    for (let j = 1; j < n; j++) sCp.push(sCp[j - 1] + 0.5 * (inv.length[j - 1] + inv.length[j]));
    const sStag = sCp[i] + frac * seg;
    const upper = { s: [0], ue: [0], x: [NaN] }, lower = { s: [0], ue: [0], x: [NaN] };
    for (let j = i + 1; j < n; j++) { upper.s.push(sCp[j] - sStag); upper.ue.push(Math.abs(vt[j])); upper.x.push(inv.xc[j]); }
    for (let j = i; j >= 0; j--) { lower.s.push(sStag - sCp[j]); lower.ue.push(Math.abs(vt[j])); lower.x.push(inv.xc[j]); }
    return [upper, lower];
  }

  function analyse(naca = "0012", alphaDeg = 0, re = 3e6, nPanels = 200, tripX = null) {
    const geom = naca4(naca, nPanels);
    const inv = solveInviscid(geom, alphaDeg);
    const notes = [], surfaces = [];
    for (const [side, name] of splitSurfaces(inv).map((v, k) => [v, k ? "lower" : "upper"])) {
      const x = side.x.slice(); x[0] = x[1];
      const keep = x.map((v, k) => k === 0 || v <= X_END);
      const s = side.s.filter((_, k) => keep[k]), ue = side.ue.filter((_, k) => keep[k]), xs = x.filter((_, k) => keep[k]);
      let tripS = null;
      if (tripX !== null) { const k = xs.findIndex((v) => v >= tripX); tripS = k >= 0 ? s[k] : null; }
      const surf = march(s, ue, re, tripS);
      surf.x = xs;
      for (const attr of ["xTransition", "xSeparation"]) if (!Number.isNaN(surf[attr])) surf[attr] = xs[surf[attr]];
      if (surf.laminarBubble) notes.push(`${name} surface: laminar separation at x/c = ${surf.xTransition.toFixed(3)}, assumed to reattach turbulent`);
      if (!Number.isNaN(surf.xSeparation)) notes.push(`${name} surface: turbulent separation at x/c = ${surf.xSeparation.toFixed(3)}, outside the method's range`);
      surfaces.push(surf);
    }
    const [up, lo] = surfaces, cdu = squireYoung(up), cdl = squireYoung(lo);
    return { naca, geom, inviscid: inv, re, upper: up, lower: lo, cl: inv.cl, cm: inv.cm, cd: cdu + cdl, cdUpper: cdu, cdLower: cdl,
             attached: Number.isNaN(up.xSeparation) && Number.isNaN(lo.xSeparation), notes };
  }

  const api = { naca4, solveInviscid, march, analyse };
  if (typeof module !== "undefined") module.exports = api;
  root.Airfoil = api;

  /* ---------------- the widget ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, numberField, selectField, results, plot, legend } = root.Calc;

  root.Calc.mount("airfoil", (box) => {
    const code = el("input", { type: "text", value: "2412", maxlength: 4, inputmode: "numeric", pattern: "[0-9]{4}", id: "af-code" });
    const codeWrap = el("label", { class: "calc-field", for: "af-code" }, el("span", { class: "calc-label", text: "NACA 4-digit" }), el("span", { class: "calc-input" }, code));
    const alpha = numberField("Angle of attack", 4, "°", { min: -6, max: 12, step: 0.5 });
    const re = selectField("Reynolds number", [["1e6", "1 × 10⁶"], ["3e6", "3 × 10⁶"], ["6e6", "6 × 10⁶"], ["9e6", "9 × 10⁶"]], "3e6");
    const trip = selectField("Transition", [["free", "Free (Michel)"], ["0.05", "Tripped at 5 % chord"]], "free");
    const polarBtn = el("button", { type: "button", class: "calc-btn", text: "Sweep −4° to 10°" });
    const out = el("div", { class: "calc-out", "aria-live": "polite" });
    const fig = el("div", { class: "calc-figure" });
    const pol = el("div", { class: "calc-figure" });
    box.append(el("div", { class: "calc-grid" },
      el("fieldset", {}, el("legend", { text: "Section" }), codeWrap, alpha.wrap),
      el("fieldset", {}, el("legend", { text: "Flow" }), re.wrap, trip.wrap),
      el("fieldset", {}, el("legend", { text: "Polar" }), el("p", { class: "calc-note", text: "Fifteen analyses, well under a second." }), polarBtn)),
      out, fig, pol);
    let timer;
    box.addEventListener("input", (e) => { if (e.target !== polarBtn) { clearTimeout(timer); timer = setTimeout(update, 120); } });
    box.addEventListener("change", update);
    let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(update, 150); });
    polarBtn.addEventListener("click", sweep);
    update();

    function opts() { return [code.value.trim(), alpha.get(), parseFloat(re.get()), 200, trip.get() === "free" ? null : parseFloat(trip.get())]; }
    function PW() { return Math.max(330, Math.min(760, fig.clientWidth || 640)); }

    function update() {
      out.textContent = ""; fig.textContent = "";
      let r;
      try {
        if (!(alpha.get() >= -10 && alpha.get() <= 15)) throw new Error("Keep the angle between −10° and 15°.");
        r = analyse(...opts());
      } catch (err) { out.append(el("p", { class: "calc-error", text: err.message })); return; }
      const z = (v) => (Math.abs(v) < 1e-9 ? 0 : v);   // round-off, e.g. the lift of a symmetric section at 0°
      const xt = (v) => (Number.isNaN(v) ? "laminar to the end" : `x/c = ${fmt(v)}`);
      out.append(results([
        ["Lift coefficient Cl", fmt(z(r.cl), 4), "", true],
        ["Drag coefficient Cd", fmt(r.cd, 3), "", true],
        ["Lift-to-drag ratio", fmt(z(r.cl / r.cd)), "", false],
        ["Moment Cm about c/4", fmt(z(r.cm), 3), "", false],
        ["Transition, upper", xt(r.upper.xTransition), "", false],
        ["Transition, lower", xt(r.lower.xTransition), "", false],
      ]));
      for (const note of r.notes) out.append(el("p", { class: "calc-warn", text: note }));
      const inv = r.inviscid, n = inv.xc.length, w = PW();
      const lowerPts = [], upperPts = [];
      let le = 0; for (let i = 1; i < n; i++) if (inv.xc[i] < inv.xc[le]) le = i;
      for (let i = 0; i < n; i++) (i < le ? lowerPts : upperPts).push([inv.xc[i], -inv.cp[i]]);
      const cps = inv.cp.map((v) => -v), top = Math.ceil(Math.max(...cps) * 2) / 2, bot = Math.floor(Math.min(...cps) * 2) / 2;
      const yLo = Math.min(bot, -1);
      fig.append(plot({ width: w, height: w < 520 ? Math.round(w * 0.78) : 340, x0: 0, x1: 1, y0: yLo, y1: Math.max(top, 1),
        xlabel: "x / c", ylabel: "−Cp", title: "Pressure coefficient",
        series: [{ pts: upperPts, cls: "c1" }, { pts: lowerPts, cls: "c3" }],
        marks: [r.upper.xTransition, r.lower.xTransition].map((x, k) => Number.isNaN(x) ? {} :
                { x, y: interpAt(k ? lowerPts : upperPts, x), cls: k ? "c3" : "c1", r: 4, label: k ? "transition (lower)" : "transition (upper)", below: k === 1 }) }),
        legend([["c1", "Upper surface"], ["c3", "Lower surface"]]), shape(r, w),
        el("p", { class: "calc-note", text: "The section to scale. The thick lines mark where the boundary layer is turbulent." }));
    }

    /* The section to scale, with laminar (thin) and turbulent (thick) boundary-layer regions. */
    function shape(r, w) {
      const { svg } = root.Calc, ml = 58, mr = 16, W = w - ml - mr, H = Math.round(W * 0.16) + 24;
      const ys = r.geom.Y, yMax = Math.max(...ys), yMin = Math.min(...ys), mid = 12 + W * yMax;
      const P = (x, y) => `${(ml + x * W).toFixed(1)},${(mid - y * W).toFixed(1)}`;
      const s = svg("svg", { viewBox: `0 0 ${w} ${Math.round(mid + (-yMin) * W + 14)}`, class: "calc-plot calc-shape", role: "img",
                             "aria-label": `NACA ${r.naca} section to scale, with transition points` });
      s.append(svg("path", { d: "M" + r.geom.X.map((x, i) => P(x, ys[i])).join("L") + "Z", class: "section" }));
      const g = r.geom, half = (g.X.length - 1) / 2;
      const side = (from, to, xt, cls) => {
        const pts = [];
        for (let i = from; i !== to; i += Math.sign(to - from)) if (Number.isNaN(xt) || g.X[i] >= xt) pts.push(P(g.X[i], g.Y[i]));
        if (pts.length > 1) s.append(svg("path", { d: "M" + pts.join("L"), class: "line turb " + cls }));
      };
      side(half, g.X.length, r.upper.xTransition, "c1");
      side(half, -1, r.lower.xTransition, "c3");
      return s;
    }

    function interpAt(pts, x) {
      const s = pts.slice().sort((a, b) => a[0] - b[0]);
      return interp(x, s.map((p) => p[0]), s.map((p) => p[1]));
    }

    function sweep() {
      pol.textContent = "";
      const rows = [];
      try {
        const [c, , R, N, tr] = opts();
        for (let a = -4; a <= 10; a++) { const r = analyse(c, a, R, N, tr); rows.push([a, r.cl, r.cd, r.attached]); }
      } catch (err) { pol.append(el("p", { class: "calc-error", text: err.message })); return; }
      const ok = rows.filter((r) => r[3]), w = Math.max(330, Math.min(760, pol.clientWidth || 640));
      const cds = ok.map((r) => r[2] * 1e4);
      pol.append(plot({ width: w, height: w < 520 ? Math.round(w * 0.78) : 320,
        x0: Math.floor(Math.min(...cds) / 10) * 10 - 10, x1: Math.ceil(Math.max(...cds) / 10) * 10 + 10,
        y0: Math.floor(Math.min(...ok.map((r) => r[1])) * 4) / 4 - 0.25, y1: Math.ceil(Math.max(...ok.map((r) => r[1])) * 4) / 4 + 0.25,
        xlabel: "Cd × 10⁴ (drag counts)", ylabel: "Cl", title: "Drag polar",
        series: [{ pts: ok.map((r) => [r[2] * 1e4, r[1]]), cls: "c1" }],
        marks: ok.map((r) => ({ x: r[2] * 1e4, y: r[1], cls: "c1", r: 3.5, label: r[0] % 4 === 0 ? `${r[0]}°` : "" })) }),
        el("p", { class: "calc-note", text: rows.length > ok.length
          ? `Angles where the turbulent boundary layer separates are left out: ${rows.filter((r) => !r[3]).map((r) => r[0] + "°").join(", ")}.`
          : "All angles stay attached." }));
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
