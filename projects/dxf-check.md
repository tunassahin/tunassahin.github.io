---
layout: project
permalink: /projects/dxf-check/
title: dxf-check
tag: Laser & CNC · geometry · Python
description: "Will this DXF cut? It finds open outlines, lines drawn twice, holes too small for the sheet, webs too narrow and numbers that don't match the drawing before the laser does, and estimates the cutting time. You can check your own file here; it never leaves your browser."
image: /assets/covers/dxf-check.jpg
repo: dxf-check
doi: 10.5281/zenodo.25667456
post: /blog/2026/12/the-number-and-the-line/
calc: dxf
facts:
  - label: Reads
    value: "lines, arcs, polylines, splines, ellipses, blocks"
  - label: Finds
    value: "14 kinds of issue"
  - label: Geometry
    value: "arcs exact, curves to 0.001 mm"
  - label: Tests
    value: "167, in CI"
---

## The problem

A DXF that opens fine in a viewer can still be wrong for the machine. A slot with a 0.2 mm gap cuts, but the slug may never drop out. A line exported twice is often cut twice, which burns the edge. A 2.5 mm hole in 3 mm steel is unlikely to come out clean, and a 2 mm web next to it can warp. You see none of this until the sheet is on the bed.

## Method

The reader is written from the DXF reference and has no dependencies. It takes LINE, ARC, CIRCLE, LWPOLYLINE with bulges, the older 2D POLYLINE, ELLIPSE and SPLINE, from model space, in any of the common units. Arcs written with a flipped extrusion are mirrored back. Text, hatches and paper space are listed in the report and left out. A block is a drawing inside the drawing. Each insert is exploded with its turn, mirror and scale, in rows and columns, and inside other blocks. If the scale is different in x and y, circles turn into ellipses.

A cutting head follows lines and arcs, so splines and ellipses have to become arcs. They are cut into Bézier pieces, and each piece is replaced by two arcs that share a tangent. Pieces are halved until the arcs are within 0.001 mm of the curve. The outline has no kinks, and a circle that was exported as a spline becomes one circle again.

Edge ends within 0.01 mm become one node, and contours are traced through nodes where exactly two edges meet. Zero-length edges and exact duplicates are set aside and reported, and partial overlaps are measured. Closed contours are then sorted into parts and holes by how deep they are nested, so a disc left inside a ring counts as a part of its own. Two outlines that cross by more than 0.01 mm, such as a hole that runs over an edge, are reported; ones that only touch are not. A file with nothing to cut, or one that stops before its end mark, is reported as well.

A hole should be at least about the sheet thickness, and so should the web between two cuts. Circles are measured by diameter, other holes by 4A/P, webs as the smallest distance between two contours. Both limits are rules of thumb and you can change them.

The machine follows the lines, and people read the numbers. In a DXF the two can part: somebody types 50 over a length that is drawn 60, leaves a number out, or uses a dimension style that multiplies every length. So each linear, radius and diameter dimension is compared with what is drawn there. A text such as "see note" is counted and left alone. It ran on 43 public test drawings with 497 dimensions. 477 of them could be compared with ezdxf, an independent library, and the lengths agree; where the two points lie at different heights, the flat length counts. One number was wrong: 5.35, where 53.5 mm is drawn.

Holes are cut before the outline around them, then the head moves to the nearest pierce point. The time is cut length ÷ speed + pierces × pierce time + travel ÷ rapid speed.

Lengths, areas, bounding boxes and crossings are calculated from the lines and arcs themselves, and those are within 0.001 mm of a spline or an ellipse. Arcs become polygons, within 0.01 mm, only for the nesting and the web widths.

