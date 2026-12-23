---
layout: project
permalink: /projects/column-buckling/
title: column-buckling
tag: Structures · FEM · Python
description: "When does a column stop being a column? A tested library for buckling the way it is designed in practice (Euler, Johnson's parabola and the secant formula), checked by a finite-element eigenvalue solver."
image: /assets/covers/column-buckling.jpg
repo: column-buckling
calc: buckling
facts:
  - label: FEM vs. theory
    value: "K within 0.02 %"
  - label: Convergence
    value: "h⁴, as expected"
  - label: 2 mm offset costs
    value: "11 % of capacity"
  - label: Tests
    value: "15, in CI"
guess:
  - {"q": "Same bar, but stronger steel: 1045 instead of 1018. What happens to the critical load?", "options": ["It rises with the yield strength", "Nothing", "It drops"], "answer": 1, "set": {"Material": "1045"}, "read": "Critical load", "why": "A slender column doesn't break, it bends away. That depends on stiffness, and all steels are about equally stiff."}
  - {"q": "Cut the length in half. How much more does it carry?", "options": ["Twice as much", "3.7 times", "Exactly 4 times"], "answer": 1, "set": {"Length L": "750"}, "read": "Critical load", "why": "Euler alone would say four times. But the shorter bar starts to yield before it buckles, so Johnson's curve takes over and a little is lost."}
  - {"q": "The load sits 10 mm off centre instead of 2 mm. How much safety is lost?", "options": ["Hardly any", "About a quarter", "Three quarters"], "answer": 1, "set": {"Load offset e": "10"}, "read": "Factor of safety with offset", "why": "An off-centre load bends the bar from the first newton, so it yields long before the buckling load."}
---

## The problem

A slender column under compression doesn't fail by crushing: at a certain load it suddenly bows sideways. Euler's formula gives that load for a perfect column, but it has two blind spots. Short columns yield before they buckle, and real loads are never perfectly centred. Design needs all three regimes, and a way to check them.

## Method

- **Euler** for slender columns, with the effective-length factor K for four end conditions.
- **Johnson's parabola** for intermediate columns. It meets Euler's curve with the same value and slope at the transition slenderness S₁ = √(2π²E/S<sub>y</sub>), which is 105 for AISI 1018 steel.
- **The secant formula** for an eccentric load. The load at which the most-stressed fibre reaches yield has no closed form, so it is found with a root finder.
- **A finite-element check:** Euler–Bernoulli beam elements with an elastic and a geometric stiffness matrix. Buckling loads are the eigenvalues of (K<sub>e</sub> − P K<sub>g</sub>) φ = 0. Because the bending stiffness can vary along the length, stepped and tapered columns, which have no closed form, cost nothing extra.

