---
layout: project
permalink: /projects/lid-driven-cavity-cfd/
title: lid-driven-cavity-cfd
tag: CFD · Navier–Stokes · Python
description: "A 2D incompressible Navier–Stokes solver written from scratch and checked against Ghia, Ghia & Shin (1982), the benchmark every CFD code meets first."
image: /assets/covers/lid-driven-cavity-cfd.jpg
repo: lid-driven-cavity-cfd
facts:
  - label: Centreline u error
    value: "0.017 U (65 × 65)"
  - label: Vortex centre
    value: "(0.62, 0.74) vs (0.617, 0.734)"
  - label: Pressure coupling
    value: "Chorin projection"
  - label: Steps to steady state
    value: "13 232"
---

## The problem

A square box full of fluid, with its lid sliding sideways at constant speed. The geometry couldn't be simpler, yet the flow has a main vortex, small corner eddies and steep gradients near the lid. Ghia, Ghia & Shin published very accurate centreline velocities for it in 1982, and it has been the first test for a new Navier–Stokes solver ever since.

<figure>
  <img src="/assets/projects/cavity-re100.png" alt="Lid-driven cavity at Re = 100: speed contours with streamlines around the primary vortex, and the vertical-centreline velocity profile on top of Ghia et al.'s points" width="1210" height="506" loading="lazy">
  <figcaption>Re = 100 on a 65 × 65 grid. Left: speed and streamlines, with the primary vortex and the two corner eddies. Right: the horizontal velocity along the vertical centreline against Ghia et al.'s points. GitHub Actions regenerates the figure on every change to the solver.</figcaption>
</figure>

## Method

- **Equations:** incompressible Navier–Stokes at constant density, in a unit square with the top wall moving at speed U.
- **Grid:** uniform, collocated, finite differences.
- **Time stepping:** explicit Euler, marched in pseudo-time until the flow stops changing.
- **Advection:** first-order upwind, robust and free of wiggles. **Diffusion:** second-order central differences.
- **Pressure–velocity coupling:** Chorin's projection. A provisional velocity is computed without pressure, a Poisson equation gives the pressure that removes its divergence, and the velocity is corrected.
- **Time step:** limited by both the diffusive and the convective stability conditions.

<div class="eqs">
<div class="eq" data-tex="\nabla^2 p = \frac{\rho}{\Delta t}\,\nabla\cdot\mathbf{u}^*, \qquad \mathbf{u}^{n+1} = \mathbf{u}^* - \frac{\Delta t}{\rho}\,\nabla p"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msup><mi mathvariant="normal">∇</mi><mn>2</mn></msup><mi>p</mi><mo>=</mo><mfrac><mi>ρ</mi><mrow><mi mathvariant="normal">Δ</mi><mi>t</mi></mrow></mfrac><mtext> </mtext><mi mathvariant="normal">∇</mi><mo>⋅</mo><msup><mi mathvariant="bold">u</mi><mo>∗</mo></msup><mo separator="true">,</mo><mspace width="2em"/><msup><mi mathvariant="bold">u</mi><mrow><mi>n</mi><mo>+</mo><mn>1</mn></mrow></msup><mo>=</mo><msup><mi mathvariant="bold">u</mi><mo>∗</mo></msup><mo>−</mo><mfrac><mrow><mi mathvariant="normal">Δ</mi><mi>t</mi></mrow><mi>ρ</mi></mfrac><mtext> </mtext><mi mathvariant="normal">∇</mi><mi>p</mi></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">The projection step: the pressure is whatever makes the new velocity divergence-free.</p>
<div class="eq" data-tex="\Delta t \le \min\left(\frac{\Delta x^2}{4\nu},\ \frac{\Delta x}{U}\right)"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi mathvariant="normal">Δ</mi><mi>t</mi><mo>≤</mo><mi>min</mi><mo>⁡</mo><mrow><mo fence="true">(</mo><mfrac><mrow><mi mathvariant="normal">Δ</mi><msup><mi>x</mi><mn>2</mn></msup></mrow><mrow><mn>4</mn><mi>ν</mi></mrow></mfrac><mo separator="true">,</mo><mtext> </mtext><mfrac><mrow><mi mathvariant="normal">Δ</mi><mi>x</mi></mrow><mi>U</mi></mfrac><mo fence="true">)</mo></mrow></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">The two stability limits of the explicit scheme.</p>
</div>

## Results

| Quantity | This solver | Ghia et al. (1982) |
|---|---|---|
| Largest deviation of the centreline u | **0.017 U** | — |
| Primary vortex centre | ≈ (0.62, 0.74) | (0.6172, 0.7344) |
| Steps to steady state (residual below 10⁻⁶) | 13 232 | — |

The remaining deviation, about 2 %, comes mostly from the first-order upwind scheme. It shrinks as the grid is refined: 0.040 U on 33 × 33, 0.017 U on 65 × 65.

## Verification

The tests check the boundary conditions, the position of the primary vortex and the agreement with Ghia's centreline data on a coarse grid. They run on every push.

## What's next

- Second-order advection (QUICK, or central differences with deferred correction)
- A staggered grid, to remove the checkerboard risk of the collocated one
- A conjugate-gradient or multigrid pressure solver for finer grids and Re = 400 and 1000
