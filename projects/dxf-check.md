---
layout: project
permalink: /projects/dxf-check/
title: dxf-check
tag: Laser & CNC · geometry · Python
description: "Will this DXF cut? Open outlines, lines drawn twice, holes too small for the sheet and webs too narrow, found before the file reaches the laser, with a cutting order and a time estimate. Drop your own file on this page; it never leaves your browser."
image: /assets/covers/dxf-check.jpg
repo: dxf-check
calc: dxf
facts:
  - label: Reads
    value: "lines, arcs, circles, polylines"
  - label: Finds
    value: "9 kinds of issue"
  - label: Geometry
    value: "exact, arcs included"
  - label: Tests
    value: "31, in CI"
---

## The problem

A DXF that opens fine in a viewer can still be wrong for the machine. A slot with a 0.2 mm gap cuts, but the slug never drops out. A line exported twice is cut twice and burns the edge. A 2.5 mm hole in 3 mm steel is unlikely to come out clean, and a 2 mm web next to it can warp. None of this shows until the sheet is on the bed, so the check belongs before the file is sent.

## Method

- **Reading the file.** The reader is written from the DXF reference and has no dependencies: LINE, ARC, CIRCLE, LWPOLYLINE with bulges and the older 2D POLYLINE, from model space, in any of the common units. Arcs written with a flipped extrusion are mirrored back. SPLINE, TEXT, blocks and paper space are reported, not guessed.
- **Contours.** Edge ends within 0.01 mm become one node. Zero-length edges and exact duplicates are set aside and reported, partial overlaps of lines and of arcs on one circle are measured, and contours are traced through nodes where exactly two edges meet.
- **Parts and holes.** Closed contours are nested by a point-in-polygon test. Even depth is a part's outline, odd depth a hole, so a disc left inside a ring counts as a part of its own. Two outlines that cross, such as a hole that runs over an edge, are reported; ones that only touch are not.
- **Holes and webs.** A hole should be at least about the sheet thickness, and so should the web between two cuts. Circles are measured by diameter, other holes by 4A/P, webs as the smallest distance between two contours. Both limits are rules of thumb you can change.
- **Time.** Holes are cut before the outline around them, then the head moves to the nearest pierce point. Time = cut length ÷ speed + pierces × pierce time + travel ÷ rapid speed.

Lengths, areas and bounding boxes are exact for arcs. Arcs become polygons, within 0.01 mm, only for the nesting and the web widths.

<div class="eqs">
<div class="eq" data-tex="A = \frac{1}{2}\sum_{\text{lines}} \left(x_0 y_1 - x_1 y_0\right) + \frac{1}{2}\sum_{\text{arcs}} \left[c_x (y_1 - y_0) - c_y (x_1 - x_0) + r^2 \theta\right]"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>A</mi><mo>=</mo><mfrac><mn>1</mn><mn>2</mn></mfrac><munder><mo>∑</mo><mtext>lines</mtext></munder><mrow><mo fence="true">(</mo><msub><mi>x</mi><mn>0</mn></msub><msub><mi>y</mi><mn>1</mn></msub><mo>−</mo><msub><mi>x</mi><mn>1</mn></msub><msub><mi>y</mi><mn>0</mn></msub><mo fence="true">)</mo></mrow><mo>+</mo><mfrac><mn>1</mn><mn>2</mn></mfrac><munder><mo>∑</mo><mtext>arcs</mtext></munder><mrow><mo fence="true">[</mo><msub><mi>c</mi><mi>x</mi></msub><mo stretchy="false">(</mo><msub><mi>y</mi><mn>1</mn></msub><mo>−</mo><msub><mi>y</mi><mn>0</mn></msub><mo stretchy="false">)</mo><mo>−</mo><msub><mi>c</mi><mi>y</mi></msub><mo stretchy="false">(</mo><msub><mi>x</mi><mn>1</mn></msub><mo>−</mo><msub><mi>x</mi><mn>0</mn></msub><mo stretchy="false">)</mo><mo>+</mo><msup><mi>r</mi><mn>2</mn></msup><mi>θ</mi><mo fence="true">]</mo></mrow></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Exact area of a contour of lines and arcs (centre c, radius r, signed sweep θ), from the boundary integral ½∮(x dy − y dx).</p>
<div class="eq" data-tex="\theta = 4 \arctan b, \qquad r = \frac{c}{2 \left|\sin(\theta/2)\right|}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>θ</mi><mo>=</mo><mn>4</mn><mi>arctan</mi><mo>⁡</mo><mi>b</mi><mo separator="true">,</mo><mspace width="2em"/><mi>r</mi><mo>=</mo><mfrac><mi>c</mi><mrow><mn>2</mn><mrow><mo fence="true">∣</mo><mi>sin</mi><mo>⁡</mo><mo stretchy="false">(</mo><mi>θ</mi><mi mathvariant="normal">/</mi><mn>2</mn><mo stretchy="false">)</mo><mo fence="true">∣</mo></mrow></mrow></mfrac></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">A polyline bulge b over a chord of length c gives the arc's sweep and radius.</p>
</div>

## Try it

Drop a DXF below, or start with the example: a 160 × 90 mm bracket in its first draft, with four mistakes in it. Switch to the fixed version, change the sheet, or turn on the cutting order. The JavaScript is a port of the Python tool, and a script in this site's repository runs both on 300 random drawings (outlines, holes, slots with gaps, crossing outlines, duplicates, other units) and checks they agree on every length, area, issue and the cutting order.

<div class="calc" data-calc="dxf"><p>The check needs JavaScript. <code>python -m dxfcheck part.dxf -t 3</code> gives the same report.</p></div>

## Cutting speeds

The material presets are example speeds for a 1.5 kW fibre laser, from the low end of published vendor cut charts: mild steel with oxygen, stainless and aluminium with nitrogen, interpolated as a power law between the listed thicknesses. They give a sense of scale, not your machine's time. Type the speed from your own cut chart into the cutting-speed field and the estimate follows it.

## Verification

The test drawings are written with ezdxf, an independent DXF library, so the reader is checked on files it didn't write. A plate with holes, a rounded rectangle, a clockwise slot with negative bulges and the same slot drawn as lines and arcs all give their exact area, perimeter and bounding box. On 20 random polylines, the area agrees with arcs built by ezdxf's own bulge conversion to 1e-7. Each issue is triggered just above and just below its limit, and moving or rotating a part changes nothing.

## Limits

It doesn't find an outline that crosses itself, and a line that ends in the middle of another isn't joined to it. Splines and ellipses are reported, not cut, and blocks are not exploded. The time leaves out acceleration in corners, so parts with many short segments take longer than the estimate; [gcode-check](/projects/gcode-check/) plans the motion of the finished program, corners included.

## What's next

- Exploding block INSERTs and flattening splines
- Kerf compensation for parts that must fit together
- A batch mode that checks a whole folder before it goes to the machine