<div class="eqs">
<div class="eq" data-tex="P_{cr} = \frac{\pi^2 E I}{(K L)^2}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>P</mi><mrow><mi>c</mi><mi>r</mi></mrow></msub><mo>=</mo><mfrac><mrow><msup><mi>π</mi><mn>2</mn></msup><mi>E</mi><mi>I</mi></mrow><mrow><mo stretchy="false">(</mo><mi>K</mi><mi>L</mi><msup><mo stretchy="false">)</mo><mn>2</mn></msup></mrow></mfrac></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Euler: the elastic buckling load, with the effective length K L.</p>
<div class="eq" data-tex="\sigma_{cr} = S_y - \frac{1}{E}\left(\frac{S_y}{2\pi}\,\frac{K L}{r}\right)^{2}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>σ</mi><mrow><mi>c</mi><mi>r</mi></mrow></msub><mo>=</mo><msub><mi>S</mi><mi>y</mi></msub><mo>−</mo><mfrac><mn>1</mn><mi>E</mi></mfrac><msup><mrow><mo fence="true">(</mo><mfrac><msub><mi>S</mi><mi>y</mi></msub><mrow><mn>2</mn><mi>π</mi></mrow></mfrac><mtext> </mtext><mfrac><mrow><mi>K</mi><mi>L</mi></mrow><mi>r</mi></mfrac><mo fence="true">)</mo></mrow><mn>2</mn></msup></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Johnson's parabola for intermediate columns, below the transition slenderness S₁…</p>
<div class="eq" data-tex="S_1 = \sqrt{\frac{2\pi^2 E}{S_y}}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>S</mi><mn>1</mn></msub><mo>=</mo><msqrt><mfrac><mrow><mn>2</mn><msup><mi>π</mi><mn>2</mn></msup><mi>E</mi></mrow><msub><mi>S</mi><mi>y</mi></msub></mfrac></msqrt></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">…where it meets Euler's curve with the same value and slope.</p>
<div class="eq" data-tex="\sigma_{max} = \frac{P}{A}\left[1 + \frac{e c}{r^2}\,\sec\!\left(\frac{K L}{2 r}\sqrt{\frac{P}{A E}}\right)\right]"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>σ</mi><mrow><mi>m</mi><mi>a</mi><mi>x</mi></mrow></msub><mo>=</mo><mfrac><mi>P</mi><mi>A</mi></mfrac><mrow><mo fence="true">[</mo><mn>1</mn><mo>+</mo><mfrac><mrow><mi>e</mi><mi>c</mi></mrow><msup><mi>r</mi><mn>2</mn></msup></mfrac><mtext> </mtext><mi>sec</mi><mo>⁡</mo><mtext> ⁣</mtext><mrow><mo fence="true">(</mo><mfrac><mrow><mi>K</mi><mi>L</mi></mrow><mrow><mn>2</mn><mi>r</mi></mrow></mfrac><msqrt><mfrac><mi>P</mi><mrow><mi>A</mi><mi>E</mi></mrow></mfrac></msqrt><mo fence="true">)</mo></mrow><mo fence="true">]</mo></mrow></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">The secant formula for a load with offset e; first yield is where σ<sub>max</sub> = S<sub>y</sub>.</p>
<div class="eq" data-tex="\left(\mathbf{K}_e - P\,\mathbf{K}_g\right)\boldsymbol{\phi} = \mathbf{0}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mrow><mo fence="true">(</mo><msub><mi mathvariant="bold">K</mi><mi>e</mi></msub><mo>−</mo><mi>P</mi><mtext> </mtext><msub><mi mathvariant="bold">K</mi><mi>g</mi></msub><mo fence="true">)</mo></mrow><mi mathvariant="bold-italic">ϕ</mi><mo>=</mo><mn mathvariant="bold">0</mn></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">The FEM check: buckling loads are the eigenvalues, mode shapes the eigenvectors.</p>
</div>

<figure>
  <img src="/assets/projects/column-curve.png" alt="Column curve for AISI 1018 with Euler, Johnson and secant curves, and the first buckling modes for four end conditions" width="1320" height="506" loading="lazy">
  <figcaption>Left: the column curve, with secant curves for three eccentricity ratios. Right: first buckling modes from the FEM, with the K factors it recovers.</figcaption>
</figure>

## The worked example

A solid AISI 1018 push rod, pinned at both ends, carries 20 kN with a design factor of 2.5. Up to about 0.5 m Johnson's parabola governs; longer rods are Euler columns. At 1.5 m the rod needs 32.5 mm, rounded up to 33 mm (n = 2.64).

Then the load is applied slightly off-centre:

| Eccentricity | Load at first yield | Design factor |
|---|---|---|
| 0 (Euler) | 52.9 kN | 2.64 |
| 1 mm | 49.9 kN | 2.49 |
| 2 mm | 47.3 kN | 2.36 |
| 4 mm | 43.0 kN | 2.15 |

**A 2 mm offset, 6 % of the diameter, takes 11 % of the capacity and drops the rod below its required design factor.** This is why real columns are designed with the secant formula or an assumed imperfection, not with Euler alone.

## Try it

Change the rod and watch where it lands on the column curve. The numbers come from the same formulas as the library, ported to JavaScript so they run in your browser; a script in this site's repository runs 2,000 random cases through both and they agree to within 10⁻¹⁴.

<div class="calc" data-calc="buckling"><p>The calculator needs JavaScript. The same numbers come out of <code>example.py</code> in the repository.</p></div>

## Verification

- The FEM recovers K = 1, 2, 0.699 and 0.5 within 0.02 %.
- Its error falls at fourth order with mesh refinement, as expected for Hermite elements.
- Higher modes of the pinned column scale as 1 : 4 : 9, and the first mode matches a half sine.
- Johnson and Euler have the same value (S<sub>y</sub>/2) and slope at S₁.
- The secant load tends to the Euler load as the eccentricity vanishes and puts the extreme fibre exactly at yield.

## What's next

- An imperfection sweep with a geometrically nonlinear solve
- An experiment with 3D-printed columns, like the printed-beam test rig
