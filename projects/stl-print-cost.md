---
layout: project
permalink: /projects/stl-print-cost/
title: stl-print-cost
tag: 3D printing · geometry · Python
description: "How much filament, and how long? A quick estimate for an FDM print from the STL, before you open a slicer. You can drop your own file here; it never leaves your browser."
image: /assets/covers/stl-print-cost.jpg
repo: stl-print-cost
calc: stl
facts:
  - label: Formats
    value: "binary and ASCII STL"
  - label: Volume
    value: "divergence theorem"
  - label: Speed
    value: "usually under a second"
  - label: Tests
    value: "69, in CI"
---

## The problem

A slicer gives a good filament length and print time, but only after you set up the printer profile, orient the part and wait for it to slice. Most of the time I want a first answer sooner: is this part 20 g or 200 g, an hour or a night? For that you only need the mesh and a rough model of how an FDM printer fills it.

## Method

It reads binary and ASCII STL files, and tells them apart by checking whether the file size matches the binary layout, give or take a few padding bytes. STL has no unit, so the numbers are taken as millimetres. The mesh is split into separate parts first. For each part, a point on it and every triangle form a tetrahedron, and the signed volumes add up to the volume. This is the divergence theorem on a closed mesh. A shell that faces the other way inside a part is a hollow, and it is taken out.

For the filament, the walls are the surface area times the wall thickness, but never more than the volume of that part, so thin parts don't come out heavier than solid ones. The rest is filled at the infill fraction.

One volumetric rate turns filament into time. It is rough on purpose. Slice one typical part, divide its filament volume by its print time, and you have the rate for your printer.

<div class="eqs">
<div class="eq" data-tex="V = \frac{1}{6}\left|\sum_{k} \mathbf{a}_k \cdot \left(\mathbf{b}_k \times \mathbf{c}_k\right)\right|"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>V</mi><mo>=</mo><mfrac><mn>1</mn><mn>6</mn></mfrac><mrow><mo fence="true">∣</mo><munder><mo>∑</mo><mi>k</mi></munder><msub><mi mathvariant="bold">a</mi><mi>k</mi></msub><mo>⋅</mo><mrow><mo fence="true">(</mo><msub><mi mathvariant="bold">b</mi><mi>k</mi></msub><mo>×</mo><msub><mi mathvariant="bold">c</mi><mi>k</mi></msub><mo fence="true">)</mo></mrow><mo fence="true">∣</mo></mrow></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Mesh volume from the triangles (a, b, c) of a closed surface.</p>
<div class="eq" data-tex="V_f = V_s + \phi\,(V - V_s), \qquad V_s = \min(A\,t,\ V)"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>V</mi><mi>f</mi></msub><mo>=</mo><msub><mi>V</mi><mi>s</mi></msub><mo>+</mo><mi>ϕ</mi><mtext> </mtext><mo stretchy="false">(</mo><mi>V</mi><mo>−</mo><msub><mi>V</mi><mi>s</mi></msub><mo stretchy="false">)</mo><mo separator="true">,</mo><mspace width="2em"/><msub><mi>V</mi><mi>s</mi></msub><mo>=</mo><mi>min</mi><mo>⁡</mo><mo stretchy="false">(</mo><mi>A</mi><mtext> </mtext><mi>t</mi><mo separator="true">,</mo><mtext> </mtext><mi>V</mi><mo stretchy="false">)</mo></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Filament volume: shell V<sub>s</sub> from the area A and wall thickness t, plus infill φ of the rest.</p>
</div>

## Try it

Drop an STL below, or start with the 20 mm cube. The JavaScript is a port of the Python tool, and a script in this site's repository compares the two on 300 random files, binary and ASCII: boxes and spheres, alone or together, some of them hollow, inside out or with a triangle missing.

<div class="calc" data-calc="stl"><p>The estimator needs JavaScript. <code>python stlcost.py part.stl</code> gives the same numbers.</p></div>

## Verification

The tests check exact volumes and areas of boxes, that moving a part doesn't change its volume, that hollows and parts written inside out are counted right, that a mesh with a missing or turned triangle is reported, that ASCII and binary files of the same mesh give the same result, that thin shells and solid parts are both handled, and that the estimate scales with the number of copies.

## Limits

It doesn't see support material, bridges or travel moves, and one volumetric rate can't capture how a printer slows down on small layers. It doesn't merge parts that overlap, so the volume they share counts twice; it only tells you that there is more than one part. When a mesh isn't watertight, or faces lie on top of each other, it warns you, but it doesn't repair the mesh.
