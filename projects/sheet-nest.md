---
layout: project
permalink: /projects/sheet-nest/
title: sheet-nest
tag: Laser & CNC · optimisation · Python
description: "How many parts fit on the sheet? It nests DXF parts by their real shape, so brackets interlock and small parts go into the openings of large ones, and gives the sheet back as a DXF. You can use your own files here; they never leave your browser."
image: /assets/covers/sheet-nest.jpg
repo: sheet-nest
post: /blog/2026/12/nesting-with-big-integers/
calc: nest
calc_needs: dxf
facts:
  - label: Example batch
    value: "26 % less sheet"
  - label: Reads and writes
    value: "DXF, true arcs"
  - label: Best known results
    value: "7–13 % longer on most"
  - label: Tests
    value: "33, in CI"
---

## The problem

Sheet metal is paid for by the kilogram, and everything between the parts goes to scrap. The quick way to lay out a batch is to treat every part as a rectangle. That wastes the inside of every L-shape, half of every triangle and the opening of every frame. Nesting by the true shape gets that back, but the obvious way to do it, testing polygons against each other at many positions, is slow and easily goes wrong at the edges.

## Try it

The example is a batch of 103 parts for a 3 mm steel sheet. Change the quantities, or add your own DXF files and download the result. The search runs in your browser and keeps improving the layout while you watch. The JavaScript is a port of the Python library; a script in this site's repository runs 400 random jobs through both, 100 of them from DXF files, and every part lands in exactly the same place.

<div class="calc" data-calc="nest"><p>The page needs JavaScript. <code>python -m sheetnest frame.dxf:5 washer.dxf:30 --width 1000 --out nested</code> does the same.</p></div>

## Method

Each part is put on a grid of cells, and a cell counts as occupied if any point of the part, grown by half the gap, touches it. If the cells of two parts don't overlap, the parts are at least one gap apart. The grid can waste up to a cell per contact, but it never lets two parts touch.

Each row of the sheet is one long integer, one bit per cell. Shifting and combining whole rows shows where a part would hit something, for all positions at once.

Every part goes to the lowest free place, then the leftmost, in the rotation that ends lowest. Openings need no special case, because they are free cells like any other. The order of the parts matters a lot, so the program tries four sorted orders first. Then it keeps moving parts in the order or forcing a rotation, and keeps what isn't worse.

<div class="eqs">
<div class="eq" data-tex="B_x = \bigvee_{r}\ \bigvee_{s=f_r}^{f_r+n_r-1} \left(R_{y+r} \gg s\right)"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>B</mi><mi>x</mi></msub><mo>=</mo><munder><mo>⋁</mo><mi>r</mi></munder><mtext> </mtext><munderover><mo>⋁</mo><mrow><mi>s</mi><mo>=</mo><msub><mi>f</mi><mi>r</mi></msub></mrow><mrow><msub><mi>f</mi><mi>r</mi></msub><mo>+</mo><msub><mi>n</mi><mi>r</mi></msub><mo>−</mo><mn>1</mn></mrow></munderover><mrow><mo fence="true">(</mo><msub><mi>R</mi><mrow><mi>y</mi><mo>+</mo><mi>r</mi></mrow></msub><mo>≫</mo><mi>s</mi><mo fence="true">)</mo></mrow></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Forbidden positions for a part at height y: every row R of the sheet, shifted by each cell of the part's run in that row (from f<sub>r</sub>, n<sub>r</sub> cells long), combined with OR. A bit that stays 0 is a free place.</p>
</div>

<figure>
  <img src="/assets/projects/sheet-nests.png" alt="The same 103 parts nested as bounding boxes, using 2132 mm of sheet, and as true shapes, using 1588 mm" width="1200" height="1140" loading="lazy">
  <figcaption>The same batch and the same search. The only difference is whether a part is a rectangle or its real shape.</figcaption>
</figure>

## The worked example

| | Sheet length used | Utilisation | Steel |
|---|---|---|---|
| Bounding boxes | 2132 mm | 49.7 % | 50.2 kg |
| Outlines only, openings not used | 1690 mm | 62.7 % | 39.8 kg |
| **True shapes** | **1588 mm** | **66.8 %** | **37.4 kg** |

Nesting by shape saves a quarter of the steel on this batch. Most of it comes from parts interlocking; the openings of the frames and flanges give another 6 %.

## Against published benchmarks

On ten sets from the ESICUP collection used in research on this problem, the result is 7 to 13 % longer than the best length known for seven of them and 20 % for one, after 6 to 40 seconds of plain Python. The records come from [sparrow](https://github.com/JeroenGar/sparrow), a specialised solver written in Rust. The last two sets are jigsaws, where every piece has exactly one right place; there it is 30 to 36 % off, because a lowest-leftmost search is the wrong tool for a jigsaw. The full table is in the [README](https://github.com/tunassahin/sheet-nest#against-published-benchmarks).

## Verification

The finished nest is checked by a separate function that knows nothing about the grid and measures the exact distances between the polygons. On random jobs it never finds a gap or a margin below what was asked. The function itself is compared with [Shapely](https://shapely.readthedocs.io), an independent geometry library, on 300 random pairs of parts. Until 28 December 2026 it missed about half of the overlaps; [what was wrong](/mistakes/). Every cell of 25 random parts is compared with its exact distance to the polygon, and the shifted-integer search gives the same place as trying every position. A nested DXF, read back by [dxf-check](/projects/dxf-check/), has the right number of parts, no issues and the same total cut length.

## Limits

A drawing with a curve that can't be read is refused, because the part would be cut without it. Without a gap, parts can share an edge, and that edge is then in the drawing twice. The grid is 1/400 of the sheet, 2.5 mm on a 1000 mm sheet, and rotations come in steps. It minimises sheet and nothing else: no common-line cutting, no lead-ins, no rules against heat or tipping parts. A part nested in an opening has to be cut before the part around it. For production volumes, use a dedicated nesting program.

Two things would help most: pushing the parts together at the end, to win back what the grid wastes, and starting from a sheet that has already been cut into.
