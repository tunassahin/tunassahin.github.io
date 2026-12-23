---
layout: project
permalink: /projects/beam-fem/
title: beam-fem
tag: Structures · FEM · Python
description: "The whole finite-element pipeline in under 200 lines: Hermite beam elements, assembly, supports, consistent loads, reactions and moment diagrams, each checked against a closed-form result. You can run it on this page."
image: /assets/covers/beam-fem.jpg
repo: beam-fem
calc: beam
facts:
  - label: Element
    value: "Hermite cubic, 2 DOF/node"
  - label: Closed-form checks
    value: "7 cases"
  - label: Propped cantilever
    value: "1.0444 vs 1.0445 mm"
  - label: Size
    value: "under 200 lines"
guess:
  - {"q": "Add one more support in the middle. How much less does the beam bend?", "options": ["Half as much", "A quarter as much", "About 13 times less"], "answer": 2, "set": {"Extra support": "pin"}, "read": "Largest deflection", "why": "Each half is now a short beam of its own, and deflection falls with the fourth power of the span. The end conditions of the halves change too, so it isn't exactly 16."}
  - {"q": "Replace the fixed end with a pin. What happens to the largest bending moment?", "options": ["It doubles", "Practically nothing", "It halves"], "answer": 1, "set": {"Left end": "pin"}, "read": "Largest bending moment", "why": "Both are qL²/8 = 11.25 kN·m. The peak only moves, from the wall to mid-span. The deflection is another story: it grows 2.4 times."}
  - {"q": "Twice the span, same load per metre. How much more does it bend?", "options": ["Twice", "4 times", "16 times"], "answer": 2, "set": {"Span L": "6"}, "read": "Largest deflection", "why": "Deflection under a distributed load grows with the fourth power of the span."}
---

## The problem

Commercial FEM packages hide every step behind a mesh and a colour plot. I wanted to write the full pipeline once, by hand, for the simplest structure where it still means something: a beam. Element stiffness, assembly, supports, loads, solve, and the reactions and moments that a designer actually needs, each step small enough to check by hand.

## Method

- **Elements.** Two-node Euler–Bernoulli elements with a deflection and a rotation at each node. Their Hermite cubic shape functions also give the deflection between nodes.
- **Assembly.** The 4 × 4 element matrices are added into one global stiffness matrix. Springs add straight onto its diagonal.
- **Loads.** Point forces and moments go on the nodes. A distributed load is turned into *consistent* nodal loads, the forces and moments that do the same work as the real load.
- **Supports.** Pinned, roller, fixed or spring. The prescribed degrees of freedom are partitioned out, the rest is solved, and the reactions come back as R = K u − F.
- **Results.** Deflections, rotations, reactions, element end forces and the bending-moment diagram. A structure with too few supports is reported as a mechanism instead of returning nonsense.

