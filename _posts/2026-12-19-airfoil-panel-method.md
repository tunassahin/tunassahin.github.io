---
image: /assets/covers/airfoil-panel-method.jpg
title: "Lift is easy, drag is hard: an airfoil code from scratch"
description: "A vortex panel method gets lift within 0.02 % of an exact solution with 200 panels. Drag only appears once you add a boundary layer, and that is also where the interesting physics is."
tags: [aerodynamics, CFD, boundary layers]
---

Tools like XFOIL give you a lift and drag polar for any airfoil in a second. I use results like these without thinking much about them, so I wanted to know what actually happens inside. I wrote a small version from scratch: [airfoil-panel-method](https://github.com/tunassahin/airfoil-panel-method).

![NACA 2412 at 4 degrees](https://raw.githubusercontent.com/tunassahin/airfoil-panel-method/main/docs/naca2412_a4.png)

## Part 1: lift from potential flow

Far from the surface, the air around a wing section behaves almost like an ideal, frictionless fluid. The panel method uses this. The airfoil surface is cut into 200 short straight panels, and each panel carries a vortex sheet whose strength varies linearly along it. Two rules fix the strengths:

1. **No flow through the wall.** The velocity normal to each panel is zero at its midpoint.
2. **The Kutta condition.** The flow leaves the sharp trailing edge smoothly instead of wrapping around it.

Together that is a 201 × 201 linear system. The second rule is the one that matters. Without it, potential flow has infinitely many solutions, and the Kutta condition is what picks the circulation, and with it the lift.

**Is it right?** There is a family of airfoils (Kármán–Trefftz) for which the flow is known *exactly*, because a conformal map turns them into a circle. At 4° the exact lift coefficient is 0.8682 and the panel code gives 0.8680. Doubling the panel count cuts the error by about four, which is the second-order convergence you would expect. For NACA sections the code also matches thin-airfoil theory where it should: the NACA 2412 zero-lift angle comes out at −2.16° vs −2.08° from theory, and the small difference is the effect of thickness.

## Part 2: drag needs a boundary layer

Potential flow predicts **zero drag**. This is d'Alembert's paradox, and it is exactly true in 2D. All of the drag of a streamlined section comes from a thin viscous layer on the surface, so the code marches a boundary layer along each side, starting from the stagnation point:

- **Laminar part:** Thwaites' method, an integral relation that gives the momentum thickness from the pressure distribution alone.
- **Transition:** Michel's criterion, which compares two Reynolds numbers to decide when the laminar layer becomes turbulent.
- **Turbulent part:** Head's entrainment method, integrated with Runge–Kutta.
- **Drag:** the Squire–Young formula turns the momentum thickness at the trailing edge into a drag coefficient.

Each piece is checked on a flat plate first, where Blasius and Prandtl give the answer: the code lands within 1 % (laminar) and 4 % (turbulent). On the real thing, NACA 0012 at zero lift and Re = 6 million, it predicts **Cd = 0.0061**. Abbott & von Doenhoff's wind-tunnel value is about 0.0057, so the code is 7 % high.

## What I find interesting

Most of the physics is in **where transition happens**. On NACA 0012 at Re = 3 million, the upper surface stays laminar to about 35 % chord at 0°. At 4° the suction peak gets sharper and transition jumps forward to 11 %. The lower surface goes the other way, and drag rises from 66 to 73 counts. If you trip the boundary layer at 5 % chord, which is roughly what a dirty or rough leading edge does, drag goes up by almost 40 %. Keeping a surface clean and smooth really pays off.

## What it can't do

The boundary layer does not push back on the outer flow (there is no viscous–inviscid coupling). That means lift is the ideal-fluid value, a bit higher than in a wind tunnel, and stall cannot be predicted. When the turbulent layer starts to separate near the trailing edge, the code flags it and leaves those points out of the polar instead of reporting a number it cannot back up. Adding that coupling is the next step, and it is the step that turns a code like this into XFOIL.

The code, the 17 tests and a derivation of every equation are on [GitHub](https://github.com/tunassahin/airfoil-panel-method).
