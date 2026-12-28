/* DXF check: a port of dxfcheck (edges.py, curves.py, dimensions.py, reader.py, check.py) in github.com/tunassahin/dxf-check.
   The file is read in the browser and never uploaded. tools/check_calculators.py compares the two. */
(function (root) {
  "use strict";
  const TAU = 2 * Math.PI, CHORD_TOL = 0.01, MAX_COORD = 1e8;
  const FAR = "Damaged file: some of the coordinates are more than 100 km away.";
  const UNITS = { 1: ["inch", 25.4], 2: ["foot", 304.8], 4: ["mm", 1.0], 5: ["cm", 10.0], 6: ["m", 1000.0] };
  // 1.5 kW fibre laser, low end of published vendor cut charts: [thickness mm, m/min]
  const FEEDS = {
    "mild-steel": { gas: "O2", points: [[1, 12.0], [3, 3.6], [6, 1.5], [8, 1.0], [14, 0.5]] },
    "stainless": { gas: "N2", points: [[1, 16.0], [2, 5.5], [4, 1.5], [8, 0.3]] },
    "aluminium": { gas: "N2", points: [[1, 12.0], [2, 6.0], [5, 0.4]] },
  };
  const pymod = (x, y) => { let r = x % y; if (r !== 0 && (r < 0) !== (y < 0)) r += y; return r; };

  /* ------------------------------------------------------------ reader */
  function edgeLength(e) { return e.kind === "line" ? Math.hypot(e.x1 - e.x0, e.y1 - e.y0) : e.r * Math.abs(e.sweep); }
  function line(x0, y0, x1, y1, source = "LINE") { return { kind: "line", x0, y0, x1, y1, cx: 0, cy: 0, r: 0, a0: 0, sweep: 0, source, curve: 0 }; }
  function arc(cx, cy, r, a0, sweep, source = "ARC") {
    const a1 = a0 + sweep;
    return { kind: "arc", x0: cx + r * Math.cos(a0), y0: cy + r * Math.sin(a0), x1: cx + r * Math.cos(a1), y1: cy + r * Math.sin(a1), cx, cy, r, a0, sweep, source, curve: 0 };
  }
  function bulgeEdge(x0, y0, x1, y1, bulge, source) {
    if (bulge === 0) return line(x0, y0, x1, y1, source);
    const sweep = 4 * Math.atan(bulge), dx = x1 - x0, dy = y1 - y0, c = Math.hypot(dx, dy);
    if (c === 0) return line(x0, y0, x1, y1, source);
    const h = 0.5 * c / Math.tan(sweep / 2);
    const cx = (x0 + x1) / 2 - dy / c * h, cy = (y0 + y1) / 2 + dx / c * h;
    return { kind: "arc", x0, y0, x1, y1, cx, cy, r: Math.hypot(x0 - cx, y0 - cy), a0: Math.atan2(y0 - cy, x0 - cx), sweep, source, curve: 0 };
  }

  /* ------------------------------------------------------------ ellipses and splines as arcs (curves.py) */
  const FIT_TOL = 0.001, SHORTEST = 0.011, STRAIGHT = 1e-6;
  // affine map [a, b, c, d, e, f]: (x, y) -> (a x + c y + e, b x + d y + f)
  const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const compose = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  function similarity([a, b, c, d]) {
    const tol = 1e-9 * (Math.abs(a) + Math.abs(b) + Math.abs(c) + Math.abs(d));
    if (Math.abs(a - d) <= tol && Math.abs(b + c) <= tol) return 1;
    if (Math.abs(a + d) <= tol && Math.abs(b - c) <= tol) return -1;
    return 0;
  }
  function conic(m, a0, sweep, source) {
    const sim = similarity(m);
    if (sim) {
      const turn = Math.atan2(m[1], m[0]);
      return [arc(m[4], m[5], Math.hypot(m[0], m[1]), sim > 0 ? turn + a0 : turn - a0 - sweep, sweep, source)];
    }
    const n = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9)), h = sweep / n / 2, w = Math.cos(h), pieces = [];
    for (let k = 0; k < n; k++) {
      const t = a0 + (2 * k + 1) * h;
      pieces.push([[Math.cos(t - h), Math.sin(t - h), 1], [Math.cos(t), Math.sin(t), w], [Math.cos(t + h), Math.sin(t + h), 1]]
        .map(([x, y, q]) => [m[0] * x + m[2] * y + m[4] * q, m[1] * x + m[3] * y + m[5] * q, q]));
    }
    return fit(pieces, source);
  }
  function spline(points, p, knots, weights) {
    const n = points.length;
    if (!(p >= 1) || n < p + 1 || knots.length !== n + p + 1 || (weights.length && weights.length !== n)) return null;
    if (knots.some((u, i) => i && u < knots[i - 1]) || !(knots[n] > knots[p]) || weights.some((w) => !(w > 0))) return null;
    return fit(bezierPieces(points.map(([x, y], i) => { const w = weights.length ? weights[i] : 1; return [x * w, y * w, w]; }), p, knots), "SPLINE");
  }
  const bisect = (U, u, right) => { let lo = 0, hi = U.length; while (lo < hi) { const m = (lo + hi) >> 1; if (right ? U[m] <= u : U[m] < u) lo = m + 1; else hi = m; } return lo; };
  function bezierPieces(ctrl, p, knots) {
    let P = ctrl.slice();
    const U = [knots[0]], same = 1e-9 * (knots[knots.length - 1] - knots[0]);
    for (const u of knots.slice(1)) { const last = U[U.length - 1]; U.push(u - last <= same ? last : u); }
    const lo = U[p], hi = U[P.length], breaks = U.filter((u, i) => u >= lo && u <= hi && (i === 0 || u !== U[i - 1]));
    for (const u of breaks) {
      for (let s = bisect(U, u, true) - bisect(U, u, false); s < p; s++) {
        const k = bisect(U, u, true) - 1, next = P.slice(0, k - p + 1);
        for (let i = k - p + 1; i <= k - s; i++) { const a = (u - U[i]) / (U[i + p] - U[i]); next.push(P[i].map((v, c) => a * v + (1 - a) * P[i - 1][c])); }
        P = next.concat(P.slice(k - s));
        U.splice(k + 1, 0, u);
      }
    }
    return breaks.slice(0, -1).map((u) => { const k = bisect(U, u, true) - 1; return P.slice(k - p, k + 1); });
  }
  function splitPiece(piece, t) {
    const left = [piece[0]], right = [piece[piece.length - 1]];
    let row = piece;
    while (row.length > 1) {
      const next = [];
      for (let i = 0; i + 1 < row.length; i++) next.push(row[i].map((v, c) => (1 - t) * v + t * row[i + 1][c]));
      row = next; left.push(row[0]); right.push(row[row.length - 1]);
    }
    return [left, right.reverse()];
  }
  function legsOf(piece) {
    const pts = piece.map(([x, y, w]) => [x / w, y / w]), legs = [];
    for (let i = 0; i + 1 < pts.length; i++) { const v = [pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]]; if (Math.hypot(...v) > 1e-9) legs.push(v); }
    return [pts, legs];
  }
  const angle = (u, v) => Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]);
  function tangentArc(p, q, half, source) {
    const b = Math.tan(half / 2);
    return Math.hypot(q[0] - p[0], q[1] - p[1]) * Math.abs(b) / 2 < STRAIGHT ? line(...p, ...q, source) : bulgeEdge(...p, ...q, b, source);
  }
  function off(e, x, y) {
    if (e.kind === "arc") return Math.abs(Math.hypot(x - e.cx, y - e.cy) - e.r);
    const dx = e.x1 - e.x0, dy = e.y1 - e.y0, c = Math.hypot(dx, dy);
    return c === 0 ? Math.hypot(x - e.x0, y - e.y0) : Math.abs((x - e.x0) * dy - (y - e.y0) * dx) / c;
  }
  function biarc(piece, source) {
    const [pts, legs] = legsOf(piece), p = pts[0], q = pts[pts.length - 1];
    let len = 0, turn = 0;
    legs.forEach((v, i) => { len += Math.hypot(...v); if (i) turn += Math.abs(angle(legs[i - 1], v)); });
    if (len <= SHORTEST) return [line(...p, ...q, source)];
    if (turn > 1.6) return null;
    const vx = q[0] - p[0], vy = q[1] - p[1], vv = vx * vx + vy * vy, chord = Math.sqrt(vv);
    if (pts.every(([x, y]) => Math.abs((x - p[0]) * vy - (y - p[1]) * vx) <= STRAIGHT * chord)) return [line(...p, ...q, source)];
    let [ax, ay] = legs[0], [bx, by] = legs[legs.length - 1];
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    ax /= la; ay /= la; bx /= lb; by /= lb;
    const vt = vx * (ax + bx) + vy * (ay + by), d = vv / (vt + Math.sqrt(vt * vt + 2 * (1 - ax * bx - ay * by) * vv));
    const j = [(p[0] + q[0] + d * (ax - bx)) / 2, (p[1] + q[1] + d * (ay - by)) / 2], jx = vx - d * (ax + bx), jy = vy - d * (ay + by);
    const e = tangentArc(p, j, angle([ax, ay], [j[0] - p[0], j[1] - p[1]]), source);
    const f = tangentArc(j, q, angle([q[0] - j[0], q[1] - j[1]], [bx, by]), source);
    for (let k = 1; k < 8; k++) {
      const half = splitPiece(piece, k / 8)[0], [hx, hy, w] = half[half.length - 1], x = hx / w, y = hy / w;
      if (off((x - j[0]) * jx + (y - j[1]) * jy <= 0 ? e : f, x, y) > FIT_TOL) return null;
    }
    return [e, f];
  }
  function fit(pieces, source) {
    // too far out, a double can't hold 0.001 mm any more and the halving below would fill the memory
    if (pieces.some((p) => p.some(([x, y, w]) => !(Math.abs(x) <= MAX_COORD * w && Math.abs(y) <= MAX_COORD * w)))) throw new Error(FAR);
    const out = [], todo = pieces.map((p) => [p, 0]).reverse();
    while (todo.length) {
      const [piece, depth] = todo.pop(), edges = biarc(piece, source);
      if (edges === null && depth < 30) { const [l, r] = splitPiece(piece, 0.5); todo.push([r, depth + 1], [l, depth + 1]); }
      else if (edges) out.push(...edges);
      else { const pts = legsOf(piece)[0]; out.push(line(...pts[0], ...pts[pts.length - 1], source)); }
    }
    return tidy(out, source);
  }
  const bulgeOf = (e) => (e.kind === "arc" ? Math.tan(e.sweep / 4) : 0);
  function tidy(edges, source) {
    const out = [];
    let start = null;
    for (let e of edges) {
      const [x, y] = start || [e.x0, e.y0];
      if (Math.hypot(e.x1 - x, e.y1 - y) < SHORTEST && edgeLength(e) < 2 * SHORTEST) { start = [x, y]; continue; }
      if (start) { e = bulgeEdge(x, y, e.x1, e.y1, bulgeOf(e), source); start = null; }
      const f = out[out.length - 1];
      if (f && f.kind === "arc" && e.kind === "arc" && f.sweep * e.sweep > 0 && Math.abs(f.sweep + e.sweep) <= TAU + 1e-6
          && Math.hypot(f.cx - e.cx, f.cy - e.cy) <= 1e-5 && Math.abs(f.r - e.r) <= 1e-5) {
        let total = f.sweep + e.sweep;
        if (Math.abs(Math.abs(total) - TAU) <= 1e-6) total = Math.sign(total) * TAU;
        e = Object.assign({}, f, { x1: e.x1, y1: e.y1, sweep: total });
        out.pop();
      }
      out.push(e);
    }
    if (start) {
      const { x1: x, y1: y } = edges[edges.length - 1];
      if (out.length) { const f = out.pop(); out.push(Math.abs(f.sweep) < 5 ? bulgeEdge(f.x0, f.y0, x, y, bulgeOf(f), source) : f); }
      else out.push(line(...start, x, y, source));
    }
    return out;
  }

  /* ------------------------------------------------------------ the numbers on the drawing (dimensions.py) */
  const DIM_KINDS = { 0: "linear", 1: "linear", 3: "diameter", 4: "radius" }, MAX_TEXT = 200;
  const CODES = /\\[AaCcFfHhQqTtWw][^;\\]*;|\\S[^;/#]*\^[^;/#]*;|\\[LlOoKk]|[{}]|%%[uUoO]/g;
  const SIGNS = [["\\P", " "], ["\\~", " "], ["\\U+2205", "Ø"], ["%%c", "Ø"], ["%%C", "Ø"], ["%%p", "±"], ["%%P", "±"],
    ["%%d", "°"], ["%%D", "°"], ["⌀", "Ø"], ["ø", "Ø"], ["×", "x"], ["X", "x"], ["−", "-"]];
  const NUMBER = "[0-9]{1,9}(?:[.,][0-9]{1,6})?|[.,][0-9]{1,6}";
  const PLAIN = new RegExp(`^(?:(?:[A-Za-z][A-Za-z0-9_]{0,15} *= *)?\\(? *(?:([0-9]{1,3}) *x *)?([ØR]?) *(${NUMBER}) *(mm|in|")? *` +
    `(?:± *(?:${NUMBER})|[+-] *(?:${NUMBER})(?: */? *[+-] *(?:${NUMBER}))?|[A-Za-z]{1,2}[0-9]{1,2})? *\\)?)$`);
  function cleanText(text) {
    if (text.length > MAX_TEXT) return text;
    text = text.replace(CODES, "");
    for (const [a, b] of SIGNS) text = text.split(a).join(b);
    return text.replace(/[ \t]+/g, " ");
  }
  const decimals = (n) => { const i = n.search(/[.,]/); return i < 0 ? 0 : n.length - 1 - i; };
  function short(v, places) {
    const k = 10 ** places, n = Math.floor(v * k + 0.5), tail = String(n % k).padStart(places, "0").replace(/0+$/, "");
    return String(Math.floor(n / k)) + (tail ? "." + tail : "");
  }
  const inOtherUnits = (factor, scale) => [1, 25.4, 304.8, 1000].some((mm) => Math.abs(factor * mm / scale - 1) < 1e-3);
  function compareText(d, units) {
    const text = cleanText(d.text), plain = text.trim();
    if (d.text === "" || text.includes("<>")) return "same";
    if (plain === "") return "blank";
    const m = text.length <= MAX_TEXT ? PLAIN.exec(plain) : null;
    if (!m || (m[4] === "mm" && units !== "mm") || ((m[4] === "in" || m[4] === '"') && units !== "inch")) return "unread";
    let length = d.length;
    if (m[2] === "Ø" && d.kind === "radius") length *= 2;
    else if (m[2] === "R" && d.kind !== "radius") { if (d.kind === "linear") return "unread"; length /= 2; }
    const number = m[3], count = m[1], places = decimals(number), readings = [[Number(number.replace(",", ".")), places]];
    if (places === 3) readings.push([Number(number.replace(/[.,]/, "")), 0]);
    if (count && !m[2]) readings.push([readings[0][0] * Number(count), places], [Number(count), 0]);
    for (const [value, p] of readings) for (const drawn of [length * d.factor, length])
      if (Math.abs(value - drawn) <= 0.5 * 10 ** -p + 1e-6 * Math.max(1, value)) return "same";
    return count && !m[2] ? "unread" : [plain, short(length, Math.max(places + 1, 2))];
  }

  /* ------------------------------------------------------------ the file (reader.py) */
  const MAX_EXPANDED = 300000, MAX_NESTING = 50, FLIP = [-1, 0, 0, 1, 0, 0];
  const FOLLOWED = new Set(["LINE", "ARC", "CIRCLE", "LWPOLYLINE", "POLYLINE", "ELLIPSE", "SPLINE", "INSERT"]);

  function entities(text) {
    const lines = text.split(/\r\n|\r|\n/), found = { ENTITIES: [], BLOCKS: [], TABLES: [] };
    let seen = false, ended = false, section = null, wantName = false, v = null, insunits = null, cur = null;
    for (let i = 0; i + 1 < lines.length; i += 2) {
      const cs = lines[i].trim();
      if (!/^[+-]?\d+$/.test(cs)) throw new Error(`Not an ASCII DXF file (line ${i + 1}).`);
      const code = parseInt(cs, 10), val = code === 1 ? lines[i + 1] : lines[i + 1].trim();      // a dimension of one space shows no number
      if (wantName) { wantName = false; if (code === 2) { section = val; continue; } }
      if (code === 0) {
        cur = null;
        if (val === "SECTION") wantName = seen = true;
        else if (val === "ENDSEC") section = null;
        else if (val === "EOF") { ended = true; break; }
        else if (section === "ENTITIES" || section === "BLOCKS" || section === "TABLES") { cur = [val, []]; found[section].push(cur); }
        continue;
      }
      if (section === "HEADER") { if (code === 9) v = val; else if (v === "$INSUNITS" && code === 70) insunits = Math.trunc(num(val)); }
      else if (cur) cur[1].push([code, val]);
    }
    if (!seen) throw new Error("Not a DXF file: it has no sections.");
    const blocks = new Map();
    let block = null;
    for (const [kind, tags] of found.BLOCKS) {
      if (kind === "BLOCK") { block = [tags, []]; blocks.set(textOf(tags, 2).toUpperCase(), block); }
      else if (kind === "ENDBLK") block = null;
      else if (block) block[1].push([kind, tags]);
    }
    const styles = new Map(found.TABLES.filter(([kind]) => kind === "DIMSTYLE").map(([, tags]) => [textOf(tags, 2).toUpperCase(), get(tags, 144, 1)]));
    return [found.ENTITIES, blocks, insunits, styles, ended];
  }
  function overrideOf(tags, name) {                // a setting of this one dimension, from its extended data
    let app = "", reading = false, key = null;
    for (const [c, v] of tags) {
      if (c === 1001) { app = v.toUpperCase(); reading = false; }
      else if (app === "ACAD" && c === 1000 && v.toUpperCase() === "DSTYLE") { reading = true; key = null; }
      else if (reading && c === 1002) { reading = v === "{"; key = null; }
      else if (reading && key === null) key = v;
      else if (reading) { if (key === String(name)) return num(v); key = null; }
    }
    return null;
  }
  function num(v) {                                // parseFloat would read "1,5" as 1
    const x = v === "" ? NaN : Number(v);
    if (!Number.isFinite(x)) throw new Error(`Damaged file: '${v.slice(0, 20)}' where a number should be.`);
    return x;
  }
  function get(tags, code, def = 0) { for (const [c, v] of tags) if (c === code) return num(v); return def; }
  function textOf(tags, code) { for (const [c, v] of tags) if (c === code) return v; return ""; }
  const int = (tags, code, def = 0) => Math.trunc(get(tags, code, def));

  class Reader {
    constructor(blocks, styles) { this.styles = styles; this.dimensions = []; this.blocks = blocks; this.edges = []; this.counts = {}; this.skipped = {}; this.curves = 0; this.expanded = 0; }
    skip(r) { this.skipped[r] = (this.skipped[r] || 0) + 1; }
    count(k) { this.counts[k] = (this.counts[k] || 0) + 1; }
    expand() { if (++this.expanded > MAX_EXPANDED) throw new Error(`The blocks in this file expand to more than ${MAX_EXPANDED} entities.`); }
    addCurve(edges) {
      if (edges.length > 1) { this.curves++; for (const e of edges) e.curve = this.curves; }
      for (const e of edges) this.edges.push(e);
    }
    walk(ents, m, stack = []) {
      let i = 0;
      while (i < ents.length) {
        const [kind, tags] = ents[i]; i++;
        if (stack.length) this.expand();
        if (kind === "VERTEX" || kind === "SEQEND" || (stack.length && kind === "ATTDEF")) continue;
        const verts = [];
        if (kind === "POLYLINE") while (i < ents.length && ents[i][0] === "VERTEX") { const vt = ents[i][1]; verts.push([get(vt, 10), get(vt, 20), get(vt, 42), int(vt, 70)]); i++; }
        this.entity(kind, tags, verts, m, stack);
      }
    }
    entity(kind, tags, verts, m, stack) {
      if (kind === "POLYLINE" && int(tags, 70) & (8 | 16 | 64)) return this.skip("3D POLYLINE");
      if (kind === "DIMENSION" && !stack.length) return this.dimension(tags, m);
      if (!FOLLOWED.has(kind)) return this.skip(kind);
      if (int(tags, 67) === 1) return this.skip("paper space");
      if (int(tags, 60) === 1) return this.skip("invisible");
      if (kind !== "LINE" && kind !== "SPLINE" && (Math.abs(get(tags, 210)) > 1e-9 || Math.abs(get(tags, 220)) > 1e-9)) return this.skip("not in the XY plane");
      const below = get(tags, 230, 1) < 0;
      if (below && kind !== "LINE" && kind !== "ELLIPSE" && kind !== "SPLINE") m = compose(m, FLIP);
      if (kind === "INSERT") return this.insert(tags, m, stack);
      if (kind === "SPLINE") return this.spline(tags, m);
      if (kind === "ELLIPSE") return this.ellipse(tags, m, below);
      if ((kind === "ARC" || kind === "CIRCLE") && get(tags, 40) < 0) return this.skip(`${kind} with a negative radius`);
      this.count(kind);
      if (kind === "LINE") this.edges.push(line(...apply(m, get(tags, 10), get(tags, 20)), ...apply(m, get(tags, 11), get(tags, 21))));
      else if (kind === "ARC" || kind === "CIRCLE") {
        let a0 = 0, sw = TAU;
        if (kind === "ARC") {
          const d0 = get(tags, 50), d1 = get(tags, 51);
          let swd = pymod(d1 - d0, 360.0); if (swd === 0 || (swd < 1e-6 && Math.abs(d1 - d0) > 1)) swd = 360.0;
          a0 = pymod(d0, 360.0) * Math.PI / 180; sw = swd * Math.PI / 180;
        }
        const r = get(tags, 40);
        this.addCurve(conic(compose(m, [r, 0, 0, r, get(tags, 10), get(tags, 20)]), a0, sw, kind));
      } else if (kind === "LWPOLYLINE") {
        const pts = [];
        for (const [c, v] of tags) {
          if (c === 10) pts.push([num(v), 0, 0]);
          else if (c === 20 && pts.length) pts[pts.length - 1][1] = num(v);
          else if (c === 42 && pts.length) pts[pts.length - 1][2] = num(v);
        }
        this.polyline(pts, !!(int(tags, 70) & 1), m, kind);
      } else this.polyline(verts.filter((p) => !(p[3] & 16)), !!(int(tags, 70) & 1), m, kind);
    }
    polyline(pts, closed, m, kind) {
      const n = pts.length, sim = similarity(m);
      for (let k = 0; k < (closed ? n : n - 1); k++) {
        const [x0, y0, b] = pts[k], [x1, y1] = pts[(k + 1) % n];
        if (b === 0 || sim || (x0 === x1 && y0 === y1)) this.edges.push(bulgeEdge(...apply(m, x0, y0), ...apply(m, x1, y1), b * (sim || 1), kind));
        else { const e = bulgeEdge(x0, y0, x1, y1, b, kind); this.addCurve(conic(compose(m, [e.r, 0, 0, e.r, e.cx, e.cy]), e.a0, e.sweep, kind)); }
      }
    }
    ellipse(tags, m, below) {
      const ux = get(tags, 11), uy = get(tags, 21), ratio = get(tags, 40, 1);
      if (Math.abs(get(tags, 31)) > 1e-9 * Math.hypot(ux, uy)) return this.skip("not in the XY plane");
      this.count("ELLIPSE");
      const t0 = get(tags, 41, 0), t1 = get(tags, 42, TAU), k = below ? -ratio : ratio;
      let sw = pymod(t1 - t0, TAU); if (sw === 0 || (sw < 1e-5 && Math.abs(t1 - t0) > 1)) sw = TAU;
      this.addCurve(conic(compose(m, [ux, uy, -uy * k, ux * k, get(tags, 10), get(tags, 20)]), pymod(t0, TAU), sw, "ELLIPSE"));
    }
    spline(tags, m) {
      const pts = [], knots = [], weights = [];
      let z0 = Infinity, z1 = -Infinity;
      for (const [c, s] of tags) {
        if (c !== 10 && c !== 20 && c !== 30 && c !== 40 && c !== 41) continue;
        const v = num(s);
        if (c === 10) pts.push([v, 0]);
        else if (c === 20 && pts.length) pts[pts.length - 1][1] = v;
        else if (c === 30) { z0 = Math.min(z0, v); z1 = Math.max(z1, v); }
        else if (c === 40) knots.push(v);
        else if (c === 41) weights.push(v);
      }
      if (!pts.length) return this.skip("SPLINE without control points");
      if (z1 - z0 > 1e-6) return this.skip("not in the XY plane");
      const edges = spline(pts.map(([x, y]) => apply(m, x, y)), int(tags, 71), knots, weights);
      if (edges === null) return this.skip("damaged SPLINE");
      this.count("SPLINE");
      this.addCurve(edges);
    }
    insert(tags, m, stack) {
      const name = textOf(tags, 2).toUpperCase();
      if (!this.blocks.has(name)) return this.skip("INSERT without its block");
      const [head, ents] = this.blocks.get(name);
      if (int(head, 70) & (4 | 8)) return this.skip("external reference");
      if (stack.includes(name) || stack.length >= MAX_NESTING) return this.skip("INSERT of a block inside itself");
      const sx = get(tags, 41, 1), sy = get(tags, 42, 1);
      if (sx === 0 || sy === 0) return this.skip("INSERT with zero scale");
      this.count("INSERT");
      const a = get(tags, 50) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), bx = get(head, 10), by = get(head, 20);
      const place = compose(m, [c, s, -s, c, get(tags, 10), get(tags, 20)]), rows = Math.max(1, int(tags, 71, 1)), cols = Math.max(1, int(tags, 70, 1));
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        this.expand();
        this.walk(ents, compose(place, [sx, 0, 0, sy, col * get(tags, 44) - sx * bx, row * get(tags, 45) - sy * by]), [...stack, name]);
      }
    }
  }

  Reader.prototype.dimension = function (tags, m) {
    if (int(tags, 67) === 1) return this.skip("paper space");
    if (int(tags, 60) === 1) return this.skip("invisible");
    const type = int(tags, 70) & 7;
    if (!DIM_KINDS[type]) return this.skip("angular or ordinate DIMENSION");
    if (Math.abs(get(tags, 210)) > 1e-9 || Math.abs(get(tags, 220)) > 1e-9) return this.skip("not in the XY plane");
    const [a, b] = type < 2 ? [13, 14] : [10, 15], has = new Set(tags.map(([c]) => c));
    if (![a, a + 10, b, b + 10].every((c) => has.has(c))) return this.skip("DIMENSION without its points");
    const dx = get(tags, b) - get(tags, a), dy = get(tags, b + 10) - get(tags, a + 10), turn = get(tags, 50) * Math.PI / 180;
    const length = type === 0 ? Math.abs(dx * Math.cos(turn) + dy * Math.sin(turn)) : Math.hypot(dx, dy);
    let x = get(tags, 10), y = get(tags, 20);
    if (has.has(11)) { x = get(tags, 11) * (get(tags, 230, 1) < 0 ? -1 : 1); y = get(tags, 21); }
    else if (type < 2 && length > 0) {             // no text: the middle of the dimension line
      const ux = type === 0 ? Math.cos(turn) : dx / length, uy = type === 0 ? Math.sin(turn) : dy / length;
      const t = (get(tags, a) + dx / 2 - x) * ux + (get(tags, a + 10) + dy / 2 - y) * uy;
      x += t * ux; y += t * uy;
    }
    [x, y] = apply(m, x, y);
    if (![length, x, y].every((v) => Math.abs(v) <= MAX_COORD)) throw new Error(FAR);
    let factor = overrideOf(tags, 144);
    if (factor === null) { const s = this.styles.get(textOf(tags, 3).toUpperCase()); factor = s === undefined ? 1 : s; }
    if (!(factor >= 1e-6 && factor <= 1e6)) factor = 1;
    this.dimensions.push({ kind: DIM_KINDS[type], length, factor, text: textOf(tags, 1), x, y });
  };

  function readDxf(data) {
    let text = data;
    if (typeof data !== "string") {
      const bytes = new Uint8Array(data);
      if (new TextDecoder("latin1").decode(bytes.subarray(0, 18)) === "AutoCAD Binary DXF") throw new Error("Binary DXF is not supported; save the file as ASCII DXF.");
      text = new TextDecoder("utf-8").decode(bytes);
    }
    if (!text.trim()) throw new Error("Not a DXF file: it is empty.");
    const [ents, blocks, insunits, styles, ended] = entities(text), notes = [];
    let units = "mm", scale = 1;
    if (UNITS[insunits]) [units, scale] = UNITS[insunits];
    else notes.push(insunits === null || insunits === 0 ? "The file doesn't say which units it uses ($INSUNITS); millimetres assumed." : `Unusual units code $INSUNITS = ${insunits}; millimetres assumed.`);
    const r = new Reader(blocks, styles);
    r.walk(ents, [scale, 0, 0, scale, 0, 0]);
    if (r.edges.some((e) => [e.x0, e.y0, e.x1, e.y1, edgeLength(e) / 10].some((v) => !(Math.abs(v) <= MAX_COORD)))) throw new Error(FAR);
    return { edges: r.edges, units, scale, entities: r.counts, skipped: r.skipped, notes, dimensions: r.dimensions, complete: ended };
  }

  /* ------------------------------------------------------------ geometry */
  const start = (e, rev) => (rev ? [e.x1, e.y1] : [e.x0, e.y0]);
  const end = (e, rev) => (rev ? [e.x0, e.y0] : [e.x1, e.y1]);
  /* Signed area from the contour's own first point, so a part far from the origin has the same area. */
  function areaOf(loop) {
    const ox = loop[0][0].x0, oy = loop[0][0].y0;
    let a = 0;
    for (const [e] of loop) {
      a += 0.5 * ((e.x0 - ox) * (e.y1 - oy) - (e.x1 - ox) * (e.y0 - oy));
      if (e.kind !== "arc") continue;
      const s = e.sweep, bow = Math.abs(s) > 0.1 ? s - Math.sin(s) : s ** 3 / 6 * (1 - s * s / 20 * (1 - s * s / 42 * (1 - s * s / 72)));
      a += 0.5 * e.r * e.r * bow;
    }
    return a;
  }
  function arcSteps(r, sweep) {
    const c = r > 0 ? 1 - CHORD_TOL / r : -1, dth = 2 * Math.acos(Math.max(-1, Math.min(1, c)));
    return dth > 0 ? Math.max(1, Math.ceil(Math.abs(sweep) / dth - 1e-9)) : 1;
  }
  function points(e, rev) {
    if (e.kind === "line") return [start(e, rev)];
    const n = arcSteps(e.r, e.sweep), pts = [[e.x0, e.y0]];
    for (let k = 1; k < n; k++) pts.push([e.cx + e.r * Math.cos(e.a0 + e.sweep * k / n), e.cy + e.r * Math.sin(e.a0 + e.sweep * k / n)]);
    pts.push([e.x1, e.y1]);
    if (rev) pts.reverse();
    pts.pop();
    return pts;
  }
  function edgeBbox(e) {
    const xs = [e.x0, e.x1], ys = [e.y0, e.y1];
    if (e.kind === "arc") {
      const lo = e.a0 + Math.min(0, e.sweep), hi = lo + Math.abs(e.sweep);
      for (let k = Math.ceil(lo / (Math.PI / 2) - 1e-12); k * Math.PI / 2 <= hi + 1e-12; k++) {
        const q = pymod(k, 4);
        xs.push(e.cx + e.r * [1, 0, -1, 0][q]); ys.push(e.cy + e.r * [0, 1, 0, -1][q]);
      }
    }
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  function mergeBbox(boxes) {
    if (!boxes.length) return [0, 0, 0, 0];
    return boxes.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  }
  function inside([x, y], poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function ptSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const t = L2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
    const qx = ax + t * dx, qy = ay + t * dy;
    return [Math.hypot(px - qx, py - qy), qx, qy];
  }
  const cross = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  function segSeg(a, b, c, d) {
    const d1 = cross(...a, ...b, ...c), d2 = cross(...a, ...b, ...d), d3 = cross(...c, ...d, ...a), d4 = cross(...c, ...d, ...b);
    if (((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0)) && d1 !== 0 && d2 !== 0 && d3 !== 0 && d4 !== 0) {
      const t = d1 / (d1 - d2);
      return [0, c[0] + t * (d[0] - c[0]), c[1] + t * (d[1] - c[1])];
    }
    let best = null;
    for (const [p, s0, s1] of [[a, c, d], [b, c, d], [c, a, b], [d, a, b]]) {
      const [dist, qx, qy] = ptSeg(...p, ...s0, ...s1);
      if (best === null || dist < best[0] - 1e-9) best = [dist, (p[0] + qx) / 2, (p[1] + qy) / 2];
    }
    return best;
  }
  function segmentsNear(poly, box, w) {
    const [xmin, ymin, xmax, ymax] = [box[0] - w, box[1] - w, box[2] + w, box[3] + w], out = [], n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      if (Math.max(a[0], b[0]) >= xmin && Math.min(a[0], b[0]) <= xmax && Math.max(a[1], b[1]) >= ymin && Math.min(a[1], b[1]) <= ymax) out.push([a, b]);
    }
    return out;
  }
  function gap(p, q, w) {
    if (p.bbox[0] - q.bbox[2] > w || q.bbox[0] - p.bbox[2] > w || p.bbox[1] - q.bbox[3] > w || q.bbox[1] - p.bbox[3] > w) return null;
    const sp = segmentsNear(p.poly, q.bbox, w), sq = segmentsNear(q.poly, p.bbox, w);
    let best = null;
    for (const [a, b] of sp) for (const [c, d] of sq) { const r = segSeg(a, b, c, d); if (best === null || r[0] < best[0] - 1e-9) best = r; }
    if (best === null || best[0] >= w) return null;
    return best[0] > 1e-9 ? best : [0, best[1], best[2]];
  }
  /* Crossing and nesting work on the true lines and arcs (see check.py). */
  const forward = (e, rev) => (rev ? { ...e, x0: e.x1, y0: e.y1, x1: e.x0, y1: e.y0, a0: e.a0 + e.sweep, sweep: -e.sweep } : e);
  function loopOf(oriented) {                      // all edges forwards, with a short line over every joined gap
    const es = oriented.map(([e, rev]) => forward(e, rev)), out = [];
    es.forEach((e, k) => {
      const n = es[(k + 1) % es.length];
      out.push(e);
      if (e.x1 !== n.x0 || e.y1 !== n.y0) out.push(line(e.x1, e.y1, n.x0, n.y0));
    });
    return out.map((e) => [e, edgeBbox(e)]);
  }
  const apart = (a, b, w) => a[0] > b[2] + w || b[0] > a[2] + w || a[1] > b[3] + w || b[1] > a[3] + w;
  function onEdge(e, t) {
    if (e.kind === "line") return [e.x0 + t * (e.x1 - e.x0), e.y0 + t * (e.y1 - e.y0)];
    const a = e.a0 + t * e.sweep;
    return [e.cx + e.r * Math.cos(a), e.cy + e.r * Math.sin(a)];
  }
  function nearest(e, x, y) {
    if (e.kind === "arc") {
      let turn = Math.atan2(y - e.cy, x - e.cx) - e.a0;
      turn = pymod(e.sweep > 0 ? turn : -turn, TAU);
      if (turn <= Math.abs(e.sweep)) return [Math.abs(Math.hypot(x - e.cx, y - e.cy) - e.r), turn / Math.abs(e.sweep)];
      const d0 = Math.hypot(x - e.x0, y - e.y0), d1 = Math.hypot(x - e.x1, y - e.y1);
      return d0 <= d1 ? [d0, 0] : [d1, 1];
    }
    const dx = e.x1 - e.x0, dy = e.y1 - e.y0, L2 = dx * dx + dy * dy;
    const t = L2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - e.x0) * dx + (y - e.y0) * dy) / L2));
    return [Math.hypot(x - e.x0 - t * dx, y - e.y0 - t * dy), t];
  }
  function meet(e, f) {                            // where two edges meet, as fractions along e
    const flat = (g) => g.kind === "line" || g.r * g.sweep ** 2 < 1e-5, le = flat(e), lf = flat(f);
    let pts = [];
    if (le && lf) {
      const dx = e.x1 - e.x0, dy = e.y1 - e.y0, ex = f.x1 - f.x0, ey = f.y1 - f.y0, den = dx * ey - dy * ex;
      if (Math.abs(den) > 1e-9 * Math.hypot(dx, dy) * Math.hypot(ex, ey)) { const t = ((f.x0 - e.x0) * ey - (f.y0 - e.y0) * ex) / den; pts.push([e.x0 + t * dx, e.y0 + t * dy]); }
    } else if (le || lf) {
      const [g, a] = le ? [e, f] : [f, e], dx = g.x1 - g.x0, dy = g.y1 - g.y0, L = Math.hypot(dx, dy);
      if (L > 0) {
        const ux = dx / L, uy = dy / L, s = (a.cx - g.x0) * ux + (a.cy - g.y0) * uy, h = (a.cx - g.x0) * uy - (a.cy - g.y0) * ux;
        if (Math.abs(h) <= a.r) { const w = Math.sqrt((a.r - h) * (a.r + h)); pts = [-w, w].map((k) => [g.x0 + (s + k) * ux, g.y0 + (s + k) * uy]); }
      }
    } else {
      const dx = f.cx - e.cx, dy = f.cy - e.cy, d = Math.hypot(dx, dy);
      if (d > 1e-9) {
        const s = d / 2 + (e.r - f.r) * (e.r + f.r) / (2 * d);
        if (Math.abs(s) <= e.r) { const w = Math.sqrt((e.r - s) * (e.r + s)); pts = [-w, w].map((k) => [e.cx + (s * dx - k * dy) / d, e.cy + (s * dy + k * dx) / d]); }
      }
    }
    const out = [];
    for (const [x, y] of pts) { const [d, t] = nearest(e, x, y); if (d <= 1e-3 && nearest(f, x, y)[0] <= 1e-3) out.push(t); }
    return out;
  }
  const isClear = (x, y, edges, w) => !edges.some(([e, b]) => b[0] - w <= x && x <= b[2] + w && b[1] - w <= y && y <= b[3] + w && nearest(e, x, y)[0] <= w);
  const margin = (tol) => Math.max(tol, CHORD_TOL) + 1e-6;
  function liesIn(c, o, tol) {                     // asked at a point of c that isn't on o's edge
    const w = margin(tol), n = c.poly.length;
    for (const [x, y] of c.poly) if (isClear(x, y, o.loop, w)) return inside([x, y], o.poly);
    for (let k = 0; k < (c.closed ? n : n - 1); k++) {
      const a = c.poly[k], b = c.poly[(k + 1) % n], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
      if (isClear(x, y, o.loop, w)) return inside([x, y], o.poly);
    }
    return inside(c.poly[0], o.poly);
  }
  const SAMPLES_ON_PIECE = 8;
  function passes(p, q, tol) {
    const w = margin(tol), near = p.loop.filter(([, b]) => !apart(b, q.bbox, w)), walk = [];
    let found = false;
    for (const [e, b] of q.loop) {
      const mine = near.filter(([, g]) => !apart(b, g, w)), ts = mine.flatMap(([f]) => meet(e, f)).sort((x, y) => x - y);
      if (ts.length) found = true;
      walk.push([e, mine, ts]);
    }
    if (!found) return null;
    let state = null, last = null;
    for (const [e, mine, ts] of walk) {
      let t0 = 0;
      for (const [t1, met] of ts.map((t) => [t, true]).concat([[1, false]])) {
        if (t1 - t0 > 1e-12) for (let k = 0; k <= SAMPLES_ON_PIECE; k++) {
          const [x, y] = onEdge(e, t0 + (t1 - t0) * k / SAMPLES_ON_PIECE);
          if (!isClear(x, y, mine, w)) continue;
          const now = inside([x, y], p.poly);
          if (state === null) state = now;
          else if (now !== state) return last !== null ? last : [x, y];
        }
        if (met) { last = onEdge(e, t1); t0 = t1; }
      }
    }
    return null;
  }
  /* Where two closed contours cross by more than 0.01 mm, or null. */
  function crossing(p, q, tol) { return apart(p.bbox, q.bbox, 0) ? null : passes(p, q, tol) || passes(q, p, tol); }

  class Nodes {
    constructor(tol) { this.tol = tol; this.cells = new Map(); this.xy = []; }
    id(x, y) {
      const cx = Math.floor(x / this.tol), cy = Math.floor(y / this.tol);
      let best = -1, bd = this.tol;
      for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const n of this.cells.get(`${cx + i},${cy + j}`) || []) {
        const d = Math.hypot(this.xy[n][0] - x, this.xy[n][1] - y);
        if (d <= bd && (best < 0 || d < bd || n < best)) { best = n; bd = d; }
      }
      if (best >= 0) return best;
      this.xy.push([x, y]);
      const key = `${cx},${cy}`;
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key).push(this.xy.length - 1);
      return this.xy.length - 1;
    }
  }
  function interval(e) { const lo = pymod(e.a0 + Math.min(0, e.sweep), TAU); return [lo, lo + Math.abs(e.sweep)]; }
  function arcOverlap(e, f) {
    const [a0, a1] = interval(e), [b0, b1] = interval(f);
    let tot = 0;
    for (const k of [-1, 0, 1]) tot += Math.max(0, Math.min(a1, b1 + k * TAU) - Math.max(a0, b0 + k * TAU));
    return Math.min(tot, Math.abs(e.sweep), Math.abs(f.sweep));
  }
  function lineOverlap(e, f, tol) {
    const dx = e.x1 - e.x0, dy = e.y1 - e.y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    for (const [x, y] of [[f.x0, f.y0], [f.x1, f.y1]]) if (Math.abs((x - e.x0) * uy - (y - e.y0) * ux) > tol) return 0;
    const t0 = (f.x0 - e.x0) * ux + (f.y0 - e.y0) * uy, t1 = (f.x1 - e.x0) * ux + (f.y1 - e.y0) * uy;
    return Math.max(0, Math.min(L, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1)));
  }
  const micron = (x) => Math.floor(x * 1000 + 0.5);       // for sorting: round-off must not decide the order
  const f3 = (v) => (Math.abs(v) < 100 ? String(+v.toPrecision(3)) : v.toFixed(0));
  const at = (x, y) => `near (${f3(x)}, ${f3(y)})`;

  function feedFor(material, thickness) {
    if (!FEEDS[material]) throw new Error(`Unknown material ${material}.`);
    const pts = FEEDS[material].points;
    if (!(thickness > 0)) throw new Error("Thickness must be positive.");
    if (thickness > pts[pts.length - 1][0]) throw new Error(`${thickness} mm is beyond the example table for ${material} (up to ${pts[pts.length - 1][0]} mm); enter a feed.`);
    if (thickness <= pts[0][0]) return pts[0][1] * 1000;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [t0, v0] = pts[i], [t1, v1] = pts[i + 1];
      if (thickness <= t1) { const k = Math.log(v1 / v0) / Math.log(t1 / t0); return v0 * Math.pow(thickness / t0, k) * 1000; }
    }
  }

  function compareDimensions(dwg, issues) {
    let unread = 0;
    const scaled = new Map(), n = dwg.dimensions.length;
    for (const d of dwg.dimensions) {
      const got = compareText(d, dwg.units), add = (kind, message) => issues.push({ kind, message, x: d.x, y: d.y });
      if (got === "unread") unread++;
      else if (got === "blank") add("dimension-blank", `A dimension ${at(d.x, d.y)} shows no number; ${short(d.length, 2)} ${dwg.units} is drawn there. Whoever reads the drawing has to work it out or guess.`);
      else if (got !== "same") add("dimension-text", `A dimension ${at(d.x, d.y)} says ${got[0]}, but ${got[1]} ${dwg.units} is drawn there: the machine follows the drawing, not the number.`);
      else if ((d.text === "" || d.text.includes("<>")) && Math.abs(d.factor - 1) > 1e-6 && !inOtherUnits(d.factor, dwg.scale)) scaled.set(d.factor, [...(scaled.get(d.factor) || []), d]);
    }
    for (const [factor, ds] of scaled)
      issues.push({ kind: "dimension-scale", message: `${ds.length} dimension${ds.length > 1 ? "s show" : " shows"} ${short(factor, 6)} x the length that is drawn: the drawing isn't at full size and would be cut as drawn, unless this is an enlarged detail.`, x: ds[0].x, y: ds[0].y });
    const s = n > 1 ? "s" : "";
    return (unread ? `${n} dimension${s} found, ${n - unread} compared with the drawing, ${unread} with a text that isn't a plain number` : `${n} dimension${s} compared with the drawing`) + "; none of them is cut.";
  }

  /* ------------------------------------------------------------ the check */
  function check(dwg, opts = {}) {
    const s = Object.assign({ thickness: 2, material: "mild-steel", feed: null, pierce: 0.5, rapid: 20000, holeFactor: 1, webFactor: 1, tol: 0.01 }, opts);
    for (const k of ["thickness", "feed", "pierce", "rapid", "holeFactor", "webFactor", "tol"])
      if (s[k] !== null && !Number.isFinite(s[k])) throw new Error(`The setting ${k} must be a number.`);
    if (s.holeFactor < 0 || s.webFactor < 0 || s.tol <= 0) throw new Error("The hole and web factors can't be negative, and tol must be positive.");
    if (!(s.thickness > 0)) throw new Error("Thickness must be positive.");
    if (s.feed !== null && s.feed < 0) throw new Error("The cutting speed must be positive.");
    if (!(s.rapid > 0) || s.pierce < 0) throw new Error("The travel speed must be positive and the pierce time not negative.");
    const tol = s.tol, feed = s.feed ? s.feed : feedFor(s.material, s.thickness), issues = [];
    const E = dwg.edges;
    for (const [reason, n] of Object.entries(dwg.skipped))
      issues.push({ kind: "unsupported", message: `${n} ${reason} ${n === 1 ? "entity" : "entities"} ignored: the check only follows lines, arcs, circles, polylines, ellipses and splines.`, x: NaN, y: NaN });
    if (dwg.complete === false) issues.push({ kind: "incomplete", message: "The file stops without its end mark (EOF): part of the drawing may be missing.", x: NaN, y: NaN });
    const notes = [...dwg.notes];
    if (dwg.dimensions.length) notes.push(compareDimensions(dwg, issues));
    const nodes = new Nodes(tol), ends = E.map((e) => [nodes.id(e.x0, e.y0), nodes.id(e.x1, e.y1)]), active = [];
    const seen = new Map(), copied = new Map();
    const twice = (source, x, y, L) => `${source} ${at(x, y)} is drawn twice (${f3(L)} mm); the copy was ignored, but a CAM program would cut it twice.`;
    E.forEach((e, i) => {
      const [n0, n1] = ends[i], L = edgeLength(e);
      if (L <= tol || (e.kind === "arc" && e.r <= tol)) { issues.push({ kind: "zero-length", message: `A zero-length ${e.source} ${at(e.x0, e.y0)} was ignored.`, x: e.x0, y: e.y0 }); return; }
      const key = `${Math.min(n0, n1)},${Math.max(n0, n1)},${e.kind}`;
      let dup = false;
      for (const j of seen.get(key) || []) {
        const f = E[j];
        if (e.kind === "line" || (Math.hypot(e.cx - f.cx, e.cy - f.cy) <= tol && Math.abs(e.r - f.r) <= tol && arcOverlap(e, f) * e.r >= L - tol)) { dup = true; break; }
      }
      if (dup) {
        const [mx, my] = e.kind === "line" ? [(e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2] : [e.cx + e.r * Math.cos(e.a0 + e.sweep / 2), e.cy + e.r * Math.sin(e.a0 + e.sweep / 2)];
        const c = copied.get(e.curve);
        if (c) { c.length += L; c.issue.message = twice(e.source, c.issue.x, c.issue.y, c.length); return; }     // one issue for a curve
        issues.push({ kind: "duplicate", message: twice(e.source, mx, my, L), x: mx, y: my });
        if (e.curve) copied.set(e.curve, { issue: issues[issues.length - 1], length: L });
        return;
      }
      if (!seen.has(key)) seen.set(key, []);
      seen.get(key).push(i);
      active.push(i);
    });

    const lines = active.filter((i) => E[i].kind === "line").sort((a, b) => (micron(Math.min(E[a].x0, E[a].x1)) - micron(Math.min(E[b].x0, E[b].x1))) || (a - b));
    for (let a = 0; a < lines.length; a++) {
      const e = E[lines[a]], xmax = Math.max(e.x0, e.x1) + tol;
      for (let b = a + 1; b < lines.length; b++) {
        const f = E[lines[b]];
        if (Math.min(f.x0, f.x1) > xmax + 0.001) break;
        if (e.curve && e.curve === f.curve) continue;
        if (Math.min(f.y0, f.y1) > Math.max(e.y0, e.y1) + tol || Math.max(f.y0, f.y1) < Math.min(e.y0, e.y1) - tol) continue;
        const ov = lineOverlap(e, f, tol);
        if (ov > tol) { const x = (f.x0 + f.x1) / 2, y = (f.y0 + f.y1) / 2; issues.push({ kind: "overlap", message: `Two lines overlap for ${f3(ov)} mm ${at(x, y)}: that stretch would be cut twice.`, x, y }); }
      }
    }
    const arcs = active.filter((i) => E[i].kind === "arc").sort((a, b) => micron(E[a].cx) - micron(E[b].cx) || a - b);
    for (let a = 0; a < arcs.length; a++) {
      const e = E[arcs[a]];
      for (let b = a + 1; b < arcs.length; b++) {
        const f = E[arcs[b]];
        if (f.cx - e.cx > tol + 0.001) break;
        if (Math.hypot(e.cx - f.cx, e.cy - f.cy) > tol || Math.abs(e.r - f.r) > tol || (e.curve && e.curve === f.curve)) continue;
        const ov = arcOverlap(e, f) * e.r;
        if (ov > tol) issues.push({ kind: "overlap", message: `Two arcs of radius ${f3(e.r)} mm overlap for ${f3(ov)} mm ${at(e.cx, e.cy)} (centre): that stretch would be cut twice.`, x: e.cx, y: e.cy });
      }
    }

    const adj = new Map();
    for (const i of active) {
      const [n0, n1] = ends[i];
      if (n0 !== n1) for (const n of [n0, n1]) { if (!adj.has(n)) adj.set(n, []); adj.get(n).push(i); }
    }
    const used = new Set(), chains = [];
    for (const i of active) {
      if (used.has(i)) continue;
      used.add(i);
      const [n0, n1] = ends[i], chain = [[i, false]];
      if (n0 === n1) { chains.push([chain, true]); continue; }
      let first = n0, last = n1;
      while (last !== first && adj.get(last).length === 2) {
        const l = adj.get(last), j = l[0] !== chain[chain.length - 1][0] ? l[0] : l[1];
        if (used.has(j)) break;
        used.add(j);
        const rev = ends[j][1] === last;
        chain.push([j, rev]); last = rev ? ends[j][0] : ends[j][1];
      }
      while (last !== first && adj.get(first).length === 2) {
        const l = adj.get(first), j = l[0] !== chain[0][0] ? l[0] : l[1];
        if (used.has(j)) break;
        used.add(j);
        const rev = ends[j][0] === first;
        chain.unshift([j, rev]); first = rev ? ends[j][1] : ends[j][0];
      }
      chains.push([chain, first === last]);
    }
    for (const [n, l] of adj) if (l.length > 2) {
      const [x, y] = nodes.xy[n];
      issues.push({ kind: "junction", message: `${l.length} edges meet at one point ${at(x, y)}, so the outline there is ambiguous; check for a stray or double line.`, x, y });
    }

    const contours = chains.map(([chain, closed]) => {
      const oriented = chain.map(([i, rev]) => [E[i], rev]), poly = [];
      for (const [e, rev] of oriented) poly.push(...points(e, rev));
      if (!closed) poly.push(end(...oriented[oriented.length - 1]));
      const loop = closed ? loopOf(oriented) : [], area = closed ? areaOf(loop) : 0;
      let length = 0;
      for (const [e] of oriented) length += edgeLength(e);
      return { loop, edges: oriented, closed, length, area, poly, bbox: mergeBbox(oriented.map(([e]) => edgeBbox(e))), depth: 0, parent: -1, role: "open", size: 0 };
    });

    if (!contours.length) issues.push({ kind: "empty", message: "Nothing to cut: no outline was found in model space.", x: NaN, y: NaN });

    const closedIds = contours.map((c, k) => (c.closed ? k : -1)).filter((k) => k >= 0);
    contours.forEach((c, k) => {
      let best = -1, depth = 0;
      for (const m of closedIds) {
        if (m === k) continue;
        const o = contours[m];
        if (c.closed && Math.abs(o.area) <= Math.abs(c.area)) continue;
        const b = o.bbox, cb = c.bbox;
        if (cb[0] < b[0] - tol || cb[1] < b[1] - tol || cb[2] > b[2] + tol || cb[3] > b[3] + tol) continue;
        if (liesIn(c, o, tol)) { depth++; if (best < 0 || Math.abs(o.area) < Math.abs(contours[best].area) * (1 - 1e-9)) best = m; }
      }
      c.depth = depth; c.parent = best;
      if (c.closed) c.role = depth % 2 === 0 ? "outline" : "hole";
    });
    const parts = [];
    contours.forEach((c, k) => {
      if (c.role !== "outline") return;
      const holes = contours.map((h, m) => (h.role === "hole" && h.parent === k ? m : -1)).filter((m) => m >= 0);
      let area = Math.abs(c.area);
      for (const m of holes) area -= Math.abs(contours[m].area);
      parts.push({ outline: k, holes, area });
    });
    contours.forEach((c) => {
      if (c.closed) return;
      const [x0, y0] = c.poly[0], [x1, y1] = c.poly[c.poly.length - 1], g = Math.hypot(x1 - x0, y1 - y0);
      issues.push({ kind: "open", message: `Open contour, ${f3(c.length)} mm long, ends ${f3(g)} mm apart ${at(x0, y0)}: it cuts, but no part drops out.${g < 1 ? " Probably meant to be closed." : ""}`, x: x0, y: y0 });
    });

    const byX = contours.map((c, k) => k).filter((k) => contours[k].closed).sort((a, b) => micron(contours[a].bbox[0]) - micron(contours[b].bbox[0]) || a - b);
    const crossed = new Set(), pair = (i, j) => `${Math.min(i, j)}-${Math.max(i, j)}`;
    for (let a = 0; a < byX.length; a++) for (let b = a + 1; b < byX.length; b++) {
      const p = contours[byX[a]], q = contours[byX[b]];
      if (q.bbox[0] > p.bbox[2] + 0.001) break;
      const x = crossing(p, q, tol);
      if (x !== null) {
        crossed.add(pair(byX[a], byX[b]));
        issues.push({ kind: "crossing", message: `Two closed outlines cross ${at(...x)}: a hole that runs over an edge, or parts that overlap. Neither comes out as drawn.`, x: x[0], y: x[1] });
      }
    }

    const t = s.thickness;
    contours.forEach((c) => {
      if (c.role !== "hole") return;
      const e = c.edges[0][0], single = c.edges.length === 1 && e.kind === "arc" && Math.abs(Math.abs(e.sweep) - TAU) < 1e-9;
      c.size = single ? 2 * e.r : 4 * Math.abs(c.area) / c.length;
      if (c.size < s.holeFactor * t - 1e-9) {
        const [x, y] = single ? [e.cx, e.cy] : [(c.bbox[0] + c.bbox[2]) / 2, (c.bbox[1] + c.bbox[3]) / 2];
        issues.push({ kind: "small-hole", message: `${single ? `Hole of ${f3(c.size)} mm diameter` : `Hole of about ${f3(c.size)} mm (4A/P)`} ${at(x, y)} is smaller than ${f3(s.holeFactor * t)} mm (${s.holeFactor} × the ${t} mm sheet): it may not cut cleanly.`, x, y });
      }
    });
    const w = s.webFactor * t;
    for (const p of parts) {
      const group = [p.outline, ...p.holes].sort((a, b) => (micron(contours[a].bbox[0]) - micron(contours[b].bbox[0])) || (a - b));
      for (let a = 0; a < group.length; a++) for (let b = a + 1; b < group.length; b++) {
        if (contours[group[b]].bbox[0] - contours[group[a]].bbox[2] > w + 0.001) break;
        if (crossed.has(pair(group[a], group[b]))) continue;       // said already; not "a web of 0 mm" as well
        const r = gap(contours[group[a]], contours[group[b]], w);
        if (r !== null) issues.push({ kind: "narrow-web", message: `Web of ${f3(r[0])} mm ${at(r[1], r[2])}, narrower than ${f3(w)} mm (${s.webFactor} × the sheet): it may warp or burn through.`, x: r[1], y: r[2] });
      }
    }

    const bbox = mergeBbox(contours.map((c) => c.bbox)), waiting = contours.map(() => 0);
    for (const c of contours) if (c.parent >= 0) waiting[c.parent]++;
    const todo = contours.map((_, k) => k), order = [];
    let travel = 0, px = bbox[0], py = bbox[1];
    while (todo.length) {
      let best = -1, bd = Infinity;
      for (const k of todo) {
        if (waiting[k]) continue;
        const d = Math.hypot(contours[k].poly[0][0] - px, contours[k].poly[0][1] - py);
        if (d < bd - 1e-9) { best = k; bd = d; }
      }
      todo.splice(todo.indexOf(best), 1); order.push(best); travel += bd;
      const c = contours[best];
      [px, py] = c.closed ? c.poly[0] : c.poly[c.poly.length - 1];
      if (c.parent >= 0) waiting[c.parent]--;
    }
    let cut = 0;
    for (const c of contours) cut += c.length;
    const time = { cutting: cut / feed * 60, piercing: contours.length * s.pierce, travel: travel / s.rapid * 60 };
    time.total = time.cutting + time.piercing + time.travel;
    const rank = { incomplete: -2, empty: -1, unsupported: 0, "dimension-scale": 1, "dimension-text": 2, "dimension-blank": 3, open: 4, crossing: 5, duplicate: 6, overlap: 7, junction: 8, "small-hole": 9, "narrow-web": 10, "zero-length": 11 };
    issues.sort((a, b) => (rank[a.kind] ?? 9) - (rank[b.kind] ?? 9));
    return { units: dwg.units, entities: dwg.entities, skipped: dwg.skipped, notes, bbox, cutLength: cut, contours, parts, issues, order, travel, feed, time, pierces: contours.length };
  }

  const api = { readDxf, check, feedFor, FEEDS };
  if (typeof module !== "undefined") module.exports = api;
  root.DxfCheck = api;

  /* ------------------------------------------------------------ the widget */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, numberField, selectField, results } = root.Calc;
  const SAMPLES = [["bracket-draft", "Draft bracket"], ["bracket", "Fixed bracket"], ["cover", "Cover plate: spline, ellipse, blocks"], ["numbers", "Drilled plate: a wrong number and a missing one"]];

  root.Calc.mount("dxf", (box) => {
    const file = el("input", { type: "file", accept: ".dxf,image/vnd.dxf,application/dxf", id: "dxf-file" });
    const drop = el("label", { class: "calc-drop", for: "dxf-file" },
      el("strong", { text: "Choose a DXF file" }), document.createTextNode(" or drop it here"),
      el("span", { class: "calc-note", text: "It is read in your browser and never uploaded." }), file);
    const sample = selectField("Or try an example", SAMPLES, "bracket-draft");
    const mat = selectField("Material", Object.keys(FEEDS).map((k) => [k, { "mild-steel": "Mild steel (O₂)", stainless: "Stainless (N₂)", aluminium: "Aluminium (N₂)" }[k]]), "mild-steel");
    const thick = numberField("Sheet thickness", 3, "mm", { min: 0.1, step: 0.5 });
    const feedIn = numberField("Cutting speed", "", "mm/min", { min: 1, step: 100 });
    feedIn.input.placeholder = "auto";
    const pierce = numberField("Pierce time", 0.5, "s", { min: 0, step: 0.1 });
    const holeF = numberField("Smallest hole", 1, "× t", { min: 0, step: 0.1 });
    const webF = numberField("Narrowest web", 1, "× t", { min: 0, step: 0.1 });
    const showOrder = el("input", { type: "checkbox", id: "dxf-order" });
    const out = el("div", { class: "calc-out", "aria-live": "polite" });
    const view = el("canvas", { class: "calc-view", width: 760, height: 470, role: "img", "aria-label": "The drawing, with issues marked" });
    box.append(el("div", { class: "calc-grid" },
      el("fieldset", {}, el("legend", { text: "Drawing" }), drop, sample.wrap),
      el("fieldset", {}, el("legend", { text: "Sheet" }), mat.wrap, thick.wrap, feedIn.wrap),
      el("fieldset", {}, el("legend", { text: "Rules" }), pierce.wrap, holeF.wrap, webF.wrap,
        el("label", { class: "calc-check", for: "dxf-order" }, showOrder, document.createTextNode(" Show the cutting order")))), out, view);

    let dwg = null, name = "", err = null;
    const load = (buf, n) => { try { dwg = readDxf(buf); name = n; err = null; } catch (e) { dwg = null; err = e.message; } update(); };
    const loadSample = () => fetch(`/assets/projects/${sample.get()}.dxf`).then((r) => { if (!r.ok) throw new Error("The example didn't load."); return r.arrayBuffer(); })
      .then((b) => load(b, sample.get() + ".dxf")).catch((e) => { dwg = null; err = e.message; update(); });
    file.addEventListener("change", () => { const f = file.files[0]; if (f) f.arrayBuffer().then((b) => load(b, f.name)); });
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) f.arrayBuffer().then((b) => load(b, f.name)); });
    sample.input.addEventListener("change", loadSample);
    box.addEventListener("input", (e) => { if (e.target !== file && e.target !== sample.input) update(); });
    box.addEventListener("change", (e) => { if (e.target !== file && e.target !== sample.input) update(); });
    loadSample();

    function update() {
      out.textContent = "";
      view.hidden = true;
      if (err) { out.append(el("p", { class: "calc-error", text: err })); return; }
      if (!dwg) return;
      let rep;
      try {
        const fd = feedIn.get();
        rep = check(dwg, { thickness: thick.get(), material: mat.get(), feed: fd > 0 ? fd : null, pierce: pierce.get() || 0, holeFactor: holeF.get() || 0, webFactor: webF.get() || 0 });
      } catch (e) { out.append(el("p", { class: "calc-error", text: e.message })); return; }
      if (!rep.contours.length) { out.append(el("p", { class: "calc-error", text: "Nothing to cut found in model space: no lines, arcs, circles, polylines, ellipses or splines." })); return; }
      const b = rep.bbox, holes = rep.parts.reduce((n, p) => n + p.holes.length, 0), open = rep.contours.filter((c) => !c.closed).length;
      const tt = rep.time.total, area = rep.parts.reduce((s, p) => s + p.area, 0);
      out.append(results([
        ["Size", `${fmt(b[2] - b[0])} × ${fmt(b[3] - b[1])}`, "mm", false],
        ["Parts · holes · open", `${rep.parts.length} · ${holes} · ${open}`, "", false],
        ["Net part area", fmt(area / 100), "cm²", false],
        ["Cut length", fmt(rep.cutLength), "mm", false],
        ["Pierces", String(rep.pierces), "", false],
        ["Issues", String(rep.issues.length), "", rep.issues.length > 0],
        ["Time (rough)", tt < 60 ? fmt(tt) : fmt(tt / 60), tt < 60 ? "s" : "min", true],
      ]));
      const note = `${name}: ${fmt(rep.feed / 1000)} m/min ${rep.feed === feedIn.get() ? "as entered" : "from the example table for a 1.5 kW fibre laser"}; cutting ${fmt(rep.time.cutting)} s, piercing ${fmt(rep.time.piercing)} s, travel ${fmt(rep.time.travel)} s. Units: ${rep.units}.`;
      out.append(el("p", { class: "calc-note", text: note }));
      for (const n of rep.notes) out.append(el("p", { class: "calc-note", text: n }));
      if (rep.issues.length) {
        const ol = el("ol", { class: "calc-issues" });
        for (const i of rep.issues) ol.append(el("li", { text: i.message }));
        out.append(ol);
      } else out.append(el("p", { class: "calc-ok", text: "No issues found: every outline is closed, nothing is drawn twice, and holes and webs clear the limits." }));
      draw(rep);
    }

    function draw(rep) {
      view.hidden = false;
      const ctx = view.getContext("2d"), W = view.width, H = view.height, css = getComputedStyle(box);
      const ink = css.getPropertyValue("--ink").trim() || "#16181d", paper = css.getPropertyValue("--paper").trim() || "#fff";
      const blue = css.getPropertyValue("--c3").trim() || "#2f6db5", accent = css.getPropertyValue("--accent").trim() || "#c2410c";
      ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
      const cb = rep.bbox, mx = 0.4 * (cb[2] - cb[0]), my = 0.8 * (cb[3] - cb[1]);
      let [x0, y0, x1, y1] = cb;
      // the numbers stand beside the part: make room for them, but not for one that is far away
      const beside = dwg.dimensions.filter((d) => d.x >= cb[0] - mx && d.x <= cb[2] + mx && d.y >= cb[1] - my && d.y <= cb[3] + my);
      for (const d of beside) { x0 = Math.min(x0, d.x); x1 = Math.max(x1, d.x); y0 = Math.min(y0, d.y); y1 = Math.max(y1, d.y); }
      const pad = 36, sc = Math.min((W - 2 * pad) / Math.max(x1 - x0, 1e-9), (H - 2 * pad) / Math.max(y1 - y0, 1e-9));
      const ox = (W - sc * (x1 - x0)) / 2, oy = (H - sc * (y1 - y0)) / 2;
      const X = (x) => ox + sc * (x - x0), Y = (y) => H - oy - sc * (y - y0);
      const path = (c) => { ctx.beginPath(); c.poly.forEach(([x, y], k) => (k ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); if (c.closed) ctx.closePath(); };
      const order = (k) => rep.contours[k].depth;
      const byDepth = rep.contours.map((_, k) => k).sort((a, b) => order(a) - order(b));
      for (const k of byDepth) {
        const c = rep.contours[k];
        if (!c.closed) continue;
        path(c); ctx.fillStyle = paper; if (c.role === "outline") { ctx.fill(); ctx.fillStyle = blue; ctx.globalAlpha = 0.12; } ctx.fill(); ctx.globalAlpha = 1;
      }
      ctx.lineJoin = "round";
      for (const c of rep.contours) {
        path(c);
        ctx.strokeStyle = c.role === "outline" ? ink : c.role === "hole" ? blue : accent;
        ctx.lineWidth = c.closed ? 2 : 3.2; ctx.stroke();
      }
      if (showOrder.checked) {
        ctx.setLineDash([4, 4]); ctx.strokeStyle = "#8a94a0"; ctx.lineWidth = 1;
        let px = cb[0], py = cb[1];
        rep.order.forEach((k, n) => {
          const c = rep.contours[k], [x, y] = c.poly[0];
          ctx.beginPath(); ctx.moveTo(X(px), Y(py)); ctx.lineTo(X(x), Y(y)); ctx.stroke();
          ctx.save(); ctx.setLineDash([]); ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(X(x), Y(y), 5, 0, TAU); ctx.fill();
          if (rep.order.length <= 60) { ctx.font = "600 16px system-ui, sans-serif"; ctx.fillText(String(n + 1), X(x) + 7, Y(y) - 7); }
          ctx.restore();
          [px, py] = c.closed ? c.poly[0] : c.poly[c.poly.length - 1];
        });
        ctx.setLineDash([]);
      }
      if (beside.length <= 80) {
        ctx.save(); ctx.fillStyle = ink; ctx.font = "20px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        for (const d of beside) ctx.fillText(cleanText(d.text.trim() === "" && d.text !== "" ? "" : (d.text || "<>").replace("<>", short(d.length * d.factor, 2))).slice(0, 24), X(d.x), Y(d.y));
        ctx.restore();
      }
      ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.fillStyle = accent; ctx.font = "700 19px system-ui, sans-serif";
      rep.issues.forEach((i, n) => {
        if (!Number.isFinite(i.x)) return;
        ctx.beginPath(); ctx.arc(X(i.x), Y(i.y), 17, 0, TAU); ctx.stroke();
        ctx.fillText(String(n + 1), X(i.x) + 17, Y(i.y) - 15);
      });
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
