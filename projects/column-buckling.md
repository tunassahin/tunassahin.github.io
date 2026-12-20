---
layout: project
permalink: /projects/column-buckling/
title: column-buckling
tag: Structures · FEM · Python
description: "When does a column stop being a column? A tested library for buckling the way it is designed in practice (Euler, Johnson's parabola and the secant formula), checked by a finite-element eigenvalue solver."
image: /assets/covers/column-buckling.jpg
repo: column-buckling
facts:
  - label: FEM vs. theory
    value: "K within 0.02 %"
  - label: Convergence
    value: "h⁴, as expected"
  - label: 2 mm offset costs
    value: "11 % of capacity"
  - label: Tests
    value: "15, in CI"
---

## The problem

A slender column under compression doesn't fail by crushing: at a certain load it suddenly bows sideways. Euler's formula gives that load for a perfect column, but it has two blind spots. Short columns yield before they buckle, and real loads are never perfectly centred. Design needs all three regimes, and a way to check them.

## Method

- **Euler** for slender columns, with the effective-length factor K for four end conditions.
- **Johnson's parabola** for intermediate columns. It meets Euler's curve with the same value and slope at the transition slenderness S₁ = √(2π²E/S<sub>y</sub>), which is 105 for AISI 1018 steel.
- **The secant formula** for an eccentric load. The load at which the most-stressed fibre reaches yield has no closed form, so it is found with a root finder.
- **A finite-element check:** Euler–Bernoulli beam elements with an elastic and a geometric stiffness matrix. Buckling loads are the eigenvalues of (K<sub>e</sub> − P K<sub>g</sub>) φ = 0. Because the bending stiffness can vary along the length, stepped and tapered columns, which have no closed form, cost nothing extra.

<figure>
  <img src="/assets/projects/column-curve.png" alt="Column curve for AISI 1018 with Euler, Johnson and secant curves, and the first buckling modes for four end conditions" width="1320" height="506" loading="lazy">
  <figcaption>Left: the column curve, with secant curves for three eccentricity ratios. Right: first buckling modes from the FEM, with the K factors it recovers.</figcaption>
</figure>

## The worked example

A solid AISI 1018 push rod, pinned at both ends, carries 20 kN with a design factor of 2.5. Up to about 0.5 m Johnson's parabola governs; longer rods are Euler columns. At 1.5 m the rod needs 32.5 mm, rounded up to 33 mm (n = 2.64).

Then the load is applied slightly off-centre:

| Eccentricity | Load at first yield | Design factor |
|---|---|---|
| 0 (Euler) | 52.9 kN | 2.64 |
| 1 mm | 49.9 kN | 2.49 |
| 2 mm | 47.3 kN | 2.36 |
| 4 mm | 43.0 kN | 2.15 |

**A 2 mm offset, 6 % of the diameter, takes 11 % of the capacity and drops the rod below its required design factor.** This is why real columns are designed with the secant formula or an assumed imperfection, not with Euler alone.

## Verification

- The FEM recovers K = 1, 2, 0.699 and 0.5 within 0.02 %.
- Its error falls at fourth order with mesh refinement, as expected for Hermite elements.
- Higher modes of the pinned column scale as 1 : 4 : 9, and the first mode matches a half sine.
- Johnson and Euler have the same value (S<sub>y</sub>/2) and slope at S₁.
- The secant load tends to the Euler load as the eccentricity vanishes and puts the extreme fibre exactly at yield.

## What's next

- An imperfection sweep with a geometrically nonlinear solve
- An experiment with 3D-printed columns, like the printed-beam test rig
