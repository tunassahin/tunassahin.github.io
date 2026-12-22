---
layout: project
permalink: /projects/stl-print-cost/
title: stl-print-cost
tag: 3D printing · geometry · Python
description: "How much filament, and how long? A fast estimate for an FDM print straight from the STL, before opening a slicer. Drop your own file on this page; it never leaves your browser."
image: /assets/covers/stl-print-cost.jpg
repo: stl-print-cost
calc: stl
facts:
  - label: Formats
    value: "binary and ASCII STL"
  - label: Volume
    value: "divergence theorem"
  - label: Speed
    value: "under a second"
  - label: Tests
    value: "11, in CI"
---

## The problem

A slicer gives an exact filament length and print time, but only after you set up the printer profile, orient the part and wait for it to slice. Most of the time I want a first answer sooner: is this part 20 g or 200 g, an hour or a night? That answer only needs the mesh and a short, honest model of how an FDM printer fills it.

## Method

- **Reading the file.** Binary or ASCII STL, told apart by checking whether the file size matches the binary layout exactly.
- **Volume.** Each triangle and the origin form a tetrahedron; their signed volumes add up to the enclosed volume, wherever the part sits in space. This is the divergence theorem applied to a closed mesh.
- **Surface area and bounding box** from the triangle cross products and the vertex extremes.
- **Filament.** The walls are approximated as the surface area times the wall thickness, capped at the part volume so thin parts don't come out heavier than solid ones. The interior is filled at the infill fraction.
- **Time.** One effective volumetric rate turns filament volume into time. It is rough on purpose: slice one typical part, divide its filament volume by its print time, and the estimate is calibrated to your printer.

<div class="eqs">
<div class="eq" data-tex="V = \frac{1}{6}\left|\sum_{k} \mathbf{a}_k \cdot \left(\mathbf{b}_k \times \mathbf{c}_k\right)\right|"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>V</mi><mo>=</mo><mfrac><mn>1</mn><mn>6</mn></mfrac><mrow><mo fence="true">∣</mo><munder><mo>∑</mo><mi>k</mi></munder><msub><mi mathvariant="bold">a</mi><mi>k</mi></msub><mo>⋅</mo><mrow><mo fence="true">(</mo><msub><mi mathvariant="bold">b</mi><mi>k</mi></msub><mo>×</mo><msub><mi mathvariant="bold">c</mi><mi>k</mi></msub><mo fence="true">)</mo></mrow><mo fence="true">∣</mo></mrow></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Mesh volume from the triangles (a, b, c) of a closed surface.</p>
<div class="eq" data-tex="V_f = V_s + \phi\,(V - V_s), \qquad V_s = \min(A\,t,\ V)"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>V</mi><mi>f</mi></msub><mo>=</mo><msub><mi>V</mi><mi>s</mi></msub><mo>+</mo><mi>ϕ</mi><mtext> </mtext><mo stretchy="false">(</mo><mi>V</mi><mo>−</mo><msub><mi>V</mi><mi>s</mi></msub><mo stretchy="false">)</mo><mo separator="true">,</mo><mspace width="2em"/><msub><mi>V</mi><mi>s</mi></msub><mo>=</mo><mi>min</mi><mo>⁡</mo><mo stretchy="false">(</mo><mi>A</mi><mtext> </mtext><mi>t</mi><mo separator="true">,</mo><mtext> </mtext><mi>V</mi><mo stretchy="false">)</mo></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Filament volume: shell V<sub>s</sub> from the area A and wall thickness t, plus infill φ of the rest.</p>
</div>

## Try it

Drop an STL below, or start with the 20 mm cube. The JavaScript is a port of the Python tool, and a script in this site's repository compares the two on 300 random meshes, boxes and spheres, binary and ASCII.

<div class="calc" data-calc="stl"><p>The estimator needs JavaScript. <code>python stlcost.py part.stl</code> gives the same numbers.</p></div>

## Verification

The tests check exact volumes and areas of boxes, that moving a part doesn't change its volume, that ASCII and binary files of the same mesh give the same result, that thin shells and solid parts are both handled, and that the estimate scales with the number of copies.

## Limits

It is an estimate, not a slicer. It doesn't see support material, bridges or travel moves, and one volumetric rate can't capture how a printer slows down on small layers. Calibrated once, it is usually close enough to decide whether a design change is worth a re-slice.

## What's next

- A support-material estimate from the overhang area
- A warning for meshes that are not watertight, where the volume isn't meaningful
- A batch mode that writes a whole folder to a CSV
