/* Shared helpers for the in-page calculators: inputs, number formatting and a tiny SVG plotter.
   No dependencies. Each calculator registers itself with Calc.mount(name, fn). */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "text") e.textContent = v;
      else if (k === "html") e.innerHTML = v;
      else e.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kids) if (k) e.append(k);
    return e;
  }

  function svg(tag, attrs) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v !== undefined) e.setAttribute(k, v);
    return e;
  }

  /* 3 significant figures, no exponent for everyday magnitudes. */
  function fmt(x, sig = 3) {
    if (!Number.isFinite(x)) return "—";
    if (x === 0) return "0";
    const a = Math.abs(x);
    if (a >= 1e5 || a < 1e-3) return x.toExponential(sig - 1).replace("e+", "e");
    const d = Math.max(0, sig - 1 - Math.floor(Math.log10(a)));
    return x.toFixed(d);
  }

  let uid = 0;
  /* A labelled number field. Returns {wrap, input, get()}. */
  function numberField(label, value, unit, opts = {}) {
    const id = "c" + (++uid);
    const input = el("input", { id, type: "number", inputmode: "decimal", value, step: opts.step || "any",
                                min: opts.min, max: opts.max, "aria-describedby": unit ? id + "u" : null });
    const wrap = el("label", { class: "calc-field", for: id },
      el("span", { class: "calc-label", text: label }),
      el("span", { class: "calc-input" }, input, unit ? el("span", { class: "calc-unit", id: id + "u", text: unit }) : null));
    return { wrap, input, get: () => parseFloat(input.value) };
  }

  function selectField(label, options, value) {
    const id = "c" + (++uid);
    const sel = el("select", { id });
    for (const [v, text] of options) sel.append(el("option", { value: v, text, selected: v === value }));
    const wrap = el("label", { class: "calc-field", for: id }, el("span", { class: "calc-label", text: label }), sel);
    return { wrap, input: sel, get: () => sel.value };
  }

  /* Result rows: [label, value, unit, emphasis] */
  function results(rows) {
    const dl = el("dl", { class: "calc-results" });
    for (const [label, value, unit, strong] of rows) {
      dl.append(el("div", { class: strong ? "strong" : null },
        el("dt", { text: label }), el("dd", {}, document.createTextNode(value), unit ? el("small", { text: " " + unit }) : null)));
    }
    return dl;
  }

  /* Minimal line plot. series: [{pts:[[x,y]], cls, dash}], marks: [{x,y,cls,label}]. */
  function plot({ width = 640, height = 360, x0, x1, y0, y1, xlabel, ylabel, series = [], marks = [], xticks, yticks, title }) {
    const m = { l: 58, r: 16, t: 14, b: 46 };
    const W = width - m.l - m.r, H = height - m.t - m.b;
    const X = (x) => m.l + (x - x0) / (x1 - x0) * W;
    const Y = (y) => m.t + H - (y - y0) / (y1 - y0) * H;
    const s = svg("svg", { viewBox: `0 0 ${width} ${height}`, class: "calc-plot", role: "img", "aria-label": title || "" });
    const ticks = (a, b, n) => { const step = niceStep((b - a) / n); const out = []; for (let v = Math.ceil(a / step) * step; v <= b + 1e-9; v += step) out.push(+v.toFixed(10)); return out; };
    for (const v of xticks || ticks(x0, x1, 6)) {
      s.append(svg("line", { x1: X(v), x2: X(v), y1: m.t, y2: m.t + H, class: "grid" }));
      const t = svg("text", { x: X(v), y: m.t + H + 18, "text-anchor": "middle", class: "tick" }); t.textContent = fmtTick(v); s.append(t);
    }
    for (const v of yticks || ticks(y0, y1, 5)) {
      s.append(svg("line", { x1: m.l, x2: m.l + W, y1: Y(v), y2: Y(v), class: "grid" }));
      const t = svg("text", { x: m.l - 8, y: Y(v) + 4, "text-anchor": "end", class: "tick" }); t.textContent = fmtTick(v); s.append(t);
    }
    s.append(svg("rect", { x: m.l, y: m.t, width: W, height: H, class: "frame" }));
    const clip = "clip" + (++uid);
    const cp = svg("clipPath", { id: clip }); cp.append(svg("rect", { x: m.l, y: m.t, width: W, height: H })); s.append(cp);
    const g = svg("g", { "clip-path": `url(#${clip})` }); s.append(g);
    for (const ser of series) {
      const d = ser.pts.filter(p => Number.isFinite(p[1])).map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + "," + Y(Math.min(Math.max(p[1], y0 - (y1 - y0)), y1 + (y1 - y0))).toFixed(1)).join("");
      g.append(svg("path", { d, class: "line " + (ser.cls || ""), "stroke-dasharray": ser.dash }));
    }
    for (const mk of marks) {
      if (!Number.isFinite(mk.x) || !Number.isFinite(mk.y)) continue;
      g.append(svg("circle", { cx: X(mk.x), cy: Y(mk.y), r: mk.r || 5, class: "mark " + (mk.cls || "") }));
      if (mk.label) {
        const right = X(mk.x) < m.l + W * 0.7;
        const t = svg("text", { x: X(mk.x) + (right ? 9 : -9), y: Y(mk.y) + (mk.below ? 19 : -8), "text-anchor": right ? "start" : "end", class: "mlabel " + (mk.cls || "") });
        t.textContent = mk.label; s.append(t);
      }
    }
    const xl = svg("text", { x: m.l + W / 2, y: height - 8, "text-anchor": "middle", class: "axis" }); xl.textContent = xlabel; s.append(xl);
    const yl = svg("text", { x: 14, y: m.t + H / 2, "text-anchor": "middle", class: "axis", transform: `rotate(-90 14 ${m.t + H / 2})` }); yl.textContent = ylabel; s.append(yl);
    return s;
  }

  function niceStep(raw) {
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / p;
    return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
  }
  function fmtTick(v) { return Math.abs(v) >= 1000 ? v.toLocaleString("en-GB") : String(+v.toPrecision(6)); }

  function legend(items) {
    const ul = el("ul", { class: "calc-legend" });
    for (const [cls, text, dash] of items) ul.append(el("li", {}, el("span", { class: "swatch " + cls + (dash ? " dashed" : "") }), document.createTextNode(text)));
    return ul;
  }

  const registry = {};
  /* Deferred scripts run while readyState is already "interactive", and on a first visit the calculator
     itself can arrive well after this file. So every mount asks for a start of its own. */
  function mount(name, fn) { registry[name] = fn; setTimeout(start); }
  function start() {
    document.querySelectorAll("[data-calc]").forEach((box) => {
      const fn = registry[box.dataset.calc];
      if (fn && !box.dataset.ready) { box.dataset.ready = "1"; box.textContent = ""; fn(box); }
    });
  }
  window.Calc = { el, svg, fmt, numberField, selectField, results, plot, legend, mount, start };
})();
