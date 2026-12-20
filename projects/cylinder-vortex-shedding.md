---
layout: project
permalink: /projects/cylinder-vortex-shedding/
title: cylinder-vortex-shedding
tag: CFD · Lattice Boltzmann · Python
description: "Flow past a cylinder at Re = 100, from scratch: a lattice Boltzmann solver checked against the Schäfer & Turek benchmark, the standard test for unsteady incompressible CFD."
image: /assets/covers/cylinder-vortex-shedding.jpg
repo: cylinder-vortex-shedding
facts:
  - label: Strouhal number
    value: "0.303 (ref. 0.295–0.305)"
  - label: Mean drag
    value: "Cd 3.28"
  - label: Wall model
    value: "Bouzidi bounce-back"
  - label: Speed
    value: "numba, ~3 min on a laptop"
---

## The problem

Behind a cylinder at Re = 100 the wake doesn't stay still: vortices peel off one side and then the other, the von Kármán street. The cylinder feels it as a lift force that swings back and forth and a drag that pulses at twice that rate. Getting the frequency, the lift amplitude and the drag right at the same time is a demanding test, which is why Schäfer & Turek (1996) made it a benchmark.

<figure>
  <img src="/assets/projects/vortex-vorticity.png" alt="Vorticity field behind a cylinder in a channel, showing the alternating vortex street" width="1210" height="286" loading="lazy">
  <figcaption>Vorticity at Re = 100: the von Kármán street. GitHub Actions regenerates the figure on every change to the solver.</figcaption>
</figure>

## Method

Instead of discretising the Navier–Stokes equations directly, the lattice Boltzmann method moves populations of fluid particles on a grid and lets them collide; density and velocity come out as moments of those populations.

- **Lattice and collision:** D2Q9 with the single-relaxation-time BGK model, collision and streaming fused in one pass.
- **The cylinder wall:** Bouzidi's interpolated bounce-back, which uses the exact distance from each fluid node to the curved wall.
- **Channel walls:** half-way bounce-back. **Inlet:** a parabolic velocity profile. **Outlet:** fixed pressure.
- **Forces:** the momentum-exchange method on every link that crosses the cylinder surface.
- **Post-processing:** the Strouhal number from lift zero-crossings, drag peaks after a low-pass filter at three times the shedding frequency.
- **Speed:** the hot loop is compiled with numba and runs in parallel over grid columns.

The geometry is the benchmark's: a channel 22 D long and 4.1 D high, with the cylinder 2 D from the inlet and slightly off the centreline, which is what starts the shedding.

## Results

| Quantity | D = 20 cells | D = 40 cells | Schäfer & Turek |
|---|---|---|---|
| Strouhal number | **0.303** | **0.303** | 0.295 – 0.305 |
| Peak lift coefficient | 0.979 | 1.062 | 0.99 – 1.01 |
| Mean drag coefficient | 3.264 | 3.278 | ≈ 3.2 (peak 3.22 – 3.24) |
| Peak drag coefficient | 3.396 | 3.412 | 3.22 – 3.24 |

The shedding frequency is inside the reference range on both grids. Peak lift is within 2–6 % of the reference, and the mean drag is within about 1.5 % of the reference peak. The peak drag is about 5 % high: pressure waves bounce between the inlet and the outlet, a known weakness of simple open boundaries in LBM, and they add noise that lifts the peaks.

<figure>
  <img src="/assets/projects/vortex-forces.png" alt="Drag coefficient (raw and filtered) and lift coefficient against time, with the benchmark peak values shaded" width="990" height="506" loading="lazy">
  <figcaption>D = 40 cells. Top: drag, raw and low-pass filtered; the noise comes from pressure waves between inlet and outlet. Bottom: lift, swinging at the shedding frequency. The shaded bands are the benchmark's peak values.</figcaption>
</figure>

## What made the difference

The first version used plain staircase bounce-back on the cylinder. The Strouhal number was already right, but drag and lift were 12–20 % too high. Switching to interpolated bounce-back brought the peak lift from 1.21 to 0.98 on the same grid. A second fix replaced a zero-gradient outlet with a fixed-pressure one, which stopped mass from slowly building up in the channel and drifting the drag over long runs.

## Verification

The tests check the lattice symmetry and isotropy, the benchmark geometry and Reynolds number, the curved-wall link distances and the inflow profile. On a full coarse-grid run they also require the Strouhal number to lie inside the published range, the peak lift to be within 8 % and the mean drag within 5 % of the reference.

## What's next

- An MRT or regularised collision model to damp the pressure-wave noise in the drag
- A non-reflecting outlet
- A D = 80 run and a formal grid-convergence study
