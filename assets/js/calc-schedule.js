/* Job-shop scheduler: a line-by-line port of jobshop/model.py and solve.py in
   github.com/tunassahin/shop-scheduler. Same rules, same tie-breaks, same random
   tenures, so the same schedules; tools/check_more_calculators.py compares the two. */
(function (root) {
  "use strict";
  const RULES = { SPT: "shortest processing time", LPT: "longest processing time", MWKR: "most work remaining",
    LWKR: "least work remaining", MOR: "most operations remaining", FCFS: "first come, first served",
    EDD: "earliest due date", CR: "smallest critical ratio" };
  const key2 = (j, k) => j * 4096 + k;            // operation id

  function instance(jobs, due = null, names = null, machineNames = null) {
    if (!jobs.length || jobs.some((o) => !o.length)) throw new Error("every job needs at least one operation");
    for (const o of jobs) for (const [m, p] of o) if (m < 0 || p < 0) throw new Error("machines and times must be non-negative");
    for (const o of jobs) for (const [m, p] of o) if (!(m < 10000 && p <= 1e9)) throw new Error("a machine or a time is too large to be real");
    if (due && due.length !== jobs.length) throw new Error("one due date per job");
    const nMachines = 1 + Math.max(...jobs.flatMap((o) => o.map((x) => x[0])));
    const ops = [];
    jobs.forEach((o, j) => o.forEach((_, k) => ops.push([j, k])));
    return { jobs, due, names, machineNames, nJobs: jobs.length, nMachines, ops };
  }
  function lowerBound(inst) {
    const load = new Array(inst.nMachines).fill(0);
    for (const o of inst.jobs) for (const [m, p] of o) load[m] += p;
    return Math.max(Math.max(...inst.jobs.map((o) => o.reduce((s, x) => s + x[1], 0))), Math.max(...load));
  }

  function evaluate(inst, seqs) {
    const nOps = inst.ops.length;
    if (seqs.reduce((s, q) => s + q.length, 0) !== nOps) throw new Error("the sequences must contain every operation once");
    const mpos = new Map();
    seqs.forEach((seq, m) => seq.forEach((op, i) => mpos.set(key2(op[0], op[1]), [m, i])));
    const indeg = new Map();
    for (const [j, k] of inst.ops) { const [, i] = mpos.get(key2(j, k)); indeg.set(key2(j, k), (k > 0 ? 1 : 0) + (i > 0 ? 1 : 0)); }
    const ready = inst.ops.filter(([j, k]) => indeg.get(key2(j, k)) === 0);
    const start = new Map();
    let done = 0;
    while (ready.length) {
      const [j, k] = ready.pop(), [m, i] = mpos.get(key2(j, k));
      let s = 0;
      if (k > 0) s = start.get(key2(j, k - 1)) + inst.jobs[j][k - 1][1];
      if (i > 0) { const [pj, pk] = seqs[m][i - 1]; s = Math.max(s, start.get(key2(pj, pk)) + inst.jobs[pj][pk][1]); }
      start.set(key2(j, k), s);
      done++;
      const nxt = [];
      if (k + 1 < inst.jobs[j].length) nxt.push([j, k + 1]);
      if (i + 1 < seqs[m].length) nxt.push(seqs[m][i + 1]);
      for (const op of nxt) { const id = key2(op[0], op[1]); indeg.set(id, indeg.get(id) - 1); if (indeg.get(id) === 0) ready.push(op); }
    }
    if (done < nOps) return null;
    return schedule(inst, seqs.map((q) => q.slice()), start);
  }

  function schedule(inst, seqs, start) {
    const end = new Map();
    for (const [j, k] of inst.ops) end.set(key2(j, k), start.get(key2(j, k)) + inst.jobs[j][k][1]);
    let makespan = 0;
    for (const v of end.values()) makespan = Math.max(makespan, v);
    const completion = inst.jobs.map((o, j) => end.get(key2(j, o.length - 1)));
    return { inst, sequences: seqs, start, end, makespan, completion };
  }

  function metrics(s) {
    const inst = s.inst, c = s.completion, busy = new Array(inst.nMachines).fill(0);
    for (const o of inst.jobs) for (const [m, p] of o) busy[m] += p;
    const out = { makespan: s.makespan, meanFlow: c.reduce((a, b) => a + b, 0) / c.length,
      utilisation: s.makespan ? busy.reduce((a, b) => a + b, 0) / (inst.nMachines * s.makespan) : 0 };
    if (inst.due) {
      const late = c.map((ci, j) => Math.max(0, ci - inst.due[j]));
      out.totalTardiness = late.reduce((a, b) => a + b, 0);
      out.tardyJobs = late.filter((x) => x > 0).length;
      out.maxLateness = Math.max(...c.map((ci, j) => ci - inst.due[j]));
    }
    return out;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return { u32: () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; } };
  }

  function dispatch(inst, rule = "MWKR") {
    if (!(rule in RULES)) throw new Error(`unknown rule ${rule}`);
    if ((rule === "EDD" || rule === "CR") && !inst.due) throw new Error(`${rule} needs due dates`);
    const n = inst.nJobs, nxt = new Array(n).fill(0), jobReady = new Array(n).fill(0), machReady = new Array(inst.nMachines).fill(0);
    const rem = inst.jobs.map((o) => o.reduce((s, x) => s + x[1], 0));
    const seqs = Array.from({ length: inst.nMachines }, () => []);
    let left = inst.ops.length;
    while (left) {
      const cand = [];
      for (let j = 0; j < n; j++) if (nxt[j] < inst.jobs[j].length) cand.push(j);
      const est = {};
      let bestJ = -1, bestC = Infinity;
      for (const j of cand) {
        const [m, p] = inst.jobs[j][nxt[j]];
        est[j] = Math.max(jobReady[j], machReady[m]);
        if (est[j] + p < bestC) { bestJ = j; bestC = est[j] + p; }
      }
      const mStar = inst.jobs[bestJ][nxt[bestJ]][0];
      const conflict = cand.filter((j) => inst.jobs[j][nxt[j]][0] === mStar && (est[j] < bestC || j === bestJ));
      const key = (j) => {
        const p = inst.jobs[j][nxt[j]][1];
        switch (rule) {
          case "SPT": return p;
          case "LPT": return -p;
          case "MWKR": return -rem[j];
          case "LWKR": return rem[j];
          case "MOR": return -(inst.jobs[j].length - nxt[j]);
          case "FCFS": return jobReady[j];
          case "EDD": return inst.due[j];
          default: return rem[j] > 0 ? (inst.due[j] - est[j]) / rem[j] : -Infinity;
        }
      };
      let j = conflict[0], kj = key(j);
      for (const c of conflict.slice(1)) { const kc = key(c); if (kc < kj) { j = c; kj = kc; } }
      const [m, p] = inst.jobs[j][nxt[j]];
      seqs[m].push([j, nxt[j]]);
      jobReady[j] = machReady[m] = est[j] + p;
      rem[j] -= p; nxt[j]++; left--;
    }
    return evaluate(inst, seqs);
  }

  function criticalPath(s) {
    const inst = s.inst, mpos = new Map();
    s.sequences.forEach((seq, m) => seq.forEach((op, i) => mpos.set(key2(op[0], op[1]), [m, i])));
    let op = inst.ops.find(([j, k]) => s.end.get(key2(j, k)) === s.makespan);
    const path = [op];
    for (;;) {
      const [j, k] = op, [m, i] = mpos.get(key2(j, k)), st = s.start.get(key2(j, k));
      if (i > 0 && s.end.get(key2(...s.sequences[m][i - 1])) === st) op = s.sequences[m][i - 1];
      else if (k > 0 && s.end.get(key2(j, k - 1)) === st) op = [j, k - 1];
      else break;
      path.push(op);
    }
    return path.reverse();
  }

  function score(s, objective) {
    if (objective === "makespan") return [s.makespan, 0];
    return [s.completion.reduce((a, ci, j) => a + Math.max(0, ci - s.inst.due[j]), 0), s.makespan];
  }
  const less = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);

  function neighbours(cur, objective) {
    const inst = cur.inst;
    if (objective === "makespan") {
      const path = criticalPath(cur), out = [];
      for (let i = 0; i + 1 < path.length; i++) {
        const a = path[i], b = path[i + 1];
        if (inst.jobs[a[0]][a[1]][0] === inst.jobs[b[0]][b[1]][0]) out.push([a, b]);
      }
      return out;
    }
    const out = [];
    for (const seq of cur.sequences) for (let i = 0; i + 1 < seq.length; i++) out.push([seq[i], seq[i + 1]]);
    return out;
  }

  function tabuSearch(inst, initial = null, iterations = 3000, tenure = null, seed = 1, stall = 1500, objective = "makespan") {
    if (objective !== "makespan" && objective !== "tardiness") throw new Error("objective is 'makespan' or 'tardiness'");
    if (objective === "tardiness" && !inst.due) throw new Error("tardiness needs due dates");
    tenure = tenure || (objective === "makespan" ? [5, 12] : [10, 20]);
    let cur = initial || dispatch(inst, objective === "makespan" ? "MWKR" : "EDD");
    let best = cur, bestScore = score(cur, objective);
    const rng = mulberry32(seed), tabu = new Map(), history = [bestScore[0]], lb = lowerBound(inst);
    const tk = (a, b) => key2(a[0], a[1]) * 16777216 + key2(b[0], b[1]);
    let since = 0;
    for (let it = 0; it < iterations; it++) {
      if ((objective === "makespan" && best.makespan === lb) || (objective === "tardiness" && bestScore[0] === 0) || since >= stall) break;
      const moves = neighbours(cur, objective);
      if (!moves.length) break;
      let chosen = null, fallback = null;
      for (const [a, b] of moves) {
        const m = inst.jobs[a[0]][a[1]][0];
        const seqs = cur.sequences.map((q) => q.slice());
        const i = seqs[m].findIndex((o) => o[0] === a[0] && o[1] === a[1]);
        seqs[m][i] = b; seqs[m][i + 1] = a;
        const nb = evaluate(inst, seqs);
        if (!nb) continue;
        const sc = score(nb, objective);
        if (!fallback || less(sc, fallback[1])) fallback = [nb, sc, a, b];
        const t = tabu.has(tk(a, b)) ? tabu.get(tk(a, b)) : -1;
        const allowed = t < it || less(sc, bestScore);
        if (allowed && (!chosen || less(sc, chosen[1]))) chosen = [nb, sc, a, b];
      }
      if (!chosen) chosen = fallback;
      if (!chosen) break;
      const [nb, sc, a, b] = chosen;
      cur = nb;
      tabu.set(tk(b, a), it + tenure[0] + rng.u32() % (tenure[1] - tenure[0] + 1));
      if (less(sc, bestScore)) { best = cur; bestScore = sc; since = 0; } else since++;
      history.push(bestScore[0]);
    }
    return [best, history];
  }

  /* "name | due | machine time, machine time, ..." per line; an optional first line
     "machines: a, b, c" fixes the machine order. */
  function parseRoutes(text) {
    const lines = text.split(/\r?\n/).map((l, n) => ({ n: n + 1, l: l.split("#")[0].trim() })).filter((x) => x.l);
    let machines = [];
    if (lines.length && /^machines\s*:/i.test(lines[0].l)) machines = lines.shift().l.split(":")[1].split(",").map((s) => s.trim()).filter(Boolean);
    const idx = new Map(machines.map((m, i) => [m.toLowerCase(), i]));
    const jobs = [], due = [], names = [];
    lines.forEach(({ l, n }, j) => {
      const parts = l.split("|").map((s) => s.trim());
      if (parts.length < 2) throw new Error(`line ${n}: write "name | due | machine time, …"`);
      const route = parts[parts.length - 1], d = parts.length >= 3 ? parseFloat(parts[1]) : NaN;
      const ops = route.split(",").map((s) => s.trim()).filter(Boolean).map((s) => {
        const mm = s.match(/^(.*\S)\s+(\d+(?:\.\d+)?)$/);
        if (!mm) throw new Error(`line ${n}: "${s}" should be a machine name and a time`);
        const key = mm[1].toLowerCase();
        if (!idx.has(key)) { idx.set(key, machines.length); machines.push(mm[1]); }
        return [idx.get(key), Math.round(parseFloat(mm[2]))];
      });
      if (!ops.length) throw new Error(`line ${n}: the route is empty`);
      jobs.push(ops); due.push(d); names.push(parts[0] || `job ${j + 1}`);
    });
    if (!jobs.length) throw new Error("add at least one job");
    if (jobs.length > 40 || jobs.reduce((s, o) => s + o.length, 0) > 400) throw new Error("this page handles up to 40 jobs and 400 operations");
    const dated = due.filter(Number.isFinite).length;
    if (dated && dated < jobs.length) throw new Error("some jobs have a due date and some do not. Give one to every job or to none.");
    return instance(jobs, dated ? due : null, names, machines);
  }

  const api = { RULES, instance, lowerBound, evaluate, metrics, dispatch, criticalPath, tabuSearch, parseRoutes, mulberry32 };
  if (typeof module !== "undefined") module.exports = api;
  root.Schedule = api;

  /* ---------------- page ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, selectField, results, svg } = root.Calc;
  const START = `machines: saw, lathe, mill, drill, inspection
shaft        | 300 | saw 15, lathe 90, mill 30, inspection 15
bracket      | 480 | saw 10, mill 120, drill 25, inspection 10
flange       | 240 | saw 20, lathe 60, drill 40, inspection 15
housing      | 720 | saw 25, mill 180, drill 45, inspection 20
pins (batch) | 180 | saw 10, lathe 45, inspection 10
plate        | 400 | saw 15, mill 60, drill 60, inspection 10
spacers      | 360 | saw 10, lathe 75, inspection 15
gear blank   | 600 | saw 20, lathe 80, mill 90, drill 20, inspection 15
cover        | 270 | saw 10, mill 45, drill 15, inspection 10
fixture      | 840 | saw 30, mill 150, drill 30, lathe 40, inspection 20`;
  const COLORS = ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728", "#9467bd", "#8c564b", "#e377c2", "#7f7f7f", "#bcbd22", "#17becf"];

  root.Calc.mount("schedule", (box) => {
    const ta = el("textarea", { class: "calc-text", rows: 12, spellcheck: "false", "aria-label": "Jobs: name | due | route" });
    ta.value = START;
    const method = selectField("Schedule by", [["tabu-makespan", "Tabu search: shortest day"], ["tabu-tardiness", "Tabu search: fewest late minutes"]]
      .concat(Object.entries(RULES).map(([k, v]) => [k, `Rule ${k}: ${v}`])), "tabu-makespan");
    const run = el("button", { type: "button", class: "btn small", text: "Schedule" });
    const out = el("div", { "aria-live": "polite" });
    box.append(el("p", { class: "calc-note", text: "One job per line: name | due (minutes) | machine time, machine time, … The first line fixes the machine order." }),
      ta, el("div", { class: "calc-grid" }, method.wrap), run, out);
    run.addEventListener("click", go);
    method.input.addEventListener("change", go);

    function go() {
      out.textContent = "";
      let inst;
      try { inst = parseRoutes(ta.value); } catch (e) { out.append(el("p", { class: "calc-error", text: e.message })); return; }
      const how = method.get();
      let s, hist = null;
      try {
        if (how === "tabu-makespan") [s, hist] = tabuSearch(inst, null, 3000, null, 1, 1500, "makespan");
        else if (how === "tabu-tardiness") [s, hist] = tabuSearch(inst, null, 3000, null, 1, 1500, "tardiness");
        else s = dispatch(inst, how);
      } catch (e) { out.append(el("p", { class: "calc-error", text: e.message + (/due/.test(e.message) ? " Give every job a due date." : "") })); return; }
      const m = metrics(s), lb = lowerBound(inst);
      const rows = [["Makespan", String(m.makespan), "min", true], ["Lower bound", String(lb), "min (busiest machine or longest job)"],
        ["Mean flow time", fmt(m.meanFlow, 4), "min"], ["Machine utilisation", fmt(100 * m.utilisation, 3), "%"]];
      if (inst.due) rows.push(["Late jobs", `${m.tardyJobs} of ${inst.nJobs}`, "", true], ["Total tardiness", fmt(m.totalTardiness, 4), "min"]);
      if (hist) rows.push(["Tabu iterations", String(hist.length - 1), ""]);
      out.append(results(rows));

      // Gantt chart
      const fig = el("div", { class: "calc-figure" });
      out.append(fig);
      const PW = Math.max(330, Math.min(760, fig.clientWidth || 640)), lw = PW < 480 ? 70 : 92, rowH = 30;
      const H = inst.nMachines * rowH + 56, W = PW, tmax = Math.max(m.makespan, ...(inst.due || [0])) * 1.04 || 1;
      const X = (t) => lw + t / tmax * (W - lw - 10);
      const g = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "calc-plot gantt", role: "img", "aria-label": "Gantt chart of the schedule" });
      const step = [10, 20, 50, 100, 200, 500, 1000, 2000].find((v) => tmax / v <= 8) || 5000;
      for (let t = 0; t <= tmax; t += step) {
        g.append(svg("line", { x1: X(t), x2: X(t), y1: 4, y2: H - 38, class: "grid" }));
        const tx = svg("text", { x: X(t), y: H - 22, "text-anchor": "middle", class: "tick" }); tx.textContent = t; g.append(tx);
      }
      (inst.machineNames || []).forEach((name, mi) => {
        const tx = svg("text", { x: lw - 8, y: 8 + mi * rowH + rowH / 2, "text-anchor": "end", class: "axis" }); tx.textContent = name; g.append(tx);
      });
      s.sequences.forEach((seq, mi) => seq.forEach(([j, k]) => {
        const p = inst.jobs[j][k][1], st = s.start.get(j * 4096 + k), y = 8 + mi * rowH + 3;
        const r = svg("rect", { x: X(st), y, width: Math.max(0.5, X(st + p) - X(st)), height: rowH - 6, rx: 3, fill: COLORS[j % 10], class: "gbar" });
        const tt = svg("title", {}); tt.textContent = `${inst.names[j]}: ${inst.machineNames[mi]} ${st}–${st + p} min`; r.append(tt);
        g.append(r);
        if (X(st + p) - X(st) > 46) { const tx = svg("text", { x: (X(st) + X(st + p)) / 2, y: y + rowH / 2 + 1, "text-anchor": "middle", class: "glabel" }); tx.textContent = inst.names[j].split(" ")[0].slice(0, 9); g.append(tx); }
      }));
      g.append(svg("line", { x1: X(m.makespan), x2: X(m.makespan), y1: 4, y2: H - 38, class: "gend" }));
      const xl = svg("text", { x: (lw + W) / 2, y: H - 3, "text-anchor": "middle", class: "axis" }); xl.textContent = "minutes"; g.append(xl);
      fig.append(g);

      // per job
      const tb = el("tbody");
      inst.names.forEach((name, j) => {
        const c = s.completion[j], d = inst.due ? inst.due[j] : null;
        tb.append(el("tr", {}, el("td", {}, el("span", { class: "gdot", style: `background:${COLORS[j % 10]}` }), document.createTextNode(" " + name)),
          el("td", { text: String(c) }), el("td", { text: d === null ? "—" : String(d) }),
          el("td", { class: d !== null && c > d ? "late" : null, text: d === null ? "—" : c > d ? `late by ${c - d}` : "on time" })));
      });
      out.append(el("div", { class: "table-wrap" }, el("table", { class: "calc-table" },
        el("thead", {}, el("tr", {}, ...["Job", "Done", "Due", ""].map((h) => el("th", { text: h })))), tb)));
    }
    setTimeout(go, 50);
  });
})(typeof window !== "undefined" ? window : globalThis);
