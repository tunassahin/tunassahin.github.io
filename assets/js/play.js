/* "Read the beam": five beams from SketchBench, the visitor against a real model's recorded answers.
   Needs calc-common.js. Data: assets/play/beams.json, written by tools/play_data.py from the raw run. */
(function (root) {
  "use strict";
  const TOL = 0.02;                       // the benchmark's own tolerance

  /* ---- statics ---- */
  function solve(b) {
    const W = b.loads.reduce((s, l) => s + l[0], 0);
    const RB = b.loads.reduce((s, l) => s + l[0] * l[1], 0) / b.span, RA = W - RB;
    const M = (x) => RA * x - b.loads.reduce((s, l) => s + (l[1] < x ? l[0] * (x - l[1]) : 0), 0);
    let at = b.loads[0][1];
    for (const l of b.loads) if (M(l[1]) > M(at) + 1e-9) at = l[1];
    return { W, RA, RB, M, at, Mmax: M(at) };
  }
  const near = (got, want, tol = TOL) => Math.abs(got - want) <= tol * Math.abs(want) + 1e-9;
  const num = (v) => String(+v.toFixed(2));

  /* Wrong options are the mistakes people make, so that each one can say what went wrong. */
  function options(b, s) {
    const opts = [{ v: s.RB, ok: true }];
    const add = (v, why) => {
      if (opts.length < 4 && v > 0 && opts.every((o) => Math.abs(o.v - v) > 0.05 * s.W)) opts.push({ v, why });
    };
    if (b.slip) add(b.ai[0], b.slip);
    add(s.RA, "That is support A's share. Taking moments about A gives B.");
    if (b.loads.length > 1) {
      let prev = 0, m = 0;
      for (const [p, x] of b.loads) { m += p * (x - prev); prev = x; }
      add(m / b.span, "The dimensions are chained: each one starts where the last one ended, so distances from A add up.");
      const last = b.loads[b.loads.length - 1];
      add((s.RB * b.span - last[0] * last[1]) / b.span, "That leaves out the " + last[0] + " kN load.");
    }
    add(s.W / 2, "That is half of the total. The supports share equally only when the loads are balanced.");
    add(s.W, "That is the whole load. Support A carries some of it.");
    for (const f of [0.75, 1.25, 1.5, 0.5]) add(s.RB * f, "Not quite. Each load counts with its distance from A, then divide by the span.");
    return opts;
  }
  root.BeamPlay = { solve, options, near };
  if (typeof document === "undefined") return;

  const { el, svg } = root.Calc;
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---- drawing ---- */
  function canvas(b, w, h, X, top) {              // the sheet, the beam and its supports
    const g = svg("svg", { viewBox: `0 0 ${w} ${h}`, class: "beam-view", role: "img",
      "aria-label": `Beam of ${b.span} m, pin at A, roller at B. ` + b.loads.map((l) => `${l[0]} kN at ${l[1]} m from A`).join(", ") + "." });
    const put = (tag, a, text) => { const e = svg(tag, a); if (text !== undefined) e.textContent = text; g.append(e); return e; };
    const arrow = (x, y0, y1, cls) => {
      const d = Math.sign(y1 - y0);
      put("line", { x1: x, x2: x, y1: y0, y2: y1 - 7 * d, class: "b-arrow " + cls });
      put("path", { d: `M${x},${y1}l-5,${-10 * d}h10z`, class: "b-head " + cls });
    };
    put("line", { x1: X(0), x2: X(b.span), y1: top, y2: top, class: "b-beam" });
    put("path", { d: `M${X(0)},${top + 3}l-9,15h18z`, class: "b-sup" });
    put("circle", { cx: X(b.span), cy: top + 10, r: 7, class: "b-sup" });
    put("text", { x: X(0) - 15, y: top + 17, "text-anchor": "end", class: "b-name" }, "A");
    put("text", { x: X(b.span) + 15, y: top + 17, class: "b-name" }, "B");
    return { g, put, arrow };
  }
  /* Six loads close together, or dimensions from both ends. Six loads need 520 px, so a phone scrolls that one sideways. */
  function drawDense(b, width) {
    const w = Math.max(b.kind === "crowded" ? 520 : 280, Math.min(width, 680)), m = 34, X = (x) => m + x / b.span * (w - 2 * m), top = 104;
    const k = b.loads.length - (b.fromB || 0), rows = [];
    if (b.fromB) {
      const left = b.loads.slice(0, k).map((l) => [0, l[1]]), right = b.loads.slice(k).reverse().map((l) => [l[1], b.span]);
      for (let i = 0; i < Math.max(left.length, right.length); i++) {
        const p = left[i], q = right[i];
        if (p && q && p[1] <= q[0]) rows.push([p, q]); else { if (p) rows.push([p]); if (q) rows.push([q]); }
      }
      rows.push([[0, b.span]]);
    }
    const h = b.fromB ? top + 36 + 27 * rows.length : top + 98, { g, put, arrow } = canvas(b, w, h, X, top);
    if (w > width) { g.style.width = w + "px"; g.style.maxWidth = "none"; }
    const level = (xs, gap) => { const last = []; return xs.map((x) => { let i = 0; while (last[i] !== undefined && x - last[i] < gap) i++; last[i] = x; return i; }); };
    const up = level(b.loads.map((l) => X(l[1])), 46);
    b.loads.forEach(([p, x], i) => { arrow(X(x), 58 - 18 * up[i], top - 4, "load"); put("text", { x: X(x), y: 52 - 18 * up[i], "text-anchor": "middle", class: "b-load" }, p + " kN"); });
    if (b.fromB) {
      rows.forEach((row, i) => row.forEach(([p, q]) => {
        const y = top + 40 + 27 * i;
        for (const x of [p, q]) put("line", { x1: X(x), x2: X(x), y1: top + 24, y2: y + 5, class: "b-dim faint" });
        put("line", { x1: X(p), x2: X(q), y1: y, y2: y, class: "b-dim" });
        for (const x of [p, q]) put("line", { x1: X(x) - 4, x2: X(x) + 4, y1: y + 4, y2: y - 4, class: "b-dim" });
        put("text", { x: (X(p) + X(q)) / 2, y: y - 5, "text-anchor": "middle", class: "b-dimt" }, num(q - p));
      }));
    } else {
      const yd = top + 34, st = [0, ...b.loads.map((l) => l[1]), b.span], mid = st.slice(1).map((x, i) => (X(x) + X(st[i])) / 2);
      for (const x of st) put("line", { x1: X(x), x2: X(x), y1: yd - 6, y2: yd + 6, class: "b-dim" });
      put("line", { x1: X(0), x2: X(b.span), y1: yd, y2: yd, class: "b-dim" });
      level(mid, 29).forEach((v, i) => put("text", { x: mid[i], y: yd + 19 + 14 * v, "text-anchor": "middle", class: "b-dimt" }, num(st[i + 1] - st[i])));
    }
    put("text", { x: 2, y: h - 4, class: "b-unit" }, "distances in m");
    return g;
  }
  function draw(b, s, width, solved) {
    if (b.kind === "crowded" || b.kind === "baselines") return drawDense(b, width);
    const w = Math.max(280, Math.min(width, 680)), m = 34, X = (x) => m + x / b.span * (w - 2 * m);
    const top = 92, h = solved ? 312 : b.kind === "missing" ? 204 : 176;
    const { g, put, arrow } = canvas(b, w, h, X, top);
    let up = false;
    b.loads.forEach(([p, x], i) => {        // neighbours closer than a label: every second one goes up, the low one steps aside
      const close = (j) => b.loads[j] && Math.abs(X(b.loads[j][1]) - X(x)) < 50;
      up = close(i - 1) ? !up : false;
      const taken = close(i - 1) && b.loads[i - 2] && X(x) - X(b.loads[i - 2][1]) < 72;      // the low label two places back
      const left = !up && close(i + 1) && !taken, right = !up && !left && close(i - 1);
      arrow(X(x), up ? 28 : 46, top - 4, "load");
      put("text", { x: X(x) + (left ? 5 : right ? -5 : 0), y: up ? 22 : 40, "text-anchor": left ? "end" : right ? "start" : "middle", class: "b-load" }, p + " kN");
    });
    if (b.note) put("text", { x: 2, y: 9, class: "b-note" }, (w < 360 ? b.note.replace(/Section: |Material: /g, "") : b.note).replace(/\n/g, " · "));
    const yd = top + 48, st = [0, ...b.loads.map((l) => l[1]), b.span];
    for (const x of st) put("line", { x1: X(x), x2: X(x), y1: yd - 6, y2: yd + 6, class: "b-dim" });
    put("line", { x1: X(0), x2: X(b.span), y1: yd, y2: yd, class: "b-dim" });
    let low = false; const lows = [];
    for (let i = 1; i < st.length; i++) {
      if (b.kind === "missing" && i - 1 === b.blank) { low = false; continue; }          // this step has no number on the drawing
      low = i > 1 && (X(st[i]) - X(st[i - 2])) / 2 < 26 ? !low : false;
      if (low) lows.push((X(st[i - 1]) + X(st[i])) / 2);
      put("text", { x: (X(st[i - 1]) + X(st[i])) / 2, y: yd + (low ? 33 : 20), "text-anchor": "middle", class: "b-dimt" }, num(st[i] - st[i - 1]));
    }
    if (b.kind === "missing") {
      for (const x of [0, b.span]) put("line", { x1: X(x), x2: X(x), y1: yd + 30, y2: yd + 42, class: "b-dim" });
      put("line", { x1: X(0), x2: X(b.span), y1: yd + 36, y2: yd + 36, class: "b-dim" });
      put("text", { x: (X(0) + X(b.span)) / 2, y: yd + 55, "text-anchor": "middle", class: "b-dimt" }, num(b.span));
    }
    const right = lows.some((x) => x < 100) && !lows.some((x) => x > w - 100);      // out of the way of a lowered number
    const under = lows.length && !solved && b.kind !== "missing" ? 14 : 0;
    if (under) g.setAttribute("viewBox", `0 0 ${w} ${h + under}`);
    put("text", { x: right && !under ? w - 2 : 2, "text-anchor": right && !under ? "end" : "start", y: yd + (b.kind === "missing" ? 56 : 34) + under, class: "b-unit" }, "distances in m");
    if (solved) {
      const y0 = 206, H = 72, Y = (v) => y0 + v / s.Mmax * H;
      const pts = [0, ...b.loads.map((l) => l[1]), b.span];
      put("path", { d: pts.map((x, i) => (i ? "L" : "M") + X(x) + "," + Y(s.M(x))).join("") + "Z", class: "b-moment" });
      put("text", { x: X(0), y: y0 - 7, class: "b-unit" }, "bending moment");
      const far = X(s.at) > w * 0.6;
      put("circle", { cx: X(s.at), cy: Y(s.Mmax), r: 4, class: "b-peak" });
      put("text", { x: X(s.at), y: Y(s.Mmax) + 20, "text-anchor": far ? "end" : X(s.at) < w * 0.4 ? "start" : "middle", class: "b-peakt" }, num(s.Mmax) + " kN·m");
    }
    return g;
  }

  /* ---- game ---- */
  function mount(box, data) {
    let hard = false, seen = new Set(), round, k, mine, ai, view, last = null;
    // the question is about support B, so only beams where the model's B is wrong; both sets, plain drawings only
    const slips = [...data.beams, ...data.hard.beams.filter((b) => b.kind === "almost")].filter((b) => b.slip && !near(b.ai[0], solve(b).RB));

    const pick = (f) => {
      let c = data.beams.filter((b) => f(b) && !seen.has(b.id) && (b.slip || !b.note));      // a noted drawing repeats its original
      if (!c.length) { seen = new Set(); c = data.beams.filter((b) => f(b) && (b.slip || !b.note)); }
      const b = c[Math.floor(Math.random() * c.length)]; seen.add(b.id); return b;
    };
    function start(focus) {
      const n = (i) => (b) => b.loads.length === i && !b.slip;
      round = [pick(n(1)), pick(n(2)), pick(n(2)), pick(n(3))];
      let left = slips.filter((b) => !seen.has(b.id)); if (!left.length) left = slips;
      const b = left[Math.floor(Math.random() * left.length)]; seen.add(b.id); round.push(b);
      k = 0; mine = 0; ai = 0; ask(focus);
    }
    const aiRight = (b, s) => !!b.ai && !b.slip && near(b.ai[0], s.RB) && near(b.ai[1], s.Mmax);

    function frame(b, s, solved) {
      view = el("div", { class: "play-view" }); last = [b, s, solved];
      view.append(draw(b, s, box.clientWidth - 40, solved));
      return view;
    }
    function ask(focus) {
      const b = round[k], s = solve(b);
      box.textContent = "";
      const q = el("p", { class: "play-q", tabindex: "-1", text: hard ? "What does support B carry, and what is the largest bending moment?" : "How much does support B carry?" });
      box.append(el("div", { class: "play-top" },
        el("span", { text: `Beam ${k + 1} of ${round.length}` }),
        el("span", { text: b.slip ? (b.kind ? "From the hard set. The model got this one wrong" : "The model got this one wrong") : "" }),
        el("span", { text: `You ${mine} · AI ${ai}` })), frame(b, s, false), q);
      if (hard) {
        const f = el("form", { class: "play-form" });
        const field = (label, unit) => { const i = el("input", { type: "text", inputmode: "decimal", required: true, autocomplete: "off" }); f.append(el("label", {}, el("span", { text: `${label} (${unit})` }), i)); return i; };
        const r = field("Reaction at B", "kN"), m = field("Largest moment", "kN·m");
        f.append(el("button", { class: "calc-btn", type: "submit", text: "Check" }));
        f.addEventListener("submit", (e) => {
          e.preventDefault();
          const v = [r, m].map((i) => parseFloat(i.value.replace(",", ".")));
          const a = near(v[0], s.RB, 0.005), c = near(v[1], s.Mmax, 0.005);
          reveal(b, s, a && c, a && c ? "" : a ? "The reaction is right, the moment is not." : c ? "The moment is right, the reaction is not." : "Neither is within 0.5 %.");
        });
        box.append(f);
      } else {
        const list = el("div", { class: "play-opts" });
        for (const o of options(b, s).sort((x, y) => x.v - y.v)) {
          const btn = el("button", { type: "button", text: num(o.v) + " kN" });
          btn.addEventListener("click", () => reveal(b, s, !!o.ok, o.why || ""));
          list.append(btn);
        }
        box.append(list);
      }
      const t = el("button", { type: "button", class: "play-link", text: hard ? "Switch to multiple choice" : "Too easy? Give both numbers, like the model had to" });
      t.addEventListener("click", () => { hard = !hard; ask(true); });
      box.append(t);
      if (focus) q.focus({ preventScroll: true });
    }
    function reveal(b, s, ok, why) {
      const right = aiRight(b, s);
      if (ok) mine++; if (right) ai++;
      box.textContent = "";
      const sum = b.loads.map((l) => `${l[0]} × ${num(l[1])}`).join(" + ");
      const head = el("p", { class: "play-q", tabindex: "-1" }, el("b", { class: ok ? "yes" : "no", text: ok ? "Right. " : "No. " }), document.createTextNode(why));
      box.append(el("div", { class: "play-top" }, el("span", { text: `Beam ${k + 1} of ${round.length}` }), el("span", { text: `You ${mine} · AI ${ai}` })),
        frame(b, s, true), head,
        el("p", { class: "play-work", text: `B = (${sum}) ÷ ${b.span} = ${num(s.RB)} kN. The largest moment is under the load at ${num(s.at)} m: ${num(s.Mmax)} kN·m.` }),
        el("p", { class: "play-ai", text: `${data.model}: ` + (b.ai ? `${num(b.ai[0])} kN and ${num(b.ai[1])} kN·m, ${right ? "both right" : "wrong"}.` : "no answer.") + (!right && b.slip ? " " + b.slip : "") }));
      const next = el("button", { class: "calc-btn", type: "button", text: k + 1 < round.length ? "Next beam" : "See the score" });
      next.addEventListener("click", () => { k++; if (k < round.length) ask(true); else end(); });
      box.append(next); head.focus({ preventScroll: true });
    }
    function end() {
      box.textContent = ""; last = null;
      const n = round.length;
      const line = mine > ai ? "You beat it." : mine === ai ? "A draw." : "It beat you this time.";
      const h = el("p", { class: "play-score", tabindex: "-1", text: `You ${mine}, AI ${ai}. ${line}` });
      const again = el("button", { class: "calc-btn", type: "button", text: "Five more beams" });
      again.addEventListener("click", () => start(true));
      box.append(h,
        el("p", { class: "play-work", text: hard ? "Same rule for both of you: two numbers, each within 2 %."
          : "You had four choices and one number to find. The model had no choices and had to give two. For the same test, switch to both numbers." }),
        el("p", { class: "play-work", text: `${data.model} got ${data.right} of ${data.total} drawings of this kind right, and ${data.hard.right} of ${data.hard.total} harder ones.` }),
        el("div", { class: "nest-buttons" }, again, el("a", { class: "calc-btn ghost", href: "/projects/engineering-ai-evals/", text: "How the test works" })));
      h.focus({ preventScroll: true });
    }
    let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { if (last && view.isConnected) view.replaceChildren(draw(last[0], last[1], box.clientWidth - 40, last[2])); }, 120); });
    start(false);
  }

  /* ---- every answer as a square; a tap shows the drawing and what the model said ---- */
  function map(box, data) {
    const hard = box.dataset.map === "hard", set = hard ? data.hard : data;
    const rows = hard
      ? [["Almost symmetrical", "almost"], ["One dimension missing", "missing"], ["Six loads, many short steps", "crowded"], ["Dimensions from both ends", "baselines"]]
        .map(([name, kind]) => [name, set.beams.filter((b) => b.kind === kind)])
      : [["Original", /\d$/], ["One load changed", /-p$/], ["With a note that doesn't matter", /-d$/]].map(([name, re]) => [name, set.beams.filter((b) => re.test(b.id))]);
    const show = el("div", { class: "map-show" });
    let on = null;
    function pick(b, cell) {
      const s = solve(b), right = !b.slip;
      if (on) on.removeAttribute("aria-pressed"); on = cell; cell.setAttribute("aria-pressed", "true");
      const fig = el("div", { class: "map-fig" }, draw(b, s, box.clientWidth - 40, false));
      show.replaceChildren(fig, ...(b.kind === "crowded" && box.clientWidth < 560 ? [el("p", { class: "map-name", text: "Slide the drawing sideways to see B." })] : []),
        el("p", { class: "play-ai", text: `${data.model}: ${num(b.ai[0])} kN and ${num(b.ai[1])} kN·m, ${right ? "both right." : `wrong. Correct: ${num(s.RB)} kN and ${num(s.Mmax)} kN·m. ${b.slip}`}` }));
    }
    box.textContent = "";
    let first;
    for (const [name, beams] of rows) {
      const row = el("div", { class: "map-row" + (hard ? " forty" : ""), role: "group", "aria-label": name });
      beams.forEach((b, i) => {
        const bad = !!b.slip;
        const c = el("button", { type: "button", class: bad ? "bad" : null, "aria-label": `Beam ${i + 1}, ${bad ? "wrong" : "right"}`, tabindex: bad || i === 0 ? null : "-1" });
        c.addEventListener("click", () => pick(b, c)); row.append(c);
        if (bad && (!first || b.id === box.dataset.first)) first = [b, c];
      });
      row.addEventListener("keydown", (e) => {
        const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], t = d && (d > 0 ? document.activeElement.nextElementSibling : document.activeElement.previousElementSibling);
        if (t) { e.preventDefault(); t.focus(); }
      });
      box.append(el("p", { class: "map-name" }, el("b", { text: name }), document.createTextNode(` ${beams.filter((b) => !b.slip).length} of ${beams.length}`)), row);
    }
    box.append(show); if (first) pick(...first);
  }

  /* ---- a beam to drag: the load follows the pointer, everything else follows the load ---- */
  function drag(box) {
    const b = { span: 6, loads: [[10, 2]] };
    const view = el("div", { class: "drag-view" }), say = el("p", { class: "drag-say" });
    const size = el("input", { type: "range", min: 2, max: 20, step: 1, value: 10, "aria-label": "Load in kN" });
    const pos = el("input", { type: "range", min: 0.1, max: 5.9, step: 0.1, value: 2, "aria-label": "Distance from A in m" });
    const width = () => Math.max(280, Math.min(box.clientWidth - 40, 680));
    function paint() {
      const s = solve(b), x = b.loads[0][1];
      const g = draw(b, s, width(), true), w = width(), X = (v) => 34 + v / b.span * (w - 68);
      for (const [v, at, name] of [[s.RA, 0, "A"], [s.RB, b.span, "B"]]) {       // the supports push back in proportion
        const h = 6 + 34 * v / 20, e = svg("rect", { x: X(at) - 5, y: 92 - h - 3, width: 10, height: h, class: "b-push" }); g.append(e);
        const t = svg("text", { x: X(at), y: 92 - h - 9, "text-anchor": "middle", class: "b-pusht" }); t.textContent = num(v); g.append(t);
      }
      view.replaceChildren(g);
      say.textContent = `A carries ${num(s.RA)} kN, B carries ${num(s.RB)} kN. ` + (Math.abs(x - 3) < 0.05 ? "In the middle they share it equally, and the bending is at its worst." : x < 3 ? "The load is nearer to A, so A carries more." : "The load is nearer to B, so B carries more.");
    }
    const set = (x) => { b.loads[0][1] = Math.min(5.9, Math.max(0.1, Math.round(x * 10) / 10)); pos.value = b.loads[0][1]; paint(); };
    const move = (e) => { const r = view.getBoundingClientRect(), w = width(), shown = Math.min(r.width, 680), left = r.left + (r.width - shown) / 2; set(((e.clientX - left) / shown * w - 34) / (w - 68) * b.span); };
    view.addEventListener("pointerdown", (e) => { view.setPointerCapture(e.pointerId); move(e); });
    view.addEventListener("pointermove", (e) => { if (view.hasPointerCapture(e.pointerId)) move(e); });
    pos.addEventListener("input", () => set(+pos.value));
    size.addEventListener("input", () => { b.loads[0][0] = +size.value; paint(); });
    box.textContent = "";
    box.append(view, say, el("div", { class: "drag-in" }, el("label", {}, el("span", { text: "Where" }), pos), el("label", {}, el("span", { text: "How heavy" }), size)));
    paint(); window.addEventListener("resize", paint);
  }

  document.querySelectorAll("[data-drag]").forEach(drag);
  const boxes = [...document.querySelectorAll("[data-play], [data-map]")];
  if (boxes.length) fetch("/assets/play/beams.json?v=2").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => boxes.forEach((box) => (box.hasAttribute("data-map") ? map : mount)(box, d)))
    .catch(() => boxes.forEach((box) => { box.textContent = "The beams could not be loaded. Please reload the page."; }));
})(typeof window !== "undefined" ? window : globalThis);
