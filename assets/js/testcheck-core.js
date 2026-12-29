/* Checks a test's own file for contradictions: a line-by-line port of gradercheck/choices.py and steps.py in the grader-check
   repository, on top of calc-grader.js (units). tools/check_testcheck.py compares the two on real files and on random text.
   Added here: reading files (CSV, JSON, JSONL), finding the columns, and repeated questions without options. */
(function (root) {
  "use strict";
  const { oneUnit, symbol, tidy, parseUnit } = root.GraderCheck || require("./calc-grader.js");

  /* ---------------- steps.py: do the calculations in a worked solution add up? ---------------- */
  const TOL = 0.01, LONGEST = 400, W = "\\p{L}\\p{N}_";
  const RELATION = /(?<![<>=!:])=(?!=)|≈|≅|≃|\\simeq|\\cong|\\doteq/;
  const BREAK = new RegExp(String.raw`\n|\\n(?![a-z])|\\\\(?![a-z])|;|&|<<|>>|[<>≤≥≠→⇒]|\\(?:le|ge|leq|geq|neq|to|implies|Rightarrow|rightarrow|quad|qquad)(?![${W}])|\\[\[\]]`, "u");
  const LEX = new RegExp(String.raw`(?<num>(?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)(?:\.\d+)?|\.\d+)(?<exp>[eE][\-+]?\d+(?![${W}]|\.\d))?|(?<op>\*\*|[\-+*\/^×·÷])|(?<lp>[(\[{])|(?<rp>[)\]}])|(?<cmd>\\[A-Za-z]+)|(?<word>[\p{L}\p{Nl}\p{No}]+)|(?<pct>%)|(?<punct>[.,:!?])|(?<space>\s+)|(?<other>[^\n])`, "uy");
  const KINDS = ["exp", "num", "op", "lp", "rp", "cmd", "word", "pct", "punct", "space", "other"];
  const FUNCTIONS = { sqrt: Math.sqrt, ln: Math.log, exp: Math.exp }, isFunction = (s) => Object.hasOwn(FUNCTIONS, s);
  const UNSAFE = new Set("sin cos tan cot sec csc log lg arcsin arccos arctan asin acos atan sinh cosh tanh min max mod abs det lim sum gcd lcm ceil floor round sqrt ln exp".split(" "));
  const NOT_THINGS = new Set("of is are was and or so because since then thus if when where as to the in at for with gives makes equals minus plus times that this we it which more less".split(" "));
  const UNIT = /\s*([A-Za-zµΩ°]+(?:\s?\^\s?[({]?-?\d[)}]?)?(?:\s?[·*/]\s?[A-Za-zµΩ°]+(?:\s?\^\s?[({]?-?\d[)}]?)?)*)(?![A-Za-z^])/y;
  const SUPER = "⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺", PLAIN = "0123456789-+";
  const lower = (s) => s.toLowerCase(), size = (s) => [...s].length;

  /* ^{a/b} -> ^(a/b), also with braces inside. */
  function powers(s) {
    let out = "", at = 0;
    for (const m of s.matchAll(/\^\s*\{/g)) {
      if (m.index < at) continue;
      const end = m.index + m[0].length; let depth = 1, k = end;
      while (k < s.length && depth && k - end < LONGEST) { depth += s[k] === "{" ? 1 : s[k] === "}" ? -1 : 0; k++; }
      if (depth) continue;
      out += s.slice(at, m.index) + "^(" + powers(s.slice(end, k - 1)) + ")"; at = k;
    }
    return out + s.slice(at);
  }

  function clean(text) {
    text = text.replace(/\\{2,}(?=[A-Za-z])/g, "\\");                                // escaped once too often on the way into JSON
    let s = text.replaceAll("**", "^").replaceAll("\\$", "").replaceAll("$", "").replace(/\\[dt]?frac(?![a-z])/g, "\\ratio").replaceAll("√", "\\sqrt");
    s = powers(s).replace(/\\(?:left|right|displaystyle|bigl?|bigr|Bigl?|Bigr|cancel|boxed)(?![a-z])/g, " ").replace(/(?<=\d)\{,\}(?=\d{3})/g, ",");
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, (m) => "^(" + [...m].map((c) => PLAIN[SUPER.indexOf(c)]).join("") + ")");
    s = s.replace(/(?<=[\d)\]}])(?:[ \t]+[xX][ \t]+(?=[\d(.])|[xX](?=\d))/g, " * ");
    return tidy(s).replaceAll("\\div", "÷").replaceAll("\\pi", " π ").replaceAll("€", "").replaceAll("£", "");
  }

  /* Half a unit in the last digit: 5.42 -> 0.005, 1500 -> 50. */
  function half(text) {
    text = text.replaceAll(",", "");
    if (text.includes(".")) return 0.5 * 10 ** -text.split(".")[1].length;
    const zeros = text.length - text.replace(/0+$/, "").length;
    return /[^0]/.test(text) ? 0.5 * 10 ** zeros : 0.5;
  }

  function tokens(s) {
    const out = []; let at = 0;
    const put = (kind, text, start, end, value = 0, error = 0) => out.push({ kind, text, start, end, value, error });
    while (at < s.length) {
      LEX.lastIndex = at;
      const m = LEX.exec(s); if (!m) { at++; continue; }
      const g = m.groups, text = m[0], end = LEX.lastIndex; let kind = KINDS.find((k) => g[k] !== undefined);
      if (kind === "exp") kind = "num";
      if (kind === "num" && g.exp && (g.exp.length > 5 || Math.abs(parseInt(g.exp.slice(1), 10)) > 300)) put("bad", text, at, end);
      else if (kind === "num") {
        const scale = g.exp ? 10 ** parseInt(g.exp.slice(1), 10) : 1;
        put("num", text, at, end, parseFloat(g.num.replaceAll(",", "")) * scale, (g.num.includes(".") ? half(g.num) : 0) * scale);
      } else if (kind === "word" && text === "π") put("num", text, at, end, Math.PI);
      else if (kind === "word") {
        if (text === "min" && out.length && out[out.length - 1].kind === "num") put("word", text, at, end);                // 180 min
        else put(isFunction(text) ? "func" : UNSAFE.has(lower(text)) ? "bad" : size(text) === 1 ? "var" : "word", text, at, end);
      } else if (kind === "cmd") { const name = text.slice(1); put(isFunction(name) ? "func" : name === "ratio" ? "frac" : "bad", name, at, end); }
      else if (kind !== "space") put(kind, text, at, end);
      at = end;
    }
    return out;
  }

  const NO = { no: true }, no = () => { throw NO; };
  const works = (f) => { try { return f(); } catch (e) { if (e === NO || e instanceof RangeError) return null; throw e; } };

  /* Reads as much of an expression as there is, from one token on. Every value carries its rounding error. */
  class Reader {
    constructor(s, t, at) { Object.assign(this, { s, t, at, operations: 0, depth: 0, doubt: false, unit: "" }); }
    peek(k = 0) { return this.t[this.at + k] || null; }

    sum() {
      this.unit = "";
      let [v, e] = this.product(), t; const units = [this.unit];
      while ((t = this.peek()) && t.kind === "op" && "+-".includes(t.text)) {
        this.at++; this.unit = "";
        const [w, f] = this.product();
        units.push(this.unit); v = t.text === "+" ? v + w : v - w; e += f; this.operations++;
      }
      const before = units.slice(0, -1), last = units[units.length - 1];
      if (new Set(units).size > 1 && (!before.includes(last) || before.some(Boolean)) && (before.length ? before : units).some(Boolean)) this.doubt = true;   // 2L + 8
      this.unit = units.reduce((a, b) => (size(b) > size(a) ? b : a));
      return [v, e];
    }

    product() {
      let [v, e] = this.signed(), divided = 0, t, w, f, divide;
      while ((t = this.peek())) {
        if (t.kind === "op" && "*/×·÷".includes(t.text) && t.text !== "**") {
          this.at++; [w, f] = this.signed(); divide = "/÷".includes(t.text);
          if (divide && divided > 0) this.doubt = true;                              // 3/ 1/4
          divided += divide;
        } else if ((t.kind === "lp" || t.kind === "func" || t.kind === "frac") && t.text !== "{") {      // 2(3), 5 sqrt(2)
          [w, f] = this.power(); divide = false;
          if (divided > 0 || t.kind === "frac" || this.s[t.start - 1] === " ") this.doubt = true;
        } else if (t.text === "π") {
          [w, f] = this.power(); divide = false;
          if (divided > 0) this.doubt = true;
        } else break;
        if (divide) {
          if (w === 0) no();
          e = e / Math.abs(w) + Math.abs(v) * (f / Math.abs(w)) / Math.abs(w); v = v / w;
        } else { e = Math.abs(v) * f + Math.abs(w) * e; v = v * w; }
        if (!Number.isFinite(v) || !Number.isFinite(e)) no();
        this.operations++;
      }
      return [v, e];
    }

    signed() {
      const t = this.peek();
      if (t && t.kind === "op" && "+-".includes(t.text)) {
        const before = this.at ? this.t[this.at - 1].text : "";
        if (t.text === "+" && ["*", "/", "+", "-"].includes(before)) no();
        this.at++;
        const [v, e] = this.signed();
        return [t.text === "-" ? -v : v, e];
      }
      return this.power();
    }

    power() {
      const [v, e] = this.atom(), t = this.peek();
      if (t && t.text === "^") {
        this.at++;
        let [w, f] = this.signed();
        f = f >= 0.0049 ? 0 : f;                                                    // ^0.4 and ^1.67 are meant as written, ^0.286 is rounded
        this.operations++;
        return this.numeric((a, b) => a ** b, [[v, e], [w, f]]);
      }
      return [v, e];
    }

    numeric(f, args) {
      const v = f(...args.map((a) => a[0]));
      if (!Number.isFinite(v)) no();
      let error = 0;
      args.forEach(([a, d], k) => {
        if (!d) return;
        let most = 0;
        for (const x of [a - d, a + d]) {
          const at = args.map((b, j) => (j === k ? x : b[0])), y = f(...at);
          if (Number.isNaN(y) || y === -Infinity || (y === Infinity && at.length === 2 && at[0] === 0)) continue;            // outside of the function
          if (y === Infinity) no();
          most = Math.max(most, Math.abs(y - v));
        }
        error += most;
      });
      return [v, error];
    }

    group(opening) {
      const t = this.peek();
      if (!t || t.kind !== "lp" || (opening && t.text !== opening) || this.depth > 40) no();
      this.at++; this.depth++;
      const v = this.sum(), end = this.peek();
      if (!end || end.kind !== "rp") no();
      this.at++; this.depth--;
      return v;
    }

    atom() {
      const t = this.peek(); let v, n;
      if (t === null) no();
      if (t.kind === "num") {
        if (/^0\d/.test(t.text)) no();                                              // 0900
        this.at++; v = [t.value, t.error]; n = this.peek();
        const m = this.peek(1);
        if (n && n.kind === "punct" && n.text === "," && n.start === t.end && m && m.kind === "num" && m.start === n.end) no();      // 11,5
      } else if (t.kind === "frac") {
        this.at++;
        const a = this.group("{"), b = this.group("{");
        if (b[0] === 0) no();
        this.operations++;
        v = [a[0] / b[0], a[1] / Math.abs(b[0]) + Math.abs(a[0]) * (b[1] / Math.abs(b[0])) / Math.abs(b[0])];
      } else if (t.kind === "func") { this.at++; v = this.numeric(FUNCTIONS[t.text], [this.group()]); this.operations++; }
      else v = this.group();
      n = this.peek();
      if (n && n.kind === "pct") { this.at++; v = [v[0] / 100, v[1] / 100]; } else this.skipUnit();
      return v;
    }

    /* 8500 kg * 9.81 m/s^2 and (3 apples + 2 apples): the words don't count. */
    skipUnit() {
      const n = this.peek(); let t;
      if (!n || (n.kind !== "word" && n.kind !== "var" && n.text !== "°")) return;
      const attached = n.start === this.t[this.at - 1].end;
      UNIT.lastIndex = n.start;
      const m = UNIT.exec(this.s);
      if (m && m[1].match(/[A-Za-zµΩ°]+/g).every(symbol)) {
        while ((t = this.peek()) && t.start < n.start + m[0].length) this.at++;
        this.unit = m[1]; this.doubt = this.doubt || (attached && n.text !== "°");  // 5kN, but also 6N - 5 = 67
        return;
      }
      let k = 0;
      while ((t = this.peek(k)) && t.kind === "word" && !NOT_THINGS.has(lower(t.text)) && k < 4) k++;
      t = this.peek(k);
      if (k && (t === null || t.kind === "rp" || t.kind === "op")) {
        this.unit = this.t.slice(this.at, this.at + k).map((x) => x.text).join(" ");
        this.at += k; this.doubt = this.doubt || attached || k > 2;
      }
    }
  }

  const show = (s) => s.replaceAll("\\ratio", "\\frac").replace(/\s+/g, " ").trim();
  const ONLY_PERCENT = /^(?:[-+]?\s*[\d.,]+\s*%(?:\s*[-+]\s*[\d.,]+\s*%)+)$/;
  const POWER_OF_TEN = /^(?:[-+]?(?:[\d.,]+\s*[×*·]\s*)?10\^\(?[-+]?\d+\)?(?:\s*[A-Za-zµΩ°][^=]*)?)$/;
  const START = new Set(["num", "lp", "func", "frac"]);

  /* The longest calculation that ends where the equals sign begins. */
  function leftOf(s) {
    const t = tokens(s);
    for (let k = 0; k < t.length; k++) {
      const x = t[k];
      if (!START.has(x.kind) && !(k === 0 && x.text === "-")) continue;
      if (k) {
        const b = t[k - 1], two = k > 1 ? t[k - 2].kind : "";
        if ((b.kind === "punct" && (b.end === x.start || two === "num" || two === "op")) || (b.kind !== "word" && b.kind !== "punct")) continue;      // .84, "14, 400"
        if (b.kind === "word" && (b.end === x.start || (b.text === "and" && two === "num"))) continue;                                               // H2, 1 and 1/4
      }
      const r = new Reader(s, t, k), got = works(() => r.sum());
      if (got && r.at === t.length && r.operations) {
        if (POWER_OF_TEN.test(s.slice(x.start).trim())) return null;                 // 3 × 10^5 is a number, not a calculation
        return [...got, show(s.slice(x.start)), r.doubt];
      }
    }
    return null;
  }

  /* The number or calculation right after the equals sign. */
  function rightOf(s) {
    const t = tokens(s);
    if (!t.length || (!START.has(t[0].kind) && t[0].text !== "-" && t[0].text !== "+")) return null;
    const r = new Reader(s, t, 0), got = works(() => r.sum());
    if (!got) return null;
    let [v, e] = got; const last = t[r.at - 1], n = r.peek(), percent = last.kind === "pct", m = r.peek(1), named = n && (n.kind === "var" || n.kind === "word");
    if (n && (["num", "op", "lp", "bad", "frac", "func"].includes(n.kind) || [":", "!", "/", "±"].includes(n.text))) return null;
    if (n && n.text === "and" && m && m.kind === "num") return null;                 // 17/3 = 5 and 2/3
    if (named && n.start === last.end) r.doubt = true;                               // 1.2Y / 1.2
    if (named && /^(?:R|r|remainder|mod|million|billion|thousand|hundred|dozen)$/.test(n.text)) return null;
    const one = r.operations ? null : t.slice(0, 2).find((x) => x.kind === "num");
    if (one) {
      const digits = one.text.match(/^[\d.,]*\d/);
      if (digits && !one.text.includes(".")) {
        const x = one.text.match(/[eE]([-+]?\d+)$/), scale = x ? 10 ** parseInt(x[1], 10) : 1;
        e = Math.min(half(digits[0]) * scale, 0.01 * Math.abs(v) + 0.5) * (percent ? 0.01 : 1);
      }
    }
    return [v, e, show(s.slice(t[0].start, last.end)), percent, r.doubt];
  }

  const SCALES = [60, 3600, 3.6, 1000 / 3600 * 60];
  function isScale(ratio, slack) {
    if (ratio <= 0) return false;
    const k = Math.round(Math.log10(ratio));
    if (k && Math.abs(ratio / 10 ** k - 1) <= slack) return true;
    return SCALES.some((s) => [ratio, 1 / ratio].some((r) => Math.abs(r / s - 1) <= slack));
  }

  /* Digits of other scripts are digits too. */
  const ascii = (s) => s.replace(/\p{Nd}/gu, (c) => { if (c <= "9") return c; let p = c.codePointAt(0), n = -1; while (/\p{Nd}/u.test(String.fromCodePoint(p))) { p--; n++; } return String(n % 10); });

  /* Every calculation in the text whose two sides are plain numbers: [{left, right, value, stated, kind}], kind ok, off or scale. */
  function steps(text, tol = TOL) {
    const out = [];
    for (const piece of clean(ascii(String(text))).split(BREAK)) {
      const sides = piece.split(RELATION);
      for (let i = 0; i + 1 < sides.length; i++) {
        let a = sides[i], b = sides[i + 1];
        if (a.length > LONGEST) { const c = [...a]; if (c.length > LONGEST) { a = c.slice(-LONGEST).join(""); a = a.includes(" ") ? a.slice(a.indexOf(" ") + 1) : ""; } }
        if (b.length > LONGEST) b = [...b].slice(0, LONGEST).join("");
        const right = rightOf(b), left = right && leftOf(a);
        if (!left) continue;
        const [v, e, shown, doubt] = left, [w, f, said, percent, doubtToo] = right;
        let kind = "off";
        for (const [stated, h] of percent && !ONLY_PERCENT.test(shown) ? [[w, f], [100 * w, 100 * f]] : [[w, f]]) {
          if (Math.abs(v - stated) <= e + h + tol * Math.max(Math.abs(v), Math.abs(stated)) + 1e-12) kind = "ok";
          else if (kind === "off" && v && stated && isScale(stated / v, tol + e / Math.abs(v) + h / Math.abs(stated))) kind = "scale";
        }
        if (kind !== "ok" && (doubt || doubtToo)) continue;
        out.push({ left: shown, right: said, value: v, stated: w, kind });
      }
    }
    return out;
  }

  /* ---------------- choices.py: does a multiple-choice test contradict itself? ---------------- */
  const MONTH = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)";
  const DATE = new RegExp(`^(?:\\d{1,2}[-/]${MONTH}|${MONTH}[-/]\\d{2})$`, "i"), RANGE = /^(?:[<>~]?\s*\d+(?:\.\d+)?\s*(?:[-–/:]\s*\d+(?:\.\d+)?)?\s*%?)$/;
  const casefold = (s) => s.toLowerCase().replace(/[ßςſµ]/g, (c) => ({ "ß": "ss", "ς": "σ", "ſ": "s", "µ": "μ" })[c]).replaceAll("i\u0307", "i");       // İ becomes i, not i and a dot on its own
  const cut = (s) => { const c = [...s]; return c.length > 80 ? c.slice(0, 80).join("") + "…" : s; };

  /* Spaces and a full stop at the end don't make another option. Capitals do: mV isn't MV. */
  const option = (s) => s.replace(/\s+/g, " ").trim().replace(/\.+$/, "").trimEnd();

  /* The options without their labels: "(A) 5", "(B) 6" or "A. 5", "B. 6". */
  function plainOptions(options) {
    let texts = options.map((o) => String(o).trim());
    const labels = texts.map((t) => t.match(/^\(?([A-Z])\s*[).:、．]/));
    if (texts.length > 1 && labels.every(Boolean) && labels.map((m) => m[1]).sort().every((c, i) => c.charCodeAt(0) === 65 + i)) texts = texts.map((t, i) => t.slice(labels[i][0].length));
    return texts.map(option);
  }

  /* Capitals don't make another question, unless they make another unit: mV and MV, mW and MW. Maße and Masse are two words. */
  function fold(word) {
    if (word.length > 1 && (word[0] === "m" || word[0] === "M")) {
      const a = oneUnit("m" + word.slice(1)), b = oneUnit("M" + word.slice(1));
      if (a && b && JSON.stringify(a) !== JSON.stringify(b)) return word;
    }
    return word.split(/[ßẞ]/).map(casefold).join("ß");
  }
  /* A capital I stays one: it can be the capital of i or, in Turkish, of ı. */
  const dots = (word, low) => (word.length === low.length ? [...low].map((x, k) => (word[k] === "I" ? "I" : x)).join("") : low);
  const words = (s) => s.replaceAll("İ", "i").replace(/[\p{L}\p{Nl}\p{No}]+/gu, (w) => (/^\p{L}/u.test(w) ? dots(w, fold(w)) : w));
  const plainQuestion = (s) => words(String(s).replace(/\s+/g, " ").trim().replace(/[ :.?\-–_…]+$/, ""));

  const alike = (a, b) => a.every((x, n) => x === b[n] || x === "I" || b[n] === "I");
  /* The positions of texts that say the same. IŞIK is ışık and INCH is inch, but sınır isn't sinir. */
  function groups(texts) {
    const found = new Map();                                                         // without the difference between I, ı and i
    texts.forEach((t, i) => {
      const k = t.replace(/[Iı]/g, "i"); if (!found.has(k)) found.set(k, []);
      const g = found.get(k).find(([u]) => u === t || (u.length === t.length && alike([...u], [...t])));
      if (!g) found.get(k).push([t, [i]]);
      else { if (g[0].includes("I") && g[0] !== t) { const c = [...t]; g[0] = [...g[0]].map((a, n) => (a === "I" ? c[n] : a)).join(""); } g[1].push(i); }
    });
    return [...found.values()].flatMap((l) => l.map(([, rows]) => rows));
  }

  /* Another option is marked, and each question offers what the other one calls right. */
  function differ(aOptions, a, bOptions, b) {
    if (casefold(a) === casefold(b)) return a !== b && bOptions.includes(a) && aOptions.includes(b);         // mV and MV, but not Yes and yes
    return bOptions.some((o) => casefold(o) === casefold(a)) && aOptions.some((o) => casefold(o) === casefold(b));
  }

  /* questions: [{text, options: [...], key: position or null}] -> [{kind, rows, note, marked}] */
  function contradictions(questions) {
    const out = [], usable = [], add = (kind, rows, note, marked = false, also = []) => out.push({ kind, rows, note, marked, also });
    questions.forEach((q, i) => {
      const options = plainOptions(q.options), inside = q.key !== null && q.key >= 0 && q.key < options.length;
      if (q.key === null) add("key", [i], "it can't be read");
      else if (!inside) add("key", [i], "the marked option doesn't exist");
      else if (!options[q.key]) add("key", [i], "the marked option is empty");
      else { const t = plainQuestion(q.text); if (t) usable.push([t, [i, options, options[q.key]]]); }
      for (const o of new Set(options)) {
        const n = options.filter((x) => x === o).length;
        if (o && n > 1) { const right = inside && options[q.key] === o; add("twice", [i], `${n} × “${cut(o)}”${right ? ", marked right" : ""}`, right); }
      }
      const dates = options.filter((o) => DATE.test(o));
      if ((dates.length && options.every((o) => !o || DATE.test(o) || RANGE.test(o))) || dates.length > 1) add("date", [i], dates.join(", "));
    });
    for (const group of groups(usable.map((u) => u[0]))) {
      const rows = group.map((k) => usable[k][1]), first = new Map(), copies = new Map(), marked = new Map();                                   // rows with the same options and the same key count once
      for (const row of rows) { const k = JSON.stringify([row[1], row[2]]); if (!first.has(k)) { first.set(k, row); copies.set(row[0], []); } else copies.get(first.get(k)[0]).push(row[0]); }
      for (const row of first.values()) { const k = casefold(row[2]); if (!marked.has(k)) marked.set(k, []); marked.get(k).push(row); }
      for (const [i, ao, a] of first.values()) for (const o of new Set(ao.map(casefold))) for (const [j, bo, b] of marked.get(o) || [])
        if (j > i && differ(ao, a, bo, b)) add("conflict", [i, j], `“${cut(a)}” or “${cut(b)}”`, false, [...copies.get(i), ...copies.get(j)].sort((x, y) => x - y));
    }
    return out.sort((x, y) => x.rows[0] - y.rows[0] || x.rows.length - y.rows.length || (x.rows[1] || 0) - (y.rows[1] || 0) || (x.kind < y.kind ? -1 : x.kind > y.kind ? 1 : 0));
  }

  /* The key as a letter ("C", "(c)"), a number counted from `first`, or the text of the option. A letter or a number that no
     option has as its place, but one has as its text, is the text: 20 with the options 10 and 20. */
  const LETTER = /^\(?([A-Za-z])\)?\.?$/;
  function readKey(value, options, first = 0) {
    if (Array.isArray(value) && value.length === 1) value = value[0];
    const s = String(value ?? "").trim(), m = s.match(LETTER), at = options.map((o) => String(o).trim()).indexOf(s); let place;
    if (m) place = m[1].toUpperCase().charCodeAt(0) - 65;
    else if (at >= 0 && !/^\d+$/.test(s)) return at;
    else if (/^\d+(?:\.0)?$/.test(s)) place = parseInt(s, 10) - first;
    else return null;
    return at >= 0 && (place < 0 || place >= options.length) ? at : place;
  }

  /* ---------------- only here: repeated questions without options ---------------- */
  const number = (s) => { if (/^\s*[-+]?\d{1,3}(?:\.\d{3})+,\d+\s*$/.test(s)) s = s.replaceAll(".", "").replace(",", "."); else if (/^\s*[-+]?\d+,(?:\d{1,2}|\d{4,})\s*$/.test(s)) s = s.replace(",", "."); const t = s.replace(/[$€£]/g, "").replace(/(?<=\d),(?=\d{3}(?!\d))/g, "").trim(); return /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(t) ? parseFloat(t) : null; };
  const CURRENCY = /[$€£¥₺₹]|\b(?:USD|EUR|GBP|TRY|JPY|CHF|INR)\b/, CODE = { $: "USD", "€": "EUR", "£": "GBP", "¥": "JPY", "₺": "TRY", "₹": "INR" };

  /* What an answer says, so that two of them can be compared: 1e3 and 1000, 1 kg and 1000 g are the same. 1 mV and 1 MV aren't. */
  function meaning(s) {
    const n = number(s.replace(CURRENCY, "")); if (n !== null) return "number " + n;
    const m = s.trim().replace(/\.$/, "").match(/^([-+]?[\d.,]*\d(?:[eE][-+]?\d+)?)\s*([^\d\s.,].*)$/), v = m ? number(m[1]) : null;
    if (v !== null) for (const name of [m[2], m[2].toLowerCase()]) {
      let unit; try { unit = parseUnit(name); } catch (e) { continue; }
      const degrees = unit[1].reduce((n, x) => n + Math.abs(x), 0) === 1 && (unit[1][7] || unit[1][8]);                                 // 1 °C is 274.15 K
      if (degrees) return `quantity ${+((unit[1][7] ? v : (v - 32) / 1.8) + 273.15).toPrecision(12)} ${parseUnit("K")[1]}`;
      if (unit[1].some((x) => x)) return `quantity ${+(v * unit[0]).toPrecision(12)} ${unit[1]}`;
    }
    return "text " + words(option(s));
  }

  /* One finding for every other answer, against the first one. A thousand copies of a question don't make a million pairs. */
  function repeated(questions, answers) {
    const out = [], asked = questions.map((q, i) => [plainQuestion(q), i]).filter(([t, i]) => t && answers[i].trim());
    for (const group of groups(asked.map(([t]) => t))) {
      if (group.length < 2) continue;
      const rows = group.map((k) => asked[k][1]), money = rows.map((i) => (answers[i].match(CURRENCY) || [""])[0]).map((c) => CODE[c] || c), mixed = new Set(money.filter(Boolean)).size > 1;        // 10 € isn't 10 $, but 10 can be either
      const [a, ...others] = groups(rows.map((i, n) => meaning(answers[i]) + (mixed ? " " + money[n] : ""))).map((g) => g.map((n) => rows[n])).sort((x, y) => x[0] - y[0]);
      for (const b of others) out.push({ kind: "conflict", rows: [a[0], b[0]], note: `“${cut(option(answers[a[0]]))}” or “${cut(option(answers[b[0]]))}”`, marked: false, also: [...a.slice(1), ...b.slice(1)].sort((x, y) => x - y) });
    }
    return out.sort((x, y) => x.rows[0] - y.rows[0] || x.rows[1] - y.rows[1]);
  }

  /* ---------------- files ---------------- */
  function readCSV(text) {
    text = text.replace(/^\ufeff/, "");
    const head = text.slice(0, 20000).split(/\r?\n/)[0].replace(/"[^"]*"/g, ""), count = (c) => head.split(c).length;
    const sep = [",", ";", "\t"].reduce((a, b) => (count(b) > count(a) ? b : a)), rows = [];
    let row = [], cell = "", quoted = false, closed = false, i = 0;
    const endCell = () => { row.push(cell); cell = ""; closed = false; }, endRow = () => { endCell(); if (row.length > 1 || row[0] !== "") rows.push(row); row = []; };
    for (; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else { quoted = false; closed = true; } }
      else if (c === '"' && cell === "" && !closed) quoted = true;
      else if (c === sep) endCell();
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; endRow(); }
      else cell += c;
    }
    if (quoted) throw new Error("A quotation mark is never closed, so the rows can't be told apart.");
    if (cell !== "" || row.length || closed) endRow();
    if (!rows.length) return [];
    const names = rows[0].map((n, k) => n.trim() || `column ${k + 1}`), seen = new Map();
    const unique = names.map((n) => { const k = (seen.get(n) || 0) + 1; seen.set(n, k); return k > 1 ? `${n} (${k})` : n; });
    const out = rows.slice(1).map((r) => Object.fromEntries(unique.map((n, k) => [n, r[k] ?? ""])));
    const long = rows.slice(1).flatMap((r, i) => (r.slice(names.length).some((c) => c.trim()) ? [i] : []));
    if (long.length) out.warning = `${long.length.toLocaleString("en")} ${long.length === 1 ? "row has" : "rows have"} more cells than there are column names, the first is row ${long[0]}. I can't tell what belongs where and left out what was over, so don't trust the result. A decimal comma without quotation marks does that: 1,25 becomes 1 and 25.`;
    return out;
  }

  function readJSONL(text) {
    return text.replace(/^\ufeff/, "").split("\n").map((l, i) => [l, i]).filter(([l]) => l.trim()).map(([l, i]) => { try { return JSON.parse(l); } catch (e) { throw new Error(`Line ${i + 1} is not valid JSON.`); } });
  }

  const isRecord = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  /* The lists of rows in a record, also further down: {"train": [...], "data": {"test": [...]}}. */
  function partsOf(x, before = "", deep = 0) {
    const all = Object.entries(x), lists = all.filter(([, v]) => Array.isArray(v) && v.some(isRecord));
    const inside = all.filter(([, v]) => isRecord(v)), plain = (v) => Object.values(v).some((y) => y !== null && typeof y !== "object");
    if (!lists.length && inside.some(([, v]) => plain(v))) return [];                // {"q1": {"question": ...}}: these are the rows
    return all.flatMap(([k, v]) => (Array.isArray(v) && v.some(isRecord) ? [[before + k, v]] : isRecord(v) && deep < 2 ? partsOf(v, before + k + ".", deep + 1) : []));
  }

  /* Entries that aren't rows, such as null, are left out, and the page says so. */
  function onlyRecords(list, name = "") {
    const at = list.flatMap((r, i) => (isRecord(r) ? [i] : [])), bad = list.length - at.length, out = at.map((i) => list[i]);
    if (bad) out.warning = `${bad.toLocaleString("en")} ${bad === 1 ? "entry" : "entries"}${name ? ` in ${name}` : ""} can't be read as a question and ${bad === 1 ? "is" : "are"} left out, the first is number ${list.findIndex((r) => !isRecord(r))}.`;
    if (bad || name) out.places = at.map((i) => (name ? `${name} ${i}` : String(i)));
    return out;
  }
  function readJSON(text) {
    let x; try { x = JSON.parse(text.replace(/^\ufeff/, "")); } catch (e) { const rows = text.trim().includes("\n") ? (() => { try { return readJSONL(text); } catch (f) { return null; } })() : null; if (!rows) throw new Error("This is not valid JSON."); x = rows; }
    if (Array.isArray(x)) return x.some(isRecord) ? onlyRecords(x) : x;
    if (!isRecord(x)) return x;
    const parts = partsOf(x);
    if (!parts.length) return Object.values(x).every(isRecord) ? Object.values(x) : x;
    /* Lists with the same columns are parts of one test: train and test. Another list, of subjects or sources, isn't. */
    const names = (l) => new Set(l.slice(0, 50).filter(isRecord).flatMap((r) => Object.keys(r))), asks = (l) => !!guess(l.filter(isRecord).slice(0, 200).map((r) => flat(r))).question;
    const main = parts.find(([, l]) => asks(l)) || parts[0], has = names(main[1]), mine = parts.filter(([, l]) => { const n = [...names(l)]; return l === main[1] || n.filter((k) => has.has(k)).length > Math.max(n.length, has.size) / 2; });
    const read = mine.map(([n, l]) => onlyRecords(l, mine.length > 1 ? n : "")), out = read.flat(), others = parts.filter((p) => !mine.includes(p)).map(([n]) => n);
    if (read.some((l) => l.places)) out.places = read.flatMap((l) => l.places);
    const lost = read.map((l) => l.warning).filter(Boolean).join(" "); if (lost) out.warning = lost;
    const said = [mine.length > 1 ? `The file has ${mine.length} lists of questions, and I read them together: ${mine.map(([n, l]) => `${n} (${l.length.toLocaleString("en")})`).join(", ")}.` : "", others.length ? `I read only ${mine.map(([n]) => n).join(", ")} and left out ${others.join(", ")}.` : ""].filter(Boolean).join(" ");
    if (said) out.note = said;
    return out;
  }

  /* {qa: {question: ...}} gets the names "qa.question" too; {text: [...], label: [...]} stays whole, it is a list of options. */
  function flat(row, before = "", out = {}, deep = 0) {
    for (const [k, v] of Object.entries(row)) { out[before + k] = v; if (isRecord(v) && deep < 2) flat(v, before + k + ".", out, deep + 1); }
    return out;
  }

  function readFile(name, text) {
    const kind = (name.match(/\.([a-z0-9]+)$/i) || ["", ""])[1].toLowerCase();
    if (!["csv", "tsv", "json", "jsonl", "ndjson"].includes(kind)) throw new Error(/^(?:xlsx?|ods|numbers)$/.test(kind) ? "I can't read a spreadsheet file. Save it as CSV first." : "I can read .csv, .tsv, .json and .jsonl. Save the file as one of these first.");
    let rows = kind === "json" ? readJSON(text) : kind === "jsonl" || kind === "ndjson" ? readJSONL(text) : readCSV(text);
    if (kind !== "json" && rows.some(isRecord) && !rows.every(isRecord)) rows = onlyRecords(rows);
    if (!Array.isArray(rows) || !rows.length || !rows.every(isRecord)) throw new Error("I can't find a list of questions in this file. Every question should be one row, with named columns.");
    return kind === "csv" || kind === "tsv" ? rows : Object.assign(rows.map((r) => flat(r)), { places: rows.places, note: rows.note, warning: rows.warning });
  }

  /* A list that was written into a cell: ["a", "b"], ['a', 'b'] or {'A': 'a'}. */
  function listInCell(s) {
    s = s.trim(); if (!/^[[{(][\s\S]*[\]})]$/.test(s)) return null;
    try { return JSON.parse(s); } catch (e) { /* Python writes it in another way */ }
    let i = 1; const items = [], record = s[0] === "{", end = s.length - 1, space = () => { while (i < end && /[\s,:]/.test(s[i])) i++; };
    for (space(); i < end; space()) {
      const q = s[i];
      if (q === "'" || q === '"') { let t = ""; for (i++; i < end && s[i] !== q; i++) { if (s[i] === "\\" && i + 1 < end) { i++; t += { n: "\n", t: "\t" }[s[i]] ?? (/['"\\]/.test(s[i]) ? s[i] : "\\" + s[i]); } else t += s[i]; } if (s[i] !== q) return null; i++; items.push(t); }
      else { const m = s.slice(i, end).match(/^[-+]?[\d.]+(?:[eE][-+]?\d+)?|^(?:None|True|False)/); if (!m) return null; items.push(m[0]); i += m[0].length; }
    }
    if (!record) return items;
    return items.length % 2 ? null : Object.fromEntries(items.filter((_, k) => k % 2 === 0).map((k, n) => [k, items[2 * n + 1]]));
  }

  const text = (v) => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

  /* What the columns A, B, C or option_1, option_2 are called, if all of them end that way. The key means the name, not the order. */
  function placesOf(names) {
    for (const t of [/(?:^|[ _.\-]|^option|^choice|^answer|^opt|^ans|^op|^opsiyon|^secenek|^seçenek)([a-z])$/i, /(\d{1,6})$/]) {
      const found = names.map((n) => (n.trim().match(t) || [])[1]);
      if (found.every(Boolean) && new Set(found.map((x) => x.toUpperCase())).size === found.length) return found.map((x) => (/\d/.test(x) ? +x - Math.min(...found) : x.toUpperCase().charCodeAt(0) - 65));
    }
    return null;
  }

  /* The options of a row, and the names they go by if the file gives them some. */
  function optionsOf(row, names) {
    if (names.length > 1) return { options: names.map((n) => text(row[n])), labels: null, places: placesOf(names) };
    let o = row[names[0]];
    if (typeof o === "string") o = listInCell(o) ?? o;
    if (isRecord(o) && Array.isArray(o.text)) return { options: o.text.map(text), labels: Array.isArray(o.label) ? o.label.map(text) : null };
    if (Array.isArray(o) && o.length && o.every((x) => isRecord(x) && "text" in x)) return { options: o.map((x) => text(x.text)), labels: o.every((x) => "label" in x) ? o.map((x) => text(x.label)) : null };
    if (isRecord(o)) return { options: Object.values(o).map(text), labels: Object.keys(o) };
    if (Array.isArray(o)) return { options: o.map(text), labels: null };
    return { options: [], labels: null };
  }

  /* question_id and answer_type are about the question and the answer. They aren't them. */
  const KIND = "type|category|source|length|len|lang|language|format|unit|date|url|hash|image|count|tokens";
  const ABOUT_ANSWER = new RegExp(`(?:^|[ _.\\-])(?:${KIND})$`);
  const ABOUT = new RegExp(`(?:^|[ _.\\-])(?:id|uid|idx|index|no|nr|num|number|${KIND})$|(?:question|problem|prompt|query)(?:id|no|nr|type|number|idx|index)$`);

  /* Which column is what? A guess, to be corrected by the person. */
  function guess(rows) {
    const step = rows.length / Math.min(rows.length, 300), some = Array.from({ length: Math.min(rows.length, 300) }, (_, i) => rows[Math.floor((i + (i * 0.618034) % 1) * step)]);        // spread out, but not every second one
    const seen = new Set(); for (const r of rows) for (const k in r) seen.add(k);
    const names = [...seen], filled = (n) => rows.some((r) => !isRecord(r[n]) && !(Array.isArray(r[n]) && r[n].length > 1) && text(r[n]).trim()), base = (n) => n.split(".").pop().toLowerCase().trim();
    const find = (...tries) => { for (const t of tries) { const n = names.find((x) => t.test(base(x)) && !ABOUT.test(base(x)) && filled(x)); if (n) return n; } return ""; };
    const listed = names.find((n) => /option|choice|answers|endings/.test(base(n)) && some.filter((r) => optionsOf(r, [n]).options.length > 1).length > some.length / 2);
    let options = listed ? [listed] : [];
    if (!options.length) for (const t of [/^(?:option|choice|opt|answer|op|opsiyon|secenek|seçenek)?[ _-]?([a-h])$/, /^(?:option|choice|opt|answer|ans)?[ _-]?([0-9])$/]) {
      const found = names.filter((n) => t.test(base(n)));
      if (found.length > 1) { options = found; break; }
    }
    const NAMED = /solution|rationale|explanation|working|reasoning|steps|çözüm|cozum|lösung|loesung|soluzione|spiegazione/;
    const question = find(/^question$/, /^(?:problem|soru|domanda|frage)$/, /question|problem|prompt|query|stem|input|soru|domanda|frage/), rest = (n) => !options.includes(n) && !options.some((o) => n.startsWith(o + ".")) && n !== question && !ABOUT_ANSWER.test(base(n));
    const pick = (...tries) => { for (const t of tries) { const n = names.find((x) => rest(x) && t.test(base(x)) && filled(x)); if (n) return n; } return ""; };
    const key = pick(/^(?:answer_?key|answerkey|correct_?answer|correct_?option|cop|gold)$/, /^(?:answer|label|target|cevap|risposta|antwort|final_?answer)$/, /^(?!.*[ _.\-]id$)(?:.*(?:answer|correct|label|gold|target|cevap|risposta|antwort|lösung|loesung))/, /answer|correct|label/);
    const context = pick(/^(?:passage|context|article|story|paragraph|metin)$/);
    let best = "", most = 0, sure = false;
    for (const n of names) if (n !== question && n !== context && !options.includes(n) && !/question|problem|prompt/.test(base(n))) { const named = NAMED.test(base(n)), c = (named ? rows : some).filter((r) => typeof r[n] === "string" && (r[n].length > 15 ? /\d\s*(?:=|≈|\\approx)\s*\S/ : /\d\s*[-+*\/×·÷^]\s*\d[^=≈]*[=≈]\s*[-\d]/).test(r[n])).length; if (c > most) { best = n; most = c; sure = named; } }
    const values = key ? rows.map((r) => text(r[key]).trim()) : [], digits = values.length && values.every((v) => /^\d*$/.test(v)), first = digits && !values.includes("0") ? 1 : 0;
    return { names, question, context, options, key, solution: most > 1 || (most && (sure || some.length < 10)) ? best : "", first };
  }

  /* Two passages can have the same question, so the passage is part of it. */
  const whole = (r, c) => (c.context ? text(r[c.context]) + "\n" : "") + (text(r[c.question]).trim() ? text(r[c.question]) : "");
  function questionsOf(rows, c) {
    const all = rows.map((r) => {
      const { options, labels, places: columns } = optionsOf(r, c.options); let v = r[c.key];
      if (Array.isArray(v) && v.length === 1) v = v[0];
      const s = text(v).trim(), said = options.map((o) => o.trim()).indexOf(s), letter = s.match(LETTER), digits = /^\d+(?:\.0)?$/.test(s);
      const names = labels && labels.map((l) => l.trim()), places = names ? placesOf(names) : columns, place = letter ? letter[1].toUpperCase().charCodeAt(0) - 65 : parseInt(s, 10) - c.first;
      let key;
      const name = names && digits && !names.includes(s) ? s.replace(/\.0$/, "") : s;                                               // 1.0 is the label 1
      if (names && names.includes(name)) key = names.indexOf(name) === names.lastIndexOf(name) ? names.indexOf(name) : null;                    // two options called A
      else if (!places || !(letter || digits)) key = readKey(Array.isArray(v) ? text(v) : v, options, c.first);
      else if (names && digits && names.every((n) => /^\d+$/.test(n))) key = said;                                                  // 2, and the labels are 1 and 3
      else key = places.includes(place) ? places.indexOf(place) : said;
      const heads = places && options.map((o) => o.match(/^\s*\(?([A-Z])\s*[).:、．]/));                                             // the column A holds "A. red"
      const plain = heads && heads.length && heads.every((m, n) => m && m[1].charCodeAt(0) - 65 === places[n]) ? options.map((o, n) => o.slice(heads[n][0].length)) : options;
      return { text: whole(r, c), options: plain, key, said, free: digits && !names, out: place < 0 || place >= options.length };
    });
    /* 10 out of 10, 20, 30: if every key is the text of an option and one of them can't be a place, all of them are texts. */
    if (all.every((q) => q.free && q.said >= 0) && all.some((q) => q.out)) for (const q of all) q.key = q.said;
    return all.map(({ text: t, options, key }) => ({ text: t, options, key }));
  }

  const api = { steps, contradictions, readKey, repeated, readCSV, readFile, listInCell, optionsOf, guess, questionsOf, whole, text };
  if (typeof module !== "undefined") module.exports = api;
  root.TestCheck = api;
})(typeof window !== "undefined" ? window : globalThis);
