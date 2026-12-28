/* G-code checker: a line-by-line port of gcodecheck/parse.py, plan.py and check.py in
   github.com/tunassahin/gcode-check. The file is read in the browser and never uploaded.
   tools/check_more_calculators.py runs random programs through both and compares. */
(function (root) {
  "use strict";
  const COMMENT = /\([^)]*(?:\)|$)|;.*/g;                      // whichever starts first; a ( ) may contain a ;
  const MESSAGE = /(^|[^A-Za-z])M11[78](?!\d).*/i;             // M117/M118: the rest is text for the display
  const NAMED = /^\s*([A-Za-z_]{3,}[A-Za-z_0-9]*)/;            // START_PRINT BED=60: a firmware macro, not words
  const IGNORED_G = new Set([17, 21, 20, 90, 91, 92, 28, 0, 1, 2, 3, 4, 18, 19, 94, 40, 49, 80, 54, 55, 56, 57, 58, 59, 64, 61, 98, 99, 90.1, 91.1]);
  const CYCLES = new Set([73, 76, 81, 82, 83, 84, 85, 86, 87, 88, 89]);
  const FEED_LIKE = new Set([5, 5.1, 33, 34]);                 // curves and spindle-synchronised cuts: taken as a straight cut
  const SKIPPED = new Set([5.2, 5.3, 10, 12, 13, 29, 30, 31, 28.1, 30.1, 33.1, 38.2, 38.3, 38.4, 38.5,
    43.1, 43.2, 51, 52, 65, 66, 68]);   // their X/Y/Z are not a move
  const MILL_M = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 30, 48, 49, 60, 98, 99]);   // may share a line with a move; other M codes own their words
  const KNOWN_M = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 30, 82, 83, 84, 104, 105, 106, 107, 109, 140, 190, 117, 220, 221, 201, 203, 204, 205, 400, 18, 17]);
  const FLOW = /^\s*(?:N[0-9]+\s*)?O\s*(?:[0-9]+|<[^>]*>)\s*(?:sub|endsub|call|return|do|while|endwhile|if|elseif|else|endif|repeat|endrepeat|break|continue)(?![a-z])/i;
  const POWER = /[XYZIJKR][-+.0-9]+(?:e[-+]?[0-9]+|E[-+]0[0-9])(?![.0-9])/;       // X1e-05; but X5E-10 is a retract
  const STOP_M = new Set([0, 6, 60, 109, 190, 400, 600]);      // the axes stand still: operator, tool change, heating
  const TEXT_M = new Set([0, 1, 30, 98]);                      // printers allow a message or a file name after these
  const FULL_TURN_EPS = 5e-7, MAX_TURNS = 1000;
  const TAU = 2 * Math.PI;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const pyRound = (x) => { const r = Math.round(x); return (Math.abs(x % 1) === 0.5 && r % 2 !== 0) ? r - 1 : r; };  // banker's rounding, as Python

  function sweep(m) {                                          // never zero: an arc that ends where it starts is a full turn
    const [cx, cy] = m.center;
    const ax = m.start[0] - cx, ay = m.start[1] - cy, bx = m.end[0] - cx, by = m.end[1] - cy;
    const d = Math.atan2(ax * by - ay * bx, ax * bx + ay * by), extra = TAU * (m.turns - 1);
    if (m.cw) return (d >= -FULL_TURN_EPS ? d - TAU : d) - extra;
    return (d <= FULL_TURN_EPS ? d + TAU : d) + extra;
  }
  function moveLength(m) {
    if (m.kind === "arc") {
      const r = Math.hypot(m.start[0] - m.center[0], m.start[1] - m.center[1]);
      return Math.hypot(Math.abs(sweep(m)) * r, m.end[2] - m.start[2]);
    }
    if (m.kind === "dwell" || m.kind === "stop") return 0;
    return dist(m.start, m.end);
  }
  function mk(kind, line, start, end, feed = 0, e = 0, center = null, cw = false, dwell = 0, turns = 1) {
    const m = { kind, line, start: start.slice(), end: end.slice(), feed, e, center, cw, dwell, turns };
    m.length = moveLength(m);
    return m;
  }

  function parse(text, printer = false) {
    const prog = { moves: [], issues: [], units: new Set(), lines: 0, tools: new Set() };
    let pos = [0, 0, 0], offset = [0, 0, 0], ePos = 0, eOff = 0, scale = 1, absolute = true, eAbs = true;
    let centersAbs = false, cycleR = null;
    let toR = false, cycleTop = 0, stop = false, ended = false, afterEnd = false, slashed = false, read = 0;
    let motion = null, feed = 0, plane = 17, warnedFeed = false;
    const unsupported = new Map(), note = (k, line) => { if (!unsupported.has(k)) unsupported.set(k, line); };
    const r3 = (g) => +g.toFixed(3);
    const lines = text.replace(/^[\ufeff\x1a]+|[\ufeff\x1a]+$/g, "").split(/\r\n|\r|\n/);
    if (lines.length && lines[lines.length - 1] === "") lines.pop();
    lines.forEach((raw, i) => {
      const lineno = i + 1;
      prog.lines = lineno;
      const bad = (why) => prog.issues.push({ kind: "unreadable", line: lineno, message: `${why}; line skipped.` });
      let s = raw.replace(COMMENT, " ").replace(MESSAGE, "$1");
      if (ended) {
        if (!afterEnd && /[GXYZ]\s*[-+.0-9]/i.test(s)) {
          afterEnd = true;
          prog.issues.push({ kind: "after-end", line: lineno, message: "The program has already ended (M2 or M30): nothing from this line on is run." });
        }
        return;
      }
      if (stop) { prog.moves.push(mk("stop", lineno - 1, pos, pos)); stop = false; }
      if (s.trimStart().startsWith("$")) { read++; return; }   // a Grbl setting or command, not G-code
      if (!MESSAGE.test(raw) && (raw.match(COMMENT) || []).some((c) => c[0] === "(" && c[c.length - 1] !== ")")) { bad("A ( is never closed"); read++; return; }
      s = s.trim().replace(/^%+/, "");
      if (s.startsWith("/")) {
        s = s.replace(/^\/[1-9]?/, "");
        if (!slashed) {
          slashed = true;
          prog.issues.push({ kind: "block-delete", line: lineno, message: "Lines that start with / run or not, depending on a switch on the machine. They are read as if they run (first on this line)." });
        }
      }
      if (s.trim()) read++;
      if (FLOW.test(s)) { note("flow", lineno); return; }
      const name = s.match(NAMED);
      if (name) {
        const k = name[1].toUpperCase();
        if (!k.startsWith("EXCLUDE_OBJECT")) note(k, lineno);  // labels only, nothing moves
        return;
      }
      if (s.includes("#") || s.includes("[")) { note("macro", lineno); return; }
      s = s.split("*")[0];
      if (/M\s*[0-9]/i.test(s)) s = s.replace(/"[^"]*"/g, " ");           // M98 P"x10.g"
      const power = s.match(POWER);
      if (power) { bad(`"${power[0].slice(0, 20)}" is a number with an exponent, which G-code does not have`); return; }
      if (!printer) s = s.replace(/\s+/g, "");                 // Grbl and LinuxCNC drop spaces, even inside a number
      const words = [], WORD = /([A-Za-z])\s*([-+]?(?:[0-9]+\.?[0-9]*|\.[0-9]+))/g;
      for (const mm of s.matchAll(WORD)) words.push([mm[1].toUpperCase(), parseFloat(mm[2])]);
      const rest = s.replace(/\$-?[0-9]+/g, " ").replace(WORD, " ").replace(/\s+/g, "");      // M3 $1: the second spindle
      if (!words.length && !rest) return;
      const broken = words.find(([L, v]) => L !== "N" && !(Math.abs(v) <= 1e7));        // 10 km: damage, not a number
      if (broken) { prog.issues.push({ kind: "number", line: lineno, message: `The number after ${broken[0]} is too large to be real; line skipped.` }); return; }
      let w = {};
      const gs = [], ms = [];
      for (const [L, v] of words) { if (L === "G") gs.push(v); else if (L === "M") ms.push(Math.trunc(v)); else if (L !== "N") w[L] = v; }
      const gWords = new Set(gs.map(r3)), hasG = (set) => [...gWords].some((g) => set.has(g));
      const gis = new Set(gs.filter((g) => Math.abs(g - Math.round(g)) < 1e-9).map(pyRound));
      if (ms.length && !gs.length && (!ms.every((m) => MILL_M.has(m)) || (rest && ms.some((m) => TEXT_M.has(m))))) w = {};      // M201 X500 Y500: settings, not coordinates
      else if (rest && !(/^[A-Za-z]+$/.test(rest) && gs.length && ![0, 1, 2, 3].some((g) => gis.has(g)))) { bad(`"${rest.slice(0, 20)}" can't be read`); return; }      // "G28 X Y" is fine
      else {
        const letters = words.map((x) => x[0]).filter((L) => !"GMNT".includes(L)), twice = letters.find((L) => letters.indexOf(L) !== letters.lastIndexOf(L));
        if (twice) { bad(`${twice} is given twice`); return; }
      }
      if ("T" in w) prog.tools.add(Math.trunc(w.T));
      for (const g of gs) {
        const gi = Math.abs(g - Math.round(g)) < 1e-9 ? pyRound(g) : null;
        if (gi === 20 && !prog.units.size && prog.moves.some((m) => m.length > 0)) prog.units.add("mm");
        if (gi === 20 || gi === 21) { scale = gi === 20 ? 25.4 : 1; prog.units.add(gi === 20 ? "inch" : "mm"); }
        else if (gi === 90) absolute = true;
        else if (gi === 91) absolute = false;
        else if (gi === 17 || gi === 18 || gi === 19) plane = gi;
        else if (gi === 98 || gi === 99) toR = gi === 99;
        else if (gi === 80) motion = null;
        else if (r3(g) === 90.1 || r3(g) === 91.1) centersAbs = r3(g) === 90.1;
        else if (!IGNORED_G.has(r3(g))) note("G" + fmtG(g), lineno);
      }
      for (const m of ms) {
        if (STOP_M.has(m)) stop = true;
        if ((m === 2 || m === 30) && !printer && !unsupported.has("flow")) ended = true;      // it may sit in a branch
        if (m === 82) eAbs = true; else if (m === 83) eAbs = false;
        else if (!KNOWN_M.has(m)) note("M" + m, lineno);
      }
      if ("F" in w) feed = w.F * scale;
      const owner = [92, 28].find((g) => gis.has(g)), cutG = [1, 2, 3].find((g) => gis.has(g));
      if (owner && cutG) prog.issues.push({ kind: "unreadable", line: lineno, message: `G${owner} and G${cutG} on one line both need the axis words; read as G${owner}.` });
      const target = (ax, k) => { const v = w[ax] * scale; return absolute ? v + offset[k] : pos[k] + v; };
      if (gis.has(92)) {
        "XYZ".split("").forEach((ax, k) => { if (ax in w) offset[k] = pos[k] - w[ax] * scale; });
        if ("E" in w) eOff = ePos - w.E;
        if (!["X", "Y", "Z", "E"].some((a) => a in w)) { offset = pos.slice(); eOff = ePos; }
        return;
      }
      if (gis.has(4)) {
        // P500 is ms; "P0.5" can only be seconds
        const t = "P" in w ? (/P\s*[-+]?[0-9]*\./i.test(s) ? w.P : w.P / 1000) : "S" in w ? w.S : "X" in w ? w.X : 0;      // G4 X2: a Fanuc dwell of 2 s
        prog.moves.push(mk("dwell", lineno, pos, pos, 0, 0, null, false, Math.max(t, 0)));
        if (!("P" in w || "S" in w || [0, 1, 2, 3].some((g) => gis.has(g)))) return;
        delete w.P;                                            // the rest of the line still moves the tool, after the dwell
      }
      if (gis.has(28)) {
        const bare = new Set([...s.toUpperCase().matchAll(/([XYZ])(?!\s*[-+.0-9])/g)].map((x) => x[1]));
        let axes = [0, 1, 2].filter((k) => "XYZ"[k] in w || bare.has("XYZ"[k]));
        if (!axes.length) axes = [0, 1, 2];
        if (!printer) {                                        // G28 X5: through X5 first, then home
          const via = pos.slice();
          "XYZ".split("").forEach((ax, k) => { if (ax in w) via[k] = target(ax, k); });
          if (via.some((v, k) => v !== pos[k])) { prog.moves.push(mk("rapid", lineno, pos, via)); pos = via; }
        }
        const end = pos.slice();
        for (const k of axes) end[k] = 0;
        prog.moves.push(mk("rapid", lineno, pos, end));
        pos = end;
        if (printer) for (const k of axes) offset[k] = 0;
        return;
      }
      const named = [0, 1, 2, 3].filter((g) => gis.has(g));
      for (const g of named) motion = g;
      for (const g of [...gis].filter((x) => CYCLES.has(x)).sort((a, b) => a - b)) { motion = g; cycleR = null; cycleTop = pos[2]; }
      if (!named.length && hasG(SKIPPED)) return;
      if (!["X", "Y", "Z", "E", "I", "J", "R"].some((a) => a in w)) return;
      if (motion === null && !hasG(FEED_LIKE)) {
        if (["X", "Y", "Z"].some((a) => a in w)) prog.issues.push({ kind: "no-motion-mode", line: lineno, message: "Coordinates without G0/G1/G2/G3 before them; ignored." });
        return;
      }
      if (CYCLES.has(motion)) {                                // over the holes at the current height (or R if that is higher)
        if ("R" in w) cycleR = w.R * scale + (absolute ? offset[2] : pos[2]);
        if (!("X" in w || "Y" in w)) return;
        const repeat = "L" in w ? w.L : "K" in w ? w.K : 1;
        if (!Number.isInteger(repeat) || !(repeat >= 0 && repeat <= MAX_TURNS)) { bad(`A canned cycle can't be repeated ${+repeat.toPrecision(6)} times`); return; }
        if (cycleR !== null && pos[2] < cycleR) {
          const up = [pos[0], pos[1], cycleR];
          prog.moves.push(mk("rapid", lineno, pos, up));
          pos = up;
        }
        for (let n = absolute ? Math.min(repeat, 1) : repeat; n > 0; n--) {       // G90: again at the same place
          const hole = pos.slice();
          ["X", "Y"].forEach((ax, k) => { if (ax in w) hole[k] = target(ax, k); });
          const back = cycleR === null ? pos[2] : toR ? cycleR : Math.max(cycleTop, cycleR);
          for (const q of [hole, [hole[0], hole[1], back]])
            if (q.some((v, k) => v !== pos[k])) { prog.moves.push(mk("rapid", lineno, pos, q)); pos = q; }
        }
        return;
      }
      const end = pos.slice();
      "XYZ".split("").forEach((ax, k) => { if (ax in w) end[k] = target(ax, k); });
      let de = 0;
      if ("E" in w) {
        if (eAbs) { const nw = w.E + eOff; de = nw - ePos; ePos = nw; } else { de = w.E; ePos += de; }
      }
      let mv;
      if (!named.length && hasG(FEED_LIKE)) mv = mk("feed", lineno, pos, end, feed, de);
      else if (motion === 0) mv = mk("rapid", lineno, pos, end, 0, de);
      else if (motion === 1) mv = mk("feed", lineno, pos, end, feed, de);
      else if (plane !== 17) {
        prog.issues.push({ kind: "plane", line: lineno, message: `Arc in the G${plane} plane: only XY (G17) arcs are checked; treated as a straight line.` });
        mv = mk("feed", lineno, pos, end, feed, de);
      } else {
        if (centersAbs && !("R" in w) && !("I" in w && "J" in w)) prog.issues.push({ kind: "arc-radius", line: lineno, message: "With G90.1 an arc needs both I and J." });
        if (centersAbs) ["I", "J"].forEach((c, k) => { if (c in w) w[c] = (w[c] * scale + offset[k] - pos[k]) / scale; });
        mv = arc(prog, lineno, pos, end, w, scale, motion === 2, feed, de);
      }
      if (mv.kind !== "rapid" && feed <= 0 && !warnedFeed) {
        prog.issues.push({ kind: "no-feed", line: lineno, message: "Cutting move before any F word: the controller will stop or use its default." });
        warnedFeed = true;
      }
      if (mv.length > 0 || mv.e !== 0) prog.moves.push(mv);
      pos = end;
    });
    for (const [code, line] of unsupported) prog.issues.push({ kind: "unsupported", line, message: why(code) });
    if (!read) prog.issues.push({ kind: "empty", line: 0, message: "There is no G-code in this file." });
    if (prog.units.size > 1) prog.issues.push({ kind: "mixed-units", line: 0, message: "The file mixes inches and millimetres (moves before the first G20 count as millimetres)." });
    prog.issues.sort((a, b) => a.line - b.line);
    return prog;
  }
  function why(code) {
    if (code === "macro") return "Macro variables and [ ] expressions are not evaluated; lines with them are skipped (first on this line).";
    if (code === "flow") return "O-words (subroutines, loops and branches) are not followed: the lines are read once, from top to bottom (first on this line).";
    if (NAMED.test(code)) return `${code} is a firmware macro: whatever it does is not in the file (first on this line).`;
    const g = code[0] === "G" ? parseFloat(code.slice(1)) : -1;
    if (CYCLES.has(g)) return `${code} is a canned cycle: the hole positions are visited, the drilling strokes are not simulated (first on this line).`;
    if (SKIPPED.has(g)) return `${code} is not interpreted; lines with it are skipped (first on this line).`;
    return `${code} is not interpreted (first on this line).`;
  }
  function fmtG(g) { return Number.isInteger(g) ? String(g) : String(+g.toPrecision(6)); }

  function arc(prog, lineno, pos, end, w, scale, cw, feed, de) {
    const [sx, sy] = pos, [ex, ey] = end;
    let cx, cy, turns = "P" in w ? w.P : 1;
    if (!Number.isInteger(turns) || !(turns >= 1 && turns <= MAX_TURNS)) {
      prog.issues.push({ kind: "arc-turns", line: lineno, message: `P${+turns.toPrecision(6)} on an arc: the number of turns must be a whole number from 1 to ${MAX_TURNS}. Read as 1.` });
      turns = 1;
    }
    if ("R" in w) {
      if ("I" in w || "J" in w) prog.issues.push({ kind: "arc-radius", line: lineno, message: "The arc has both a radius and a centre; read with R." });
      const r = w.R * scale, dx = ex - sx, dy = ey - sy, d = Math.hypot(dx, dy);
      if (d === 0) { prog.issues.push({ kind: "arc-radius", line: lineno, message: "R arc with the same start and end point is undefined." }); return mk("feed", lineno, pos, end, feed, de); }
      if (d > 2 * Math.abs(r) + 1e-6) { prog.issues.push({ kind: "arc-radius", line: lineno, message: `R = ${fmt4(Math.abs(r))} mm is too small for a ${fmt4(d)} mm chord.` }); return mk("feed", lineno, pos, end, feed, de); }
      const h = Math.sqrt(Math.max(r * r - d * d / 4, 0));
      const side = (cw ? -1 : 1) * (r > 0 ? 1 : -1);
      const mx = (sx + ex) / 2, my = (sy + ey) / 2;
      cx = mx - side * h * dy / d; cy = my + side * h * dx / d;
    } else {
      cx = sx + ("I" in w ? w.I : 0) * scale; cy = sy + ("J" in w ? w.J : 0) * scale;
      const r0 = Math.hypot(sx - cx, sy - cy), r1 = Math.hypot(ex - cx, ey - cy);
      if (r0 === 0) { prog.issues.push({ kind: "arc-radius", line: lineno, message: "Arc centre is on the start point." }); return mk("feed", lineno, pos, end, feed, de); }
      if (Math.abs(r0 - r1) > Math.max(0.005, Math.min(0.5, 0.001 * r0)))
        prog.issues.push({ kind: "arc-radius", line: lineno, message: `Start and end are ${r0.toFixed(4)} and ${r1.toFixed(4)} mm from the centre; the controller may reject the arc.` });
    }
    return mk("arc", lineno, pos, end, feed, de, [cx, cy], cw, 0, turns);
  }
  const fmt4 = (x) => String(+x.toPrecision(4));

  /* ---- planner ---- */
  const MACHINE = { accel: 500, junctionDeviation: 0.01, rapid: 3000, maxFeed: 6000, arcTolerance: 0.002, defaultFeed: 0 };

  function chords(m, tol) {
    const [cx, cy] = m.center, r = Math.hypot(m.start[0] - cx, m.start[1] - cy), th = sweep(m);
    const n = tol >= r ? Math.max(1, Math.ceil(Math.abs(th) / (Math.PI / 2))) : Math.min(3000 * m.turns, 100000, Math.max(1, Math.ceil(Math.abs(th) / (2 * Math.acos(1 - tol / r)))));
    const a0 = Math.atan2(m.start[1] - cy, m.start[0] - cx), z0 = m.start[2], z1 = m.end[2];
    const pts = [];
    for (let k = 1; k <= n; k++) {
      if (k === n) pts.push(m.end);
      else { const a = a0 + th * k / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z0 + (z1 - z0) * k / n]); }
    }
    return pts;
  }

  function junctionSpeed(u0, u1, a, delta) {
    const cosT = -(u0[0] * u1[0] + u0[1] * u1[1] + u0[2] * u1[2]);
    if (cosT > 0.999999) return 0;
    if (cosT < -0.999999) return Infinity;
    const sh = Math.sqrt(0.5 * (1 - cosT));
    return Math.sqrt(a * delta * sh / (1 - sh));
  }
  function segmentTime(L, v0, v1, vmax, a) {
    const dA = (vmax * vmax - v0 * v0) / (2 * a), dD = (vmax * vmax - v1 * v1) / (2 * a);
    if (dA + dD <= L) return (vmax - v0) / a + (vmax - v1) / a + (L - dA - dD) / vmax;
    const vp = Math.sqrt(Math.max((2 * a * L + v0 * v0 + v1 * v1) / 2, Math.max(v0, v1) ** 2));
    return (vp - v0) / a + (vp - v1) / a;
  }
  function segmentPeak(L, v0, v1, vmax, a) {
    return Math.min(vmax, Math.sqrt(Math.max((2 * a * L + v0 * v0 + v1 * v1) / 2, Math.max(v0, v1) ** 2)));
  }

  function plan(prog, mc = MACHINE) {
    const a = mc.accel, out = { segments: [], time: 0, naive: 0, dwell: 0, extrudeOnly: 0, feedLength: 0, rapidLength: 0 };
    const segs = out.segments;
    prog.moves.forEach((m, idx) => {
      if (m.kind === "dwell" || m.kind === "stop") { out.dwell += m.dwell; out.naive += m.dwell; if (segs.length) segs[segs.length - 1].stopAfter = true; return; }
      let v;
      if (m.kind === "rapid") { v = Math.min(mc.rapid, mc.maxFeed) / 60; out.rapidLength += m.length; }
      else {
        const f = m.feed > 0 ? m.feed : mc.defaultFeed;
        if (f <= 0) return;
        v = Math.min(f, mc.maxFeed) / 60; out.feedLength += m.length;
      }
      out.naive += m.length > 0 ? m.length / v : 0;
      if (m.length === 0) { const t = Math.abs(m.e) / v; out.extrudeOnly += t; out.naive += t; if (segs.length) segs[segs.length - 1].stopAfter = true; return; }
      const pts = m.kind === "arc" ? chords(m, mc.arcTolerance) : [m.end];
      let p = m.start;
      for (const q of pts) {
        const L = dist(p, q);
        if (L > 1e-12) segs.push({ move: idx, length: L, unit: [0, 1, 2].map((k) => (q[k] - p[k]) / L), vNom: v, vEntry: 0, vExit: 0, time: 0, stopAfter: false, start: p });
        p = q;
      }
    });
    const n = segs.length;
    if (!n) { out.time = out.dwell + out.extrudeOnly; return out; }
    const vj = new Array(n + 1).fill(0);
    for (let i = 1; i < n; i++) {
      const s0 = segs[i - 1], s1 = segs[i];
      if (s0.stopAfter) continue;
      vj[i] = Math.min(junctionSpeed(s0.unit, s1.unit, a, mc.junctionDeviation), s0.vNom, s1.vNom);
    }
    for (let i = n - 1; i >= 0; i--) vj[i] = Math.min(vj[i], Math.sqrt(vj[i + 1] ** 2 + 2 * a * segs[i].length));
    for (let i = 0; i < n; i++) vj[i + 1] = Math.min(vj[i + 1], Math.sqrt(vj[i] ** 2 + 2 * a * segs[i].length));
    let total = 0;
    segs.forEach((s, i) => { s.vEntry = vj[i]; s.vExit = vj[i + 1]; s.time = segmentTime(s.length, s.vEntry, s.vExit, s.vNom, a); total += s.time; });
    out.time = total + out.dwell + out.extrudeOnly;
    return out;
  }

  /* ---- checks ---- */
  function points(m) {
    if (m.kind !== "arc") return [m.start, m.end];
    const [cx, cy] = m.center, r = Math.hypot(m.start[0] - cx, m.start[1] - cy);
    const a0 = Math.atan2(m.start[1] - cy, m.start[0] - cx), th = sweep(m);
    const pts = [m.start, m.end];
    const full = Math.sign(th) * Math.min(Math.abs(th), TAU), q = Math.PI / 2;           // later turns only repeat the first
    for (let k = Math.ceil(Math.min(a0, a0 + full) / q); k <= Math.floor(Math.max(a0, a0 + full) / q); k++) {
      const an = k * q, f = (an - a0) / th;
      if (f > 0 && f < 1) pts.push([cx + r * Math.cos(an), cy + r * Math.sin(an), m.start[2] + f * (m.end[2] - m.start[2])]);
    }
    return pts;
  }
  function bbox(pts) {
    if (!pts.length) return null;
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const p of pts) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], p[k]); b[k + 3] = Math.max(b[k + 3], p[k]); }
    return b;
  }

  function check(text, mc = MACHINE, env = {}, stockTop = 0) {
    const prog = parse(text, stockTop === null), pl = plan(prog, mc), issues = prog.issues.slice();
    const cut = [], all = [], layerZ = new Set(), counts = {};
    let extrusion = 0, arcs = 0, overFeed = false;
    for (const m of prog.moves) {
      counts[m.kind] = (counts[m.kind] || 0) + 1;
      if (m.kind === "dwell" || m.kind === "stop") continue;
      const pts = points(m);
      all.push(...pts);
      if (m.kind !== "rapid") cut.push(...pts);
      if (m.kind === "arc") arcs++;
      extrusion += m.e;
      if (m.e > 0 && m.length > 0) layerZ.add(Math.round(m.end[2] * 1000) / 1000);
      if (m.kind !== "rapid" && m.feed > mc.maxFeed && !overFeed) {
        issues.push({ kind: "feed-limit", line: m.line, message: `F${+m.feed.toPrecision(6)} is above the machine's ${mc.maxFeed} mm/min; it will be capped.` });
        overFeed = true;
      }
      if (stockTop !== null && m.kind === "rapid" && Math.min(m.start[2], m.end[2]) < stockTop - 1e-9 && Math.hypot(m.end[0] - m.start[0], m.end[1] - m.start[1]) > 1e-9)
        issues.push({ kind: "rapid-in-material", line: m.line, message: `Rapid sideways move at Z = ${Math.min(m.start[2], m.end[2]).toFixed(3)}, below the stock top (Z = ${stockTop}).` });
      ["x", "y", "z"].forEach((ax, k) => {
        const lim = env[ax];
        if (!lim) return;
        const vals = pts.map((p) => p[k]), lo = Math.min(...vals), hi = Math.max(...vals);
        if (lo < lim[0] - 1e-9 || hi > lim[1] + 1e-9)
          issues.push({ kind: "out-of-bounds", line: m.line, message: `${ax.toUpperCase()} goes to ${(lo < lim[0] ? lo : hi).toFixed(3)}, outside ${lim[0]} .. ${lim[1]}.` });
      });
    }
    issues.sort((a, b) => a.line - b.line);
    return { program: prog, plan: pl, issues, bboxCut: bbox(cut), bboxAll: bbox(all), extrusion, layers: layerZ.size, arcs, counts };
  }

  const api = { parse, plan, check, junctionSpeed, segmentTime, segmentPeak, chords, sweep, MACHINE };
  if (typeof module !== "undefined") module.exports = api;
  root.GCode = api;

  /* ---------------- page ---------------- */
  if (typeof document === "undefined" || !root.Calc) return;
  const { el, fmt, numberField, selectField, results, plot, legend, svg } = root.Calc;
  const PRESETS = {
    router: { accel: 500, jd: 0.01, rapid: 3000, maxFeed: 6000, printer: false },
    laser: { accel: 500, jd: 0.01, rapid: 6000, maxFeed: 6000, printer: false },
    printer: { accel: 1000, jd: 0.013, rapid: 9000, maxFeed: 12000, printer: true },
  };
  const hms = (t) => { if (t < 60) return t.toFixed(1) + " s"; t = Math.round(t); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0"); };

  root.Calc.mount("gcode", (box) => {
    const file = el("input", { type: "file", accept: ".nc,.gcode,.ngc,.tap,.gc,.txt,.cnc", "aria-label": "G-code file" });
    const sample = selectField("Example program", [["gear", "Gear outline for a laser (0.2 mm segments)"], ["bracket", "Plate on a router (arcs, holes, pocket)"], ["bad", "Plate with mistakes"]], "gear");
    const kind = selectField("Machine", [["laser", "Laser / plasma"], ["router", "CNC router or mill"], ["printer", "3D printer"]], "laser");
    const accel = numberField("Acceleration", 500, "mm/s²"), jd = numberField("Junction deviation", 0.01, "mm");
    const rapid = numberField("Rapid rate", 6000, "mm/min"), maxf = numberField("Max feed", 6000, "mm/min");
    const grid = el("div", { class: "calc-grid" }, sample.wrap, kind.wrap, accel.wrap, jd.wrap, rapid.wrap, maxf.wrap);
    const drop = el("label", { class: "calc-drop" }, el("span", { text: "Or open your own G-code file (it stays in your browser): " }), file);
    const out = el("div", { "aria-live": "polite" });
    box.append(grid, drop, out);
    let text = null, name = "";

    async function loadSample() {
      const url = { gear: "/assets/projects/gear.nc", bracket: "/assets/projects/bracket.nc", bad: "/assets/projects/bracket-bad.nc" }[sample.get()];
      try { text = await (await fetch(url)).text(); name = url.split("/").pop(); } catch (e) { text = null; out.textContent = "Could not load the example."; return; }
      update();
    }
    kind.input.addEventListener("change", () => {
      const p = PRESETS[kind.get()];
      accel.input.value = p.accel; jd.input.value = p.jd; rapid.input.value = p.rapid; maxf.input.value = p.maxFeed; update();
    });
    sample.input.addEventListener("change", () => { file.value = ""; loadSample(); });
    [accel, jd, rapid, maxf].forEach((f) => f.input.addEventListener("input", update));
    file.addEventListener("change", () => {
      const f = file.files[0];
      if (!f) return;
      if (f.size > 20e6) { out.textContent = "That file is over 20 MB; try a smaller one."; return; }
      const rd = new FileReader();
      rd.onload = () => { text = rd.result; name = f.name; update(); };
      rd.readAsText(f);
    });

    function update() {
      out.textContent = "";
      if (text === null) return;
      const mc = { ...MACHINE, accel: accel.get(), junctionDeviation: jd.get(), rapid: rapid.get(), maxFeed: maxf.get() };
      if (!(mc.accel > 0 && mc.junctionDeviation >= 0 && mc.rapid > 0 && mc.maxFeed > 0)) { out.append(el("p", { class: "calc-error", text: "Acceleration and speeds must be positive." })); return; }
      const printer = kind.get() === "printer";
      const r = check(text, mc, {}, printer ? null : 0), p = r.plan;
      const rows = [
        ["File", name, ""],
        ["Planned time", hms(p.time), "", true],
        ["Length ÷ feed", hms(p.naive), p.naive > 0 ? `(planned is ×${fmt(p.time / p.naive)})` : ""],
        ["Cutting length", fmt(p.feedLength, 4), "mm"],
        ["Rapids", fmt(p.rapidLength, 4), "mm"],
        ["Moves", String(Object.entries(r.counts).reduce((x, [k, n]) => x + (k === "stop" ? 0 : n), 0)), `(${r.arcs} arcs)`],
      ];
      if (r.bboxCut) {
        const bz = r.bboxCut;
        rows.push(["Extent of cuts", `${fmt(bz[3] - bz[0], 4)} × ${fmt(bz[4] - bz[1], 4)}`, "mm"]);
        if (bz[5] - bz[2] > 1e-9) rows.push(["Z range of cuts", `${fmt(bz[2], 3)} … ${fmt(bz[5], 3)}`, "mm"]);
      }
      if (r.extrusion) rows.push(["Filament", fmt(r.extrusion / 1000, 3), `m over ${r.layers} layers`]);
      out.append(results(rows));
      if (r.issues.length) {
        const ul = el("ol", { class: "calc-issues" });
        r.issues.slice(0, 50).forEach((i) => ul.append(el("li", {}, el("strong", { text: `line ${i.line} · ${i.kind}` }), document.createTextNode(" " + i.message))));
        out.append(el("p", { class: "calc-warn", text: `${r.issues.length} issue${r.issues.length > 1 ? "s" : ""} found${r.issues.length > 50 ? " (first 50 shown)" : ""}:` }), ul);
      } else out.append(el("p", { class: "calc-ok", text: "No issues found." }));

      // toolpath, XY, coloured by planned speed (segments) and dashed rapids
      const fig = el("div", { class: "calc-figure" });
      out.append(fig);
      const b = r.bboxCut || r.bboxAll;          // frame the cuts; long rapids are clipped
      if (!b) return;
      const PW = Math.max(320, Math.min(760, fig.clientWidth || 640));
      const pad = 0.05 * Math.max(b[3] - b[0], b[4] - b[1], 1);
      const x0 = b[0] - pad, x1 = b[3] + pad, y0 = b[1] - pad, y1 = b[4] + pad;
      const sc = Math.min((PW - 20) / (x1 - x0), 460 / (y1 - y0)), W = (x1 - x0) * sc + 20, H = (y1 - y0) * sc + 20;
      const X = (x) => 10 + (x - x0) * sc, Y = (y) => H - 10 - (y - y0) * sc;
      const s = svg("svg", { viewBox: `0 0 ${W.toFixed(1)} ${H.toFixed(1)}`, class: "calc-plot gcode-path", role: "img", "aria-label": "Toolpath seen from above" });
      const buckets = new Map();
      for (const q of p.segments) {
        const m = r.program.moves[q.move];
        const e = [q.start[0] + q.unit[0] * q.length, q.start[1] + q.unit[1] * q.length];
        const cls = m.kind === "rapid" ? "rapid" : "s" + Math.min(4, Math.floor(5 * segmentPeak(q.length, q.vEntry, q.vExit, q.vNom, mc.accel) / q.vNom));
        const d = `M${X(q.start[0]).toFixed(1)},${Y(q.start[1]).toFixed(1)}L${X(e[0]).toFixed(1)},${Y(e[1]).toFixed(1)}`;
        buckets.set(cls, (buckets.get(cls) || "") + d);
      }
      for (const [cls, d] of buckets) s.append(svg("path", { d, class: "gp " + cls }));
      for (const i of r.issues) {
        const m = r.program.moves.find((mm) => mm.line === i.line);
        if (!m) continue;
        s.append(svg("circle", { cx: X(m.end[0]), cy: Y(m.end[1]), r: 7, class: "gp-issue" }));
      }
      fig.append(s, legend([["gp-s0", "under 20 % of its feed"], ["gp-s2", "40–60 %"], ["gp-s4", "over 80 %"], ["gp-rapid", "rapid", true]].concat(r.issues.length ? [["gp-issue", "issue"]] : [])));

      // speed profile of the first stretch of cutting
      const cut = p.segments.filter((q) => r.program.moves[q.move].kind !== "rapid");
      if (!cut.length) return;
      const pts = [[0, 0]];
      let d0 = 0;
      for (const q of cut) {
        if (d0 > 60) break;
        const vp = segmentPeak(q.length, q.vEntry, q.vExit, q.vNom, mc.accel);
        const da = Math.max(0, (vp * vp - q.vEntry ** 2) / (2 * mc.accel)), dd = Math.max(0, (vp * vp - q.vExit ** 2) / (2 * mc.accel));
        pts.push([d0, q.vEntry * 60], [d0 + Math.min(da, q.length), vp * 60], [d0 + Math.max(q.length - dd, 0), vp * 60], [d0 + q.length, q.vExit * 60]);
        d0 += q.length;
      }
      const xEnd = Math.min(60, d0), top = Math.max(...cut.slice(0, 400).map((q) => q.vNom)) * 60 * 1.1;
      const f2 = el("div", { class: "calc-figure" });
      out.append(f2);
      const PW2 = Math.max(330, Math.min(760, f2.clientWidth || 640));
      f2.append(plot({ width: PW2, height: PW2 < 520 ? Math.round(PW2 * 0.72) : 300, x0: 0, x1: xEnd, y0: 0, y1: top,
        xlabel: "Distance along the cut (mm)", ylabel: "Speed (mm/min)", title: "Planned speed over the first stretch of cutting",
        series: [{ pts: pts.filter((q) => q[0] <= xEnd + 1e-9), cls: "c1" }, { pts: [[0, cut[0].vNom * 60], [xEnd, cut[0].vNom * 60]], cls: "c2", dash: "5 4" }] }),
        legend([["c1", "Planned speed"], ["c2", "Programmed feed of the first cut", true]]));
    }
    loadSample();
  });
})(typeof window !== "undefined" ? window : globalThis);
