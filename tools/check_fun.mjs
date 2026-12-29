/* node tools/check_fun.mjs : the maths of the "for fun" page against closed forms and known values. */
import fs from "fs"; import vm from "vm"; import assert from "assert/strict"; import { fileURLToPath } from "url";
const at = (p) => fileURLToPath(new URL("../" + p, import.meta.url)), g = {};
vm.runInNewContext(fs.readFileSync(at("assets/js/fun.js"), "utf8"), g); const F = g.Fun;
const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${a} is not ${b}`);
// car: v' = -(k v^2 + r) has the closed form x = ln(1 + k v0^2 / r) / (2k), t = atan(v0 sqrt(k/r)) / sqrt(k r)
for (const [cda, crr, kmh] of [[0.75, 0.01, 100], [0.6, 0.007, 130], [0.9, 0.014, 50]]) {
  const m = 1355, k = 0.5 * 1.2 * cda / (1.04 * m), r = crr * 9.81 / 1.04, v = kmh / 3.6, s = F.coast({ m, cda, crr }, kmh);
  close(s.x, Math.log(1 + k * v * v / r) / (2 * k), 1e-3); close(s.t, Math.atan(v * Math.sqrt(k / r)) / Math.sqrt(k * r), 1e-3);
  const c = { m, cda, crr }, q = F.identify(m, 100, F.timeBetween(c, 100, 90), 40, F.timeBetween(c, 40, 30)); close(q.cda, cda, 0.01); close(q.crr, crr, 0.01);
}
// pipe: A4 and a semitone in cents; a pipe closed at one end sounds an octave below an open one
assert.equal(JSON.stringify(F.note(440)), '{"name":"A4","cents":0}'); assert.equal(F.note(123.47).name, "B2"); close(F.sound(20), 343.2, 1e-3); close(F.pitch(0.5, 20, false) / F.pitch(0.5, 20, true), 2, 1e-12);
// threads: a 0.1 mm thread by hand, and the sentences on the page hold in both tables
const [silk] = F.THREADS.orb; close(F.thread(silk, false).N, 14.137, 1e-3); close(F.thread(silk, false).J, 1.0210, 1e-3); close(F.thread(silk, false).kmh, Math.sqrt(2 * 1.0210 / 0.058) * 3.6, 1e-3);
for (const t of Object.values(F.THREADS)) {
  const [thick, heavy] = [false, true].map((h) => t.map((x) => F.thread(x, h))), top = (l, k) => l.reduce((a, b) => (b[k] > a[k] ? b : a)).name;
  heavy.forEach((x, i) => close(x.area * t[i][1], heavy[0].area * 1.3, 1e-12));
  assert.ok(thick[1].N > thick[0].N && heavy[0].N > 3 * heavy[1].N); for (const l of [thick, heavy]) { assert.equal(top(l, "N"), "Kevlar"); assert.equal(top(l, "J"), "Spider's thread"); }
}
// coin: 9 or 10 out of 10 is 11 in 1024
close(F.luck(9, 10), 11 / 1024, 1e-12); close(F.luck(0, 10), 1, 1e-12);
// gold: a shuffled window starts and ends where the real one does
const d = JSON.parse(fs.readFileSync(at("assets/fun/gold.json"))), p = d.price.slice(100, 161), m = F.moves(p); const a = F.build(m), b = F.build(F.shuffle(m, Math.random)); close(a[60], b[60], 1e-9); close(a[60], Math.log(p[60] / p[0]), 1e-9);
// the fact in the text: correlation of one month's move with the next
const all = F.moves(d.price), mu = all.reduce((x, y) => x + y) / all.length, v = all.reduce((x, y) => x + (y - mu) ** 2, 0); let c = 0; for (let i = 1; i < all.length; i++) c += (all[i] - mu) * (all[i - 1] - mu);
const s = F.coast({ m: 1355, cda: 0.75, crr: 0.01 }, 100); console.log("ok; lag-1 correlation", (c / v).toFixed(2), "over", all.length, "months; car from 100 km/h:", Math.round(s.x), "m,", s.t.toFixed(0), "s;", "100-90:", F.timeBetween({ m: 1355, cda: 0.75, crr: 0.01 }, 100, 90).toFixed(1), "40-30:", F.timeBetween({ m: 1355, cda: 0.75, crr: 0.01 }, 40, 30).toFixed(1));
// drag area that would use up 114 kW (90 % at the wheels) at 205 km/h: an upper limit
const V = 205 / 3.6; console.log("CdA at top speed", ((114000 * 0.9 / V - 0.01 * 1355 * 9.81) / (0.6 * V * V)).toFixed(2), "| L for B2 at 27 C:", (F.sound(27) / 4 / 123.47).toFixed(3), "| 10->27 C cents", Math.round(1200 * Math.log2(F.sound(27) / F.sound(10))));
