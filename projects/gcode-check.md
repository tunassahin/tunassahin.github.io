---
layout: project
permalink: /projects/gcode-check/
title: gcode-check
tag: CNC · lasers · 3D printing · Python
description: "Reads a G-code program before the machine does. It finds mistakes that waste stock or crash a tool, and gives a run time that includes acceleration and corners. You can drop your own file here; it never leaves your browser."
image: /assets/covers/gcode-check.jpg
repo: gcode-check
calc: gcode
facts:
  - label: Reads
    value: "G0–G3, G4, G20/21, G90/91, G92…"
  - label: Finds
    value: "15 kinds of issue"
  - label: Gear outline
    value: "14.6 s, not 5.5 s"
  - label: Tests
    value: "48, in CI"
guess:
  - {"q": "Buy a laser that is ten times as fast: 60 000 mm/min instead of 6000. How much sooner is this gear done?", "options": ["In a tenth of the time", "In half the time", "Only about 9 % sooner"], "answer": 2, "set": {"Max feed": "60000", "Rapid rate": "60000"}, "read": "Planned time", "why": "The outline is made of hundreds of tiny moves. The head never gets near its top speed before the next corner."}
  - {"q": "Now keep the old speed and make the acceleration ten times as high instead.", "options": ["No difference", "Less than half the time", "A tenth of the time"], "answer": 1, "set": {"Acceleration": "5000"}, "read": "Planned time", "why": "For small parts, how quickly a machine changes direction matters more than its top speed."}
---

## The problem

A controller does exactly what the G-code file says. A cutting move before any feed rate, an arc whose end isn't on its circle, a rapid move sideways while the tool is still in the material: each is one line in thousands, and you only see it on the machine. The run time is often wrong too. Most estimates divide length by feed, but a machine has to accelerate and it slows down for every corner, so a file full of short segments takes far longer than that.

## Method

The interpreter reads the file the way a controller does, with modal motion and feed, absolute and relative coordinates, inches and millimetres, G92 offsets, homing, I/J and R arcs (helices included), dwells, and absolute or relative extrusion for printers. Printer settings such as `M201 X500` are not mistaken for moves.

It looks for a missing feed, arcs whose radius doesn't match, rapids below the stock top, moves outside the machine's travel (arc extremes included), feeds above the maximum, arcs in other planes, mixed units, moves after the program's end, and lines that can't be read in full. It also lists every code it does not interpret.

The run time comes from Grbl's planner model. Arcs become chords with at most 0.002 mm sagitta (up to a radius of 3.6 m); the speed through each junction comes from the junction deviation; a backward and a forward pass make every speed reachable; each segment is a trapezoid or a triangle.

<div class="eqs">
<div class="eq" data-tex="v_{j}^{2} = a\,\delta\,\frac{\sin(\theta/2)}{1 - \sin(\theta/2)}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msubsup><mi>v</mi><mi>j</mi><mn>2</mn></msubsup><mo>=</mo><mi>a</mi><mtext> </mtext><mi>δ</mi><mtext> </mtext><mfrac><mrow><mi>sin</mi><mo>⁡</mo><mo stretchy="false">(</mo><mi>θ</mi><mi mathvariant="normal">/</mi><mn>2</mn><mo stretchy="false">)</mo></mrow><mrow><mn>1</mn><mo>−</mo><mi>sin</mi><mo>⁡</mo><mo stretchy="false">(</mo><mi>θ</mi><mi mathvariant="normal">/</mi><mn>2</mn><mo stretchy="false">)</mo></mrow></mfrac></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Junction speed: acceleration a, junction deviation δ, θ the angle between the two directions (π when the path goes straight on).</p>
<div class="eq" data-tex="v_{i} \le \sqrt{v_{i+1}^{2} + 2 a L_i}, \qquad v_{i+1} \le \sqrt{v_{i}^{2} + 2 a L_i}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>v</mi><mi>i</mi></msub><mo>≤</mo><msqrt><mrow><msubsup><mi>v</mi><mrow><mi>i</mi><mo>+</mo><mn>1</mn></mrow><mn>2</mn></msubsup><mo>+</mo><mn>2</mn><mi>a</mi><msub><mi>L</mi><mi>i</mi></msub></mrow></msqrt><mo separator="true">,</mo><mspace width="2em"/><msub><mi>v</mi><mrow><mi>i</mi><mo>+</mo><mn>1</mn></mrow></msub><mo>≤</mo><msqrt><mrow><msubsup><mi>v</mi><mi>i</mi><mn>2</mn></msubsup><mo>+</mo><mn>2</mn><mi>a</mi><msub><mi>L</mi><mi>i</mi></msub></mrow></msqrt></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">The backward and forward passes over segment lengths L<sub>i</sub>.</p>
</div>

<figure class="wide">
  <img src="/assets/projects/gcode-speed.png" alt="A gear outline coloured by the planned speed, and the planned speed along the first 40 mm of the cut, far below the programmed feed" width="1320" height="528" loading="lazy">
  <figcaption>A gear outline for a laser, exported as 0.2 mm segments. Programmed at 6000 mm/min, it never gets above about 2600.</figcaption>
</figure>

## The worked example

| Program | Machine | Planned | Length ÷ feed |
|---|---|---|---|
| Gear outline, 0.2 mm segments, F6000 | laser, a = 500 mm/s² | 14.6 s | 5.5 s (×2.66) |
| | a = 5000 mm/s² | 6.7 s | ×1.23 |
| 20 mm cube, 100 layers | printer, a = 500 mm/s² | 9:40 | 8:46 (+10 %) |
| 160 × 90 mm plate, 3 passes, holes, pocket | router, a = 500 mm/s² | 2:16 | 2:14 (+1 %) |

Acceleration hardly matters for long straight cuts. The time goes into short segments and corners. The second example on this page is the same plate with four mistakes in it.

## Try it

Pick an example or open your own file. The program is read, checked and timed in your browser by a JavaScript port of the library and is never uploaded. A script in this site's repository runs 1,500 random programs through both; the times agree to 10⁻¹³ and the issues match line for line.

<div class="calc" data-calc="gcode"><p>The check needs JavaScript. <code>python -m gcodecheck part.nc</code> gives the same report.</p></div>

## Verification

A long line takes exactly L/v + v/a and a short one 2√(L/a). Ten collinear pieces take as long as one line, a reversal costs a full stop and a dwell adds its time. On 25 random paths the planner agrees within 0.2 % with an independent brute-force profile that samples the speed limits on a fine grid. A full circle is 2πr long, R arcs equal their I/J twins, inch-relative programs give the same path as millimetre-absolute ones, and every issue is triggered by a minimal program. The length and the extremes of 2,000 random arcs of up to four turns match a densely sampled path.

## Limits

One acceleration for all axes; real machines have one per axis and printers add jerk or input shaping, and the estimate has not yet been compared with a real machine's clock. G28 goes to machine zero here, because the stored home position isn't in the file. Canned cycles are visited hole by hole without the drilling strokes, and cutter compensation, probing and macros are only reported. There is no collision model of the holder, clamps or stock, so a program with no issues can still hit something.

I want to add acceleration per axis and the canned drilling cycles (G81–G83), and then time a real machine.
