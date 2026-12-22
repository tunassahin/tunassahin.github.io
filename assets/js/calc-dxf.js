/* DXF check: a port of dxfcheck (reader.py + check.py) in github.com/tunassahin/dxf-check.
   The file is read in the browser and never uploaded. tools/check_calculators.py compares the two. */
(function (root) {
  "use strict";
  const TAU = 2 * Math.PI, CHORD_TOL = 0.01;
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
  function line(x0, y0, x1, y1, source = "LINE") { return { kind: "line", x0, y0, x1, y1, cx: 0, cy: 0, r: 0, a0: 0, sweep: 0, source }; }
  function arc(cx, cy, r, a0, sweep, source = "ARC") {
    const a1 = a0 + sweep;
    return { kind: "arc", x0: cx + r * Math.cos(a0), y0: cy + r * Math.sin(a0), x1: cx + r * Math.cos(a1), y1: cy + r * Math.sin(a1), cx, cy, r, a0, sweep, source };
  }
  function bulgeEdge(x0, y0, x1, y1, bulge, source) {
    if (bulge === 0) return line(x0, y0, x1, y1, source);
    const sweep = 4 * Math.atan(bulge), dx = x1 - x0, dy = y1 - y0, c = Math.hypot(dx, dy);
    if (c === 0) return line(x0, y0, x1, y1, source);
    const h = 0.5 * c / Math.tan(sweep / 2);
    const cx = (x0 + x1) / 2 - dy / c * h, cy = (y0 + y1) / 2 + dx / c * h;
    return { kind: "arc", x0, y0, x1, y1, cx, cy, r: Math.hypot(x0 - cx, y0 - cy), a0: Math.atan2(y0 - cy, x0 - cx), sweep, source };
  }

  function entities(text) {
    const lines = text.split(/\r\n|\r|\n/);
    let section = null, wantName = false, v = null, insunits = null, cur = null;
    const ents = [];
    for (let i = 0; i + 1 < lines.length; i += 2) {
      const cs = lines[i].trim(), val = lines[i + 1].trim();
      if (!/^[+-]?\d+$/.test(cs)) throw new Error(`Not an ASCII DXF file (line ${i + 1}).`);
      const code = parseInt(cs, 10);
      if (wantName) { wantName = false; if (code === 2) { section = val; continue; } }
      if (code === 0) {
        if (cur) { ents.push(cur); cur = null; }
        if (val === "SECTION") wantName = true;
        else if (val === "ENDSEC") section = null;
        else if (val === "EOF") break;
        else if (section === "ENTITIES") cur = [val, []];
        continue;
      }
      if (section === "HEADER") { if (code === 9) v = val; else if (v === "$INSUNITS" && code === 70) insunits = parseInt(val, 10); }
      else if (cur) cur[1].push([code, val]);
    }
    if (cur) ents.push(cur);
    return [ents, insunits];
  }
  function get(tags, code, def = 0) { for (const [c, v] of tags) if (c === code) return parseFloat(v); return def; }

  function readDxf(data) {
    let text = data;
    if (typeof data !== "string") {
      const bytes = new Uint8Array(data);
      if (new TextDecoder("latin1").decode(bytes.subarray(0, 18)) === "AutoCAD Binary DXF") throw new Error("Binary DXF is not supported; save the file as ASCII DXF.");
      text = new TextDecoder("utf-8").decode(bytes);
    }
    const [ents, insunits] = entities(text), notes = [];
    let units = "mm", scale = 1;
    if (UNITS[insunits]) [units, scale] = UNITS[insunits];
    else notes.push(insunits === null || insunits === 0 ? "The file doesn't say which units it uses ($INSUNITS); millimetres assumed." : `Unusual units code $INSUNITS = ${insunits}; millimetres assumed.`);
    const edges = [], counts = {}, skipped = {};
    const skip = (r) => { skipped[r] = (skipped[r] || 0) + 1; };
    let i = 0;
    while (i < ents.length) {
      const [kind, tags] = ents[i]; i++;
      if (kind === "VERTEX" || kind === "SEQEND") continue;
      let pts, closed;
      if (kind === "POLYLINE") {
        let verts = [];
        while (i < ents.length && ents[i][0] === "VERTEX") { const vt = ents[i][1]; verts.push([get(vt, 10), get(vt, 20), get(vt, 42), Math.trunc(get(vt, 70))]); i++; }
        const flags = Math.trunc(get(tags, 70));
        if (flags & (8 | 16 | 64)) { skip("3D POLYLINE"); continue; }
        pts = verts.filter((p) => !(p[3] & 16)).map((p) => [p[0], p[1], p[2]]); closed = !!(flags & 1);
      } else if (kind === "LWPOLYLINE") {
        pts = [];
        for (const [c, v] of tags) {
          if (c === 10) pts.push([parseFloat(v), 0, 0]);
          else if (c === 20 && pts.length) pts[pts.length - 1][1] = parseFloat(v);
          else if (c === 42 && pts.length) pts[pts.length - 1][2] = parseFloat(v);
        }
        closed = !!(Math.trunc(get(tags, 70)) & 1);
      } else if (kind !== "LINE" && kind !== "ARC" && kind !== "CIRCLE") { skip(kind); continue; }
      if (Math.trunc(get(tags, 67)) === 1) { skip("paper space"); continue; }
      const ex = get(tags, 210), ey = get(tags, 220), ez = get(tags, 230, 1);
      if (kind !== "LINE" && (Math.abs(ex) > 1e-9 || Math.abs(ey) > 1e-9)) { skip("not in the XY plane"); continue; }
      const flip = kind !== "LINE" && ez < 0, s = scale;
      counts[kind] = (counts[kind] || 0) + 1;
      if (kind === "LINE") edges.push(line(get(tags, 10) * s, get(tags, 20) * s, get(tags, 11) * s, get(tags, 21) * s));
      else if (kind === "ARC" || kind === "CIRCLE") {
        let cx = get(tags, 10) * s; const cy = get(tags, 20) * s, r = get(tags, 40) * s;
        let a0, sw;
        if (kind === "CIRCLE") { a0 = 0; sw = TAU; }
        else {
          const d0 = get(tags, 50), d1 = get(tags, 51);
          let swd = pymod(d1 - d0, 360.0); if (swd === 0) swd = 360.0;
          a0 = d0 * Math.PI / 180; sw = swd * Math.PI / 180;
        }
        if (flip) { cx = -cx; a0 = Math.PI - a0 - sw; }
        edges.push(arc(cx, cy, r, a0, sw, kind));
      } else {
        pts = pts.map(([x, y, b]) => [(flip ? -x : x) * s, y * s, flip ? -b : b]);
        const n = pts.length;
        for (let k = 0; k < (closed ? n : n - 1); k++) {
          const [x0, y0, b] = pts[k], [x1, y1] = pts[(k + 1) % n];
          edges.push(bulgeEdge(x0, y0, x1, y1, b, kind));
        }
      }
    }
    return { edges, units, scale, entities: counts, skipped, notes };
  }

  /* ------------------------------------------------------------ geometry */
  const start = (e, rev) => (rev ? [e.x1, e.y1] : [e.x0, e.y0]);
  const end = (e, rev) => (rev ? [e.x0, e.y0] : [e.x1, e.y1]);
  function areaTerm(e, rev) {
    const a = e.kind === "line" ? 0.5 * (e.x0 * e.y1 - e.x1 * e.y0) : 0.5 * (e.cx * (e.y1 - e.y0) - e.cy * (e.x1 - e.x0) + e.r * e.r * e.sweep);
    return rev ? -a : a;
  }
  function arcSteps(r, sweep) {
    const c = r > 0 ? 1 - CHORD_TOL / r : -1, dth = 2 * Math.acos(Math.max(-1, Math.min(1, c)));
    return Math.max(1, Math.ceil(Math.abs(sweep) / dth - 1e-9));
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
    return [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))];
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
    return best !== null && best[0] < w ? best : null;
  }
  /* Where closed contour q passes from inside p to outside it, or null (see check.py). */
  function crossing(p, q, tol) {
    if (p.bbox[0] > q.bbox[2] || q.bbox[0] > p.bbox[2] || p.bbox[1] > q.bbox[3] || q.bbox[1] > p.bbox[3]) return null;
    const clear = 2 * (tol + CHORD_TOL), near = segmentsNear(p.poly, q.bbox, clear);
    if (!near.length) return null;
    const n = q.poly.length, cuts = new Map();
    for (let k = 0; k < n; k++) {
      const c = q.poly[k], d = q.poly[(k + 1) % n], dx = d[0] - c[0], dy = d[1] - c[1];
      const x0 = Math.min(c[0], d[0]) - tol, x1 = Math.max(c[0], d[0]) + tol, y0 = Math.min(c[1], d[1]) - tol, y1 = Math.max(c[1], d[1]) + tol;
      for (const [a, b] of near) {
        if ((a[0] < x0 && b[0] < x0) || (a[0] > x1 && b[0] > x1) || (a[1] < y0 && b[1] < y0) || (a[1] > y1 && b[1] > y1)) continue;
        const ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex;
        if (Math.abs(den) <= 1e-9 * Math.hypot(dx, dy) * Math.hypot(ex, ey)) continue;
        const t = ((a[0] - c[0]) * ey - (a[1] - c[1]) * ex) / den, u = ((a[0] - c[0]) * dy - (a[1] - c[1]) * dx) / den;
        if (t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) { if (!cuts.has(k)) cuts.set(k, []); cuts.get(k).push(t); }
      }
    }
    if (!cuts.size) return null;
    let state = null, meet = null;
    for (let k = 0; k < n; k++) {
      const c = q.poly[k], d = q.poly[(k + 1) % n], dx = d[0] - c[0], dy = d[1] - c[1];
      let t0 = 0;
      const stops = (cuts.get(k) || []).sort((x, y) => x - y).map((t) => [t, true]).concat([[1, false]]);
      for (const [t1, met] of stops) {
        if (t1 - t0 > 1e-9) {
          const tm = (t0 + t1) / 2, x = c[0] + tm * dx, y = c[1] + tm * dy, now = inside([x, y], p.poly);
          if (now !== state && near.every(([a, b]) => ptSeg(x, y, ...a, ...b)[0] > clear)) {
            if (state !== null) return meet !== null ? meet : [x, y];
            state = now;
          }
        }
        if (met) { meet = [c[0] + t1 * dx, c[1] + t1 * dy]; t0 = t1; }
      }
    }
    return null;
  }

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

  /* ------------------------------------------------------------ the check */
  function check(dwg, opts = {}) {
    const s = Object.assign({ thickness: 2, material: "mild-steel", feed: null, pierce: 0.5, rapid: 20000, holeFactor: 1, webFactor: 1, tol: 0.01 }, opts);
    if (!(s.thickness > 0)) throw new Error("Thickness must be positive.");
    if (s.feed !== null && s.feed < 0) throw new Error("The cutting speed must be positive.");
    if (!(s.rapid > 0) || s.pierce < 0) throw new Error("The travel speed must be positive and the pierce time not negative.");
    const tol = s.tol, feed = s.feed ? s.feed : feedFor(s.material, s.thickness), issues = [];
    const E = dwg.edges;
    for (const [reason, n] of Object.entries(dwg.skipped))
      issues.push({ kind: "unsupported", message: `${n} ${reason} ${n === 1 ? "entity" : "entities"} ignored: the check only follows lines, arcs, circles and polylines.`, x: NaN, y: NaN });
    const nodes = new Nodes(tol), ends = E.map((e) => [nodes.id(e.x0, e.y0), nodes.id(e.x1, e.y1)]), active = [];
    const seen = new Map();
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
        issues.push({ kind: "duplicate", message: `${e.source} ${at(mx, my)} is drawn twice (${f3(L)} mm); the copy was ignored, but a CAM program would cut it twice.`, x: mx, y: my });
        return;
      }
      if (!seen.has(key)) seen.set(key, []);
      seen.get(key).push(i);
      active.push(i);
    });

    const lines = active.filter((i) => E[i].kind === "line").sort((a, b) => (Math.min(E[a].x0, E[a].x1) - Math.min(E[b].x0, E[b].x1)) || (a - b));
    for (let a = 0; a < lines.length; a++) {
      const e = E[lines[a]], xmax = Math.max(e.x0, e.x1) + tol;
      for (let b = a + 1; b < lines.length; b++) {
        const f = E[lines[b]];
        if (Math.min(f.x0, f.x1) > xmax) break;
        if (Math.min(f.y0, f.y1) > Math.max(e.y0, e.y1) + tol || Math.max(f.y0, f.y1) < Math.min(e.y0, e.y1) - tol) continue;
        const ov = lineOverlap(e, f, tol);
        if (ov > tol) { const x = (f.x0 + f.x1) / 2, y = (f.y0 + f.y1) / 2; issues.push({ kind: "overlap", message: `Two lines overlap for ${f3(ov)} mm ${at(x, y)}: that stretch would be cut twice.`, x, y }); }
      }
    }
    const arcs = active.filter((i) => E[i].kind === "arc");
    for (let a = 0; a < arcs.length; a++) {
      const e = E[arcs[a]];
      for (let b = a + 1; b < arcs.length; b++) {
        const f = E[arcs[b]];
        if (Math.hypot(e.cx - f.cx, e.cy - f.cy) > tol || Math.abs(e.r - f.r) > tol) continue;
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
      let length = 0, area = 0;
      for (const [e, rev] of oriented) { length += edgeLength(e); if (closed) area += areaTerm(e, rev); }
      return { edges: oriented, closed, length, area, poly, bbox: mergeBbox(oriented.map(([e]) => edgeBbox(e))), depth: 0, parent: -1, role: "open", size: 0 };
    });

    const closedIds = contours.map((c, k) => (c.closed ? k : -1)).filter((k) => k >= 0);
    contours.forEach((c, k) => {
      let best = -1, depth = 0;
      for (const m of closedIds) {
        if (m === k) continue;
        const o = contours[m];
        if (c.closed && Math.abs(o.area) <= Math.abs(c.area)) continue;
        const b = o.bbox, cb = c.bbox;
        if (cb[0] < b[0] - tol || cb[1] < b[1] - tol || cb[2] > b[2] + tol || cb[3] > b[3] + tol) continue;
        if (inside(c.poly[0], o.poly)) { depth++; if (best < 0 || Math.abs(o.area) < Math.abs(contours[best].area)) best = m; }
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

    const byX = contours.map((c, k) => k).filter((k) => contours[k].closed).sort((a, b) => contours[a].bbox[0] - contours[b].bbox[0] || a - b);
    const crossed = new Set(), pair = (i, j) => `${Math.min(i, j)}-${Math.max(i, j)}`;
    for (let a = 0; a < byX.length; a++) for (let b = a + 1; b < byX.length; b++) {
      const p = contours[byX[a]], q = contours[byX[b]];
      if (q.bbox[0] > p.bbox[2]) break;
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
      const group = [p.outline, ...p.holes].sort((a, b) => (contours[a].bbox[0] - contours[b].bbox[0]) || (a - b));
      for (let a = 0; a < group.length; a++) for (let b = a + 1; b < group.length; b++) {
        if (contours[group[b]].bbox[0] - contours[group[a]].bbox[2] > w) break;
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
        if (d < bd) { best = k; bd = d; }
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
    const rank = { unsupported: 0, open: 1, crossing: 2, duplicate: 3, overlap: 4, junction: 5, "small-hole": 6, "narrow-web": 7, "zero-length": 8 };
    issues.sort((a, b) => (rank[a.kind] ?? 9) - (rank[b.kind] ?? 9));
    return { units: dwg.units, entities: dwg.entities, skipped: dwg.skipped, notes: dwg.notes, bbox, cutLength: cut, contours, parts, issues, order, travel, feed, time, pierces: contours.length };
  }

  const api = { readDxf, check, feedFor, FEEDS };
  if (typeof module !== "undefined") module.exports = api;
  root.DxfCheck = api;

  /* ------------------------------------------------------------ the widget */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, numberField, selectField, results } = root.Calc;
  const SAMPLES = [["bracket-draft", "Draft bracket"], ["bracket", "Fixed bracket"]];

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
      if (!rep.contours.length) { out.append(el("p", { class: "calc-error", text: "No lines, arcs, circles or polylines found in model space." })); return; }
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
      const [x0, y0, x1, y1] = rep.bbox, pad = 36, sc = Math.min((W - 2 * pad) / Math.max(x1 - x0, 1e-9), (H - 2 * pad) / Math.max(y1 - y0, 1e-9));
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
        let px = x0, py = y0;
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
      ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.fillStyle = accent; ctx.font = "700 19px system-ui, sans-serif";
      rep.issues.forEach((i, n) => {
        if (!Number.isFinite(i.x)) return;
        ctx.beginPath(); ctx.arc(X(i.x), Y(i.y), 17, 0, TAU); ctx.stroke();
        ctx.fillText(String(n + 1), X(i.x) + 17, Y(i.y) - 15);
      });
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
