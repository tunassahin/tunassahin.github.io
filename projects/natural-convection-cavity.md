---
layout: project
permalink: /projects/natural-convection-cavity/
title: natural-convection-cavity
tag: CFD · heat transfer · Python
description: "Air moved only by a temperature difference: a Navier–Stokes and energy solver written from scratch, validated against two classic benchmarks up to Ra = 10⁷."
image: /assets/covers/natural-convection-cavity.jpg
repo: natural-convection-cavity
facts:
  - label: Nu at Ra = 10⁷
    value: "within 0.04 %"
  - label: Grid convergence
    value: "order 2.0–2.3"
  - label: Energy balance
    value: "within 0.03 %"
  - label: Stack
    value: "Python · NumPy · SciPy"
---

## The problem

A square cavity of air has one hot wall and one cold wall. The top and bottom are insulated, and there's no fan. Warm air rises along the hot wall, cools along the cold one and sinks. This is the textbook model behind the passive cooling of sealed electronics boxes, double-glazed windows and solar collectors.

The question is how much heat crosses the cavity, measured by the **Nusselt number**. The answer depends on the **Rayleigh number**. As Ra grows, the flow turns into thin boundary layers on the walls around a calm, stratified core, and heat transfer rises roughly as Ra<sup>0.3</sup>. Thin layers are hard to resolve on a grid, which is what makes this a good test of a solver.

## Method

The solver uses the non-dimensional Boussinesq equations with Pr = 0.71 (air):

- **Staggered (MAC) grid:** pressure and temperature sit at cell centres and velocities on the faces. This keeps pressure and velocity coupled, without checkerboard modes.
- **Second-order central differences** in conservative form. Ghost cells enforce no slip, the wall temperatures and the insulated walls.
- **Chorin projection** with explicit time marching. The time step respects the diffusion limit, the CFL condition and the stability limit for central advection.
- **Exact pressure solve with a discrete cosine transform.** On this grid, the Neumann Laplacian is diagonal in the DCT-II basis. So each pressure solve is exact, costs O(N² log N), and needs no iterations or convergence tolerance.

<figure>
  <img src="/assets/projects/convection-fields.jpg" alt="Isotherms and streamlines in the heated cavity at Rayleigh numbers from 1e3 to 1e6" width="1540" height="792" loading="lazy">
  <figcaption>Isotherms (top) and streamlines (bottom) on a 128² grid, hot wall left. From Ra = 10³ to 10⁶, conduction gives way to thin wall boundary layers around a stratified core.</figcaption>
</figure>

## Results

Every case runs on 32², 64², 128² and 256² grids, and each finer grid starts from the converged coarser solution. On the finest grid the mean Nusselt number agrees with **de Vahl Davis (1983)** to within 0.5 % for Ra = 10³–10⁶. Richardson extrapolation then removes most of the remaining discretisation error:

| Ra | observed order | Nu, extrapolated | Nu, reference |
|---|---|---|---|
| 10³ | 2.03 | 1.1178 | 1.118 (de Vahl Davis) |
| 10⁴ | 2.08 | 2.2448 | 2.243 (de Vahl Davis) |
| 10⁵ | 2.14 | 4.5218 | 4.519 (de Vahl Davis) |
| 10⁶ | 2.26 | 8.8270 | 8.800 (de Vahl Davis) · **8.8252 (Le Quéré)** |
| 10⁷ | 2.19 | 16.517 | **16.523 (Le Quéré)** |

At Ra = 10⁶ the extrapolated value lands closer to **Le Quéré's (1991)** high-accuracy spectral result (0.02 % off) than to the 1983 benchmark, which carries its own discretisation error. Ra = 10⁷ is outside the original benchmark, and there the result is within 0.04 % of Le Quéré.

<figure>
  <img src="/assets/projects/convection-study.png" alt="Nusselt number against Rayleigh number, and error against grid spacing showing second-order convergence" width="1430" height="550" loading="lazy">
  <figcaption>Nusselt number against Rayleigh number, and the error against grid spacing: the solver converges at its design order of 2.</figcaption>
</figure>

## How it is checked

Among its eight tests, which check the physics and not just the code:

- With no buoyancy, the result is pure conduction (Nu = 1 to machine precision).
- The projection leaves the velocity divergence-free.
- The heat entering through the hot wall equals the heat crossing the mid-plane.
- The solution has the problem's centro-symmetry.
- Ra = 10³ on a coarse 32² grid already matches the benchmark within 0.5 %.
