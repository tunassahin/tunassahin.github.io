/* STL estimator: a port of stlcost.py in github.com/tunassahin/stl-print-cost.
   The file is read in the browser and never uploaded. tools/check_calculators.py compares the two. */
(function (root) {
  "use strict";
  const MATERIALS = { PLA: 1.24, PETG: 1.27, ABS: 1.04, ASA: 1.07, TPU: 1.21, NYLON: 1.14 };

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
    const text = new TextDecoder("utf-8").decode(bytes), verts = [];
    for (const line of text.split(/\r?\n/)) {
      const s = line.trim();
      if (s.toLowerCase().startsWith("vertex")) { const p = s.split(/\s+/); verts.push(+p[1], +p[2], +p[3]); }
    }
    if (!verts.length || verts.length % 9) throw new Error("This doesn't look like an STL file.");
    return Float64Array.from(verts);
  }

  function volume(T) {
    let s = 0;
    for (let i = 0; i < T.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = T.subarray(i, i + 9);
      s += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    }
    return Math.abs(s) / 6;
  }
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
  function estimate(T, { material = "PLA", infill = 0.2, wall = 1.2, pricePerKg = 20, rate = 3, machinePerHour = 0.5, margin = 0.3, copies = 1 } = {}) {
    if (!(infill >= 0 && infill <= 1)) throw new Error("Infill is between 0 and 100 %.");
    const density = MATERIALS[material.toUpperCase()], v = volume(T), a = surfaceArea(T);
    const shell = Math.min(a * wall, v), fil = (shell + infill * (v - shell)) * copies;
    const mass = fil / 1000 * density, hours = fil / rate / 3600, mat = mass / 1000 * pricePerKg, mach = hours * machinePerHour;
    return { volume: v, area: a, filamentCm3: fil / 1000, mass, hours, materialCost: mat, machineCost: mach, price: (mat + mach) * (1 + margin) };
  }

  const api = { readStl, volume, surfaceArea, boundingBox, boxMesh, estimate, MATERIALS };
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

    let tris = null, name = "";
    const load = (buf, n) => {
      try { tris = readStl(buf); name = n; } catch (err) { tris = null; out.textContent = ""; out.append(el("p", { class: "calc-error", text: err.message })); view.hidden = true; return; }
      update(); draw();
    };
    file.addEventListener("change", () => { const f = file.files[0]; if (f) f.arrayBuffer().then((b) => load(b, f.name)); });
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) f.arrayBuffer().then((b) => load(b, f.name)); });
    sample.addEventListener("click", () => { tris = boxMesh(20, 20, 20); name = "20 mm cube"; update(); draw(); });
    box.addEventListener("input", (e) => { if (e.target !== file) update(); });
    box.addEventListener("change", (e) => { if (e.target !== file) update(); });
    tris = boxMesh(20, 20, 20); name = "20 mm cube"; update(); draw();

    function update() {
      out.textContent = "";
      if (!tris) return;
      let q;
      try {
        q = estimate(tris, { material: mat.get(), infill: infill.get() / 100, wall: wall.get(), pricePerKg: price.get(), rate: rate.get(), copies: Math.max(1, Math.round(copies.get())) });
        if (![q.mass, q.hours, q.materialCost].every(Number.isFinite)) throw new Error("Check the print settings.");
      } catch (err) { out.append(el("p", { class: "calc-error", text: err.message })); return; }
      const bb = boundingBox(tris).size, n = Math.max(1, Math.round(copies.get()));
      out.append(results([
        ["Part", name, `${bb.map((v) => fmt(v)).join(" × ")} mm`, false],
        ["Triangles", (tris.length / 9).toLocaleString("en-GB"), "", false],
        ["Volume", fmt(q.volume / 1000), "cm³", false],
        ["Surface area", fmt(q.area / 100), "cm²", false],
        [`Filament${n > 1 ? `, ${n} copies` : ""}`, fmt(q.mass), `g ${mat.get() === "NYLON" ? "nylon" : mat.get()}`, true],
        ["Print time (rough)", q.hours < 1 ? `${fmt(q.hours * 60, 2)} min` : `${fmt(q.hours, 2)} h`, "", true],
        ["Filament cost", fmt(q.materialCost), "€", false],
      ]));
      out.append(el("p", { class: "calc-note", text: "Shell = surface area × wall, capped at the part volume; filament = shell + infill × the rest. The time comes from one volumetric rate: slice a typical part once and set the rate to its filament volume divided by its print time." }));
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
