/* Grader calculator: a line-by-line port of gradercheck/units.py, graders.py and cases.py in the grader-check
   repository. tools/check_eval_calculators.py compares the two on all 650 replies and on random quantities. */
(function (root) {
  "use strict";

  /* ---------------- units: [factor to SI, powers of m kg s A K mol rad degC degF Eq IU] ---------------- */
  const DIMS = ["m", "kg", "s", "A", "K", "mol", "rad", "degC", "degF", "Eq", "IU"], NONE = DIMS.map(() => 0);
  const u = (factor, powers = {}) => [factor, DIMS.map((d) => powers[d] || 0)];
  const UNITS = {
    m: u(1, { m: 1 }), g: u(1e-3, { kg: 1 }), s: u(1, { s: 1 }), A: u(1, { A: 1 }), K: u(1, { K: 1 }), mol: u(1, { mol: 1 }), rad: u(1, { rad: 1 }),
    N: u(1, { kg: 1, m: 1, s: -2 }), Pa: u(1, { kg: 1, m: -1, s: -2 }), J: u(1, { kg: 1, m: 2, s: -2 }), W: u(1, { kg: 1, m: 2, s: -3 }), Hz: u(1, { s: -1 }),
    V: u(1, { kg: 1, m: 2, s: -3, A: -1 }), L: u(1e-3, { m: 3 }), l: u(1e-3, { m: 3 }), bar: u(1e5, { kg: 1, m: -1, s: -2 }),
    "Ω": u(1, { kg: 1, m: 2, s: -3, A: -2 }), cal: u(4.184, { kg: 1, m: 2, s: -2 }), Eq: u(1, { Eq: 1 }), IU: u(1, { IU: 1 }),
  };
  const PLAIN = {
    min: u(60, { s: 1 }), h: u(3600, { s: 1 }), t: u(1000, { kg: 1 }), deg: u(Math.PI / 180, { rad: 1 }), "°": u(Math.PI / 180, { rad: 1 }),
    rev: u(2 * Math.PI, { rad: 1 }), rpm: u(2 * Math.PI / 60, { rad: 1, s: -1 }), "%": u(0.01), "‰": u(0.001), psi: u(6894.757293168, { kg: 1, m: -1, s: -2 }),
    lbf: u(4.4482216152605, { kg: 1, m: 1, s: -2 }), inch: u(0.0254, { m: 1 }), ft: u(0.3048, { m: 1 }), lb: u(0.45359237, { kg: 1 }),
    kgf: u(9.80665, { kg: 1, m: 1, s: -2 }), hp: u(745.6998715822702, { kg: 1, m: 2, s: -3 }), atm: u(101325, { kg: 1, m: -1, s: -2 }),
    "°C": u(1, { degC: 1 }), "°F": u(1, { degF: 1 }),
    day: u(86400, { s: 1 }), meq: u(1e-3, { Eq: 1 }), mcg: u(1e-9, { kg: 1 }), cc: u(1e-6, { m: 3 }), mmHg: u(133.322387415, { kg: 1, m: -1, s: -2 }),
  };
  const PREFIX = { p: 1e-12, n: 1e-9, "µ": 1e-6, u: 1e-6, m: 1e-3, c: 1e-2, d: 1e-1, k: 1e3, M: 1e6, G: 1e9, T: 1e12 };
  const WORDS = { metre: "m", meter: "m", gram: "g", second: "s", newton: "N", pascal: "Pa", joule: "J", watt: "W", hertz: "Hz", litre: "L", liter: "L",
    kelvin: "K", radian: "rad", degree: "deg", minute: "min", hour: "h", tonne: "t", percent: "%", bar: "bar", volt: "V", ampere: "A", inche: "inch",
    ohm: "Ω", pound: "lb", sec: "s", min: "min", hr: "h", day: "day", mol: "mol", mole: "mol" };
  const WORD_PREFIX = { micro: 1e-6, milli: 1e-3, centi: 1e-2, kilo: 1e3, mega: 1e6, giga: 1e9 };
  const has = (o, k) => Object.hasOwn(o, k);
  const times = (a, b, power = 1) => [a[0] * b[0] ** power, a[1].map((x, i) => x + power * b[1][i])];

  function oneUnit(token) {
    if (has(UNITS, token)) return UNITS[token];
    if (has(PLAIN, token)) return PLAIN[token];
    if (token && has(PREFIX, token[0]) && has(UNITS, token.slice(1))) { const [f, d] = UNITS[token.slice(1)]; return [PREFIX[token[0]] * f, d]; }
    let word = token.toLowerCase(), factor = 1;
    for (const [name, f] of Object.entries(WORD_PREFIX)) if (word.startsWith(name) && word.length > name.length) { word = word.slice(name.length); factor = f; break; }
    if (!has(WORDS, word)) word = word.replace(/s+$/, "");
    if (has(WORDS, word)) { const [f, d] = oneUnit(WORDS[word]); return [factor * f, d]; }
    return null;
  }

  function symbol(token) {
    const one = oneUnit(token);
    if (one) return [one];
    for (let cut = 1; cut < token.length; cut++) {
      const a = oneUnit(token.slice(0, cut)), b = oneUnit(token.slice(cut));
      if (a && b && token.length <= 5) return [a, b];
    }
    return null;
  }

  const TOKEN = /([·*/]|\bper\b)|([A-Za-zµΩ°%‰]+)(?:\^?([-+]?\d+(?:\.\d+)?)(?![\d.,]*\d))?/y, GROUP_POWER = /^\^\(?([-+]?\d+)\)?/;

  function readUnit(text) {
    let unit = null, last = null, below = false, at = 0, end = 0, powerNext = 1; const opened = [];
    while (at < text.length) {
      while (at < text.length && " []()".includes(text[at])) {
        if ("([".includes(text[at])) opened.push([below, unit]);
        else if (")]".includes(text[at]) && opened.length) {
          const [was, before] = opened.pop(); below = was;
          const p = unit && text.slice(at + 1).match(GROUP_POWER);
          if (p && p[1].length < 4 && Math.abs(parseInt(p[1], 10)) <= 20) {          // (m/s)^2
            unit = times(before || [1, NONE], times(unit, before || [1, NONE], -1), parseInt(p[1], 10));
            at = end = at + 1 + p[0].length;
            continue;
          }
        }
        at++;
      }
      TOKEN.lastIndex = at;
      const m = TOKEN.exec(text);
      if (!m) break;
      const word = (m[2] || "").toLowerCase(), stop = TOKEN.lastIndex;
      if (m[1]) below = below || m[1] === "/" || m[1] === "per";
      else if ((word === "square" || word === "cubic") && (unit === null || below)) powerNext = word === "square" ? 2 : 3;
      else if ((word === "squared" || word === "cubed") && unit !== null) { unit = times(unit, last, word === "squared" ? 1 : 2); end = stop; }
      else {
        let parts = symbol(m[2]);
        if (m[2] === "in" && /^\s*(?:[.,;)]|$)/.test(text.slice(stop))) parts = [PLAIN.inch];
        if (parts === null || (m[3] && Math.abs(parseFloat(m[3])) > 20)) break;      // no unit has a power above 20
        parts.forEach((p, k) => {
          const power = (m[3] && k === parts.length - 1 ? parseFloat(m[3]) : 1) * powerNext;
          last = times([1, NONE], p, below ? -power : power);
          unit = times(unit || [1, NONE], last);
        });
        powerNext = 1; end = stop;
      }
      at = stop;
    }
    if (unit && [...unit[1].slice(0, 7), ...unit[1].slice(9)].some((x) => x)) {
      const [f, d] = unit;
      unit = [f * (5 / 9) ** d[8], [...d.slice(0, 4), d[4] + d[7] + d[8], d[5], d[6], 0, 0, ...d.slice(9)]];
    }
    return [unit, end];
  }

  function parseUnit(text) {
    const s = tidy(text), [unit, end] = readUnit(s);
    if (unit === null || s.slice(end).replace(/^[ \])]+|[ \])]+$/g, "")) throw new Error(`I don't know the unit '${text}'`);
    return unit;
  }

  /* ---------------- numbers ---------------- */
  const SUPER = Object.fromEntries([..."⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺"].map((c, i) => [c, "0123456789-+"[i]]));
  const unsuper = (s) => [...s].map((c) => SUPER[c] || c).join("");
  const NUMBER = /(?<![\w.,])([-+]?)\s?(\d{1,3}(?:\.\d{3})+,\d+|\d{1,3}(?:\.\d{3}){2,}(?!\.?\d)|\d{1,3}(?:,\d{3})+(?:\.\d+)?(?!\d)|\d{1,3}(?: \d{3})+(?:[.,]\d+)?(?!\d)|\d+[.,]\d+|\d+\.?|\.\d+)(?:[eE]([-+]?\d+)|\s*×\s*10\^\(?([-+]?\d+)\)?)?/g;
  const NUMBER_HERE = new RegExp(NUMBER.source, "y"), POWER = /\^\(?([-+]?\d{1,3})\)?(?!\d)/y, DOTTED = /^[1-9]\d{0,2}\.\d{3}$/;
  const PLAINER = [["\\cdot", "·"], ["\\times", "×"], ["\\approx", "≈"], ["\\pm", "±"], ["\\degree", "°"], ["^\\circ", "°"], ["^{\\circ}", "°"], ["° C", "°C"], ["° F", "°F"],
    ["\\Omega", "Ω"], ["\\mu ", "µ"], ["\\%", "%"], ["⋅", "·"], ["•", "·"], ["∙", "·"], ["μ", "µ"], ["\u2212", "-"], ["**", ""], ["`", ""], ["$", ""], ["\\(", ""], ["\\)", ""]];

  function tidy(text) {
    let s = text.replaceAll("{,}", ",").replace(/\\(?:text|mathrm|textbf|mathbf|operatorname|mbox|rm)\s*\{([^{}]*)\}/g, "$1");
    s = s.replace(/\\[,;:! ]|~|\\quad|\\left|\\right|[\u00a0\u2009\u202f]/g, " ");
    for (const [a, b] of PLAINER) s = s.split(a).join(b);
    s = s.replace(/\\[dt]?frac\s*\{([\d.]+)\}\s*\{([\d.]+)\}/g, "$1/$2").replace(/\^\s*\{\s*([^{}]*?)\s*\}/g, "^$1");
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, (m) => "^" + unsuper(m)).replace(/(?<=\d)\s*\^\s*(?=[-+(]*\d)/g, "^").replace(/(?<=\d)\s*(?:x|\*|·)\s*(?=10\s*\^)/g, " × ");
    return s.replace(/\\ /g, " ").replace(/(?<=[A-Za-z])-(?=[A-Za-z])/g, "·").replace(/[ \t]+/g, " ");
  }

  function values(sign, digits, exponent, comma) {
    let read;
    if (/^(?:\d{1,3}(\.\d{3})+,\d+|\d{1,3}(\.\d{3}){2,})$/.test(digits)) read = [digits.replaceAll(".", "").replace(",", ".")];
    else if (/^\d{1,3},\d{3}$/.test(digits)) {
      const point = digits.replace(",", "."), whole = digits.replace(",", "");
      read = digits.startsWith("0") || (comma && exponent) ? [point] : comma ? [point, whole] : [whole, point];
    } else if (comma && !exponent && DOTTED.test(digits)) read = [digits.replace(".", ""), digits];
    else if (/^[\d ]+,\d+$/.test(digits)) read = [digits.replaceAll(" ", "").replace(",", ".")];
    else read = [digits.replaceAll(",", "").replaceAll(" ", "")];
    const power = exponent ? 10 ** parseInt(exponent, 10) : 1;
    return read.map((r) => (sign === "-" ? -1 : 1) * parseFloat(r) * power);
  }

  /* What the match says and where it ends, a power such as 10^3 included. */
  function number(m, text, comma) {
    let read = values(m[1], m[2], m[3] || m[4], comma), stop = m.index + m[0].length;
    POWER.lastIndex = stop;
    const p = m[3] || m[4] ? null : POWER.exec(text);
    if (p) { read = read.map((v) => (v < 0 || Object.is(v, -0) ? -1 : 1) * Math.abs(v) ** parseInt(p[1], 10)); stop = POWER.lastIndex; }
    return [read, stop];
  }

  /* ---------------- the reply ---------------- */
  const MARK = /answer\s*(?:is|:|=)?\s*:?/gi, JOIN = /^\s*(?:or|and|to|-|–|,|±)\s*$/i;
  const STRANGE = /^\s?(?!(?:and\/or|n\/a|w\/o)\b)[A-Za-zµΩ°%‰]+\/[A-Za-zµΩ]/i, CUT_OFF = /^\s?\/\s?[A-Za-zµΩ]/, RATE = /^\s*(?:\/|per\b)\s*/;
  const HEDGE = /(?:less than|more than|greater than|smaller than|at least|at most|up to|below|above|under|over|between|from|not|[<>≤≥±])\s*$/i;

  function finalPart(reply) {
    const at = reply.lastIndexOf("\\boxed{");
    if (at >= 0) {
      let depth = 0; const start = at + 6;
      for (let i = start; i < reply.length; i++) { depth += (reply[i] === "{") - (reply[i] === "}"); if (depth === 0) return tidy(reply.slice(start + 1, i)); }
    }
    const marks = [...reply.matchAll(MARK)];
    if (marks.length) {
      const m = marks[marks.length - 1], rest = reply.slice(m.index + m[0].length);
      if (/\d/.test(rest)) return tidy(rest.split("\n").find((x) => /\d/.test(x)));
    }
    const lines = reply.split("\n").filter((x) => /\d/.test(x));
    return lines.length ? tidy(lines[lines.length - 1]) : "";
  }

  function quantities(text, comma) {
    const outside = text.replace(/\([^()]*\)/g, (m) => "_".repeat(m.length)), last = Math.max(outside.lastIndexOf("="), outside.lastIndexOf("≈"));
    if (last >= 0 && /\d/.test(outside.slice(last))) text = text.slice(last + 1);
    const out = []; let at = 0;
    for (;;) {
      NUMBER.lastIndex = at;
      const m = NUMBER.exec(text);
      if (!m) break;
      let [read, stop] = number(m, text, comma);
      const dotted = DOTTED.test(m[2]) && !m[3] && !m[4] && stop === m.index + m[0].length;
      const under = text.slice(stop, stop + 400).match(/^\s?\/\s?(\d+(?:\.\d+)?)(?![\w.])/);
      if (under && parseFloat(under[1])) { read = read.map((v) => v / parseFloat(under[1])); stop += under[0].length; }
      let [unit, end] = readUnit(text.slice(stop));
      let strange = (unit ? CUT_OFF : STRANGE).test(text.slice(stop + end, stop + end + 400));
      const rate = unit && text.slice(stop + end).match(RATE);
      if (rate) {
        NUMBER_HERE.lastIndex = stop + end + rate[0].length;
        const n = NUMBER_HERE.exec(text);
        if (n) {
          const [by, after] = number(n, text, comma), [other, more] = readUnit(text.slice(after));
          if (other === null || by.length > 1 || !by[0] || other[1][7] || other[1][8]) strange = true;           // 5 mg per 2 tablets
          else if (!sameKind(other, unit)) {                                                                     // but 16 kN / 18 kN are two answers
            read = read.map((v) => v / by[0]); unit = times(unit, other, -1); end = after + more - stop;
            strange = CUT_OFF.test(text.slice(stop + end, stop + end + 400));
          }
        }
      }
      out.push({ values: read, unit, dotted, rival: false, hedged: HEDGE.test(text.slice(Math.max(0, m.index - 40), m.index)), strange, start: m.index, end: stop + end });
      at = stop + end;
    }
    for (let i = out.length - 2; i >= 0; i--) {
      const a = out[i], b = out[i + 1], between = text.slice(a.end, b.start);
      if (a.unit === null && b.unit && JOIN.test(between)) { a.unit = b.unit; a.strange = b.strange; a.rival = b.rival; }
      else if (a.unit && b.unit && !sameKind(a.unit, b.unit) && /^\s*or\s*$/i.test(between)) a.rival = b.rival = true;      // 1 m or 2 kg
    }
    return out;
  }

  const sameKind = (a, b) => a[1].every((x, i) => x === b[1][i]);
  const asMoles = ([f, d]) => [f, [...d.slice(0, 5), d[5] + d[9], ...d.slice(6, 9), d[10]]];

  function grade(reply, reference, unit, tol = 0.02, comma = false) {
    const asked = unit ? parseUnit(unit) : [1, NONE], want = reference * asked[0], close = (v, w) => Math.abs(v - w) <= tol * Math.abs(w) * (1 + 1e-9);
    const say = (kind, note) => ({ kind, note, accepted: kind === "right" });
    const found = quantities(finalPart(reply), comma);
    if (!found.length) return say("wrong", "no number in the final answer");
    let pool = found.filter((f) => f.unit && sameKind(f.unit, asked));
    if (!pool.length) pool = found.filter((f) => f.unit === null);
    if (!pool.length) pool = found;
    const si = pool.map((f) => f.values.map((v) => v * (f.unit || asked)[0]));
    const x = si[0].filter((b) => si.slice(1).every((other) => other.some((a) => close(a, b))));      // "1,250 N (1.25 kN)" is 1250 N
    if (!x.length) return say("unclear", "several different answers");
    if (pool.some((f) => f.rival)) return say("unclear", "several different answers");
    if (pool.some((f) => f.hedged)) return say("unclear", "a limit, not an answer");
    if (pool.some((f) => f.strange)) return say("unclear", "a unit I don't know");
    const f = pool[0];
    if (f.unit && !sameKind(f.unit, asked) && sameKind(asMoles(f.unit), asMoles(asked))) return say("unclear", "equivalents and moles differ by the charge");
    if (f.unit && !sameKind(f.unit, asked)) return say("wrong", "a unit of another kind");
    const hits = x.map((v) => close(v, want));
    if (hits.some(Boolean) && !hits[0]) return say("unclear", comma ? "right only the English way" : "right only with a decimal comma");
    if (!hits.some(Boolean) && si[0].some((v) => close(v, want))) return say("unclear", "several different answers");      // "1,250 N or 1.25 N" for 1250 N
    if (hits[0]) {
      if (f.unit === null) return say("right", unit ? "no unit given" : "");
      return say("right", Math.abs(f.unit[0] - asked[0]) <= 1e-9 * Math.max(f.unit[0], asked[0]) ? "" : "written in another unit");
    }
    if (close(-x[0], want)) return say("wrong", "wrong sign");
    if (f.unit && close(f.values[0], reference)) return say("wrong", "right number, wrong unit");
    if (f.dotted && !comma && close(1000 * x[0], want)) return say("unclear", "right only with a dot for thousands");
    return say("wrong", "wrong number");
  }

  /* ---------------- the graders people write in five minutes ---------------- */
  const contains = (reply, number) => reply.includes(number);
  const lastOf = (s, re, number, tol) => { const f = s.replaceAll(",", "").match(re); return !!f && Math.abs(parseFloat(f[f.length - 1]) / parseFloat(number) - 1) <= tol; };
  const lastNumber = (reply, number, unit, tol = 0.02) => lastOf(reply, /-?\d+(?:\.\d+)?/g, number, tol);
  const lastWithExponent = (reply, number, unit, tol = 0.02) =>
    lastOf(reply.replace(/\s*(?:×|\\times|\*)\s*10\^?\{?([-⁻]?[\d⁰¹²³⁴⁵⁶⁷⁸⁹]+)\}?/g, (m, e) => "e" + unsuper(e)), /-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/g, number, tol);

  const api = { oneUnit, symbol, parseUnit, tidy, quantities, finalPart, grade, contains, lastNumber, lastWithExponent };
  if (typeof module !== "undefined") module.exports = api;
  root.GraderCheck = api;

  /* ---------------- page ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, numberField } = root.Calc;
  const SAMPLES = ["The torque is 88 N·m.", "T = 8.797 × 10¹ N·m", "So it takes 0.08797 kN·m.", "The torque is 87.97 kN·m.", "87.97 N", "88 or 176 N·m", "less than 87.97 N·m", "T = 0.2·36.66·12 = 87.97 Nm", "Tork 87,97 N·m."];
  const GRADERS = [
    ["Is the number in the reply?", (r, n) => (contains(r, n) ? ["accepts", ""] : ["refuses", ""])],
    ["Last number in the reply", (r, n, u, tol) => (lastNumber(r, n, u, tol) ? ["accepts", ""] : ["refuses", ""])],
    ["Last number, knows powers of ten", (r, n, u, tol) => (lastWithExponent(r, n, u, tol) ? ["accepts", ""] : ["refuses", ""])],
    ["Reads the unit (units.py)", (r, n, u, tol, comma) => { const v = grade(r, parseFloat(n), u, tol, comma); return [{ right: "accepts", wrong: "refuses", unclear: "asks a person" }[v.kind], v.note]; }],
  ];

  root.Calc.mount("grader", (box) => {
    const field = (label, value) => { const id = "g" + label.replace(/\W/g, ""), input = el("input", { id, type: "text", value, autocomplete: "off", spellcheck: "false" }); return { input, wrap: el("label", { class: "calc-field", for: id }, el("span", { class: "calc-label", text: label }), el("span", { class: "calc-input" }, input)), get: () => input.value.trim() }; };
    const num = field("Right answer", "87.97"), unit = field("Unit", "N·m"), tol = numberField("Tolerance", 2, "%", { min: 0 });
    const reply = el("textarea", { class: "calc-text g-reply", rows: 3, spellcheck: "false", "aria-label": "The reply to grade" });
    const comma = el("input", { type: "checkbox", id: "gComma", style: "width:auto;margin:3px 0 0;flex:none" }), commaBox = el("label", { class: "calc-label", for: "gComma", style: "display:flex;gap:8px;align-items:flex-start;margin:10px 0" }, comma, " The reply is in a language that writes 1.250,5 for 1250.5, such as Turkish or Italian");
    const chips = el("div", { class: "g-fix" }), out = el("div", { class: "calc-out", "aria-live": "polite" });
    reply.value = SAMPLES[3];
    for (const s of SAMPLES) { const b = el("button", { type: "button", class: "calc-btn ghost", text: s }); b.addEventListener("click", () => { num.input.value = "87.97"; unit.input.value = "N·m"; tol.input.value = "2"; reply.value = s; update(); }); chips.append(b); }
    box.append(el("div", { class: "calc-grid" }, num.wrap, unit.wrap, tol.wrap), el("label", { class: "calc-label g-label", text: "Reply of the model: write anything, or take one of these" }), reply, commaBox, chips, out);
    comma.addEventListener("change", update);
    [num.input, unit.input, tol.input, reply].forEach((i) => i.addEventListener("input", update));

    function update() {
      out.textContent = "";
      const n = num.get(), t = tol.get() / 100;
      try {
        if (!/^-?(\d+\.?\d*|\.\d+)$/.test(n) || !parseFloat(n)) throw new Error("The right answer has to be a plain number such as 87.97, and not 0.");
        if (!(t > 0)) throw new Error("The tolerance has to be above 0.");
        if (unit.get()) parseUnit(unit.get());
      } catch (e) { out.append(el("p", { class: "calc-error", text: e.message })); return; }
      const table = el("table", { class: "calc-table wide" }, el("thead", {}, el("tr", {}, el("th", { text: "Grader" }), el("th", { text: "Verdict" }), el("th", { text: "Why" })))), body = el("tbody");
      const says = GRADERS.map(([, f]) => f(reply.value, n, unit.get(), t, comma.checked));
      const truth = says[3][0];
      GRADERS.forEach(([name], i) => {
        const [what, why] = says[i], off = i < 3 && truth !== "asks a person" && what !== truth || i < 3 && truth === "asks a person" && what === "accepts";
        body.append(el("tr", {}, el("td", { text: name }), el("td", { class: "g-verdict " + (off ? "late" : ""), text: what }), el("td", { text: why || (off ? "disagrees" : "") })));
      });
      table.append(body); out.append(el("div", { class: "table-wrap" }, table));
    }
    update();
  });
})(typeof window !== "undefined" ? window : globalThis);
