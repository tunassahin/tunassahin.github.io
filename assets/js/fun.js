/* "Things I measure for fun": gold charts, a coasting car, a clarinet as a pipe and a spider's thread. Needs calc-common.js.
   The physics is in root.Fun so that tools/check_fun.mjs can test it without a page. */
(function (root) {
  "use strict";
  /* ---- gold: a fake chart is the same monthly moves in another order ---- */
  const moves = (p) => p.slice(1).map((v, i) => Math.log(v / p[i]));
  const build = (m) => { let s = 0; return [0, ...m.map((x) => (s += x))]; };
  function shuffle(a, rnd) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  /* chance of at least k right out of n by tossing a coin */
  function luck(k, n) { let c = 1, s = 0; for (let i = 0; i <= n; i++) { if (i >= k) s += c; c = c * (n - i) / (i + 1); } return s / 2 ** n; }

  /* ---- car: m_eff dv/dt = -(1/2 rho CdA v^2 + Crr m g + m g slope) ---- */
  const G = 9.81, RHO = 1.2, SPIN = 1.04;         // SPIN: the wheels have to slow down too
  const force = (c, v) => ({ air: 0.5 * RHO * c.cda * v * v, tyres: c.crr * c.m * G, hill: c.m * G * (c.slope || 0) / 100 });
  function coast(c, kmh, dt = 0.05) {
    let v = kmh / 3.6, x = 0, t = 0; const pts = [[0, kmh]];
    const a = (u) => { const f = force(c, u); return -(f.air + f.tyres + f.hill) / (SPIN * c.m); };
    if (a(v) >= 0) return { pts, stops: false };
    while (v > 0 && t < 3600) {
      const k1 = a(v), k2 = a(Math.max(0, v + k1 * dt / 2)), n = v + k2 * dt;
      if (k2 > -1e-4) return { pts, stops: false, v: v * 3.6 };
      const step = n < 0 ? v / -k2 : dt; x += (v + Math.max(0, n)) / 2 * step; t += step; v = Math.max(0, n);
      pts.push([x, v * 3.6]);
    }
    return { pts, x, t, stops: v === 0 };
  }
  function timeBetween(c, from, to, dt = 0.01) {
    let v = from / 3.6, t = 0;
    while (v > to / 3.6 && t < 3600) { const f = force(c, v); v -= (f.air + f.tyres + f.hill) / (SPIN * c.m) * dt; t += dt; }
    return t;
  }
  /* The other way round: two timed 10 km/h drops give both unknowns. */
  function identify(m, fast, tFast, slow, tSlow) {
    const F = (t) => SPIN * m * (10 / 3.6) / t, u = (fast - 5) / 3.6, w = (slow - 5) / 3.6;
    const A = (F(tFast) - F(tSlow)) / (u * u - w * w), B = F(tFast) - A * u * u;
    return { cda: 2 * A / RHO, crr: B / (m * G) };
  }

  /* ---- pipe ---- */
  const sound = (T) => 331.3 * Math.sqrt(1 + T / 273.15);
  const pitch = (L, T, closed) => sound(T) / ((closed ? 4 : 2) * L);
  const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
  function note(f) { const n = 69 + 12 * Math.log2(f / 440), k = Math.round(n); return { name: NAMES[((k % 12) + 12) % 12] + (Math.floor(k / 12) - 1), cents: Math.round((n - k) * 100) }; }

  /* ---- threads: [name, density g/cm3, strength GPa, strain at break %, energy to break MJ/m3], from two published tables ---- */
  const THREADS = {
    orb: [["Spider's thread", 1.3, 1.8, 30, 130], ["Steel", 7.8, 3.0, 2, 6], ["Kevlar", 1.4, 3.6, 3, 50], ["Nylon", 1.1, 0.9, 18, 80]],            // Elices et al., JOM 2005, Table I
    garden: [["Spider's thread", 1.3, 1.1, 27, 180], ["Steel", 7.8, 1.5, 0.8, 6], ["Kevlar", 1.4, 3.6, 2.7, 50], ["Nylon", 1.1, 0.95, 18, 80]],     // PMC2658765, Table 1
  };
  /* One metre of thread. The spider's is 0.1 mm thick; the others are as thick, or as heavy. BALL: a tennis ball, kg. */
  const BALL = 0.058;
  function thread([name, rho, strength, strain, energy], heavy, silk = 1.3) {
    const area = Math.PI / 4 * 1e-4 ** 2 * (heavy ? silk / rho : 1), N = strength * 1e9 * area, J = energy * 1e6 * area;
    return { name, area, strain, N, kg: N / G, J, kmh: Math.sqrt(2 * J / BALL) * 3.6, mm: Math.sqrt(4 * area / Math.PI) * 1e3 };
  }

  root.Fun = { THREADS, thread, moves, build, shuffle, luck, force, coast, timeBetween, identify, sound, pitch, note };
  if (typeof document === "undefined") return;

  const { el, svg, numberField, results, plot } = root.Calc;
  const slider = (label, min, max, step, value, show) => {
    const out = el("output", { text: show(value) }), i = el("input", { type: "range", min, max, step, value });
    i.addEventListener("input", () => { out.textContent = show(+i.value); });
    return { wrap: el("label", {}, el("span", {}, document.createTextNode(label + " "), out), i), input: i, get: () => +i.value };
  };

  /* ---- 1. which one is gold ---- */
  function gold(box, data) {
    const N = 60, ROUNDS = 10; let k, score, first = true;
    const line = (y, w, h) => {
      const lo = Math.min(...y), hi = Math.max(...y), s = svg("svg", { viewBox: `0 0 ${w} ${h}`, "aria-hidden": "true" });
      s.append(svg("path", { d: y.map((v, i) => (i ? "L" : "M") + (6 + i / (y.length - 1) * (w - 12)).toFixed(1) + "," + (h - 10 - (v - lo) / (hi - lo || 1) * (h - 20)).toFixed(1)).join("") })); return s;
    };
    function round(focus) {
      const at = Math.floor(Math.random() * (data.price.length - N)), p = data.price.slice(at, at + N + 1), m = moves(p);
      const real = build(m), fake = build(shuffle(m, Math.random)), left = Math.random() < 0.5;
      const q = el("p", { class: "play-q", tabindex: "-1", text: "Five years each. Which one is the real price of gold?" });
      const pair = el("div", { class: "gold-pair" });
      [left ? real : fake, left ? fake : real].forEach((y, i) => {
        const b = el("button", { type: "button", "aria-label": "Chart " + "AB"[i] }, el("span", { text: "AB"[i] }), line(y, 300, 150));
        b.addEventListener("click", () => {
          const ok = (i === 0) === left; if (ok) score++; k++;
          [...pair.children].forEach((c, j) => { c.disabled = true; c.classList.add((j === 0) === left ? "is-right" : "is-off"); });
          const month = Number(data.start.slice(5)) - 1 + at, y0 = Number(data.start.slice(0, 4)) + Math.floor(month / 12), y1 = Number(data.start.slice(0, 4)) + Math.floor((month + N) / 12);
          const next = el("button", { type: "button", class: "calc-btn", text: k < ROUNDS ? "Next pair" : "How did I do?" });
          next.addEventListener("click", () => (k < ROUNDS ? round(true) : end()));
          const say = el("p", { class: "play-work", tabindex: "-1" }, el("b", { text: ok ? "Right. " : "No. " }), document.createTextNode(`The real one is ${left ? "A" : "B"}: ${y0} to ${y1}, from $${Math.round(p[0])} to $${Math.round(p[N])} an ounce. The other has the same 60 monthly moves in a random order.`));
          top.lastChild.textContent = `${score} right`; box.append(say, next); say.focus({ preventScroll: true });
        });
        pair.append(b);
      });
      const top = el("div", { class: "play-top" }, el("span", { text: `Pair ${k + 1} of ${ROUNDS}` }), el("span", { text: `${score} right` }));
      box.replaceChildren(top, q, pair); if (focus) q.focus({ preventScroll: true });
    }
    function end() {
      const p = luck(score, ROUNDS), pct = p >= 0.995 ? "practically always" : p < 0.01 ? "less than 1 time in 100" : `${Math.round(p * 100)} times in 100`;
      const h = el("p", { class: "play-score", tabindex: "-1", text: `${score} of ${ROUNDS}.` });
      const again = el("button", { type: "button", class: "calc-btn", text: "Ten more" }); again.addEventListener("click", () => start(true));
      box.replaceChildren(h, el("p", { class: "play-work", text: `Someone tossing a coin gets ${score} or more ${pct}. ` + (score >= 9 ? "That is hard to call luck. Do it again and I believe you." : "So this score alone doesn't show that you can see a difference.") }), again);
      h.focus({ preventScroll: true });
    }
    function start(focus) { k = 0; score = 0; round(focus && !first); first = false; }
    start(false);
  }

  /* ---- 2. coasting car ---- */
  function car(box) {
    const v = slider("Speed when you let go", 30, 130, 5, 100, (x) => x + " km/h"), m = slider("Car and people", 1250, 1750, 10, 1355, (x) => x + " kg");
    const a = slider("Drag area CdA", 0.5, 1, 0.01, 0.75, (x) => x.toFixed(2) + " m²"), r = slider("Tyres", 0.006, 0.016, 0.0005, 0.01, (x) => (x * 1000).toFixed(1) + " N/kN");
    const h = slider("Road", -1.5, 3, 0.1, 0, (x) => (x === 0 ? "flat" : Math.abs(x).toFixed(1) + (x > 0 ? " % up" : " % down")));
    const out = el("div"), t1 = numberField("100 → 90 km/h", "", "s", { min: 0 }), t2 = numberField("40 → 30 km/h", "", "s", { min: 0 }), found = el("p", { class: "play-work" });
    const ticks = (x) => { const raw = x / 4, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].find((k) => k * p >= raw) * p, o = []; for (let q = 0; q <= x; q += st) o.push(q); return o; };
    function draw() {
      const c = { m: m.get(), cda: a.get(), crr: r.get(), slope: h.get() }, s = coast(c, v.get()), f = force(c, v.get() / 3.6);
      out.textContent = "";
      if (!s.stops) { out.append(el("p", { class: "calc-warn", text: "On this slope it doesn't stop by itself." })); return; }
      const cross = Math.sqrt(2 * f.tyres / (RHO * c.cda)) * 3.6, step = Math.max(1, Math.floor(s.pts.length / 300));
      const dist = (x) => (x >= 1000 ? [(x / 1000).toFixed(2), "km"] : [String(Math.round(x / 10) * 10), "m"]);
      out.append(results([["It rolls for", ...dist(s.x), true], ["and takes", (s.t / 60).toFixed(1), "min", true], ["Air holds it back with", Math.round(f.air), "N at the start"], ["Tyres with", Math.round(f.tyres), "N, at any speed"], ["Air and tyres are equal at", Math.round(cross), "km/h"]]),
        plot({ width: Math.max(320, Math.min(640, box.clientWidth - 40)), height: 260, x0: 0, x1: s.x, y0: 0, y1: v.get() * 1.05, xticks: ticks(s.x), xlabel: "Distance (m)", ylabel: "Speed (km/h)", title: "Speed against distance", series: [{ pts: s.pts.filter((_, i) => i % step === 0 || i === s.pts.length - 1), cls: "c1" }] }));
    }
    function solve() {
      const x = t1.get(), y = t2.get(); found.textContent = "";
      if (!(x > 0 && y > 0)) return;
      const q = identify(m.get(), 100, x, 40, y);
      found.textContent = q.cda > 0 && q.crr > 0 ? `That car has a drag area of ${q.cda.toFixed(2)} m² and tyres of ${(q.crr * 1000).toFixed(1)} N/kN.` : "Those two times don't fit a car on a flat road without wind. Check the clock, the slope or the wind.";
    }
    for (const s of [v, m, a, r, h]) s.input.addEventListener("input", () => { draw(); solve(); });
    for (const s of [t1, t2]) s.input.addEventListener("input", solve);
    const model = el("div", { hidden: true }), ask = el("p", { class: "play-q", text: "100 km/h, neutral, flat road. Where does it stop?" }), opts = el("div", { class: "play-opts guess-opts" });
    const REACH = coast({ m: 1355, cda: 0.75, crr: 0.01 }, 100).x;
    ["After 200 m", "After 700 m", "After 2 km"].forEach((t, i) => {
      const b = el("button", { type: "button", text: t });
      b.addEventListener("click", () => {
        [...opts.children].forEach((o, j) => { o.disabled = true; o.classList.add(j === 2 ? "is-right" : j === i ? "is-wrong" : "is-off"); });
        ask.textContent = (i === 2 ? "Yes: " : "Further: ") + `about ${(REACH / 1000).toFixed(1)} km, if nothing but air and tyres slows it down. Now change the car.`;
        model.hidden = false; draw();
      });
      opts.append(b);
    });
    box.replaceChildren(ask, opts, model); model.append(el("div", { class: "drag-in fun-in" }, v.wrap, m.wrap, a.wrap, r.wrap, h.wrap), out,
      el("p", { class: "fun-sub", text: "And backwards: two times from a stopwatch give the car" }), el("div", { class: "fun-two" }, t1.wrap, t2.wrap), found);
    let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { if (!model.hidden) draw(); }, 150); });
  }

  /* ---- 3. pipe ---- */
  function pipe(box) {
    let closed = true, over = false, ctx = null, playing = null;
    const len = slider("Length", 0.15, 0.71, 0.005, 0.705, (x) => Math.round(x * 1000) / 10 + " cm"), temp = slider("Air inside", 5, 35, 1, 27, (x) => x + " °C");
    const view = el("div"), say = el("p", { class: "drag-say" });
    const kind = el("button", { type: "button", class: "calc-btn ghost" }), reg = el("button", { type: "button", class: "calc-btn ghost" }), play = el("button", { type: "button", class: "calc-btn", text: "Play" });
    const base = () => pitch(len.get(), temp.get(), closed), now = () => base() * (over ? (closed ? 3 : 2) : 1);
    const parts = () => { const out = []; for (let n = 1; n <= 9; n++) out.push(closed && n % 2 === 0 ? 0 : 1 / n ** 1.3); return out; };   // simple textbook spectrum
    function paint() {
      const w = Math.max(280, Math.min(640, box.clientWidth - 40)), s = svg("svg", { viewBox: `0 0 ${w} 230`, class: "beam-view", role: "img", "aria-label": "Standing wave in the pipe and its overtones" });
      const L = 40 + (w - 90) * len.get() / 0.71, mode = over ? (closed ? 3 : 2) : 1, q = closed ? mode / 4 : mode / 2;
      const put = (t, a, x) => { const e = svg(t, a); if (x) e.textContent = x; s.append(e); };
      const wave = (sg) => { let d = ""; for (let i = 0; i <= 80; i++) { const z = i / 80, p = closed ? Math.cos(2 * Math.PI * q * z) : Math.sin(2 * Math.PI * q * z); d += (i ? "L" : "M") + (30 + z * (L - 30)).toFixed(1) + "," + (55 + sg * p * 24).toFixed(1); } return d; };
      put("path", { d: wave(1), class: "p-wave" }); put("path", { d: wave(-1), class: "p-wave" });
      put("path", { d: `M30,24H${L}M30,86H${L}` + (closed ? "M30,24V86" : ""), class: "p-wall" });
      put("text", { x: 30, y: 14, class: "b-unit" }, closed ? "mouthpiece: closed" : "open"); put("text", { x: L, y: 14, "text-anchor": "end", class: "b-unit" }, "open");
      const a = parts(), bw = (w - 60) / 9;
      a.forEach((v, i) => { const h = Math.max(1.5, v * 70), x = 30 + i * bw; put("rect", { x: x + 3, y: 200 - h, width: bw - 8, height: h, class: v ? "p-bar" : "p-none" }); put("text", { x: x + bw / 2 - 1, y: 216, "text-anchor": "middle", class: "b-unit" }, i + 1 + "×"); });
      put("text", { x: 30, y: 116, class: "b-unit" }, "what the note is made of");
      view.replaceChildren(s);
      const f = now(), n = note(f);
      say.textContent = `${f.toFixed(1)} Hz, about ${n.name}` + (n.cents ? ` ${n.cents > 0 ? "+" : "−"}${Math.abs(n.cents)} cents` : "") + ". " + (over ? (closed ? "Blown over, a pipe closed at one end jumps to three times the pitch: a twelfth." : "Blown over, an open pipe jumps to twice the pitch: an octave.") : closed ? "The even overtones are missing. That is the hollow sound." : "Same length, but an octave higher, and every overtone is there.");
      kind.textContent = closed ? "Open the closed end (like a flute)" : "Close one end (like a clarinet)"; reg.textContent = over ? "Back to the low note" : "Blow over";
      if (playing) { playing.osc.frequency.setTargetAtTime(f, ctx.currentTime, 0.02); playing.osc.setPeriodicWave(timbre()); }
    }
    const timbre = () => { const a = parts(), re = new Float32Array(a.length + 1), im = new Float32Array(a.length + 1); a.forEach((v, i) => { im[i + 1] = v; }); return ctx.createPeriodicWave(re, im); };
    function stop() { if (!playing) return; const { osc, gain } = playing; gain.gain.cancelScheduledValues(ctx.currentTime); gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04); osc.stop(ctx.currentTime + 0.3); playing = null; play.textContent = "Play"; }
    play.addEventListener("click", () => {
      if (playing) return stop();
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume();
      const osc = ctx.createOscillator(), gain = ctx.createGain(); osc.frequency.value = now(); osc.setPeriodicWave(timbre());
      gain.gain.value = 0; gain.gain.setTargetAtTime(0.16, ctx.currentTime, 0.05); osc.connect(gain).connect(ctx.destination); osc.start();
      playing = { osc, gain }; play.textContent = "Stop";
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
    kind.addEventListener("click", () => { closed = !closed; paint(); }); reg.addEventListener("click", () => { over = !over; paint(); });
    for (const s of [len, temp]) s.input.addEventListener("input", paint);
    box.replaceChildren(view, say, el("div", { class: "drag-in" }, len.wrap, temp.wrap), el("div", { class: "nest-buttons" }, play, reg, kind));
    paint(); window.addEventListener("resize", paint);
  }

  /* ---- 4. spider's thread ---- */
  function silk(box) {
    let heavy = false, energy = false, table = "orb", frame = 0;
    const view = el("div"), say = el("p", { class: "drag-say", "aria-live": "polite" }), model = el("div", { hidden: true });
    const choice = (label, options, set) => {
      const row = el("div", { class: "silk-pick", role: "group", "aria-label": label }, el("span", { text: label }));
      options.forEach(([text, value], i) => {
        const b = el("button", { type: "button", class: "calc-btn ghost", text, "aria-pressed": String(i === 0) });
        b.addEventListener("click", () => { set(value); [...row.querySelectorAll("button")].forEach((o) => o.setAttribute("aria-pressed", String(o === b))); run(); });
        row.append(b);
      });
      return row;
    };
    const all = () => THREADS[table].map((t) => thread(t, heavy)), value = (t) => (energy ? t.J : t.kg);
    const kilos = (x) => (x < 1 ? `${Math.round(x * 100) * 10} g` : `${x.toFixed(1)} kg`);
    function paint(k) {                                                               // k: 0 nothing hangs, 1 the thread is about to break
      const W = Math.max(280, Math.min(640, box.clientWidth - 40)), small = W < 460, L = 120, top = 26, ts = all(), most = Math.max(...ts.map(value)), col = W / 4;
      const s = svg("svg", { viewBox: `0 0 ${W} 300`, class: "beam-view silk-view", role: "img", "aria-label": ts.map((t) => `${t.name}: ${energy ? t.J.toFixed(2) + " joule" : kilos(t.kg)}, ${t.strain} percent longer`).join(". ") });
      const put = (t, a, x) => { const e = svg(t, a); if (x) e.textContent = x; s.append(e); };
      put("path", { d: `M4,${top}H${W - 4}`, class: "p-wall" }); put("path", { d: `M4,${top + L}H${W - 4}`, class: "silk-mark" });
      put("text", { x: col, y: top + L - 5, "text-anchor": "middle", class: "b-unit" }, small ? "" : "length before");
      ts.forEach((t, i) => {
        const x = col * (i + 0.5), y = top + L * (1 + t.strain / 100 * k), r = 34 * Math.sqrt(value(t) / most) * Math.sqrt(k);
        put("text", { x, y: 15, "text-anchor": "middle", class: "b-unit" }, small && i === 0 ? "Spider" : t.name);
        put("path", { d: `M${x},${top}V${y}`, class: i ? "silk-line" : "silk-line is-silk", "stroke-width": (4.5 * t.mm / 0.11).toFixed(2) });
        put(energy ? "circle" : "rect", energy ? { cx: x, cy: y + r, r, class: i ? "silk-load" : "silk-load is-silk" } : { x: x - r, y, width: 2 * r, height: 2 * r, rx: 3, class: i ? "silk-load" : "silk-load is-silk" });
        put("text", { x, y: 268, "text-anchor": "middle", class: "silk-num" }, energy ? `${(t.J * k * (k < 1 ? k : 1)).toFixed(2)} J` : kilos(t.kg * k));
        put("text", { x, y: 288, "text-anchor": "middle", class: "b-unit" }, small ? `+${t.strain} %` : `${t.strain} % longer`);
      });
      view.replaceChildren(s);
    }
    function run() {
      const ts = all(), [a, b] = ts, x = value(a) / value(b), times = (r) => (r >= 10 ? Math.round(r) : r.toFixed(1));
      const order = ts.slice().sort((p, q) => value(q) - value(p)), best = order[0].name;
      say.textContent = energy
        ? `One metre of the spider's thread takes ${a.J.toFixed(1)} J before it breaks. That is a tennis ball at ${Math.round(a.kmh)} km/h. The steel stops one at ${Math.round(b.kmh)} km/h. ${best === a.name ? "Here the spider beats all three" : best + " takes the most"}, because its thread gives way and keeps pulling.`
        : x < 1 ? `Equally thick, the steel holds ${times(1 / x)} times as much as the spider's thread. ${best} holds the most.`
        : `Equally heavy, the spider's thread holds ${times(x)} times as much as the steel, because steel is six times as dense and the wire gets thinner. ${best} still holds the most.`;
      cancelAnimationFrame(frame);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return paint(1);
      const t0 = performance.now(), step = (now) => { const k = Math.min(1, Math.max(0, (now - t0) / 1100)); paint(k); if (k < 1) frame = requestAnimationFrame(step); };
      frame = requestAnimationFrame(step);
    }
    const ask = el("p", { class: "play-q", text: "A spider's thread and a steel wire, equally thick. Which one holds more weight?" }), opts = el("div", { class: "play-opts guess-opts" });
    ["The spider's thread", "The steel wire", "About the same"].forEach((t, i) => {
      const b = el("button", { type: "button", text: t });
      b.addEventListener("click", () => {
        [...opts.children].forEach((o, j) => { o.disabled = true; o.classList.add(j === 1 ? "is-right" : j === i ? "is-wrong" : "is-off"); });
        ask.textContent = (i === 1 ? "Yes, the steel. " : "No, the steel. ") + "So where does \"stronger than steel\" come from? Make them equally heavy, then throw something at them.";
        model.hidden = false; run();
      });
      opts.append(b);
    });
    model.append(choice("The threads are", [["equally thick", false], ["equally heavy", true]], (v) => { heavy = v; }), choice("What counts is", [["the weight it holds", false], ["the energy it takes", true]], (v) => { energy = v; }),
      choice("Numbers for", [["a golden orb spider", "orb"], ["a garden spider", "garden"]], (v) => { table = v; }), view, say);
    box.replaceChildren(ask, opts, model);
    let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { if (!model.hidden) { cancelAnimationFrame(frame); paint(1); } }, 150); });
  }

  document.querySelectorAll("[data-fun=silk]").forEach(silk); document.querySelectorAll("[data-fun=car]").forEach(car); document.querySelectorAll("[data-fun=pipe]").forEach(pipe);
  const g = document.querySelector("[data-fun=gold]");
  if (g) fetch("/assets/fun/gold.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => gold(g, d)).catch(() => { g.textContent = "The prices could not be loaded. Please reload the page."; });
})(typeof window !== "undefined" ? window : globalThis);
