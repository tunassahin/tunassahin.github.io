/* Go/no-go calculator: a line-by-line port of gonogo/formula.py, question.py and gauge.py in the go-no-go
   repository. tools/check_eval_calculators.py compares the two on the example questions and on random ones. */
(function (root) {
  "use strict";

  /* ---------------- formulas: parse, evaluate, print, and one mistake at a time ---------------- */
  const FUNCTIONS = { sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, ln: Math.log, tanh: Math.tanh, abs: Math.abs };
  const TOKEN = /\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|([A-Za-z_]\w*)|(\*\*|[-+*/^()]))/y;

  function tokens(text) {
    const out = []; let at = 0; text = text.trim();
    while (at < text.length) {
      TOKEN.lastIndex = at;
      const m = TOKEN.exec(text);
      if (!m) throw new Error(`I can't read '${text.slice(at)}' in '${text}'`);
      out.push(m[1] ? ["num", m[1]] : m[2] ? ["name", m[2]] : ["op", m[3] === "**" ? "^" : m[3]]);
      at = TOKEN.lastIndex;
    }
    return out;
  }

  function parse(text) {
    const toks = tokens(text); let at = 0;
    const peek = (...ops) => at < toks.length && toks[at][0] === "op" && ops.includes(toks[at][1]);
    const take = () => { if (at >= toks.length) throw new Error(`'${text}' stops too early`); return toks[at++]; };
    function add() { let a = mul(); while (peek("+", "-")) { const op = take()[1]; a = ["bin", op, a, mul()]; } return a; }
    function mul() { let a = unary(); while (peek("*", "/")) { const op = take()[1]; a = ["bin", op, a, unary()]; } return a; }
    function unary() { if (peek("-")) { take(); return ["neg", unary()]; } return power(); }
    function power() { const a = atom(); if (peek("^")) { take(); return ["bin", "^", a, unary()]; } return a; }
    function atom() {
      const [kind, s] = take();
      if (kind === "num") return ["num", parseFloat(s)];
      if (kind === "name") {
        if (peek("(")) {
          if (!Object.hasOwn(FUNCTIONS, s)) throw new Error(`there is no function '${s}'; use ${Object.keys(FUNCTIONS).join(", ")}`);
          take(); const a = add(); close(); return ["call", s, a];
        }
        return ["name", s];
      }
      if (s === "(") { const a = add(); close(); return a; }
      throw new Error(`unexpected '${s}' in '${text}'`);
    }
    function close() { if (!peek(")")) throw new Error(`a bracket is not closed in '${text}'`); take(); }
    const tree = add();
    if (at < toks.length) throw new Error(`unexpected '${toks[at][1]}' in '${text}'`);
    return tree;
  }

  function evaluate(t, env) {
    if (t[0] === "num") return t[1];
    if (t[0] === "name") { if (!env.has(t[1])) throw new Error(`'${t[1]}' has no value yet`); return env.get(t[1]); }
    let v;
    if (t[0] === "neg") v = -evaluate(t[1], env);
    else if (t[0] === "call") v = FUNCTIONS[t[1]](evaluate(t[2], env));
    else {
      const a = evaluate(t[2], env), b = evaluate(t[3], env), op = t[1];
      v = op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : op === "/" ? a / b : a ** b;
    }
    if (!Number.isFinite(v)) throw new Error(`${show(t)} has no value for these numbers`);
    return v;
  }

  function names(t, out = new Set()) {
    if (t[0] === "name") out.add(t[1]);
    else for (const x of t) if (Array.isArray(x)) names(x, out);
    return out;
  }

  /* 2 -> 2, 0.9382 -> 0.9382, 2.1e11 -> 2.1e11, as %.10g in Python */
  function number(x) {
    if (x === 0) return "0";
    const e = Math.floor(Math.log10(Math.abs(x)) + 1e-12);
    const s = e < -4 || e >= 10 ? x.toExponential(9) : x.toPrecision(10);
    return s.replace(/(\.\d*?)0+(e|$)/, "$1$2").replace(/\.(e|$)/, "$1").replace("e+", "e");
  }

  const LEVEL = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 4 };
  function show(t, level = 0) {
    let s, own;
    if (t[0] === "num") return number(t[1]);
    if (t[0] === "name") return t[1];
    if (t[0] === "call") return `${t[1]}(${show(t[2])})`;
    if (t[0] === "neg") { s = "-" + show(t[1], 3); own = 3; }
    else {
      const op = t[1]; own = LEVEL[op];
      const left = show(t[2], own + (op === "^" ? 1 : 0)), right = show(t[3], own + (op === "-" || op === "/" ? 1 : 0));
      s = own === 1 ? `${left} ${op} ${right}` : `${left}${op}${right}`;
    }
    return own < level ? `(${s})` : s;
  }

  function powerWords(base, e) {
    for (const [value, words] of [[2, `${base} not squared`], [3, `${base} not cubed`], [0.5, "square root left out"], [1 / 3, "cube root left out"]])
      if (Math.abs(e - value) < 1e-12) return words;
    return `power ${number(Math.round(e * 1e4) / 1e4)} of ${base} left out`;
  }

  function slips(t) {
    let out = [];
    if (t[0] === "neg") out = slips(t[1]).map(([w, x]) => [w, ["neg", x]]);
    else if (t[0] === "call") {
      const [, f, a] = t;
      if (f === "sqrt") out.push(["square root left out", a]);
      if (f === "sin" || f === "cos") out.push(["sin and cos mixed up", ["call", f === "sin" ? "cos" : "sin", a]]);
      out.push(...slips(a).map(([w, x]) => [w, ["call", f, x]]));
    } else if (t[0] === "bin") {
      const [, op, a, b] = t;
      if (op === "+" || op === "-") {
        out.push([`${show(b)} left out`, a], [`${show(a)} left out`, op === "+" ? b : ["neg", b]],
          [`wrong sign before ${show(b, 2)}`, ["bin", op === "+" ? "-" : "+", a, b]]);
      } else if (op === "*" || op === "/") {
        for (const [side, other] of [[a, b], [b, a]])
          if ((side[0] === "num" && side[1] !== 1) || (side[0] === "name" && side[1] === "pi"))
            out.push([`${show(side)} left out`, op === "/" && side === a ? ["bin", "/", ["num", 1], b] : other]);
      } else {
        const e = names(b).size ? null : evaluate(b, new Map());
        if (e !== null && e !== 1) out.push([powerWords(show(a, 5), e), a]);
      }
      out.push(...slips(a).map(([w, x]) => [w, ["bin", op, x, b]]));
      if (op !== "^") out.push(...slips(b).map(([w, x]) => [w, ["bin", op, a, x]]));
    }
    return out;
  }

  /* ---------------- the question file ---------------- */
  function merge(steps, changed) {
    const known = steps.map(([n]) => n), out = steps.slice(); let waiting = [];
    for (const [name, tree] of changed) {
      if (known.includes(name)) { out.splice(out.findIndex(([n]) => n === name), 1, ...waiting, [name, tree]); waiting = []; }
      else waiting.push([name, tree]);
    }
    if (waiting.length) throw new Error(`'${waiting[0][0]}' replaces nothing; end the block with a line of the solution`);
    return out;
  }

  const KEY = /^(question|given|steps|answer|tolerance|right|wrong)\s*:\s*(.*)$/i, LINE = /^\s*([A-Za-z_]\w*)\s*=\s*(.+?)\s*$/;

  function read(text) {
    const parts = []; let block = null;
    text.split(/\r?\n/).forEach((raw, i) => {
      const cut = raw.indexOf("#"), body = cut < 0 ? raw : raw.slice(0, cut), note = cut < 0 ? "" : raw.slice(cut + 1).trim();
      if (!body.trim()) return;
      const key = /^\s/.test(body) ? null : body.trim().match(KEY);
      if (key) { block = { key: key[1].toLowerCase(), value: key[2].trim(), lines: [] }; parts.push(block); return; }
      if (!block) throw new Error(`line ${i + 1}: start with a key such as 'question:'`);
      if (block.key === "question") { block.value = `${block.value} ${body.trim()}`.trim(); return; }
      const m = body.match(LINE);
      if (!m) throw new Error(`line ${i + 1}: expected 'name = formula', got '${body.trim()}'`);
      block.lines.push([i + 1, m[1], m[2], note]);
    });
    function one(name, other) {
      const found = parts.filter((p) => p.key === name);
      if (found.length > 1) throw new Error(`'${name}:' appears twice`);
      if (!found.length && !other) throw new Error(`'${name}:' is missing`);
      return found[0] || other;
    }
    const at = (no, f) => { try { return f(); } catch (e) { throw new Error(`line ${no}: ${e.message}`); } };
    const given = new Map(), notes = new Map();
    for (const [no, name, formula, note] of one("given").lines) {
      const tree = at(no, () => parse(formula));
      if (names(tree).size) throw new Error(`line ${no}: a given is a number, '${formula}' is not`);
      given.set(name, at(no, () => evaluate(tree, new Map()))); notes.set(name, note);
    }
    const lines = (b) => b.lines.map(([no, name, formula]) => {
      if (given.has(name) || name === "pi") throw new Error(`line ${no}: '${name}' is already a given`);
      return [name, at(no, () => parse(formula))];
    });
    const steps = lines(one("steps")), known = steps.map(([n]) => n);
    if (new Set(known).size < known.length) throw new Error("a name is calculated twice in 'steps:'; give the second one its own name");
    const [answer, ...rest] = one("answer").value.split(",");
    if (!known.includes(answer.trim())) throw new Error(`the answer '${answer.trim()}' is not one of the steps`);
    const m = one("tolerance", { value: "2 %" }).value.match(/^([\d.]+)\s*(%?)$/);
    if (!m || !(parseFloat(m[1]) > 0)) throw new Error("write the tolerance like '2 %' or '0.02'");
    const routes = { right: [], wrong: [] };
    for (const p of parts) if (routes[p.key]) {
      if (!p.lines.length) throw new Error(`'${p.key}: ${p.value}' has no lines`);
      try { routes[p.key].push([p.value, merge(steps, lines(p))]); } catch (e) { throw new Error(`'${p.key}: ${p.value}': ${e.message}`); }
    }
    return { text: one("question").value, given, notes, steps, answer: answer.trim(), unit: rest.join(",").trim(),
             tol: parseFloat(m[1]) / (m[2] ? 100 : 1), right: routes.right, wrong: routes.wrong };
  }

  /* ---------------- GO, NO-GO, and a repair ---------------- */
  const PI = [Math.PI, 3.14, 3.1416], NICE = [0.001, 0.002, 0.003, 0.005, 0.01, 0.02, 0.03, 0.05], ROUND = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8];
  const roundSig = (x, digits) => (x === 0 || !Number.isFinite(x) ? x : parseFloat(x.toPrecision(digits)));      // toPrecision rounds halves away from zero

  function solve(steps, given, answer, pi = Math.PI, digits = 0, rounded = null) {
    const env = new Map([["pi", pi], ...given]);
    for (const [name, tree] of steps) {
      let v = evaluate(tree, env);
      if (digits && (!rounded || rounded.has(name))) v = roundSig(v, digits);
      env.set(name, v);
      if (name === answer) return v;
    }
    throw new Error(`'${answer}' is never calculated`);
  }

  const dev = (v, ref) => Math.abs(v / ref - 1);

  function* choices(items) {                                   // all subsets, the small ones first, in the order of itertools
    for (let k = 0; k <= items.length; k++) {
      const pick = Array.from({ length: k }, (_, i) => i);
      for (;;) {
        yield pick.map((i) => items[i]);
        let i = k - 1;
        while (i >= 0 && pick[i] === items.length - k + i) i--;
        if (i < 0) break;
        pick[i]++;
        for (let j = i + 1; j < k; j++) pick[j] = pick[j - 1] + 1;
      }
    }
  }

  function rightAnswers(q, ref, digits) {
    const out = [];
    for (const [label, steps] of [["the solution", q.steps], ...q.right]) {
      const exact = solve(steps, q.given, q.answer), lines = [];
      for (const [name] of steps) { if (name === q.answer) break; lines.push(name); }
      if (lines.length > 12) throw new Error("more than 12 lines before the answer; join some of them");
      let worst = { label: "", kind: "rounding", value: exact, dev: dev(exact, ref) };
      const usesPi = steps.some(([, t]) => names(t).has("pi"));
      for (const pi of usesPi ? PI : PI.slice(0, 1)) for (const some of choices(lines)) for (const last of [false, true]) {
        let v;
        try { v = solve(steps, q.given, q.answer, pi, digits, new Set(last ? [...some, q.answer] : some)); } catch (e) { continue; }
        if (dev(v, ref) > worst.dev) {
          const how = some.length ? [`${some.join(", ")} rounded to ${digits} digits`] : [];
          if (pi !== Math.PI) how.push(`pi = ${pi}`);
          if (last && !some.length) how.push("answer rounded");
          worst = { label: how.join("; "), kind: "rounding", value: v, dev: dev(v, ref) };
        }
      }
      if (label !== "the solution") {
        out.push({ label, kind: "route", value: exact, dev: dev(exact, ref) });
        worst.label = worst.label ? `${label}; ${worst.label}` : label;
      }
      out.push({ ...worst, label: worst.label || "nothing to round" });
    }
    return out.sort((a, b) => b.dev - a.dev);
  }

  function wrongAnswers(q, ref) {
    const out = q.wrong.map(([label, steps]) => { const v = solve(steps, q.given, q.answer); return { label, kind: "method", value: v, dev: dev(v, ref) }; });
    for (let i = 0; i < q.steps.length; i++) {
      const [name, tree] = q.steps[i];
      for (const [what, damaged] of slips(tree)) {
        const steps = q.steps.slice(); steps[i] = [name, damaged];
        let v;
        try { v = solve(steps, q.given, q.answer); } catch (e) { continue; }
        const label = `${name}: ${what}`;
        if (!out.some((r) => r.label === label && r.value === v)) out.push({ label, kind: "slip", value: v, dev: dev(v, ref) });
      }
      if (name === q.answer) break;
    }
    return out.sort((a, b) => a.dev - b.dev);
  }

  function gauge(q, digits = 3) {
    const reference = solve(q.steps, q.given, q.answer);
    if (reference === 0) throw new Error("the answer is 0, so a relative tolerance means nothing");
    const right = rightAnswers(q, reference, digits), wrong = wrongAnswers(q, reference);
    const go = right[0].dev, nogo = wrong.length ? wrong[0].dev : Infinity;
    const refused = right.filter((r) => r.dev > q.tol), passed = wrong.filter((r) => r.dev <= q.tol), window = go < nogo;
    const verdict = !window ? "no window" : refused.length ? "too tight" : passed.length ? "too wide" : "ok";
    let advice = null;
    if (window) {
      const lo = Math.max(go, 1e-4), hi = Math.min(nogo, 0.25);
      if (lo >= hi) advice = roundSig(Math.sqrt(go * nogo), 2);
      else {
        const mid = Math.sqrt(lo * hi), far = (t) => Math.abs(Math.log(t / mid));
        const fits = NICE.filter((t) => go <= t && t < nogo);
        advice = fits.length ? fits.reduce((a, b) => (far(b) < far(a) ? b : a)) : roundSig(mid, 2);
      }
    }
    return { reference, right, wrong, go, nogo, refused, passed, window, verdict, advice };
  }

  function niceValues(x, reach = 3) {
    if (x === 0) return [];
    const out = [], a = Math.abs(x);
    for (let e = Math.floor(Math.log10(a / reach)); e <= Math.floor(Math.log10(a * reach)); e++) for (const m of ROUND) {
      const v = parseFloat(`${m}e${e}`);
      if (a / reach <= v && v <= a * reach && Math.abs(v / a - 1) > 1e-9) out.push(Math.sign(x) * v);
    }
    return out;
  }

  function repair(q, digits = 3, margin = 2) {
    const out = [];
    for (const [name, old] of q.given) {
      if ((q.notes.get(name) || "").toLowerCase().includes("fixed")) continue;
      for (const to of niceValues(old)) {
        let g;
        try { g = gauge({ ...q, given: new Map([...q.given, [name, to]]) }, digits); } catch (e) { continue; }
        if (g.go <= q.tol && g.nogo >= margin * q.tol) out.push({ name, old, to, go: g.go, nogo: g.nogo });
      }
    }
    const far = (c) => Math.round(Math.abs(Math.log(c.to / c.old)) * 1e9) / 1e9;
    return out.sort((a, b) => far(a) - far(b) || b.nogo - a.nogo);
  }

  const api = { parse, evaluate, show, slips, number, read, solve, gauge, repair, roundSig, niceValues };
  if (typeof module !== "undefined") module.exports = api;
  root.GoNoGo = api;

  /* ---------------- page ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, svg, numberField, selectField, results } = root.Calc;
  const pct = (x) => (x === Infinity ? "none" : `${number(roundSig(100 * x, 2))} %`), val = (x) => number(roundSig(x, 4));
  const QUESTIONS = root.GoNoGoQuestions;
  const SAYS = { ok: "This tolerance works. Every right answer is in, every wrong one is out.", "too wide": "Too wide: wrong answers pass.",
    "too tight": "Too tight: right answers are refused.", "no window": "No tolerance can work here. A wrong answer is closer than some right ones." };

  /* the gauge as a picture: distance from the reference on a log scale */
  function picture(g, tol, W) {
    const H = 178, L = 16, R = 16, LOW = 0.008, HIGH = 150, base = 92, narrow = W < 560;
    const X = (p) => L + (W - L - R) * Math.log(Math.min(Math.max(p, LOW), HIGH) / LOW) / Math.log(HIGH / LOW);
    const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "calc-plot gauge", role: "img", "aria-label": `Right answers reach ${pct(g.go)}, the nearest wrong answer is ${pct(g.nogo)} off, the tolerance is ${pct(tol)}` });
    const text = (x, y, t, cls, anchor = "middle") => { const e = svg("text", { x, y, class: cls, "text-anchor": anchor }); e.textContent = t; s.append(e); return e; };
    for (const p of [0.01, 0.1, 1, 10, 100]) { s.append(svg("line", { x1: X(p), x2: X(p), y1: base - 40, y2: base + 44, class: "grid" })); text(X(p), base + 62, `${p} %`, "tick"); }
    s.append(svg("rect", { x: X(LOW), y: base - 24, width: Math.max(0, X(100 * tol) - X(LOW)), height: 48, class: "g-tol" }));
    s.append(svg("rect", { x: X(LOW), y: base - 9, width: Math.max(3, X(100 * g.go) - X(LOW)), height: 18, class: "g-go" }));
    for (const r of g.wrong.slice().reverse()) {
      if (100 * r.dev > HIGH) continue;
      const line = svg("line", { x1: X(100 * r.dev), x2: X(100 * r.dev), y1: base - 20, y2: base + 20, class: r.dev <= tol ? "g-pass" : "g-out" });
      const t = svg("title"); t.textContent = `${pct(r.dev)}: ${r.label}`; line.append(t); s.append(line);
    }
    s.append(svg("line", { x1: X(100 * tol), x2: X(100 * tol), y1: base - 32, y2: base + 32, class: "g-edge" }));
    const side = (x) => (x < W * 0.3 ? "start" : x > W * 0.7 ? "end" : "middle");
    if (g.wrong.length && 100 * g.nogo <= HIGH) {
      const x = X(100 * g.nogo), a = side(x);
      s.append(svg("line", { x1: x, x2: x, y1: 30, y2: base - 20, class: "g-lead" }));
      const name = words(g.wrong[0]).slice(7);
      text(a === "start" ? x - 3 : a === "end" ? x + 3 : x, 22, narrow && name.length > 34 ? name.slice(0, 32) + "…" : name, "mlabel " + (g.nogo <= tol ? "g-bad" : ""), a);
    }
    text(X(100 * tol), base + 82, `tolerance ${pct(tol)}`, "mlabel", side(X(100 * tol)));
    return s;
  }

  /* "s: 3 left out" -> "Wrong: 3 left out, line s" */
  const words = (r) => (r.kind === "slip" ? `Wrong: ${r.label.replace(/^(\w+): (.*)$/, "$2, line $1")}` : (r.kind === "method" ? "Wrong: " : "Right: ") + r.label);

  root.Calc.mount("gonogo", (box) => {
    const pick = selectField("Question", [...QUESTIONS.map(([id, label]) => [id, label]), ["own", "My own"]], QUESTIONS[0][0]);
    const text = el("p", { class: "calc-note g-text" }), grid = el("div", { class: "calc-grid" }), fig = el("div", { class: "calc-figure" }), out = el("div", { class: "calc-out", "aria-live": "polite" });
    const area = el("textarea", { class: "calc-text", rows: 16, spellcheck: "false", "aria-label": "The question as a text file" });
    const own = el("details", { class: "stock-past" }, el("summary", { text: "The question as a text file: change it, or write your own" }), area);
    box.append(el("div", { class: "calc-grid g-pick" }, pick.wrap), text, grid, fig, out, own);
    let q, fields, tolField, timer;

    function build(source) {
      q = read(source);
      text.textContent = q.text.replaceAll("*", "·"); grid.textContent = ""; fields = new Map();
      for (const [name, value] of q.given) {
        const note = (q.notes.get(name) || "").replace(/,?\s*fixed.*$/, ""), m = note.match(/^([^,\s]*)(?:,\s*(.*))?$/), unit = m && m[1].length < 9 ? m[1].replaceAll("*", "·") : "", words = m ? m[2] : note;
        const f = numberField(words ? `${name}, ${words}` : name, number(value), unit);
        f.input.addEventListener("input", update); fields.set(name, f); grid.append(f.wrap);
      }
      tolField = numberField("Tolerance", number(100 * q.tol), "%", { min: 0 });
      tolField.input.addEventListener("input", update); grid.append(tolField.wrap);
      update();
    }

    function fail(e) { fig.textContent = ""; out.textContent = ""; out.append(el("p", { class: "calc-error", text: e.message[0].toUpperCase() + e.message.slice(1) + "." })); }

    function update() {
      let g, fixes, now;
      try {
        const given = new Map([...fields].map(([n, f]) => [n, f.get()]));
        if ([...given.values()].some((v) => !Number.isFinite(v)) || !(tolField.get() > 0)) throw new Error("every field needs a number, and the tolerance has to be above 0");
        now = { ...q, given, tol: tolField.get() / 100 };
        g = gauge(now); fixes = g.verdict === "ok" ? [] : repair(now);
      } catch (e) { fail(e); return; }
      fig.textContent = ""; out.textContent = "";
      fig.append(picture(g, now.tol, Math.max(330, Math.min(1180, fig.clientWidth || 640))),
        el("ul", { class: "calc-legend" }, ...[["g-go", "right answers reach this far"], ["g-pass", "wrong, but it passes"], ["g-out", "wrong and refused"]].map(([c, t]) => el("li", {}, el("span", { class: "swatch " + c }), document.createTextNode(t)))));
      out.append(el("p", { class: g.verdict === "ok" ? "calc-ok" : "calc-warn", text: SAYS[g.verdict] }),
        results([["Answer", val(g.reference), q.unit.replaceAll("*", "·")], ["Farthest right answer (GO)", pct(g.go), "off", g.go > now.tol], ["Nearest wrong answer (NO-GO)", pct(g.nogo), "off", g.nogo <= now.tol]]));
      const rows = [...g.refused.map((r) => ["refused", r]), ...g.passed.map((r) => ["passes", r])];
      const shown = rows.length ? rows.slice(0, 7) : g.wrong.slice(0, 4).map((r) => ["refused", r]);
      const t = el("table", { class: "calc-table wide" }, el("thead", {}, el("tr", {}, ...["Who", "Answer", "Off by", ""].map((h) => el("th", { text: h })))));
      t.append(el("tbody", {}, ...shown.map(([what, r]) => el("tr", {}, el("td", { text: words(r) }), el("td", { text: val(r.value) }), el("td", { text: pct(r.dev) }),
        el("td", { class: rows.length ? "late" : null, text: what })))));
      const solution = q.steps.map(([n, tree]) => `${n} = ${show(tree)}`).join("\n");
      out.append(el("div", { class: "g-side" }, el("div", { class: "table-wrap" }, t), el("p", { class: "calc-note", text: "The solution, line by line" }), el("pre", { class: "g-steps", text: solution })));
      if (g.verdict !== "ok") {
        const help = el("div", { class: "g-fix" });
        const seen = new Set(), few = fixes.filter((c) => !seen.has(c.name) && seen.add(c.name)).slice(0, 3);
        const button = (label, f) => { const b = el("button", { type: "button", class: "calc-btn ghost", text: label }); b.addEventListener("click", f); return b; };
        help.append(el("p", { class: "calc-note", text: few.length || g.advice ? "What would fix it:" : "No change of a single number helps. Ask for something else." }));
        if (g.advice) help.append(button(`tolerance ${pct(g.advice)}`, () => { tolField.input.value = number(100 * g.advice); update(); }));
        for (const c of few) help.append(button(`${c.name} = ${number(c.to)}`, () => { fields.get(c.name).input.value = number(c.to); update(); }));
        out.append(help);
      }
    }

    pick.input.addEventListener("input", () => {
      const found = QUESTIONS.find(([id]) => id === pick.get());
      if (found) { area.value = found[2]; build(found[2]); } else { own.open = true; area.focus(); }
    });
    area.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => { pick.input.value = "own"; try { build(area.value); } catch (e) { fail(e); } }, 400); });
    area.value = QUESTIONS[0][2]; build(QUESTIONS[0][2]);
  });
})(typeof window !== "undefined" ? window : globalThis);
