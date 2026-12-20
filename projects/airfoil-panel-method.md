---
layout: project
permalink: /projects/airfoil-panel-method/
title: airfoil-panel-method
tag: Aerodynamics · Python
description: "A small, readable cousin of XFOIL, written from scratch: a vortex panel method for lift and an integral boundary layer for drag, each checked against an exact or experimental reference."
image: /assets/covers/airfoil-panel-method.jpg
repo: airfoil-panel-method
post: /blog/2026/12/airfoil-panel-method/
facts:
  - label: Lift vs exact
    value: "0.02 % error"
  - label: Drag vs wind tunnel
    value: "+7 % (NACA 0012)"
  - label: Tests
    value: "17, in CI"
  - label: Stack
    value: "Python · NumPy"
---

## The problem

Tools like XFOIL give the lift and drag of a wing section in a second, but it's easy to use them as a black box. I wanted to know what such a tool does inside, so I built a compact version myself, where every step can be checked against something independent.

## Method

**Lift: a linear-strength vortex panel method.** The airfoil surface is split into *N* straight panels. Each one carries a vortex sheet whose strength varies linearly along the panel and stays continuous at the nodes. The flow must be tangent to the surface at each panel midpoint. The **Kutta condition** (γ₁ + γ<sub>N+1</sub> = 0) closes the linear system. Lift comes from the total circulation, and integrating the surface pressure gives the same number as a cross-check.

**Drag: an integral boundary layer.** Starting from the stagnation point, each surface is marched separately along the inviscid edge velocity:

- **Laminar part:** Thwaites' method with the Cebeci–Bradshaw closures.
- **Transition:** Michel's criterion, a laminar separation bubble, or a user-imposed trip.
- **Turbulent part:** Head's entrainment method with the Ludwieg–Tillmann skin-friction law, integrated with RK4.
- **Drag:** the Squire–Young formula, applied at the trailing edge of each surface.

<figure>
  <img src="/assets/projects/airfoil-naca2412.png" alt="NACA 2412 analysis: pressure coefficient, boundary-layer growth, lift curve and drag polar" width="1430" height="975" loading="lazy">
  <figcaption>NACA 2412, Re = 3 × 10⁶. Top: pressure coefficient at 4° and boundary-layer growth on each surface, with the transition points dotted. Bottom: lift curve against thin-airfoil theory, and the drag polar. Angles of 6° and above are left out because the code predicts turbulent separation there. CI regenerates the figure on every change to the solver.</figcaption>
</figure>

## Results

The inviscid part is validated against the **exact conformal-map solution of a Kármán–Trefftz airfoil**, which has a closed-form pressure distribution. The boundary layer is validated against flat-plate theory and wind-tunnel data.

| Check | Reference | This code |
|---|---|---|
| Lift, Kármán–Trefftz airfoil, 4°, 200 panels | exact C<sub>l</sub> = 0.8682 | 0.8680 (0.02 %) |
| Lift slope, NACA 0012 | ≈ 0.120 /° | 0.121 /° |
| Zero-lift angle, NACA 2412 | thin-airfoil theory −2.08° | −2.16° |
| Laminar flat-plate drag | Blasius | +1.0 % |
| Turbulent flat-plate drag, Re = 10⁷ | Prandtl | −4 % |
| NACA 0012 drag, 0°, Re = 6 × 10⁶ | Abbott & von Doenhoff ≈ 0.0057 | 0.0061 (+7 %) |

<figure>
  <img src="/assets/projects/airfoil-validation.png" alt="Validation plots: panel method against the exact Kármán–Trefftz solution, lift error against panel count, and flat-plate drag against Blasius and Prandtl" width="1950" height="572" loading="lazy">
  <figcaption>Left: the panel method against the exact Kármán–Trefftz pressure distribution. Middle: the lift error falls with panel count at an observed order of about 1.9. Right: flat-plate skin-friction drag against Blasius (laminar) and Prandtl (turbulent).</figcaption>
</figure>

## Limits, stated up front

The boundary layer doesn't feed back into the potential flow (one-way coupling). So lift is the inviscid value, typically a few percent above experiment, and the code can't predict maximum lift or stall. When the trailing edge separates, the code flags it, and those points are dropped from the polar. The flow is also incompressible only, and Michel's criterion assumes a quiet free stream.

The next step is **viscous–inviscid interaction**: feeding the displacement thickness back into the panel method as a transpiration velocity, so the code can capture lift loss and the onset of stall.
