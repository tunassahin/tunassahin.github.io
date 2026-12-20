---
layout: project
permalink: /projects/heat-sink-cfd/
title: heat-sink-cfd
tag: CFD · heat transfer · Python
description: "How far apart should heat-sink fins be? A finite-volume solver for the flow and heat in one fin gap, checked against exact results and then swept over the spacing to find the gap that removes the most heat."
image: /assets/covers/heat-sink-cfd.jpg
repo: heat-sink-cfd
post: /blog/2026/12/heat-sink-fin-spacing/
facts:
  - label: Optimum at 20 Pa
    value: "1.47 mm gap"
  - label: vs. scaling law
    value: "~12 % wider"
  - label: Heat lost with estimate
    value: "under 3 %"
  - label: f·Re check
    value: "95.99 (exact 96)"
---

## The problem

Every plate-fin heat sink, on a CPU, a power supply or an LED driver, hides the same design question. Close fins give a lot of surface, but the fan can barely push air through the narrow gaps. Wide fins let the air through, but most of it rushes down the middle without touching a fin. Somewhere in between is the gap that removes the most heat.

## Method

The flow and temperature in **one gap** are solved with a from-scratch finite-volume marching solver: steady, laminar, parabolized Navier–Stokes and energy equations. This is accurate for slender channels at the Reynolds numbers heat sinks run at (Re ≈ 400–600 here).

- At every station the pressure gradient is solved together with the velocity profile, so the mass flow is conserved exactly.
- A secant iteration finds the inlet velocity that gives the fan's pressure drop.
- Heat per gap × the number of gaps that fit in the base gives the heat sink's total.

## Validation first

| Check | CFD | Reference |
|---|---|---|
| Fully developed friction, f·Re | **95.99** | 96 (exact) |
| Fully developed Nusselt number, isothermal walls | **7.540** | 7.541 (exact) |
| Entrance length, L<sub>h</sub> / (D<sub>h</sub> Re) | **0.0108** | ≈ 0.011 (Shah & London) |
| Grid convergence | Δq = 0.03 % | — |

## The answer

For a 50 × 50 mm heat sink with fins at 340 K and air at 300 K:

| Fan Δp | Optimum gap (CFD) | Scaling estimate | Fins across 50 mm | Heat lost with the estimate |
|---|---|---|---|---|
| 5 Pa | **2.06 mm** | 1.83 mm | 24 | 2.6 % |
| 10 Pa | **1.73 mm** | 1.54 mm | 29 | 2.8 % |
| 20 Pa | **1.47 mm** | 1.30 mm | 34 | 2.7 % |

<figure>
  <img src="/assets/projects/heat-sink-study.png" alt="Heat removed versus fin gap for three fan pressures, with the CFD optimum and the scaling estimate; validation of friction and Nusselt number" width="1320" height="528" loading="lazy">
  <figcaption>Left: heat removed vs. fin gap for three fan pressures, with the CFD optimum (●) and the Bejan &amp; Sciubba estimate. Right: local friction and Nusselt number converge to the exact fully developed values.</figcaption>
</figure>

The CFD optimum is about 12 % wider than the classic scaling estimate. But the curve is flat near the peak, so using the estimate costs less than 3 % of the heat. That is the practical result: the estimate is a good starting point, and the CFD tells you how much margin you have.

## Limitations

- Fins are at the base temperature (efficiency 1) and have zero thickness, the classical optimisation setting. The next step is a fin-conduction model so thickness and material matter.
- Laminar, developing flow only, with no bypass around the heat sink and a fixed pressure drop instead of a fan curve.
