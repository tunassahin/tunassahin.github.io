---
image: /assets/covers/heat-sink-cfd.jpg
title: "How far apart should heat-sink fins be?"
description: "For a given fan pressure there is one best gap between the fins. The textbook estimate comes out about 10 % too narrow, and still loses less than 3 % of the heat."
tags: [CFD, heat transfer, design]
---

Whoever designs a plate-fin heat sink, for a CPU, a power supply or an LED driver, has to decide how far apart the fins should be.

Put them close together and there is a lot of surface, but the fan can barely push air through the narrow gaps. Spread them out and the air flows easily, but most of it goes down the middle without touching a fin. Somewhere in between is a gap that removes the most heat. I wanted the number, so I built a small CFD study: [heat-sink-cfd](https://github.com/tunassahin/heat-sink-cfd).

![heat sink design study](https://raw.githubusercontent.com/tunassahin/heat-sink-cfd/main/docs/heat_sink.png)

## Trust the solver first

The gap between two fins is a 2D channel where velocity and temperature develop together from the inlet. I solve it with a finite-volume marching scheme for the parabolized Navier–Stokes and energy equations, with the pressure gradient solved at every station so mass is conserved exactly.

Before I use it for design, it has to get the known cases right. Far downstream, flow between parallel plates becomes fully developed, and theory gives exact values for friction and heat transfer:

| Check | CFD | Exact / classic |
|---|---|---|
| Friction, f·Re | 95.99 | 96 |
| Nusselt number, isothermal walls | 7.540 | 7.541 |
| Entrance length, L_h / (D_h Re) | 0.0108 | ≈ 0.011 |

Doubling the grid changes the heat by 0.03 %. That is good enough for me.

## The answer

For a 50 × 50 mm heat sink with fins at 340 K and air entering at 300 K:

| Fan pressure | Best fin gap | Fins across 50 mm |
|---|---|---|
| 5 Pa | 2.04 mm | 24 |
| 10 Pa | 1.72 mm | 29 |
| 20 Pa | 1.44 mm | 35 |

A stronger fan pushes the optimum to tighter gaps, because it can afford to drive air through narrower channels.

## How good is the back-of-the-envelope answer?

There is a well-known scaling estimate for this problem (Bejan & Sciubba, 1992). The CFD optimum is **11 % wider** than the estimate. That sounds like a lot, but the curve is flat near its peak, so a heat sink built with the estimated gap loses **under 3 %** of the heat.

So the quick formula is a good place to start. The simulation adds two things: how much you lose by using it, and that you should go a little wider if you can.

## What this model leaves out

The fins here conduct perfectly (efficiency 1) and have zero thickness, and the fan delivers a fixed pressure instead of following a fan curve. I want to add those three next, and each one will move the optimum. The code, the tests and the figure are on [GitHub](https://github.com/tunassahin/heat-sink-cfd).

**Correction, 26 December 2026.** The table used to say 2.06, 1.73 and 1.47 mm, and the text said 12 %. I had looked for the peak with one curve through widely spaced points, and it came out up to 2 % too wide. The program now looks again with finer steps around the best point.
