---
image: /assets/covers/heat-sink-cfd.jpg
title: "How far apart should heat-sink fins be?"
description: "A practical CFD design question with a clean answer: for a given fan pressure there is an optimum fin gap. The textbook estimate picks a gap about 12 % too narrow, yet still gets within 3 % of the best possible heat removal."
tags: [CFD, heat transfer, design]
---

Every plate-fin heat sink — on a CPU, a power supply, an LED driver — hides the same design question: **how far apart should the fins be?**

Put them close together and you get a lot of surface area, but the fan can barely push air through the narrow gaps. Spread them out and the air flows easily, but most of it rushes down the middle without ever touching a fin. Somewhere in between is a gap that removes the most heat. I wanted the actual number, so I built a small CFD design study: [heat-sink-cfd](https://github.com/tunassahin/heat-sink-cfd).

![heat sink design study](https://raw.githubusercontent.com/tunassahin/heat-sink-cfd/main/docs/heat_sink.png)

## Trust the solver first

The gap between two fins is a 2D channel where velocity and temperature develop together from the inlet. I solve it with a finite-volume marching scheme for the parabolized Navier–Stokes and energy equations, with the pressure gradient solved at every station so mass is conserved exactly.

Before using it for design, it has to reproduce what we know exactly. Far downstream, flow between parallel plates becomes fully developed, and theory gives two clean numbers:

| Check | CFD | Exact / classic |
|---|---|---|
| Friction, f·Re | 95.99 | 96 |
| Nusselt number, isothermal walls | 7.540 | 7.541 |
| Entrance length, L_h / (D_h Re) | 0.0108 | ≈ 0.011 |

Doubling the grid changes the heat by 0.03 %. That is good enough to design with.

## The answer

For a 50 × 50 mm heat sink with fins at 340 K and air entering at 300 K:

| Fan pressure | Best fin gap | Fins across 50 mm |
|---|---|---|
| 5 Pa | 2.06 mm | 24 |
| 10 Pa | 1.73 mm | 29 |
| 20 Pa | 1.47 mm | 34 |

A stronger fan pushes the optimum to tighter gaps, because it can afford to drive air through narrower channels.

## How good is the back-of-the-envelope answer?

There is a well-known scaling estimate for this problem (Bejan & Sciubba, 1992). The CFD optimum comes out about **12 % wider** than the estimate. That sounds like a lot — but the curve is flat near its peak, so building the heat sink at the estimated gap costs **under 3 %** of the heat.

That is exactly the kind of result I find useful in practice: the quick formula is a perfectly good starting point, and the simulation tells you how much margin you really have — and which way to adjust if you can.

## What this model leaves out

The fins here conduct perfectly (efficiency 1) and have zero thickness, and the fan delivers a fixed pressure instead of following a fan curve. Those are the next three things to add, and each one will move the optimum — which is exactly why it is worth computing rather than guessing. The code, tests and figure are all on [GitHub](https://github.com/tunassahin/heat-sink-cfd).
