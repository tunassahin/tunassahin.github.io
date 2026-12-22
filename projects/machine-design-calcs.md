---
layout: project
permalink: /projects/machine-design-calcs/
title: machine-design-calcs
tag: Machine design · Python
description: "The hand calculations of everyday mechanical design (shafts, bolted joints, spur gears and beams) as small, documented and tested Python functions. They are also the reference that MechCalc's formulas are checked against."
image: /assets/covers/machine-design-calcs.jpg
repo: machine-design-calcs
facts:
  - label: Modules
    value: "shafts, bolts, gears, beams"
  - label: References
    value: "Shigley · ISO 898-1"
  - label: M10 8.8 torque
    value: "50 N·m"
  - label: Tests
    value: "14, in CI"
---

## The problem

Design work keeps coming back to the same dozen formulas: the stress area of a bolt, the preload for its property class, the smallest shaft for a torque and a moment, the Lewis stress on a gear tooth. Each one is easy, and each one is easy to get slightly wrong: a pitch read off the wrong row, a missing factor of 0.9382, MPa mixed with N/m². I wanted them written down once, with the source in the docstring and a test that pins the result.

## What's in it

| Module | Covers |
|---|---|
| `shafts` | bending, torsional and von Mises stress, static safety factor, minimum diameter, torque from power and speed |
| `bolts` | ISO tensile stress area, preload by property class (4.6 to 12.9), tightening torque, joint constant, separation load |
| `gears` | pitch diameter, centre distance, Lewis form factor (20° full depth, interpolated), Barth velocity factor, Lewis bending stress |
| `beams` | second moments of area, cantilever and simply supported deflections, bending stress |

Units are SI with millimetres throughout: N, mm, MPa and N·mm.

<div class="eqs">
<div class="eq" data-tex="A_t = \frac{\pi}{4}\left(d - 0.9382\,p\right)^2, \qquad F_i = 0.75\,A_t\,S_p, \qquad T = K\,F_i\,d"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>A</mi><mi>t</mi></msub><mo>=</mo><mfrac><mi>π</mi><mn>4</mn></mfrac><msup><mrow><mo fence="true">(</mo><mi>d</mi><mo>−</mo><mn>0.9382</mn><mtext> </mtext><mi>p</mi><mo fence="true">)</mo></mrow><mn>2</mn></msup><mo separator="true">,</mo><mspace width="2em"/><msub><mi>F</mi><mi>i</mi></msub><mo>=</mo><mn>0.75</mn><mtext> </mtext><msub><mi>A</mi><mi>t</mi></msub><mtext> </mtext><msub><mi>S</mi><mi>p</mi></msub><mo separator="true">,</mo><mspace width="2em"/><mi>T</mi><mo>=</mo><mi>K</mi><mtext> </mtext><msub><mi>F</mi><mi>i</mi></msub><mtext> </mtext><mi>d</mi></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Bolt stress area, preload for a reusable joint and tightening torque with the nut factor K.</p>
<div class="eq" data-tex="d_{min} = \left(\frac{16\,n}{\pi S_y}\sqrt{4M^2 + 3T^2}\right)^{1/3}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>d</mi><mrow><mi>m</mi><mi>i</mi><mi>n</mi></mrow></msub><mo>=</mo><msup><mrow><mo fence="true">(</mo><mfrac><mrow><mn>16</mn><mtext> </mtext><mi>n</mi></mrow><mrow><mi>π</mi><msub><mi>S</mi><mi>y</mi></msub></mrow></mfrac><msqrt><mrow><mn>4</mn><msup><mi>M</mi><mn>2</mn></msup><mo>+</mo><mn>3</mn><msup><mi>T</mi><mn>2</mn></msup></mrow></msqrt><mo fence="true">)</mo></mrow><mrow><mn>1</mn><mi mathvariant="normal">/</mi><mn>3</mn></mrow></msup></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Smallest solid shaft for a design factor n, static distortion energy.</p>
</div>

## Example: a gearbox input shaft

A 3 kW motor at 1450 rpm, 150 N·m of bending at the gear seat, C45 steel with S<sub>y</sub> ≈ 350 MPa and a design factor of 2.5:

```python
from mdcalc import shafts, gears, bolts

T = shafts.torque_from_power(3000, 1450)          # ≈ 19 757 N·mm
d = shafts.min_diameter(150_000, T, 350, safety=2.5)
print(f"min shaft diameter: {d:.1f} mm")          # 22.2 mm → use a 25 mm shaft

s = gears.lewis_bending_stress(T, module=2, teeth=20, face_width=20, rpm=1450)
print(f"Lewis bending stress: {s:.1f} MPa")       # ≈ 114.9 MPa

Fi = bolts.preload(10, "8.8")                     # ≈ 25.2 kN
print(f"tightening torque: {bolts.tightening_torque(10, Fi) / 1000:.0f} N·m")  # ≈ 50 N·m
```

This is a static check. A rotating shaft is loaded in fatigue, which usually governs; that is what [fatigue-life](/projects/fatigue-life/) is for.

## Verification

The tests compare results with reference values (the M10 stress area is 58.0 mm², the Lewis factor for 20 teeth is 0.322) and with themselves: a shaft sized with `min_diameter` must give exactly the requested safety factor when it is checked.

## Where it is used

The same numbers are the test vectors of [MechCalc](/projects/mechcalc/), the phone calculator: its JavaScript must reproduce them, or its CI fails.

## What's next

- Rolling-bearing life (L10)
- AGMA bending and contact stress for gears
- A small command-line interface for quick checks