<div class="eqs">
<div class="eq" data-tex="\mathbf{K}_e = \frac{EI}{L^3}\begin{bmatrix} 12 &amp; 6L &amp; -12 &amp; 6L \\ 6L &amp; 4L^2 &amp; -6L &amp; 2L^2 \\ -12 &amp; -6L &amp; 12 &amp; -6L \\ 6L &amp; 2L^2 &amp; -6L &amp; 4L^2 \end{bmatrix}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi mathvariant="bold">K</mi><mi>e</mi></msub><mo>=</mo><mfrac><mrow><mi>E</mi><mi>I</mi></mrow><msup><mi>L</mi><mn>3</mn></msup></mfrac><mrow><mo fence="true">[</mo><mtable rowspacing="0.16em" columnalign="center center center center" columnspacing="1em"><mtr><mtd><mstyle scriptlevel="0" displaystyle="false"><mn>12</mn></mstyle></mtd><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mn>6</mn><mi>L</mi></mrow></mstyle></mtd><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mo>−</mo><mn>12</mn></mrow></mstyle></mtd><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mn>6</mn><mi>L</mi></mrow></mstyle></mtd></mtr><mtr><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mn>6</mn><mi>L</mi></mrow></mstyle></mtd><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mn>4</mn><msup><mi>L</mi><mn>2</mn></msup></mrow></mstyle></mtd><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mo>−</mo><mn>6</mn><mi>L</mi></mrow></mstyle></mtd><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mn>2</mn><msup><mi>L</mi><mn>2</mn></msup></mrow></mstyle></mtd></mtr><mtr><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mo>−</mo><mn>12</mn></mrow></mstyle></mtd><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mo>−</mo><mn>6</mn><mi>L</mi></mrow></mstyle></mtd><mtd><mstyle scriptlevel="0" displaystyle="false"><mn>12</mn></mstyle></mtd><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mo>−</mo><mn>6</mn><mi>L</mi></mrow></mstyle></mtd></mtr><mtr><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mn>6</mn><mi>L</mi></mrow></mstyle></mtd><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mn>2</mn><msup><mi>L</mi><mn>2</mn></msup></mrow></mstyle></mtd><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mo>−</mo><mn>6</mn><mi>L</mi></mrow></mstyle></mtd><mtd><mstyle scriptlevel="0" displaystyle="false"><mrow><mn>4</mn><msup><mi>L</mi><mn>2</mn></msup></mrow></mstyle></mtd></mtr></mtable><mo fence="true">]</mo></mrow></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Element stiffness for the degrees of freedom w₁, θ₁, w₂, θ₂.</p>
<div class="eq" data-tex="\mathbf{f}_e = q\left[\frac{L}{2},\ \frac{L^2}{12},\ \frac{L}{2},\ -\frac{L^2}{12}\right]^{T}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi mathvariant="bold">f</mi><mi>e</mi></msub><mo>=</mo><mi>q</mi><msup><mrow><mo fence="true">[</mo><mfrac><mi>L</mi><mn>2</mn></mfrac><mo separator="true">,</mo><mtext> </mtext><mfrac><msup><mi>L</mi><mn>2</mn></msup><mn>12</mn></mfrac><mo separator="true">,</mo><mtext> </mtext><mfrac><mi>L</mi><mn>2</mn></mfrac><mo separator="true">,</mo><mtext> </mtext><mo>−</mo><mfrac><msup><mi>L</mi><mn>2</mn></msup><mn>12</mn></mfrac><mo fence="true">]</mo></mrow><mi>T</mi></msup></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Consistent nodal loads for a uniform load q on one element.</p>
</div>

## Try it

The calculator below is the library itself, ported to JavaScript and run with 120 elements. Change the supports and loads; when the case has a textbook formula, it is shown next to the FEM result. A script in this site's repository runs 500 random beams through both versions and compares deflections, rotations, reactions and moments.

<div class="calc" data-calc="beam"><p>The calculator needs JavaScript. <code>python beamfem.py</code> in the repository runs the propped-cantilever example.</p></div>

## Verification

Every supported case is checked against a closed form:

| Case | Checked | Closed form |
|---|---|---|
| Cantilever, tip load | tip deflection and rotation, reactions | PL³/3EI, PL²/2EI |
| Simply supported, uniform load | mid-span deflection, reactions | 5qL⁴/384EI |
| Fixed at both ends, uniform load | mid-span deflection, end moments | qL⁴/384EI, qL²/12 |
| Simply supported, central load | moment diagram | PL/4, zero at the supports |
| Cantilever, between nodes | deflection at any x | Px²(3L − x)/6EI |
| Spring support | tip deflection halves with k = 3EI/L³ | springs in parallel |
| Continuous beam with overhang | global equilibrium | ΣR = ΣF |

Hermite elements reproduce a cubic deflection exactly, so for point loads the FEM matches theory to machine precision even with a handful of elements. Under a distributed load the true deflection is a quartic, but with consistent loads the nodal values are still exact. In the propped-cantilever example the largest nodal deflection is 1.0444 mm against 1.0445 mm for the true maximum, which falls between two nodes.

## What's next

- Timoshenko elements, for deep beams where shear deformation matters
- Linearly varying distributed loads
- 2D frame elements, with axial as well as bending stiffness
