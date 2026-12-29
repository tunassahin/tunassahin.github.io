/* STL estimator: a port of stlcost.py in github.com/tunassahin/stl-print-cost.
   The file is read in the browser and never uploaded. tools/check_calculators.py compares the two. */
(function (root) {
  "use strict";
  const MATERIALS = { PLA: 1.24, PETG: 1.27, ABS: 1.04, ASA: 1.07, TPU: 1.21, NYLON: 1.14 };

  const NUMBER = /^[+-]?(([0-9]+\.?[0-9]*|\.[0-9]+)(e[+-]?[0-9]+)?|nan|inf(inity)?)$/i;

  /* Triangles as a flat Float64Array [x0,y0,z0, x1,y1,z1, x2,y2,z2, ...] in mm. */
  function readStl(buf) {
    const T = triangles(buf);
    if (!T.every((v) => Math.abs(v) <= 1e6)) throw new Error("This STL file is damaged: a coordinate is not a usable number.");
    return T;
  }
  function triangles(buf) {
    const bytes = new Uint8Array(buf);
    if (bytes.length >= 84) {
      const dv = new DataView(buf), n = dv.getUint32(80, true);
      const extra = bytes.length - (84 + 50 * n);      // some exporters pad the end by a few bytes
      if (n > 0 && extra >= 0 && extra < 50) {
        const out = new Float64Array(n * 9);
        for (let t = 0; t < n; t++) for (let k = 0; k < 9; k++) out[t * 9 + k] = dv.getFloat32(84 + 50 * t + 12 + 4 * k, true);
        return out;
      }
    }
    const text = new TextDecoder("utf-8").decode(bytes).trim(), verts = [];
    let ok = text.toLowerCase().startsWith("solid"), facets = 0;
    for (const line of text.split(/\r\n|\r|\n/)) {
      const p = line.trim().split(/\s+/);
      if (p[0].toLowerCase() === "facet") facets++;
      if (p[0].toLowerCase() !== "vertex") continue;
      if (p.length !== 4 || !p.slice(1).every((v) => NUMBER.test(v))) ok = false;
      verts.push(+p[1], +p[2], +p[3]);
    }
    if (!ok || !verts.length || verts.length !== 9 * facets) throw new Error("This doesn't look like an STL file.");
    return Float64Array.from(verts);
  }

  /* Sum of the signed tetrahedra from each triangle to a point, which is best near the part. */
  function signedVolume(T, ox, oy, oz) {
    let s = 0;
    for (let i = 0; i < T.length; i += 9) {
      const ax = T[i] - ox, ay = T[i + 1] - oy, az = T[i + 2] - oz, bx = T[i + 3] - ox, by = T[i + 4] - oy, bz = T[i + 5] - oz;
      const cx = T[i + 6] - ox, cy = T[i + 7] - oy, cz = T[i + 8] - oz;
      s += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    }
    return s / 6;
  }
  /* Things that belong together, joined two at a time. */
  function groups(n) {
    const root = Uint32Array.from({ length: n }, (_, k) => k);
    const find = (a) => { while (root[a] !== a) { root[a] = root[root[a]]; a = root[a]; } return a; };
    return { find, join: (a, b) => { root[find(b)] = find(a); } };
  }
  /* The shells of the mesh: triangles that share an edge. Two parts that touch at a corner or along an edge stay two.
     A shell is closed when every edge is used as often one way as the other. */
  function shells(T) {
    const ids = new Map(), n = T.length / 9, idx = new Uint32Array(3 * n), { lo, size } = boundingBox(T);
    // corners closer than a ten-millionth of the size are one corner: exporters leave round-off
    const big = Math.max(...size) || 1, at = (k, c) => Math.floor((T[3 * k + c] - lo[c]) / big * 1e7 + 0.5);
    for (let k = 0; k < 3 * n; k++) {
      const key = at(k, 0) + " " + at(k, 1) + " " + at(k, 2);
      let id = ids.get(key);
      if (id === undefined) ids.set(key, id = ids.size);
      idx[k] = id;
    }
    const good = [], edges = new Map(), N = ids.size;            // edge -> the triangles on it, +1 or -1 for the direction
    for (let t = 0; t < n; t++) {
      const c = [idx[3 * t], idx[3 * t + 1], idx[3 * t + 2]];
      if (c[0] === c[1] || c[1] === c[2] || c[2] === c[0]) continue;          // too thin to matter
      good.push(t);
      for (let k = 0; k < 3; k++) {
        const u = c[k], v = c[(k + 1) % 3], key = Math.min(u, v) * N + Math.max(u, v), use = u < v ? t + 1 : -t - 1, e = edges.get(key);
        if (e) e.push(use); else edges.set(key, [use]);
      }
    }
    const G = groups(n), tri = (use) => Math.abs(use) - 1;
    for (const e of edges.values()) if (e.length === 2) G.join(tri(e[0]), tri(e[1]));
    const balance = () => {
      const open = new Set();
      let crowded = false;
      for (const e of edges.values()) {
        if (e.length === 2 && e[0] * e[1] < 0) continue;
        const net = new Map();
        for (const use of e) { const g = G.find(tri(use)), m = net.get(g) || [0, 0]; m[0] += Math.sign(use); m[1]++; net.set(g, m); }
        for (const [g, [sum, count]] of net) { if (sum) open.add(g); if (count > 2) crowded = true; }
      }
      return { open, crowded };
    };
    let { open, crowded } = balance();
    // where more than two triangles meet at an edge, pieces that aren't closed alone go together
    const together = [];
    for (const e of edges.values()) if (e.length > 2) { const p = e.map(tri).filter((t) => open.has(G.find(t))); for (let k = 1; k < p.length; k++) together.push([p[0], p[k]]); }
    if (together.length) { for (const [a, b] of together) G.join(a, b); ({ open, crowded } = balance()); }
    const by = new Map(), closed = [], loose = [];
    for (const t of good) { const g = G.find(t); if (by.has(g)) by.get(g).push(t); else by.set(g, [t]); }
    const pick = (ts) => { const out = new Float64Array(ts.length * 9); ts.forEach((t, k) => out.set(T.subarray(9 * t, 9 * t + 9), 9 * k)); return out; };
    for (const [g, ts] of by) if (open.has(g)) for (const t of ts) loose.push(t); else closed.push(pick(ts));
    return { closed, loose: loose.length ? pick(loose) : null, crowded };
  }
  /* Is the point inside this closed shell? Follow a vertical line up from it and count the faces it goes in and out of. */
  function holds(T, [px, py, pz]) {
    let wind = 0;
    for (let i = 0; i < T.length; i += 9) {
      const x0 = T[i] - px, x1 = T[i + 3] - px, x2 = T[i + 6] - px;
      if ((x0 < 0 && x1 < 0 && x2 < 0) || (x0 > 0 && x1 > 0 && x2 > 0)) continue;
      const y0 = T[i + 1] - py, y1 = T[i + 4] - py, y2 = T[i + 7] - py;
      if ((y0 < 0 && y1 < 0 && y2 < 0) || (y0 > 0 && y1 > 0 && y2 > 0)) continue;
      const a = x0 * y1 - x1 * y0, b = x1 * y2 - x2 * y1, c = x2 * y0 - x0 * y2;       // areas opposite corners 2, 0, 1
      if (!((a > 0 && b > 0 && c > 0) || (a < 0 && b < 0 && c < 0))) continue;
      const area = a + b + c;
      if ((b * (T[i + 2] - pz) + c * (T[i + 5] - pz) + a * (T[i + 8] - pz)) / area > 0) wind += Math.sign(area);
    }
    return wind !== 0;
  }
  /* Volume and area of every separate part, and what is wrong with the mesh, if anything. A shell that faces the other way and
     sits inside a part is a hollow in it; one that stands on its own is a part whose triangles were written inside out. */
  function parts(T) {
    if (!T.length) return { parts: [], notes: [] };
    const { closed, loose, crowded } = shells(T), out = [], notes = [];
    if (loose) {
      const c = boundingBox(loose), mid = c.lo.map((l, k) => (l + c.hi[k]) / 2);
      out.push({ volume: Math.abs(signedVolume(loose, ...mid)), area: surfaceArea(loose) });
      notes.push("This mesh isn't watertight, or some of its faces point the wrong way. The volume, and everything after it, can be far off.");
    }
    if (crowded) notes.push("More than two triangles meet at an edge, so some faces may lie on top of each other and count twice.");
    const solid = closed.map((g) => ({ v: signedVolume(g, g[0], g[1], g[2]), g })).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
    const mixed = solid.some((s) => s.v < 0) && solid.some((s) => s.v > 0);
    if (mixed) for (const s of solid) Object.assign(s, boundingBox(s.g));
    solid.forEach((s, i) => {
      const p = [0, 1, 2].map((k) => 0.5127 * s.g[k] + 0.2931 * s.g[3 + k] + 0.1942 * s.g[6 + k]);      // on its surface, off the edges
      let around = null;                                           // the smallest shell around this one
      for (let j = i - 1; mixed && !around && j >= 0; j--) {
        const o = solid[j];
        if (o.lo[0] <= s.lo[0] && o.lo[1] <= s.lo[1] && o.lo[2] <= s.lo[2] && o.hi[0] >= s.hi[0] && o.hi[1] >= s.hi[1] && o.hi[2] >= s.hi[2]
            && holds(o.g, p)) around = o;
      }
      const area = surfaceArea(s.g);
      if (around && around.part && s.v * around.v < 0) { around.part.volume -= Math.abs(s.v); around.part.area += area; }
      else { s.part = { volume: Math.abs(s.v), area }; out.push(s.part); }
    });
    for (const p of out) p.volume = Math.max(p.volume, 0);
    return { parts: out, notes };
  }
  const total = (m, k) => m.parts.reduce((s, p) => s + p[k], 0), volume = (T) => total(parts(T), "volume");
  function surfaceArea(T) {
    let s = 0;
    for (let i = 0; i < T.length; i += 9) {
      const ux = T[i + 3] - T[i], uy = T[i + 4] - T[i + 1], uz = T[i + 5] - T[i + 2];
      const vx = T[i + 6] - T[i], vy = T[i + 7] - T[i + 1], vz = T[i + 8] - T[i + 2];
      s += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    }
    return 0.5 * s;
  }
  function boundingBox(T) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < T.length; i++) { const k = i % 3; if (T[i] < lo[k]) lo[k] = T[i]; if (T[i] > hi[k]) hi[k] = T[i]; }
    return { lo, hi, size: hi.map((h, k) => h - lo[k]) };
  }
  function boxMesh(a, b, c) {
    const v = [[0, 0, 0], [a, 0, 0], [a, b, 0], [0, b, 0], [0, 0, c], [a, 0, c], [a, b, c], [0, b, c]];
    const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
    return Float64Array.from(f.flatMap((t) => t.flatMap((k) => v[k])));
  }
  function estimate(T, { material = "PLA", infill = 0.2, wall = 1.2, pricePerKg = 20, rate = 3, machinePerHour = 0.5, margin = 0.3, copies = 1 } = {}, m = parts(T)) {
    if (![infill, wall, pricePerKg, rate, machinePerHour, margin, copies].every(Number.isFinite)) throw new Error("Fill in every print setting with a number.");
    if (infill < 0 || infill > 1) throw new Error("Infill is between 0 and 100 %.");
    if (copies < 1 || copies !== Math.floor(copies)) throw new Error("Copies is a whole number, at least 1.");
    if (wall < 0 || rate <= 0) throw new Error("The wall can't be negative, and the volumetric rate has to be above 0.");
    if (pricePerKg < 0 || machinePerHour < 0 || margin < -1) throw new Error("The price can't be negative.");
    const density = MATERIALS[material.toUpperCase()], v = total(m, "volume"), a = total(m, "area");
    if (!(v > 1e-12 * a ** 1.5)) throw new Error("This mesh has no volume.");
    // the cap is per part: what a thin plate can't take as wall isn't wall in the part next to it
    const shell = m.parts.reduce((s, p) => s + Math.min(p.area * wall, p.volume), 0), fil = (shell + infill * (v - shell)) * copies;
    const mass = fil / 1000 * density, hours = fil / rate / 3600, mat = mass / 1000 * pricePerKg, mach = hours * machinePerHour;
    const price = (mat + mach) * (1 + margin);
    if (!Number.isFinite(price)) throw new Error("These settings give a time or a price that is too large to be real.");
    return { volume: v, area: a, filamentCm3: fil / 1000, mass, hours, materialCost: mat, machineCost: mach, price, parts: m.parts.length, notes: m.notes };
  }

  const api = { readStl, parts, volume, surfaceArea, boundingBox, boxMesh, estimate, MATERIALS };
  if (typeof module !== "undefined") module.exports = api;
  root.StlCost = api;

  /* ---------------- the widget ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, numberField, selectField, results } = root.Calc;

  root.Calc.mount("stl", (box) => {
    const file = el("input", { type: "file", accept: ".stl,model/stl,application/sla", id: "stl-file" });
    const drop = el("label", { class: "calc-drop", for: "stl-file" },
      el("strong", { text: "Choose an STL file" }), document.createTextNode(" or drop it here"),
      el("span", { class: "calc-note", text: "It is read in your browser and never uploaded." }), file);
    const sample = el("button", { type: "button", class: "calc-btn ghost", text: "Use a 20 mm cube" });
    const mat = selectField("Material", Object.keys(MATERIALS).map((k) => [k, k === "NYLON" ? "Nylon" : k]), "PLA");
    const infill = numberField("Infill", 20, "%", { min: 0, max: 100, step: 5 });
    const wall = numberField("Wall thickness", 1.2, "mm", { min: 0, step: 0.1 });
    const rate = numberField("Volumetric rate", 3, "mm³/s", { min: 0.1, step: 0.5 });
    const price = numberField("Filament price", 20, "€/kg", { min: 0 });
    const copies = numberField("Copies", 1, "", { min: 1, step: 1 });
    const out = el("div", { class: "calc-out", "aria-live": "polite" });
    const view = el("canvas", { class: "calc-view", width: 720, height: 420, role: "img", "aria-label": "Shaded view of the part" });
    box.append(el("div", { class: "calc-grid" },
      el("fieldset", {}, el("legend", { text: "Part" }), drop, sample),
      el("fieldset", {}, el("legend", { text: "Print settings" }), mat.wrap, infill.wrap, wall.wrap),
      el("fieldset", {}, el("legend", { text: "Estimate" }), rate.wrap, price.wrap, copies.wrap)), out, view);

    let tris = null, mesh = null, name = "";
    const load = (buf, n) => {
      try { tris = readStl(buf); mesh = parts(tris); name = n; } catch (err) { tris = null; out.textContent = ""; out.append(el("p", { class: "calc-error", text: err.message })); view.hidden = true; return; }
      update(); draw();
    };
    file.addEventListener("change", () => { const f = file.files[0]; if (f) f.arrayBuffer().then((b) => load(b, f.name)); });
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) f.arrayBuffer().then((b) => load(b, f.name)); });
    sample.addEventListener("click", () => { tris = boxMesh(20, 20, 20); mesh = parts(tris); name = "20 mm cube"; update(); draw(); });
    box.addEventListener("input", (e) => { if (e.target !== file) update(); });
    box.addEventListener("change", (e) => { if (e.target !== file) update(); });
    tris = boxMesh(20, 20, 20); mesh = parts(tris); name = "20 mm cube"; update(); draw();

    function update() {
      out.textContent = "";
      if (!tris) return;
      let q;
      try {
        q = estimate(tris, { material: mat.get(), infill: infill.get() / 100, wall: wall.get(), pricePerKg: price.get(), rate: rate.get(), copies: copies.get() }, mesh);
      } catch (err) { out.append(el("p", { class: "calc-error", text: err.message })); return; }
      const bb = boundingBox(tris).size, n = copies.get();
      out.append(results([
        ["Part", name, `${bb.map((v) => fmt(v)).join(" × ")} mm`, false],
        ["Triangles", (tris.length / 9).toLocaleString("en-GB"), "", false],
        ["Volume", fmt(q.volume / 1000), "cm³", false],
        ["Surface area", fmt(q.area / 100), "cm²", false],
        [`Filament${n > 1 ? `, ${n} copies` : ""}`, fmt(q.mass), `g ${mat.get() === "NYLON" ? "nylon" : mat.get()}`, true],
        ["Print time (rough)", q.hours < 1 ? `${fmt(q.hours * 60, 2)} min` : `${fmt(q.hours, 2)} h`, "", true],
        ["Filament cost", fmt(q.materialCost), "€", false],
      ]));
      for (const text of q.notes) out.append(el("p", { class: "calc-error", text }));
      if (q.parts > 1) out.append(el("p", { class: "calc-note", text: `There are ${q.parts} separate parts in this file. If they overlap, the shared volume counts twice.` }));
      out.append(el("p", { class: "calc-note", text: "Shell = surface area × wall, capped at the volume of each part; filament = shell + infill × the rest. The time comes from one volumetric rate: slice a typical part once and set the rate to its filament volume divided by its print time." }));
    }

    function draw() {
      view.hidden = !tris;
      if (!tris) return;
      const ctx = view.getContext("2d"), W = view.width, H = view.height, n = tris.length / 9;
      const css = getComputedStyle(box), ink = css.getPropertyValue("--ink").trim() || "#16181d", paper = css.getPropertyValue("--paper").trim() || "#fff";
      ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
      // isometric-ish view: rotate 35 deg about z, then tilt 30 deg
      const cz = Math.cos(-0.6), sz = Math.sin(-0.6), cx = Math.cos(1.0), sx = Math.sin(1.0);
      const bb = boundingBox(tris), c = bb.lo.map((l, k) => l + bb.size[k] / 2);
      const P = (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const X = cz * x - sz * y, Y = sz * x + cz * y; return [X, cx * Y - sx * z, sx * Y + cx * z]; };
      const step = Math.max(1, Math.ceil(n / 150000)), faces = [];
      let lim = 1e-9;
      for (let t = 0; t < n; t += step) {
        const i = t * 9, a = P(tris[i], tris[i + 1], tris[i + 2]), b = P(tris[i + 3], tris[i + 4], tris[i + 5]), d = P(tris[i + 6], tris[i + 7], tris[i + 8]);
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz) || 1;
        faces.push([a, b, d, (a[2] + b[2] + d[2]) / 3, nx / len, ny / len, nz / len]);
        lim = Math.max(lim, ...[a, b, d].flatMap((p) => [Math.abs(p[0]), Math.abs(p[1])]));
      }
      faces.sort((f, g) => g[3] - f[3]);
      const s = 0.44 * Math.min(W, H) / lim * (W > H ? 1 : 1), ox = W / 2, oy = H / 2;
      const L = [-0.35, -0.55, -0.76];
      const base = [194, 65, 12];
      for (const [a, b, d, , nx, ny, nz] of faces) {
        const k = Math.abs(nx * L[0] + ny * L[1] + nz * L[2]), m = 0.35 + 0.65 * k;
        ctx.fillStyle = `rgb(${base.map((v) => Math.round(v * m + (1 - m) * 60)).join(",")})`;
        ctx.beginPath(); ctx.moveTo(ox + s * a[0], oy + s * a[1]); ctx.lineTo(ox + s * b[0], oy + s * b[1]); ctx.lineTo(ox + s * d[0], oy + s * d[1]); ctx.closePath();
        ctx.fill(); if (n < 2000) { ctx.strokeStyle = ink; ctx.globalAlpha = 0.25; ctx.stroke(); ctx.globalAlpha = 1; }
      }
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
