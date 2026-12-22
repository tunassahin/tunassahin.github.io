/* Stock policy: a port of stockpolicy/formulas.py and simulate.py in
   github.com/tunassahin/stock-policy. tools/check_new_calculators.py runs random items
   through both; with the same seed the simulations see the same demand. */
(function (root) {
  "use strict";
  const DAYS = 250;

  /* ---- formulas.py ---- */
  function erfc(x) {                                             // series below 0.5, Lentz continued fraction above
    const ax = Math.abs(x);
    let r;
    if (ax < 0.5) {
      let sum = ax, term = ax;
      for (let n = 1; n < 60; n++) { term *= -ax * ax / n; const add = term / (2 * n + 1); sum += add; if (Math.abs(add) < 1e-17 * Math.abs(sum)) break; }
      r = 1 - 2 / Math.sqrt(Math.PI) * sum;
    } else {
      const tiny = 1e-300; let f = ax, C = ax, D = 0;
      for (let n = 1; n < 500; n++) {
        const an = n / 2;
        D = ax + an * D; D = Math.abs(D) < tiny ? tiny : D; D = 1 / D;
        C = ax + an / C; C = Math.abs(C) < tiny ? tiny : C;
        const delta = C * D; f *= delta; if (Math.abs(delta - 1) < 1e-16) break;
      }
      r = Math.exp(-ax * ax) / (f * Math.sqrt(Math.PI));
    }
    return x >= 0 ? r : 2 - r;
  }
  const pdf = (z) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  const cdf = (z) => 0.5 * erfc(-z / Math.SQRT2);
  const loss = (z) => pdf(z) - z * cdf(-z);
  function bisect(f, lo, hi) { for (let k = 0; k < 100; k++) { const mid = 0.5 * (lo + hi); if (f(mid) < 0) lo = mid; else hi = mid; } return 0.5 * (lo + hi); }

  function eoq(demand, orderCost, holding) {
    if (!(demand > 0 && orderCost > 0 && holding > 0)) throw new Error("Demand, price, order cost and holding cost must be positive.");
    return Math.sqrt(2 * demand * orderCost / holding);
  }
  const cycleCost = (q, demand, orderCost, holding) => orderCost * demand / q + holding * q / 2;
  function leadTimeDemand(mean, sd, lead, leadSd = 0, dailyCheck = true) {
    if (!(mean > 0 && sd >= 0 && lead >= 0 && leadSd >= 0)) throw new Error("The demand must be positive, and the lead time and the deviations not negative.");
    let m = mean * lead, v = lead * sd ** 2 + (mean * leadSd) ** 2;
    if (dailyCheck) {
      const u = (mean ** 2 + sd ** 2) / (2 * mean), third = mean ** 3 + 3 * mean * sd ** 2 + 2 * sd ** 4 / mean;
      m += u; v += third / (3 * mean) - u ** 2;
    }
    return [m, Math.sqrt(v)];
  }
  function expectedShort(s, q, m, sd) {
    if (sd === 0) return Math.max(m - s, 0) - Math.max(m - s - q, 0);
    return sd * (loss((s - m) / sd) - loss((s + q - m) / sd));
  }
  const fillRate = (s, q, m, sd) => 1 - expectedShort(s, q, m, sd) / q;
  function reorderPoint(q, m, sd, fill) {
    if (!(fill > 0 && fill < 1)) throw new Error("The target must be between 0 and 100 %.");
    return bisect((s) => fillRate(s, q, m, sd) - fill, m - q - 10 * sd, m + 10 * sd);
  }

  /* ---- simulate.py ---- */
  class Rng {
    constructor(seed) { this.a = seed | 0; this.spare = null; }
    uniform() {
      this.a = this.a + 0x6D2B79F5 | 0;
      let t = this.a;
      t = Math.imul(t ^ t >>> 15, 1 | t);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
    normal() {
      if (this.spare !== null) { const z = this.spare; this.spare = null; return z; }
      const r = Math.sqrt(-2 * Math.log(1 - this.uniform())), a = 2 * Math.PI * this.uniform();
      this.spare = r * Math.sin(a);
      return r * Math.cos(a);
    }
    gamma(shape) {
      if (shape < 1) { const u = 1 - this.uniform(); return this.gamma(shape + 1) * u ** (1 / shape); }
      const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
      for (;;) {
        const x = this.normal(), v = (1 + c * x) ** 3;
        if (v > 0 && Math.log(1 - this.uniform()) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
      }
    }
  }
  function demandSource(rng, mean, sd, history) {
    if (history && history.length) return () => history[Math.floor(rng.uniform() * history.length)];
    if (sd === 0) return () => mean;
    const shape = (mean / sd) ** 2, scale = sd * sd / mean;
    return () => scale * rng.gamma(shape);
  }
  function simulate(s, q, mean, sd, lead, { leadSd = 0, days = 250000, seed = 1, history = null, keep = 0 } = {}) {
    if (!(q > 0) || !(lead >= 0) || !Number.isInteger(lead) || days < 1) throw new Error("The order quantity must be positive and the lead time a whole number of days.");
    const rng = new Rng(seed), demand = demandSource(rng, mean, sd, history), due = new Map(), trace = [];
    let net = s + q, position = s + q, asked = 0, late = 0, stock = 0, orders = 0, arrivals = 0, clean = 0, out = 0;
    for (let day = 0; day < days; day++) {
      if (due.has(day)) { arrivals++; if (net >= 0) clean++; net += due.get(day); due.delete(day); }
      const d = demand();
      asked += d; late += Math.min(d, Math.max(d - Math.max(net, 0), 0));
      net -= d; position -= d; stock += Math.max(net, 0); if (net < 0) out++;
      if (position <= s) {
        const n = Math.floor((s - position) / q) + 1, wait = leadSd === 0 ? lead : Math.max(0, Math.floor(lead + leadSd * rng.normal() + 0.5)), at = day + 1 + wait;
        due.set(at, (due.get(at) || 0) + n * q); position += n * q; orders++;
      }
      if (day < keep) trace.push(net);
    }
    return { days, fillRate: asked ? 1 - late / asked : 1, cycleService: arrivals ? clean / arrivals : 1, stock: stock / days, orders, outDays: out, trace };
  }

  const api = { DAYS, erfc, pdf, cdf, loss, eoq, cycleCost, leadTimeDemand, expectedShort, fillRate, reorderPoint, Rng, simulate };
  if (typeof module !== "undefined") module.exports = api;
  root.StockPolicy = api;

  /* ---------------- page ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, numberField, results, plot, legend } = root.Calc;

  root.Calc.mount("stock", (box) => {
    const mean = numberField("Demand per day", 4, "units", { min: 0 }), sd = numberField("Its standard deviation", 2.6, "units", { min: 0 });
    const lead = numberField("Lead time", 5, "days", { min: 0, step: 1 }), leadSd = numberField("Its standard deviation", 1, "days", { min: 0 });
    const price = numberField("Price of one unit", 62, "€", { min: 0 }), order = numberField("Cost of one order", 45, "€", { min: 0 });
    const hold = numberField("Holding cost per year", 20, "% of price", { min: 0 }), fill = numberField("Served from the shelf", 98, "%", { min: 1, max: 99.99, step: 0.5 });
    const ownQ = numberField("Order quantity", "", "units", { min: 0 }), ownS = numberField("Reorder point", "", "units");
    ownQ.input.placeholder = ownS.input.placeholder = "computed";
    const past = el("textarea", { class: "calc-text", rows: 3, spellcheck: "false", placeholder: "e.g. 3 0 5 2 8 4 1 …", "aria-label": "Past daily demand" });
    const out = el("div", { "aria-live": "polite" });
    const group = (title, ...kids) => el("fieldset", {}, el("legend", { text: title }), ...kids);
    box.append(el("div", { class: "calc-grid" }, group("Demand", mean.wrap, sd.wrap), group("Supplier", lead.wrap, leadSd.wrap), group("Money", price.wrap, order.wrap, hold.wrap),
      group("Target", fill.wrap), group("Or try your own", ownQ.wrap, ownS.wrap)),
      el("details", { class: "stock-past" }, el("summary", { text: "Use past demand instead" }), el("p", { class: "calc-note", text: "One number per working day, zeros included. The simulation then draws its days from this list." }), past), out);

    function go() {
      out.textContent = "";
      let history = past.value.split(/[\s;]+|,(?=\s)/).filter(Boolean).map((v) => parseFloat(v.replace(",", ".")));
      let mu = mean.get(), sig = sd.get();
      try {
        if (history.some((v) => !(v >= 0))) throw new Error("Past demand must be a list of numbers, none of them negative.");
        if (history.length) {
          if (history.length < 10) throw new Error("Give at least 10 days of past demand.");
          mu = history.reduce((a, b) => a + b, 0) / history.length;
          sig = Math.sqrt(history.reduce((a, b) => a + (b - mu) ** 2, 0) / (history.length - 1));
        } else history = null;
        const L = Math.round(lead.get()), ls = leadSd.get(), h = hold.get() / 100 * price.get(), yearly = mu * DAYS, target = fill.get() / 100;
        const [m, s1] = leadTimeDemand(mu, sig, L, ls), [m0, s0] = leadTimeDemand(mu, sig, L, ls, false);
        const best = Math.max(1, Math.round(eoq(yearly, order.get(), h)));
        const q = ownQ.input.value.trim() === "" ? best : ownQ.get();
        if (!(q > 0)) throw new Error("The order quantity must be positive.");
        const point = (a, b) => Math.max(0, Math.ceil(reorderPoint(q, a, b, target)));
        const book = point(m0, s0), s = ownS.input.value.trim() === "" ? point(m, s1) : ownS.get();
        if (!Number.isFinite(s)) throw new Error("The reorder point must be a number.");
        const run = simulate(s, q, mu, sig, L, { leadSd: ls, history, keep: DAYS }), runBook = simulate(book, q, mu, sig, L, { leadSd: ls, history });
        const safety = s - m, cost = cycleCost(q, yearly, order.get(), h) + h * safety, pc = (v, d = 2) => (100 * v).toFixed(d);

        out.append(results([["Order", String(+q.toFixed(1)), "units", true], ["When stock + on order is at", String(+s.toFixed(1)), "units or less", true], ["Orders", fmt(yearly / q, 3), "per year"],
          ["On the shelf, on average", fmt(run.stock * price.get(), 3), "€"], ["Ordering and holding", fmt(cost, 3), "€ per year"], ["Served from the shelf", pc(run.fillRate), "% (simulated)", true]]));
        const row = (name, at, promised, r) => el("tr", {}, el("td", { text: name }), el("td", { text: String(+at.toFixed(1)) }), el("td", { text: pc(promised) + " %" }),
          el("td", { class: r.fillRate < target - 0.0025 ? "late" : null, text: pc(r.fillRate) + " %" }), el("td", { text: fmt(r.outDays / (r.days / DAYS), 2) }));
        out.append(el("div", { class: "table-wrap" }, el("table", { class: "calc-table wide" }, el("thead", {}, el("tr", {}, ...["Reorder point", "units", "formula says", "1000 simulated years", "days out per year"].map((t) => el("th", { text: t })))),
          el("tbody", {}, row("Textbook", book, fillRate(book, q, m0, s0), runBook), row(ownS.input.value.trim() === "" ? "With the daily check" : "Yours", s, fillRate(s, q, m, s1), run)))));

        const width = Math.max(340, Math.min(640, box.clientWidth - 40)), small = width < 480, fig = el("div", { class: "calc-figure" });
        const lo = Math.min(0, ...run.trace), hi = Math.max(s + q, ...run.trace) * 1.05;
        fig.append(plot({ width, height: small ? 250 : 320, x0: 0, x1: DAYS, y0: lo < 0 ? lo * 1.15 : 0, y1: hi, xlabel: "working days", ylabel: "stock [units]", title: "One simulated year of stock",
          series: [{ pts: [[0, s], [DAYS, s]], cls: "c3", dash: "6 4" }, { pts: [[0, 0], [DAYS, 0]], cls: "c2" }, { pts: run.trace.map((v, i) => [i + 1, v]), cls: "c1" }] }),
          legend([["c1", "stock at the end of the day (below zero: owed)"], ["c3", "reorder point", true]]));
        const unit = cycleCost(best, yearly, order.get(), h) > 400 ? 1000 : 1;                      // short axis labels
        const f = (x) => cycleCost(x, yearly, order.get(), h) / unit, qx = Math.max(q, best) * 2.6, pts = (g) => Array.from({ length: 120 }, (_, i) => { const x = qx * (i + 4) / 124; return [x, g(x)]; });
        fig.append(plot({ width, height: small ? 250 : 300, x0: 0, x1: qx, y0: 0, y1: f(best) * 2.4, xlabel: "order quantity [units]", ylabel: unit > 1 ? "1000 € per year" : "€ per year", title: "Yearly cost against order quantity",
          series: [{ pts: pts((x) => order.get() * yearly / x / unit), cls: "c2", dash: "5 4" }, { pts: pts((x) => h * x / 2 / unit), cls: "c4", dash: "5 4" }, { pts: pts(f), cls: "c1" }],
          marks: [{ x: best, y: f(best), cls: "c1", label: `EOQ ${best}` }].concat(q !== best ? [{ x: q, y: f(q), cls: "c5", label: "yours" }] : []) }),
          legend([["c1", "ordering + holding"], ["c2", "ordering", true], ["c4", "holding", true]]));
        out.append(fig);
        if (history) out.prepend(el("p", { class: "calc-note", text: `Past demand: ${history.length} days, ${fmt(mu, 3)} per day, standard deviation ${fmt(sig, 3)}.` }));
      } catch (e) { out.textContent = ""; out.append(el("p", { class: "calc-error", text: e.message })); }
    }
    for (const f of [mean, sd, lead, leadSd, price, order, hold, fill, ownQ, ownS]) f.input.addEventListener("change", go);
    past.addEventListener("change", go);
    go();
  });
})(typeof window !== "undefined" ? window : globalThis);
