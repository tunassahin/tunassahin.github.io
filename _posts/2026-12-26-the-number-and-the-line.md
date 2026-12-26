---
date: 2026-12-26 20:30:00 +0100
image: /assets/covers/the-number-and-the-line.jpg
image_alt: "A drilled plate with a row of dimensions. One of them says 50 where 60 mm is drawn, and one has no number."
title: "The drawing says 50, the laser cuts 60"
description: "The machine follows the lines of a DXF and never reads the numbers. Three ways they come apart, and what 497 dimensions in public files looked like."
tags: [DXF, laser cutting, Python]
---

This plate has five holes and clean outlines. Every line is closed, nothing is drawn twice, and a laser would cut it without a complaint.

![A 290 by 70 mm plate with five holes. The third dimension in the row says 50 although 60 mm is drawn, and the fifth has no number.](/assets/projects/numbers.png)

The third dimension says 50. The line it stands on is 60 mm long, so the hole ends up 10 mm from where the number puts it. The person who checks the paper reads 50. The machine never sees the number, it only gets the lines.

You can find it by adding the row up: 40 + 45 + 50 + 35 + 40 is 210, and the plate is 290 long. That leaves 80 for the dimension without a number, and 70 is drawn there.

## How a number comes apart from its line

A dimension in a DXF is not a piece of text. It holds the two points it measures between, and the CAD program works out the number from them. As long as nobody touches the number, it agrees with those points. There are three ways to touch it.

- Type over it. The new text is stored next to the points, and the points stay where they were. It is quicker than moving the hole, and it looks finished.
- Leave it out. In a DXF a dimension whose text is a single space shows no number at all.
- Scale it. A dimension style can multiply every length. Draw the part at half size, set the factor to 2, and the sheet shows the right numbers over a part that will come out half as big.

[dxf-check](/projects/dxf-check/) now compares the two. It measures the length between the points and reads the number next to it. If they don't agree to the decimals that are written, it says so, with the place.

## What it has to leave alone

Finding differences is the easy part. The harder part is not to complain about good drawings.

A text can say "2 x 45°", "M8" or "see note". Those are counted and left alone. "45" over 45.3 mm is only rounding, but "45.0" over 45.3 isn't. "4 x 25" can stand on one step or on all four together, so both are accepted.

The first version would also have called a public drawing wrong because some of its numbers are 25.4 times the lengths. It is drawn in inches, and those dimensions are in millimetres, which is fine.

A stretch with no dimension at all isn't reported. If you give the total and all steps but one, the last one follows, and leaving it out is normal practice.

## 497 dimensions

I wanted files that weren't made for this check, so it ran on the test drawings of five open-source DXF projects. 43 of them have dimensions it can read, 497 in all.

| The number | Dimensions |
|---|---|
| measured by the CAD program | 471 |
| typed, and it fits | 11 |
| typed, and it isn't a plain number | 14 |
| typed, and it doesn't fit | 1 |

The one that doesn't fit says 5.35 where 53.5 mm is drawn. It is in a small test file, so it may be there on purpose.

## What I don't know

The check trusts the two points of the dimension. If a hole moves and its dimension stays behind, the number still agrees with the points, and nothing is reported. A check for that was tried on the same files: about one point in six touches no line or hole that the reader follows. A warning that goes off that often is one people stop reading, so it isn't in.

And these are files that programmers use to test their software. They say nothing about how often this happens in drawings that go to a real laser, and I have no number for that. If you cut parts from other people's files, you probably know it better than I do.

You can [drop your own DXF on the page](/projects/dxf-check/#try-it), or choose the "Drilled plate" example there. The file is read in your browser and never uploaded. The code was written with Claude, and [the tests](https://github.com/tunassahin/dxf-check/blob/main/tests/test_dimensions.py) are in the repository.
