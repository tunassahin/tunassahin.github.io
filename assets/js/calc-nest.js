/* True-shape nesting: a line-by-line port of sheetnest/raster.py and search.py in
   github.com/tunassahin/sheet-nest. Rows of the grid are BigInts, as they are integers in
   Python. DXF files are read by calc-dxf.js; nothing is uploaded.
   tools/check_new_calculators.py runs random parts and sheets through both. */
(function (root) {
  "use strict";
  const CHORD_TOL = 0.01;

  /* ---- raster.py ---- */
  function segBoxDist2(ax, ay, bx, by, x0, y0, x1, y1) {
    let t0 = 0, t1 = 1, hit = true;
    const dx = bx - ax, dy = by - ay;
    for (const [d, lo, hi] of [[dx, x0 - ax, x1 - ax], [dy, y0 - ay, y1 - ay]]) {
      if (d === 0) { if (lo > 0 || hi < 0) hit = false; }
      else { let a = lo / d, b = hi / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
    }
    if (hit && t0 <= t1) return 0;
    let best = Infinity;
    for (const [px, py] of [[ax, ay], [bx, by]]) {
      const ex = Math.max(x0 - px, 0, px - x1), ey = Math.max(y0 - py, 0, py - y1);
      best = Math.min(best, ex * ex + ey * ey);
    }
    const L2 = dx * dx + dy * dy;
    if (L2 > 0) for (const [px, py] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)), ex = px - ax - t * dx, ey = py - ay - t * dy;
      best = Math.min(best, ex * ex + ey * ey);
    }
    return best;
  }
  function rotate(poly, angle) {
    const a = ((angle % 360) + 360) % 360;
    if (a === 0) return poly.map(([x, y]) => [x, y]);
    if (a === 90) return poly.map(([x, y]) => [-y, x]);
    if (a === 180) return poly.map(([x, y]) => [-x, -y]);
    if (a === 270) return poly.map(([x, y]) => [y, -x]);
    const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    return poly.map(([x, y]) => [c * x - s * y, s * x + c * y]);
  }
  const bits = (n) => 32 - Math.clz32(n);                        // int.bit_length for small numbers

  function rasterise(polys, angle, clearance, cell) {
    polys = polys.map((p) => rotate(p, angle));
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of polys[0]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    const ox = minX - clearance, oy = minY - clearance;
    const w = Math.max(1, Math.ceil((maxX + clearance - ox) / cell - 1e-7)), h = Math.max(1, Math.ceil((maxY + clearance - oy) / cell - 1e-7));
    const grid = Array.from({ length: h }, () => new Uint8Array(w));
    const lim = (clearance > 1e-9 ? (clearance - 1e-9) ** 2 : 0) / (cell * cell), c = clearance / cell;
    for (const p of polys) for (let k = 0; k < p.length; k++) {
      const q = p[(k + 1) % p.length];
      const ax = (p[k][0] - ox) / cell, ay = (p[k][1] - oy) / cell, bx = (q[0] - ox) / cell, by = (q[1] - oy) / cell;
      const i0 = Math.max(0, Math.floor(Math.min(ax, bx) - c)), i1 = Math.min(w - 1, Math.floor(Math.max(ax, bx) + c));
      const j0 = Math.max(0, Math.floor(Math.min(ay, by) - c)), j1 = Math.min(h - 1, Math.floor(Math.max(ay, by) + c));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (grid[j][i]) continue;
        const d = segBoxDist2(ax, ay, bx, by, i + 1e-7, j + 1e-7, i + 1 - 1e-7, j + 1 - 1e-7);
        if (d === 0 || d < lim) grid[j][i] = 1;
      }
    }
    const rows = [], probes = [];
    let cells = 0, levels = 1;
    for (let j = 0; j < h; j++) {
      const y = j + 0.5, cross = [], row = grid[j];
      for (const p of polys) for (let k = 0; k < p.length; k++) {
        const q = p[(k + 1) % p.length], ay = (p[k][1] - oy) / cell, by = (q[1] - oy) / cell;
        if ((ay > y) !== (by > y)) cross.push((p[k][0] - ox) / cell + (y - ay) / (by - ay) * (q[0] - p[k][0]) / cell);
      }
      cross.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cross.length; k += 2)
        for (let i = Math.max(0, Math.ceil(cross[k] - 0.5)), e = Math.min(w - 1, Math.floor(cross[k + 1] - 0.5)); i <= e; i++) row[i] = 1;
      let text = "";
      for (let i = w - 1; i >= 0; i--) text += row[i];
      rows.push(BigInt("0b" + text));
      for (let i = 0; i < w;) {
        if (!row[i]) { i++; continue; }
        let n = 0;
        while (i + n < w && row[i + n]) n++;
        const k = bits(n) - 1;
        probes.push([j, BigInt(i), BigInt(i + n - (1 << k)), k]);
        levels = Math.max(levels, k + 1);
        cells += n; i += n;
      }
    }
    return { angle, w, h, rows, probes: [probes.filter((_, i) => i % 8 === 0), probes.filter((_, i) => i % 8)], levels, ox, oy, cells, key: rows.join() };
  }

  const STEP = Array.from({ length: 24 }, (_, k) => k ? BigInt(1 << (k - 1)) : 0n);
  function lowest(v) {                                            // index of the lowest set bit
    let i = 0;
    for (;;) { const part = Number(BigInt.asUintN(32, v)); if (part) return i + 31 - Math.clz32(part & -part); v >>= 32n; i += 32; }
  }
  function firstFit(mask, sheet, width, start) {
    if (mask.w > width) return null;
    const everywhere = (1n << BigInt(width - mask.w + 1)) - 1n, found = new Array(mask.levels);
    for (let y = start; y <= sheet.length - mask.h; y++) {
      let free = everywhere;
      for (const probes of mask.probes) {
        found.fill(0n);
        for (const [r, a, b, k] of probes) {
          const occupied = sheet[y + r];
          if (occupied) found[k] |= occupied >> a | occupied >> b;
        }
        let blocked = 0n;
        for (let k = mask.levels - 1; k >= 0; k--) {
          blocked |= found[k];
          if (k && blocked) blocked |= blocked >> STEP[k];
        }
        if (blocked) free &= ~blocked;
        if (!free) break;
      }
      if (free) return [lowest(free), y];
    }
    return null;
  }
  function place(mask, sheet, x, y) { const s = BigInt(x); for (let r = 0; r < mask.h; r++) sheet[y + r] |= mask.rows[r] << s; }

  /* ---- search.py ---- */
  const shoelace = (p) => {                                       // from the first point: far from the origin the digits would run out
    const [ox, oy] = p[0];
    let s = 0;
    for (let k = 0; k < p.length; k++) { const q = p[(k + 1) % p.length]; s += (p[k][0] - ox) * (q[1] - oy) - (q[0] - ox) * (p[k][1] - oy); }
    return 0.5 * s;
  };
  const area = (p) => p.contours ? Math.abs(p.contours[0].area) - p.contours.slice(1).reduce((s, c) => s + Math.abs(c.area), 0) : Math.abs(shoelace(p.outline)) - p.holes.reduce((s, h) => s + Math.abs(shoelace(h)), 0);
  function part(name, outline, holes = [], quantity = 1, angles = [0, 90, 180, 270], curved = false) { return { name, outline, holes, quantity, angles, curved }; }
  /* The highest point of the part turned by this angle, with true arcs if there are any. */
  function highest(p, angle) {
    let top = rotate(p.outline, angle).reduce((t, q) => Math.max(t, q[1]), -Infinity);
    for (const [e] of p.contours ? p.contours[0].edges : []) {
      const [a, b] = rotate([[e.x0, e.y0], [e.x1, e.y1]], angle);
      top = Math.max(top, a[1], b[1]);
      if (e.kind !== "arc") continue;
      const turn = Math.PI / 2 - angle * Math.PI / 180 - e.a0, t = e.sweep > 0 ? turn : -turn, full = 2 * Math.PI;
      if (((t % full) + full) % full <= Math.abs(e.sweep)) top = Math.max(top, rotate([[e.cx, e.cy]], angle)[0][1] + e.r);
    }
    return top;
  }
  function mulberry32(a) {
    return () => {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function box(p) {
    const xs = p.outline.map((q) => q[0]), ys = p.outline.map((q) => q[1]);
    const a = Math.min(...xs), b = Math.min(...ys), c = Math.max(...xs), d = Math.max(...ys);
    return part(p.name, [[a, b], [c, b], [c, d], [a, d]], [], p.quantity, p.angles, p.curved);
  }

  /* The search as an object, so that a page can run it in small slices: new Nesting(...), step(n), result(). */
  class Nesting {
    constructor(parts, { width, length = null, gap = 2, margin = 5, cell = null, seed = 1, boxes = false }) {
      if (!parts.length || parts.some((p) => !(p.quantity >= 1))) throw new Error("Give at least one part, and a positive quantity for each.");
      if (!(width > 2 * margin) || (length !== null && !(length > 2 * margin)) || !(gap >= 0) || !(margin >= 0)) throw new Error("The sheet must be larger than its margins, and gap and margin not negative.");
      for (const v of [width, length, gap, margin, cell]) if (v !== null && !Number.isFinite(v)) throw new Error("The sheet, the gap and the margin must be numbers.");
      if (cell === null) cell = (length === null ? width : Math.min(width, length)) / 400;
      if (!(cell > 0)) throw new Error("The grid cell must be positive.");
      Object.assign(this, { parts, width, length, gap, margin, cell });
      this.columns = Math.floor((width - 2 * margin + gap) / cell + 1e-7);
      this.masks = parts.map((p) => {
        const q = boxes ? box(p) : p, clear = gap / 2 + (p.curved ? CHORD_TOL : 0) + (p.slack || 0), seen = new Set(), masks = [];
        for (const a of p.angles) { const m = rasterise([q.outline, ...q.holes], a, clear, cell); if (!seen.has(m.key)) { seen.add(m.key); masks.push(m); } }
        return masks;
      });
      const tallest = parts.reduce((s, p, i) => s + p.quantity * Math.max(...this.masks[i].map((m) => m.h)), 0);
      this.rows = length === null ? tallest : Math.floor((length - 2 * margin + gap) / cell + 1e-7);
      parts.forEach((p, i) => { if (!this.masks[i].some((m) => m.w <= this.columns && m.h <= this.rows)) throw new Error(`${p.name} does not fit on the sheet.`); });

      this.shift = margin - gap / 2;
      this.top = parts.map((p, i) => this.masks[i].map((m) => this.shift - m.oy + highest(p, m.angle) + margin));

      const items = parts.flatMap((p, i) => Array(p.quantity).fill(i));
      const size = this.masks.map((ms) => [Math.max(...ms.map((m) => m.h)), Math.max(...ms.map((m) => m.w)), ms[0].cells]);
      const keys = [(i) => -size[i][2], (i) => -Math.max(size[i][0], size[i][1]), (i) => -size[i][0] * size[i][1], (i) => -Math.min(size[i][0], size[i][1])];
      this.order = null; this.best = null; this.kept = null;             // kept: the shortest nest in mm
      for (const key of keys) {
        const trial = items.slice().sort((a, b) => key(a) - key(b) || a - b).map((i) => [i, -1]), r = this.run(trial);
        if (this.best === null || r.score < this.best.score) { this.order = trial; this.best = r; }
        this.keep(r);
      }
      this.history = [this.kept.total];
      this.rng = mulberry32(seed);
      this.n = items.length;
    }
    run(order) {
      const sheets = [], tops = [], placed = [], start = new Map();
      for (const [p, forced] of order) {
        const masks = this.masks[p];
        let s = 0, best = null;
        for (;;) {
          if (s === sheets.length) { sheets.push(new Array(this.rows).fill(0n)); tops.push(0); }
          best = null;
          for (let k = forced < 0 ? 0 : forced; k < (forced < 0 ? masks.length : forced + 1); k++) {
            const m = masks[k], id = (s * 4096 + p) * 64 + k, at = firstFit(m, sheets[s], this.columns, start.get(id) || 0);
            if (at === null) { start.set(id, this.rows); continue; }
            start.set(id, at[1]);
            const key = [at[1] + m.h, at[1], at[0] + m.w];
            if (best === null || key[0] < best.key[0] || (key[0] === best.key[0] && (key[1] < best.key[1] || (key[1] === best.key[1] && key[2] < best.key[2])))) best = { key, k, x: at[0], y: at[1] };
          }
          if (best !== null) break;
          if (tops[s] === 0) return null;
          s++;
        }
        const m = masks[best.k];
        place(m, sheets[s], best.x, best.y);
        tops[s] = Math.max(tops[s], best.y + m.h);
        placed.push([p, s, best.k, best.x, best.y]);
      }
      return { score: (sheets.length - 1) * this.rows + tops[tops.length - 1], placed, tops };
    }
    used(placed) {                                                // sheet used in mm, from the parts themselves and not from the cells
      const out = [];
      for (const [p, s, k, , y] of placed) out[s] = Math.max(out[s] || 0, y * this.cell + this.top[p][k]);
      return out;
    }
    keep(r) {                                                     // equal in cells can still be longer in mm
      const used = this.used(r.placed), total = (used.length - 1) * (this.length || 0) + used[used.length - 1];
      if (this.kept === null || total < this.kept.total - 1e-9) this.kept = { total, placed: r.placed };
    }
    step(iterations = 1) {
      const rng = this.rng, n = this.n;
      for (let it = 0; it < iterations; it++) {
        const trial = this.order.slice(), i = Math.floor(rng() * n);
        let changed = false;
        if (rng() < 0.3 && this.masks[trial[i][0]].length > 1) {
          const p = trial[i][0], f = Math.floor(rng() * (this.masks[p].length + 1)) - 1;
          changed = f !== trial[i][1]; trial[i] = [p, f];
        } else {
          const j = Math.floor(rng() * n);
          if (rng() < 0.5) [trial[i], trial[j]] = [trial[j], trial[i]];
          else trial.splice(j, 0, trial.splice(i, 1)[0]);
          changed = trial.some((t, k) => t[0] !== this.order[k][0] || t[1] !== this.order[k][1]);
        }
        if (changed) { const r = this.run(trial); if (r !== null && r.score <= this.best.score) { this.order = trial; this.best = r; this.keep(r); } }
        this.history.push(this.kept.total);
      }
      return this;
    }
    result() {
      const { cell, shift } = this, used = this.used(this.kept.placed);
      const placements = this.kept.placed.map(([p, s, k, x, y]) => {
        const m = this.masks[p][k];
        return { part: p, sheet: s, angle: m.angle, x: shift + x * cell - m.ox, y: shift + y * cell - m.oy };
      });
      const r = { parts: this.parts, placements, width: this.width, length: this.length, sheets: used.length, used };
      r.polygons = (pl) => { const p = this.parts[pl.part]; return [p.outline, ...p.holes].map((q) => rotate(q, pl.angle).map(([x, y]) => [x + pl.x, y + pl.y])); };
      r.totalLength = (r.sheets - 1) * (this.length || 0) + r.used[r.sheets - 1];
      r.partArea = this.parts.reduce((s, p) => s + area(p) * p.quantity, 0);
      r.utilisation = r.partArea / (this.width * r.totalLength);
      r.history = this.history;
      return r;
    }
  }
  const nest = (parts, opts, iterations = 200) => new Nesting(parts, opts).step(iterations).result();

  const api = { segBoxDist2, rotate, rasterise, firstFit, place, part, area, Nesting, nest };
  if (typeof module !== "undefined") module.exports = api;
  root.SheetNest = api;

  /* One sheet as an R12 DXF, as sheetnest/dxf.py writes it. */
  function toDxf(r, sheet) {
    const out = ["0", "SECTION", "2", "ENTITIES"];
    const entity = (kind, layer, ...pairs) => { out.push("0", kind, "8", layer); for (const [code, v] of pairs) out.push(String(code), v.toFixed(6)); };
    const deg = (a) => ((a * 180 / Math.PI) % 360 + 360) % 360;
    for (const pl of r.placements) {
      if (pl.sheet !== sheet) continue;
      const p = r.parts[pl.part], layer = p.name.replace(/[^\p{L}\p{N}_-]/gu, "_").toUpperCase() || "PART", a = pl.angle * Math.PI / 180;
      const move = (x, y) => { const [[u, v]] = rotate([[x, y]], pl.angle); return [u + pl.x, v + pl.y]; };
      if (!p.contours) for (const poly of r.polygons(pl)) poly.forEach((q, k) => { const z = poly[(k + 1) % poly.length]; entity("LINE", layer, [10, q[0]], [20, q[1]], [11, z[0]], [21, z[1]]); });
      for (const c of p.contours || []) for (const [e] of c.edges) {
        if (e.kind === "line") { const [x0, y0] = move(e.x0, e.y0), [x1, y1] = move(e.x1, e.y1); entity("LINE", layer, [10, x0], [20, y0], [11, x1], [21, y1]); continue; }
        const [x, y] = move(e.cx, e.cy);
        if (Math.abs(Math.abs(e.sweep) - 2 * Math.PI) < 1e-9) entity("CIRCLE", layer, [10, x], [20, y], [40, e.r]);
        else { const [a0, a1] = e.sweep > 0 ? [e.a0, e.a0 + e.sweep] : [e.a0 + e.sweep, e.a0]; entity("ARC", layer, [10, x], [20, y], [40, e.r], [50, deg(a0 + a)], [51, deg(a1 + a)]); }
      }
    }
    out.push("0", "ENDSEC", "0", "EOF", "");
    return out.join("\r\n");
  }
  api.toDxf = toDxf;

  // Left out without a word, as in sheetnest/dxf.py: text and help lines are never cut.
  const NOT_CUT = new Set(["TEXT", "MTEXT", "ATTRIB", "ATTDEF", "LEADER", "MULTILEADER", "TOLERANCE", "ACAD_TABLE", "DIMENSION", "ARC_DIMENSION",
    "angular or ordinate DIMENSION", "DIMENSION without its points", "HATCH", "POINT", "VIEWPORT", "IMAGE", "WIPEOUT", "XLINE", "RAY", "paper space", "invisible"]);
  /* The parts in a checked drawing, or an error if something in it would be left out or doesn't close. */
  function partsOf(rep, name, quantity = 1, angles = null) {
    const bad = rep.issues.find((i) => ["incomplete", "open", "crossing", "junction"].includes(i.kind));
    if (bad) throw new Error(`${name}: ${bad.message}`);
    const lost = Object.entries(rep.skipped).find(([what]) => !NOT_CUT.has(what));
    if (lost) throw new Error(`${name}: ${lost[1]} ${lost[0]} can't be read, and the part would be cut without it.`);
    if (!rep.parts.length) throw new Error(`${name}: no closed outline found.`);
    const from = ([e, rev]) => (rev ? [e.x1, e.y1] : [e.x0, e.y0]), to = ([e, rev]) => (rev ? [e.x0, e.y0] : [e.x1, e.y1]);
    return rep.parts.map((q, n) => {
      const cs = [q.outline, ...q.holes].map((k) => rep.contours[k]);
      const p = part(rep.parts.length === 1 ? name : `${name}-${n + 1}`, cs[0].poly, cs.slice(1).map((c) => c.poly), quantity, angles, cs.some((c) => c.edges.some(([e]) => e.kind === "arc")));
      p.contours = cs;
      p.slack = Math.max(...cs.flatMap((c) => c.edges.map((e, k) => { const a = to(c.edges[(k || c.edges.length) - 1]), b = from(e); return Math.hypot(a[0] - b[0], a[1] - b[1]); })));
      return p;
    });
  }
  api.partsOf = partsOf;

  /* ---------------- page ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, numberField, selectField, results, svg } = root.Calc;
  const BATCH = { frame: 5, bracket: 14, gusset: 16, flange: 6, hook: 12, washer: 30, tab: 20 };
  const COLORS = ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728", "#9467bd", "#8c564b", "#e377c2", "#7f7f7f", "#bcbd22", "#17becf"];

  root.Calc.mount("nest", (box) => {
    let list = [], job = 0, run = null;
    const file = el("input", { type: "file", accept: ".dxf", multiple: true });
    const drop = el("label", { class: "calc-drop" }, el("strong", { text: "Add DXF files" }), el("span", { text: "or drop them here" }),
      el("span", { class: "calc-note", text: "Read in your browser, never uploaded." }), file);
    const example = el("button", { type: "button", class: "calc-btn ghost", text: "Example batch" }), clear = el("button", { type: "button", class: "calc-btn ghost", text: "Clear" });
    const table = el("div", { class: "table-wrap nest-parts" }), problems = el("div");
    const width = numberField("Sheet width", 1000, "mm", { min: 1 }), length = numberField("Sheet length (empty: a strip)", "", "mm", { min: 1 });
    const gap = numberField("Between parts", 3, "mm", { min: 0 }), margin = numberField("At the edges", 10, "mm", { min: 0 });
    const turn = selectField("Parts may turn", [["0,90,180,270", "in steps of 90°"], ["0,180", "by 180° only (grain)"], ["0", "not at all"]], "0,90,180,270");
    const thick = numberField("Thickness", 3, "mm", { min: 0.1 }), steps = numberField("Search steps", 400, "", { min: 0, max: 20000, step: 100 });
    const go = el("button", { type: "button", class: "calc-btn", text: "Nest" }), save = el("button", { type: "button", class: "calc-btn ghost", text: "Download DXF", disabled: true });
    const status = el("p", { class: "calc-note", "aria-live": "polite" }), out = el("div"), view = el("div", { class: "nest-view" });
    const group = (title, ...kids) => el("fieldset", {}, el("legend", { text: title }), ...kids);
    box.append(el("div", { class: "calc-grid" }, group("Parts", drop, el("div", { class: "nest-buttons" }, example, clear)), group("Sheet", width.wrap, length.wrap, thick.wrap),
      group("Rules", gap.wrap, margin.wrap, turn.wrap, steps.wrap)), problems, table, el("div", { class: "nest-buttons" }, go, save), status, out, view);

    function show() {
      table.textContent = "";
      if (!list.length) return;
      const tb = el("tbody");
      list.forEach((p, i) => {
        const qty = el("input", { type: "number", min: 0, max: 500, step: 1, value: p.quantity, "aria-label": `Quantity of ${p.name}` });
        qty.addEventListener("change", () => { p.quantity = Math.max(0, Math.min(500, Math.round(+qty.value) || 0)); qty.value = p.quantity; start(); });
        tb.append(el("tr", {}, el("td", {}, el("span", { class: "gdot", style: `background:${COLORS[i % 10]}` }), document.createTextNode(" " + p.name)),
          el("td", { text: p.size.map((v) => +v.toFixed(1)).join(" × ") }), el("td", { text: fmt(area(p) / 100, 3) }), el("td", { class: "nest-qty" }, qty)));
      });
      table.append(el("table", { class: "calc-table wide" }, el("thead", {}, el("tr", {}, ...["Part", "size [mm]", "area [cm²]", "quantity"].map((h) => el("th", { text: h })))), tb));
    }
    function add(name, buffer, quantity) {
      const rep = root.DxfCheck.check(root.DxfCheck.readDxf(buffer), { thickness: 1, material: "mild-steel", feed: 1000 });
      for (const p of partsOf(rep, name, quantity)) {
        const b = p.contours[0].bbox;
        p.size = [b[2] - b[0], b[3] - b[1]];
        list.push(p);
      }
    }
    async function files(fs) {
      const errors = [];
      problems.textContent = "";
      for (const f of fs) { try { add(f.name.replace(/\.dxf$/i, ""), await f.text(), 1); } catch (e) { errors.push(e.message); } }
      show(); start();
      for (const text of errors) problems.append(el("p", { class: "calc-error", text }));
    }
    async function loadExample() {
      const texts = await Promise.all(Object.keys(BATCH).map((n) => fetch(`/assets/projects/nest/${n}.dxf`).then((r) => { if (!r.ok) throw new Error("The example could not be loaded."); return r.text(); })));
      list = []; Object.entries(BATCH).forEach(([n, q], i) => add(n, texts[i], q));
      show(); start();
    }

    function start() {
      const mine = ++job;
      out.textContent = ""; view.textContent = ""; status.textContent = ""; save.disabled = true; run = null; go.textContent = "Nest";
      const angles = turn.get().split(",").map(Number), parts = list.filter((p) => p.quantity > 0).map((p) => Object.assign({}, p, { angles, color: COLORS[list.indexOf(p) % 10] }));
      if (!parts.length) { if (!list.length) status.textContent = "Add at least one DXF file, or load the example."; return; }
      const L = length.input.value.trim() === "" ? null : length.get(), opts = { width: width.get(), length: L, gap: gap.get(), margin: margin.get() };
      const count = parts.reduce((s, p) => s + p.quantity, 0), total = Math.max(0, Math.min(20000, Math.round(steps.get()) || 0));
      if (count > 600) { status.textContent = "This page nests up to 600 parts; the Python version has no limit."; return; }
      status.textContent = "Placing the parts…";
      setTimeout(() => {
        if (mine !== job) return;
        let search, boxes;
        try { search = new Nesting(parts, opts); boxes = new Nesting(parts, { ...opts, boxes: true }).result(); }
        catch (e) { status.textContent = ""; out.append(el("p", { class: "calc-error", text: e.message })); return; }
        run = search.result(); draw(run, boxes);
        let done = 0, shown = search.kept.total;
        go.textContent = "Stop";
        const slice = () => {
          if (mine !== job) return;
          const t0 = performance.now();
          while (done < total && performance.now() - t0 < 40) { search.step(1); done++; }
          status.textContent = `${done} of ${total} search steps`;
          if (search.kept.total < shown) { shown = search.kept.total; run = search.result(); draw(run, boxes); }
          if (done < total) setTimeout(slice, 0); else finish();
        };
        slice();
      }, 20);
    }
    function finish() { job++; go.textContent = "Nest"; status.textContent += ". Done."; }

    function draw(r, boxes) {
      const kg = r.width * r.totalLength * thick.get() * 7.85e-6, less = 1 - r.totalLength / boxes.totalLength;
      out.textContent = "";
      out.append(results([[r.length === null ? "Length used" : "Sheets", r.length === null ? r.totalLength.toFixed(0) : String(r.sheets), r.length === null ? "mm" : `(${r.used[r.sheets - 1].toFixed(0)} mm of the last)`, true],
        ["Utilisation", fmt(100 * r.utilisation, 3), "%", true], ["Compared with bounding boxes", `${less >= 0 ? "−" : "+"}${fmt(100 * Math.abs(less), 2)}`, "% sheet"],
        ["Steel used", fmt(kg, 3), "kg"], ["In the parts", fmt(kg * r.utilisation, 3), "kg"]]));
      if (!(gap.get() > 0)) out.append(el("p", { class: "calc-note", text: "Without a gap, parts can share an edge. It is then in the drawing twice and would be cut twice." }));
      view.textContent = "";
      const wide = box.clientWidth > 560;
      for (let s = 0; s < Math.min(r.sheets, 12); s++) {
        const len = r.length === null ? r.used[s] : r.length, W = wide ? len : r.width, H = wide ? r.width : len;
        const P = wide ? (x, y) => `${y.toFixed(1)},${x.toFixed(1)}` : (x, y) => `${x.toFixed(1)},${(len - y).toFixed(1)}`;       // a quarter turn, not a mirror image
        const g = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "nest-sheet", role: "img", "aria-label": `Sheet ${s + 1}` });
        for (const pl of r.placements) {
          if (pl.sheet !== s) continue;
          const d = r.polygons(pl).map((poly) => "M" + poly.map(([x, y]) => P(x, y)).join("L") + "Z").join("");
          const path = svg("path", { d, fill: r.parts[pl.part].color, "fill-rule": "evenodd" }), tt = svg("title", {});
          tt.textContent = r.parts[pl.part].name; path.append(tt); g.append(path);
        }
        view.append(g);
      }
      if (r.sheets > 12) view.append(el("p", { class: "calc-note", text: `${r.sheets - 12} more sheets not shown.` }));
      save.disabled = false;
    }
    save.addEventListener("click", () => {
      if (!run) return;
      for (let s = 0; s < run.sheets; s++) {
        const a = el("a", { href: URL.createObjectURL(new Blob([toDxf(run, s)], { type: "application/dxf" })), download: run.sheets > 1 ? `nested-${s + 1}.dxf` : "nested.dxf" });
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
    });
    go.addEventListener("click", () => { if (go.textContent === "Stop") { status.textContent = status.textContent.replace(/ of .*/, " search steps"); finish(); } else start(); });
    clear.addEventListener("click", () => { list = []; problems.textContent = ""; show(); start(); });
    example.addEventListener("click", () => loadExample().catch((e) => { status.textContent = e.message; }));
    file.addEventListener("change", () => { files([...file.files]); file.value = ""; });
    for (const t of ["dragover", "dragenter"]) drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); files([...e.dataTransfer.files]); });
    for (const f of [width, length, gap, margin, turn, thick, steps]) f.input.addEventListener("change", start);
    loadExample().catch((e) => { status.textContent = e.message; });
  });
})(typeof window !== "undefined" ? window : globalThis);
