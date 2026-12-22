/* Two-link robot arm: a line-by-line port of armlab/ (model.py, motion.py, control.py) in
   github.com/tunassahin/robot-arm-control, and the page's simulator.
   tools/check_new_calculators.py runs random arms, moves and controllers through both. */
(function (root) {
  "use strict";
  const DEFAULTS = { l1: 0.40, l2: 0.30, m1: 3.0, m2: 2.0, c1: 0.20, c2: 0.15, i1: 0.040, i2: 0.015, payload: 0,
    b1: 0.30, b2: 0.15, fc1: 0, fc2: 0, tau1: 60, tau2: 25, g: 9.81 };
  const TAU = 2 * Math.PI;

  function wrap(a) { a %= TAU; return a > Math.PI ? a - TAU : a <= -Math.PI ? a + TAU : a; }

  class Arm {
    constructor(p = {}) {
      Object.assign(this, DEFAULTS, p);
      if (Math.min(this.l1, this.l2) <= 0 || Math.min(this.m1, this.m2) <= 0) throw new Error("Link lengths and masses must be positive.");
      if (Math.min(this.payload, this.i1, this.i2, this.b1, this.b2, this.fc1, this.fc2) < 0) throw new Error("Payload, inertia and friction cannot be negative.");
      if (Math.min(this.tau1, this.tau2) <= 0) throw new Error("Torque limits must be positive.");
    }
    elbow(q) { return [this.l1 * Math.cos(q[0]), this.l1 * Math.sin(q[0])]; }
    tip(q) { const [ex, ey] = this.elbow(q); return [ex + this.l2 * Math.cos(q[0] + q[1]), ey + this.l2 * Math.sin(q[0] + q[1])]; }
    jacobian(q) {
      const s1 = Math.sin(q[0]), c1 = Math.cos(q[0]), s12 = Math.sin(q[0] + q[1]), c12 = Math.cos(q[0] + q[1]);
      return [[-this.l1 * s1 - this.l2 * s12, -this.l2 * s12], [this.l1 * c1 + this.l2 * c12, this.l2 * c12]];
    }
    reach() { return [Math.abs(this.l1 - this.l2), this.l1 + this.l2]; }
    inverse(x, y, elbowUp = true) {
      const r2 = x * x + y * y, [lo, hi] = this.reach(), r = Math.sqrt(r2);
      if (r > hi + 1e-12 || r < lo - 1e-12) throw new Error(`(${x.toFixed(3)}, ${y.toFixed(3)}) is ${r.toFixed(3)} m away; the arm reaches ${lo.toFixed(3)} to ${hi.toFixed(3)} m.`);
      const c = (r2 - this.l1 ** 2 - this.l2 ** 2) / (2 * this.l1 * this.l2);
      let q2 = Math.acos(Math.max(-1, Math.min(1, c)));
      if (elbowUp) q2 = -q2;
      const q1 = Math.atan2(y, x) - Math.atan2(this.l2 * Math.sin(q2), this.l1 + this.l2 * Math.cos(q2));
      return [wrap(q1), q2];
    }
    constants() {
      const mp = this.payload;
      return [this.i1 + this.m1 * this.c1 ** 2 + this.i2 + this.m2 * (this.l1 ** 2 + this.c2 ** 2) + mp * (this.l1 ** 2 + this.l2 ** 2),
        this.m2 * this.l1 * this.c2 + mp * this.l1 * this.l2,
        this.i2 + this.m2 * this.c2 ** 2 + mp * this.l2 ** 2];
    }
    massMatrix(q) { const [a1, a2, a3] = this.constants(), c = Math.cos(q[1]); return [a1 + 2 * a2 * c, a3 + a2 * c, a3]; }
    coriolis(q, dq) { const h = -this.constants()[1] * Math.sin(q[1]); return [[h * dq[1], h * (dq[0] + dq[1])], [-h * dq[0], 0]]; }
    gravity(q) {
      const c1 = Math.cos(q[0]), c12 = Math.cos(q[0] + q[1]), g2 = this.g * (this.m2 * this.c2 + this.payload * this.l2) * c12;
      return [this.g * (this.m1 * this.c1 + (this.m2 + this.payload) * this.l1) * c1 + g2, g2];
    }
    friction(dq) { return [this.b1 * dq[0] + this.fc1 * Math.tanh(dq[0] / 0.01), this.b2 * dq[1] + this.fc2 * Math.tanh(dq[1] / 0.01)]; }
    inverseDynamics(q, dq, ddq) {
      const [m11, m12, m22] = this.massMatrix(q), [[c11, c12], [c21]] = this.coriolis(q, dq), [g1, g2] = this.gravity(q), [f1, f2] = this.friction(dq);
      return [m11 * ddq[0] + m12 * ddq[1] + c11 * dq[0] + c12 * dq[1] + g1 + f1, m12 * ddq[0] + m22 * ddq[1] + c21 * dq[0] + g2 + f2];
    }
    acceleration(q, dq, tau) {
      const [m11, m12, m22] = this.massMatrix(q), [n1, n2] = this.inverseDynamics(q, dq, [0, 0]);
      const r1 = tau[0] - n1, r2 = tau[1] - n2, det = m11 * m22 - m12 * m12;
      return [(m22 * r1 - m12 * r2) / det, (m11 * r2 - m12 * r1) / det];
    }
    step(q, dq, tau, dt) {
      const ax = (a, b, s) => [a[0] + s * b[0], a[1] + s * b[1]];
      const a1 = this.acceleration(q, dq, tau), q2 = ax(q, dq, dt / 2), v2 = ax(dq, a1, dt / 2);
      const a2 = this.acceleration(q2, v2, tau), q3 = ax(q, v2, dt / 2), v3 = ax(dq, a2, dt / 2);
      const a3 = this.acceleration(q3, v3, tau), q4 = ax(q, v3, dt), v4 = ax(dq, a3, dt), a4 = this.acceleration(q4, v4, tau);
      return [[0, 1].map((i) => q[i] + dt / 6 * (dq[i] + 2 * v2[i] + 2 * v3[i] + v4[i])),
        [0, 1].map((i) => dq[i] + dt / 6 * (a1[i] + 2 * a2[i] + 2 * a3[i] + a4[i]))];
    }
  }

  /* ---- motions ---- */
  function minJerk(t, T) {
    if (t <= 0) return [0, 0, 0];
    if (t >= T) return [1, 0, 0];
    const u = t / T;
    return [u * u * u * (10 - 15 * u + 6 * u * u), 30 * u * u * (1 - u) * (1 - u) / T, 60 * u * (1 - u) * (1 - 2 * u) / (T * T)];
  }
  class JointMove {
    constructor(q0, q1, T) {
      if (!(T > 0)) throw new Error("The duration must be positive.");
      this.q0 = q0; this.T = T; this.d = [wrap(q1[0] - q0[0]), q1[1] - q0[1]];
    }
    at(t) {
      const [s, v, a] = minJerk(t, this.T), d = this.d;
      return [[this.q0[0] + s * d[0], this.q0[1] + s * d[1]], [v * d[0], v * d[1]], [a * d[0], a * d[1]]];
    }
  }
  function segmentRange(p0, p1) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L2 = dx * dx + dy * dy;
    const t = L2 === 0 ? 0 : Math.max(0, Math.min(1, -(p0[0] * dx + p0[1] * dy) / L2));
    return [Math.sqrt((p0[0] + t * dx) ** 2 + (p0[1] + t * dy) ** 2), Math.sqrt(Math.max(p0[0] ** 2 + p0[1] ** 2, p1[0] ** 2 + p1[1] ** 2))];
  }
  const MARGIN = 0.02;
  class LineMove {
    constructor(arm, p0, p1, T, elbowUp = true) {
      if (!(T > 0)) throw new Error("The duration must be positive.");
      Object.assign(this, { arm, p0, p1, T, up: elbowUp });
      const [lo, hi] = arm.reach(), [near, far] = segmentRange(p0, p1), pad = MARGIN * hi;
      if (far > hi - pad || near < Math.max(lo, 1e-9) + pad) throw new Error("The straight line leaves the workspace or passes too close to its edge.");
      this.last = arm.inverse(p0[0], p0[1], elbowUp);
    }
    at(t) {
      const [s, v, a] = minJerk(t, this.T), dx = this.p1[0] - this.p0[0], dy = this.p1[1] - this.p0[1], arm = this.arm;
      const [q1, q2] = arm.inverse(this.p0[0] + s * dx, this.p0[1] + s * dy, this.up);
      const q = [this.last[0] + wrap(q1 - this.last[0]), q2];
      this.last = q;
      const [[j11, j12], [j21, j22]] = arm.jacobian(q), det = j11 * j22 - j12 * j21;
      const inv = (x, y) => [(j22 * x - j12 * y) / det, (j11 * y - j21 * x) / det];
      const dq = inv(v * dx, v * dy), w1 = dq[0], w12 = dq[0] + dq[1], [ex, ey] = arm.elbow(q);
      const fx = arm.l2 * Math.cos(q[0] + q[1]), fy = arm.l2 * Math.sin(q[0] + q[1]);
      const bias = [-ex * w1 * w1 - fx * w12 * w12, -ey * w1 * w1 - fy * w12 * w12];
      return [q, dq, inv(a * dx - bias[0], a * dy - bias[1])];
    }
  }
  function peakTorque(arm, move, n = 200) {
    let m1 = 0, m2 = 0;
    for (let k = 0; k <= n; k++) {
      const [t1, t2] = arm.inverseDynamics(...move.at(move.T * k / n));
      m1 = Math.max(m1, Math.abs(t1)); m2 = Math.max(m2, Math.abs(t2));
    }
    return [m1, m2];
  }
  function fastest(arm, make, use = 1, lo = 0.02, hi = 20) {
    const fits = (T) => { const p = peakTorque(arm, make(T)); return p[0] <= use * arm.tau1 && p[1] <= use * arm.tau2; };
    if (!fits(hi)) throw new Error("The drives cannot even hold the arm along this move.");
    if (fits(lo)) return lo;
    for (let k = 0; k < 40; k++) { const mid = Math.sqrt(lo * hi); if (fits(mid)) hi = mid; else lo = mid; }
    return hi;
  }

  /* ---- controllers ---- */
  const CONTROLLERS = ["pd", "pid", "pd+gravity", "computed-torque", "computed-torque+i"];
  function bandwidth(w, kp = 1, ki = 1, kd = 1) {
    if (!(w > 0)) throw new Error("The bandwidth must be positive.");
    return { p: kp * w * w, d: kd * 2 * w, i: ki * w ** 3 / 5 };
  }
  class Controller {
    constructor(kind, model, gains) {
      if (!CONTROLLERS.includes(kind)) throw new Error(`Unknown controller ${kind}.`);
      this.kind = kind; this.model = model; this.k = gains; this.sum = [0, 0];
      const [m11, , m22] = model.massMatrix([0, Math.PI / 2]);
      this.scale = [m11, m22];
    }
    torque(q, dq, ref, dt) {
      const [qd, vd, ad] = ref, e = [qd[0] - q[0], qd[1] - q[1]], de = [vd[0] - dq[0], vd[1] - dq[1]];
      const k = this.k, limit = [this.model.tau1, this.model.tau2];
      let out;
      if (this.kind.startsWith("computed-torque")) {
        let acc = [0, 1].map((i) => ad[i] + k.d * de[i] + k.p * e[i]);
        if (this.kind === "computed-torque+i") acc = [0, 1].map((i) => acc[i] + k.i * this.sum[i]);
        out = this.model.inverseDynamics(q, dq, acc);
        for (const i of [0, 1]) if (Math.abs(out[i]) < limit[i] || out[i] * e[i] < 0) this.sum[i] += e[i] * dt;
      } else {
        out = [0, 1].map((i) => this.scale[i] * (k.p * e[i] + k.d * de[i]));
        if (this.kind === "pd+gravity") { const g = this.model.gravity(q); out = [out[0] + g[0], out[1] + g[1]]; }
        if (this.kind === "pid") for (const i of [0, 1]) {
          const total = out[i] + this.scale[i] * k.i * (this.sum[i] + e[i] * dt);
          if (Math.abs(total) < limit[i] || total * e[i] < 0) this.sum[i] += e[i] * dt;      // anti-windup
          out[i] += this.scale[i] * k.i * this.sum[i];
        }
      }
      return [0, 1].map((i) => Math.max(-limit[i], Math.min(limit[i], out[i])));
    }
  }

  function simulate(arm, controller, move, hold = 0.5, rate = 1000, q0 = null, dq0 = [0, 0]) {
    if (!(rate > 0)) throw new Error("The control rate must be positive.");
    const dt = 1 / rate, sub = Math.max(1, Math.ceil(dt / 0.001 - 1e-9));
    const run = { t: [], q: [], ref: [], tau: [], error: [], moveTime: move.T, saturated: 0 };
    let q = q0 === null ? move.at(0)[0] : q0, dq = dq0, full = 0;
    const n = Math.ceil((move.T + hold) * rate - 1e-9);
    for (let k = 0; k <= n; k++) {
      const t = k * dt, ref = move.at(t), tau = controller.torque(q, dq, ref, dt);
      if (Math.abs(tau[0]) >= arm.tau1 || Math.abs(tau[1]) >= arm.tau2) full++;
      const [x, y] = arm.tip(q), [xr, yr] = arm.tip(ref[0]);
      run.t.push(t); run.q.push(q); run.ref.push(ref[0]); run.tau.push(tau); run.error.push(Math.sqrt((x - xr) ** 2 + (y - yr) ** 2));
      for (let j = 0; j < sub; j++) [q, dq] = arm.step(q, dq, tau, dt / sub);
    }
    run.saturated = full / (n + 1);
    run.maxError = Math.max(...run.error);
    run.rmsError = Math.sqrt(run.error.reduce((s, e) => s + e * e, 0) / run.error.length);
    run.finalError = run.error[run.error.length - 1];
    return run;
  }
  function settlingTime(run, tol = 0.001) {
    let last = -1;
    run.error.forEach((e, k) => { if (e > tol) last = k; });
    if (last === run.error.length - 1) return null;
    return last >= 0 ? Math.max(0, run.t[last + 1] - run.moveTime) : 0;
  }

  const api = { Arm, wrap, minJerk, JointMove, LineMove, segmentRange, peakTorque, fastest, CONTROLLERS, bandwidth, Controller, simulate, settlingTime };
  if (typeof module !== "undefined") module.exports = api;
  root.ArmLab = api;

  /* ---------------- page ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, numberField, selectField, results, plot, legend, svg } = root.Calc;
  const NAMES = { "pd": "PD", "pid": "PID", "pd+gravity": "PD + gravity", "computed-torque": "Computed torque", "computed-torque+i": "Computed torque + integral" };

  root.Calc.mount("arm", (box) => {
    const slider = (label, value, min, max, step, unit) => {
      const input = el("input", { type: "range", min, max, step, value, "aria-label": label });
      const shown = el("output", {});
      const wrap = el("label", { class: "calc-field calc-range" }, el("span", { class: "calc-label" }, document.createTextNode(label + " "), shown), input);
      const show = () => { shown.textContent = `${unit === "×" ? "× " : ""}${input.value}${unit && unit !== "×" ? " " + unit : ""}`; };
      input.addEventListener("input", show); show();
      return { wrap, input, get: () => parseFloat(input.value) };
    };
    const kind = selectField("Controller", CONTROLLERS.map((k) => [k, NAMES[k]]), "pid");
    const w = slider("Bandwidth", 15, 4, 40, 1, "rad/s");
    const kp = slider("P gain", 1, 0, 3, 0.1, "×"), ki = slider("I gain", 1, 0, 3, 0.1, "×"), kd = slider("D gain", 1, 0, 3, 0.1, "×");
    const load = numberField("Payload in the gripper", 1.5, "kg", { min: 0, max: 5, step: 0.1 });
    const known = el("input", { type: "checkbox", checked: true });
    const path = selectField("Move", [["line", "Tip in a straight line"], ["joint", "Joints together"]], "line");
    const dur = numberField("Move time", 0.6, "s", { min: 0.1, max: 5, step: 0.1 });
    const tx = numberField("Target x", 0.5, "m", { step: 0.05 }), ty = numberField("Target y", 0.25, "m", { step: 0.05 });
    const again = el("button", { type: "button", class: "calc-btn", text: "Play again" });
    const group = (title, ...kids) => el("fieldset", {}, el("legend", { text: title }), ...kids);

    const S = 400, U = S / 1.56, X = (x) => S / 2 + x * U, Y = (y) => S / 2 - y * U;
    const view = svg("svg", { viewBox: `0 0 ${S} ${S}`, class: "calc-plot arm-view", role: "img", "aria-label": "The arm. Tap a point to send the tip there." });
    const ring = new Arm(), [rLo, rHi] = ring.reach();
    view.append(svg("circle", { cx: X(0), cy: Y(0), r: rHi * U, class: "arm-reach" }), svg("circle", { cx: X(0), cy: Y(0), r: rLo * U, class: "arm-hole" }));
    view.append(svg("line", { x1: X(-0.12), x2: X(0.12), y1: Y(0) + 13, y2: Y(0) + 13, class: "arm-base" }));
    const wanted = svg("path", { class: "arm-wanted" }), trail = svg("path", { class: "arm-trail" });
    const link1 = svg("line", { class: "arm-link" }), link2 = svg("line", { class: "arm-link thin" });
    const j0 = svg("circle", { cx: X(0), cy: Y(0), r: 11, class: "arm-joint" }), j1 = svg("circle", { r: 8, class: "arm-joint" });
    const grip = svg("circle", { r: 6, class: "arm-load" }), goal = svg("path", { class: "arm-goal" });
    view.append(wanted, trail, link1, link2, j0, j1, goal, grip);
    const out = el("div", { "aria-live": "off" });
    box.append(el("p", { class: "calc-note", text: "Tap inside the ring to send the tip there. The arm is 0.40 + 0.30 m, 5 kg, and moves in a vertical plane, so gravity pulls on it all the time." }),
      el("div", { class: "arm-layout" }, view, el("div", { class: "arm-side" }, group("Controller", kind.wrap, w.wrap, kp.wrap, ki.wrap, kd.wrap),
        group("Load", load.wrap, el("label", { class: "calc-check" }, known, document.createTextNode("The controller knows the payload"))))),
      el("div", { class: "calc-grid arm-move" }, path.wrap, dur.wrap, tx.wrap, ty.wrap), again, out);

    let from = [0.25, -0.30], to = [0.50, 0.25], frame = 0, run = null;
    const reduced = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function pose(arm, q) {
      const [ex, ey] = arm.elbow(q), [x, y] = arm.tip(q);
      link1.setAttribute("x1", X(0)); link1.setAttribute("y1", Y(0)); link1.setAttribute("x2", X(ex)); link1.setAttribute("y2", Y(ey));
      link2.setAttribute("x1", X(ex)); link2.setAttribute("y1", Y(ey)); link2.setAttribute("x2", X(x)); link2.setAttribute("y2", Y(y));
      j1.setAttribute("cx", X(ex)); j1.setAttribute("cy", Y(ey)); grip.setAttribute("cx", X(x)); grip.setAttribute("cy", Y(y));
    }
    function trace(arm, qs, upto) {
      let d = "";
      for (let i = 0; i <= upto; i += 6) { const [x, y] = arm.tip(qs[i]); d += (i ? "L" : "M") + X(x).toFixed(1) + "," + Y(y).toFixed(1); }
      return d;
    }

    function go() {
      cancelAnimationFrame(frame);
      out.textContent = "";
      let arm, runs, note = "", quick = null;
      try {
        arm = new Arm({ payload: load.get() });
        const model = known.checked ? arm : new Arm(), gains = bandwidth(w.get(), kp.get(), ki.get(), kd.get()), T = dur.get();
        if (!(T >= 0.1 && T <= 5)) throw new Error("Choose a move time between 0.1 and 5 s.");
        if (!(load.get() <= 5)) throw new Error("This arm can hold about 5 kg at most.");
        let make = (t) => new LineMove(arm, from, to, t);
        if (path.get() === "line") {
          try { make(T); } catch (e) { note = e.message + " The joints move together instead."; make = null; }
        } else make = null;
        if (!make) { const q0 = arm.inverse(...from), q1 = arm.inverse(...to); make = (t) => new JointMove(q0, q1, t); }
        runs = CONTROLLERS.map((k) => simulate(arm, new Controller(k, model, gains), make(T), 1.5));
        try { quick = fastest(arm, make, 0.8); } catch (e) { quick = null; }
      } catch (e) { out.append(el("p", { class: "calc-error", text: e.message })); return; }
      run = runs[CONTROLLERS.indexOf(kind.get())];
      const last = run.t.length - 1;
      wanted.setAttribute("d", trace(arm, run.ref, last));
      goal.setAttribute("d", `M${X(to[0]) - 8},${Y(to[1])}h16M${X(to[0])},${Y(to[1]) - 8}v16`);
      grip.setAttribute("r", 5 + 2.2 * Math.sqrt(arm.payload));
      if (reduced) { pose(arm, run.q[last]); trail.setAttribute("d", trace(arm, run.q, last)); }
      else {
        const t0 = performance.now(), r = run;
        const tick = (now) => {
          const k = Math.max(0, Math.min(last, Math.round((now - t0)))); // 1 kHz samples: one per millisecond
          pose(arm, r.q[k]); trail.setAttribute("d", trace(arm, r.q, k));
          if (k < last) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      }

      const mm = (e) => fmt(1000 * e, 3), s = settlingTime(run);
      if (note) out.append(el("p", { class: "calc-warn", text: note }));
      out.append(results([["Largest tip error", mm(run.maxError), "mm", true], ["Error at rest", 1000 * run.finalError < 0.005 ? "< 0.01" : mm(run.finalError), "mm", true],
        ["Within 1 mm", s === null ? "never" : s === 0 ? "all the way" : fmt(s, 2), s ? "s after the move" : ""],
        ["Peak torque", `${fmt(Math.max(...run.tau.map((t) => Math.abs(t[0]))), 3)} · ${fmt(Math.max(...run.tau.map((t) => Math.abs(t[1]))), 3)}`, "N·m (limits 60 · 25)"],
        ["Fastest at 80 % torque", quick === null ? "—" : fmt(quick, 3), "s"]]));
      if (run.saturated > 0.005) out.append(el("p", { class: "calc-warn", text: `A drive is at its torque limit for ${fmt(100 * run.saturated, 2)} % of the time.` }));
      const fig = el("div", { class: "calc-figure" }), width = Math.max(340, Math.min(640, box.clientWidth - 40)), end = run.t[last], top = Math.max(2, 1000 * run.maxError * 1.1);
      const pts = (f) => run.t.map((t, i) => [t, f(i)]).filter((_, i) => i % 4 === 0);
      fig.append(plot({ width, height: width < 480 ? 260 : 340, x0: 0, x1: end, y0: 0, y1: top, xlabel: "time [s]", ylabel: "tip error [mm]", title: "Tip error against time",
        series: [{ pts: [[run.moveTime, 0], [run.moveTime, top]], cls: "c2", dash: "5 4" }, { pts: pts((i) => 1000 * run.error[i]), cls: "c1" }] }));
      const tm = Math.max(...run.tau.flat().map(Math.abs)) * 1.1;
      fig.append(plot({ width, height: width < 480 ? 220 : 260, x0: 0, x1: end, y0: -tm, y1: tm, xlabel: "time [s]", ylabel: "torque [N·m]", title: "Joint torques against time",
        series: [{ pts: [[run.moveTime, -tm], [run.moveTime, tm]], cls: "c2", dash: "5 4" }, { pts: pts((i) => run.tau[i][0]), cls: "c3" }, { pts: pts((i) => run.tau[i][1]), cls: "c4" }] }),
        legend([["c1", "tip error"], ["c3", "shoulder torque"], ["c4", "elbow torque"], ["c2", "end of the move", true]]));
      out.append(fig);
      const tb = el("tbody");
      runs.forEach((r, i) => {
        const st = settlingTime(r), here = CONTROLLERS[i] === kind.get();
        tb.append(el("tr", { class: here ? "here" : null }, el("td", { text: NAMES[CONTROLLERS[i]] }), el("td", { text: mm(r.maxError) }),
          el("td", { text: 1000 * r.finalError < 0.005 ? "0.00" : mm(r.finalError) }), el("td", { text: st === null ? "never" : fmt(st, 2) + " s" })));
      });
      out.append(el("div", { class: "table-wrap" }, el("table", { class: "calc-table wide" }, el("thead", {}, el("tr", {},
        ...["The same move with each controller", "max [mm]", "at rest [mm]", "within 1 mm"].map((h) => el("th", { text: h })))), tb)));
    }

    function send(x, y) {
      const r = Math.hypot(x, y);
      if (r > rHi * 0.975) { x *= rHi * 0.975 / r; y *= rHi * 0.975 / r; }
      if (r < rLo * 1.2) { const k = rLo * 1.2 / (r || 1); x = r ? x * k : rLo * 1.2; y *= k; }
      from = to; to = [x, y];
      tx.input.value = x.toFixed(2); ty.input.value = y.toFixed(2);
      go();
    }
    view.addEventListener("click", (e) => {
      const b = view.getBoundingClientRect();
      send(((e.clientX - b.left) / b.width * S - S / 2) / U, (S / 2 - (e.clientY - b.top) / b.height * S) / U);
    });
    for (const f of [tx, ty]) f.input.addEventListener("change", () => { const x = tx.get(), y = ty.get(); if (Number.isFinite(x) && Number.isFinite(y)) send(x, y); });
    for (const f of [kind, w, kp, ki, kd, load, path, dur]) f.input.addEventListener("change", go);
    known.addEventListener("change", go);
    again.addEventListener("click", go);
    pose(new Arm(), new Arm().inverse(...from));
    go();
  });
})(typeof window !== "undefined" ? window : globalThis);
