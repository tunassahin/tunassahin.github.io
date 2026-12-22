---
date: 2026-12-22 20:00:00 +0100
image: /assets/covers/sheet-nest.jpg
title: "A quarter less steel: nesting sheet parts with very long integers"
description: "The same 103 parts take 2132 mm of sheet as rectangles and 1588 mm as their real shapes. How to test every position of a part at once, why the grid is allowed to waste space but never to lie, and how far this is from the state of the art."
tags: [manufacturing, laser cutting, optimisation]
---

When you cut parts from sheet metal, you pay for the whole sheet. What is left between the parts is scrap. So before anything is cut, someone has to answer a puzzle: how do you place the parts so that they use as little sheet as possible?

The quick answer is to draw a rectangle around every part and pack the rectangles. It works, and it wastes the inside of every L-bracket, half of every triangle and the window of every frame. I wanted to know how much that costs, so I built [sheet-nest](/projects/sheet-nest/).

## The batch

Seven different parts, 103 pieces in total: frames, brackets, gussets, flanges, hooks, washers and tabs, in 3 mm steel. The sheet is 1000 mm wide, with at least 3 mm between parts and 10 mm at the edges.

| | Sheet length used | Steel |
|---|---|---|
| Rectangles | 2132 mm | 50.2 kg |
| Real outlines, windows not used | 1690 mm | 39.8 kg |
| **Real shapes** | **1588 mm** | **37.4 kg** |

That is 12.8 kg of steel, a quarter of the total, for the same parts. Most of it comes from brackets and gussets that interlock. Putting small parts into the windows of large ones gives another 6 %.

![The same 103 parts nested as rectangles and as real shapes](/assets/projects/sheet-nests.png)

## A row of the sheet is one number

The slow part of nesting is a question that is asked thousands of times: *if I put this part here, does it hit anything?* Testing polygon against polygon at every possible position is a lot of geometry, and it goes wrong exactly where it matters, when two edges nearly touch.

So the program puts everything on a grid, like pixels, and stores **each row of the sheet as one long integer**. A bit is 1 if that cell is taken and 0 if it is free. Now the question changes. Take a row, shift it by one cell and combine it with itself using OR: a 0 that survives means there are two free cells next to each other. Repeat this for every cell of the part and every row it covers, and the zeros that are left are all the positions where the part fits.

One set of shifts answers the question for the whole width of the sheet, instead of one position at a time. Python helps here in an unusual way: its integers can be as long as you like, so a row of 400 cells needs no special library.

## The grid may waste, but it may not lie

A grid is an approximation, and an approximation that says "these parts don't touch" when they do would ruin a sheet. So the rounding goes only one way. Before a part is put on the grid, it is grown by half the gap, and a cell counts as taken if the grown part touches **any** point of it. If the cells of two parts don't overlap, the real parts are at least one full gap apart.

The price is wasted space, up to one cell (2.5 mm here) per contact. You can see it in the result: I asked for 3 mm between parts, and the smallest gap in the finished nest is 4.65 mm. That number comes from a separate function that knows nothing about the grid and measures the real distance between the polygons. I trust the nest because of that check, not because of the grid.

## Lowest first, then search

Each part goes to the lowest free place, and to the leftmost one if there are several. This simple rule depends completely on the order of the parts. Sorting them by size gives 1675 mm. Then the search takes over: it moves a part in the order or forces a rotation, nests everything again and keeps the change if the result isn't worse. After 1000 steps it reaches 1588 mm.

## How good is it, really?

Comparing with rectangles is comparing with an easy opponent. Researchers have shared test sets for this problem for decades, so I ran ten of them and compared with the best results known. On seven of the ten sets my nests are **7 to 13 % longer than the record**, on one 20 %, and on two jigsaw puzzles 30 to 36 %. The records come from [sparrow](https://github.com/JeroenGar/sparrow), a specialised solver written in Rust.

The jigsaws are the interesting failure. Every piece has exactly one right place there, and a rule that always takes the lowest free spot has no reason to find it. More search steps don't fix that; it needs a different method.

For a real production line I would use a dedicated nesting program. For a small batch, going from rectangles to real shapes is the big step, and the last 10 % is where the hard research is.

You can [try it with your own DXF files](/projects/sheet-nest/). They are read in the browser and never uploaded, and the finished nest can be downloaded as a DXF. It also reads splines, ellipses and blocks, through [dxf-check](/projects/dxf-check/).