<div class="eqs">
<div class="eq" data-tex="A = \frac{1}{2}\sum_{\text{lines}} \left(x_0 y_1 - x_1 y_0\right) + \frac{1}{2}\sum_{\text{arcs}} \left[c_x (y_1 - y_0) - c_y (x_1 - x_0) + r^2 \theta\right]"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>A</mi><mo>=</mo><mfrac><mn>1</mn><mn>2</mn></mfrac><munder><mo>∑</mo><mtext>lines</mtext></munder><mrow><mo fence="true">(</mo><msub><mi>x</mi><mn>0</mn></msub><msub><mi>y</mi><mn>1</mn></msub><mo>−</mo><msub><mi>x</mi><mn>1</mn></msub><msub><mi>y</mi><mn>0</mn></msub><mo fence="true">)</mo></mrow><mo>+</mo><mfrac><mn>1</mn><mn>2</mn></mfrac><munder><mo>∑</mo><mtext>arcs</mtext></munder><mrow><mo fence="true">[</mo><msub><mi>c</mi><mi>x</mi></msub><mo stretchy="false">(</mo><msub><mi>y</mi><mn>1</mn></msub><mo>−</mo><msub><mi>y</mi><mn>0</mn></msub><mo stretchy="false">)</mo><mo>−</mo><msub><mi>c</mi><mi>y</mi></msub><mo stretchy="false">(</mo><msub><mi>x</mi><mn>1</mn></msub><mo>−</mo><msub><mi>x</mi><mn>0</mn></msub><mo stretchy="false">)</mo><mo>+</mo><msup><mi>r</mi><mn>2</mn></msup><mi>θ</mi><mo fence="true">]</mo></mrow></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Exact area of a contour of lines and arcs (centre c, radius r, signed sweep θ), from the boundary integral ½∮(x dy − y dx).</p>
<div class="eq" data-tex="\theta = 4 \arctan b, \qquad r = \frac{c}{2 \left|\sin(\theta/2)\right|}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>θ</mi><mo>=</mo><mn>4</mn><mi>arctan</mi><mo>⁡</mo><mi>b</mi><mo separator="true">,</mo><mspace width="2em"/><mi>r</mi><mo>=</mo><mfrac><mi>c</mi><mrow><mn>2</mn><mrow><mo fence="true">∣</mo><mi>sin</mi><mo>⁡</mo><mo stretchy="false">(</mo><mi>θ</mi><mi mathvariant="normal">/</mi><mn>2</mn><mo stretchy="false">)</mo><mo fence="true">∣</mo></mrow></mrow></mfrac></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">A polyline bulge b over a chord of length c gives the arc's sweep and radius.</p>
</div>

## Try it

Drop a DXF below, or start with the example: a 160 × 90 mm bracket in its first draft, with four mistakes in it. Switch to the fixed version, to a cover plate drawn with a spline, an ellipse and blocks, or to a drilled plate with a wrong number on it, change the sheet, or turn on the cutting order. The JavaScript is a port of the Python tool, and a script in this site's repository runs both on 500 random drawings (outlines, holes, slots with gaps, crossing outlines, duplicates, splines, ellipses, nested blocks, dimensions, other units) and checks they agree on every length, area, issue and the cutting order.

<div class="calc" data-calc="dxf"><p>The check needs JavaScript. <code>dxfcheck part.dxf -t 3</code> gives the same report.</p></div>

## Use it from Claude

Claude can also call this check itself. Give it a DXF and the sheet thickness, and it answers from the report instead of guessing from the drawing. In Claude Code it takes one command:

```bash
claude mcp add dxf-check -- \
  uvx --python 3.12 "dxfcheck[mcp]" mcp
```

It runs on your own computer and only reads the file you name, but the report goes to Claude. The steps for Claude Desktop are in the [README](https://github.com/tunassahin/dxf-check#use-it-from-claude).

The tool is listed in the [MCP Registry](https://registry.modelcontextprotocol.io/?q=dxf-check) as `io.github.tunassahin/dxf-check`, and the package is [on PyPI](https://pypi.org/project/dxfcheck/): `pip install dxfcheck` for the command line and Python, with no dependencies. Since 28 December 2026 it is also in [Awesome-AECO](https://github.com/awesome-aeco/Awesome-AECO/pull/189), a list of software for architecture, engineering and construction.

## Cutting speeds

The material presets are example speeds for a 1.5 kW fibre laser, from the low end of published vendor cut charts: mild steel with oxygen, stainless and aluminium with nitrogen, interpolated as a power law between the listed thicknesses. Your machine will be different, so type the speed from your own cut chart into the cutting-speed field.

## Verification

The test drawings are written with ezdxf, an independent DXF library, so the reader is checked on files it didn't write. A plate with holes, a rounded rectangle, a clockwise slot with negative bulges and the same slot drawn as lines and arcs all give their exact area, perimeter and bounding box. On 20 random polylines, the area agrees with arcs built by ezdxf's own bulge conversion to 1e-7. 60 random splines stay within 0.001 mm of ezdxf's own evaluation of the same curve, ellipses match their known area and perimeter, and 40 blocks with random turns, mirrors and scales give the same contours as ezdxf's own explode. Each issue is triggered just above and just below its limit, and moving or rotating a part changes nothing. 600 pairs of circles cross exactly when they overlap by more than 0.01 mm, half of them within 0.05 mm of touching. On 28 December 2026 ChatGPT went through the tool for me and found seven mistakes that these tests had missed. They are fixed, and each has a test now. [What was wrong](/mistakes/).

## Limits

It doesn't find an outline that crosses itself, and a line that ends in the middle of another isn't joined to it. A spline saved with fit points only is reported, because the curve between the points is up to the CAD program; so is anything that leaves the XY plane. Two different curves on top of each other are only found when they are copies. The time leaves out acceleration in corners, so parts with many short segments take longer than the estimate; [gcode-check](/projects/gcode-check/) plans the motion of the finished program, corners included.

A dimension is compared with its own two points: if a hole moves and the dimension stays behind, the number still looks right.

It also can't check a whole folder at once yet, and it doesn't compensate for the kerf when two parts must fit together.
