---
layout: project
permalink: /projects/cylinder-vortex-shedding/
title: cylinder-vortex-shedding
tag: CFD · Lattice Boltzmann · Python
description: "Flow past a cylinder at Re = 100 with my own lattice Boltzmann solver, compared with the Schäfer & Turek benchmark, the standard test for unsteady incompressible CFD."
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

Behind a cylinder at Re = 100 the wake doesn't stay still: vortices peel off one side and then the other, the von Kármán street. The cylinder feels it as a lift force that swings back and forth and a drag that pulses at twice that rate. It is hard to get the frequency, the lift and the drag right at the same time, and Schäfer & Turek (1996) made a benchmark out of it.

<figure class="wide">
  <img src="/assets/projects/vortex-vorticity.png" alt="Vorticity field behind a cylinder in a channel, showing the alternating vortex street" width="1210" height="286" loading="lazy">
  <figcaption>Vorticity at Re = 100: the von Kármán street. GitHub Actions regenerates the figure on every change to the solver.</figcaption>
</figure>

## Method

The lattice Boltzmann method doesn't solve the Navier–Stokes equations directly. It moves groups of fluid particles on a grid and lets them collide, and density and velocity come out as sums over those groups. I use the D2Q9 lattice with the BGK collision model, with collision and streaming in one pass. The loop is compiled with numba and runs in parallel over grid columns.

At the cylinder, Bouzidi's interpolated bounce-back uses the exact distance from each fluid node to the curved wall. The channel walls use half-way bounce-back, the inlet has a parabolic velocity profile and the outlet a fixed pressure. The forces come from the momentum-exchange method on every link that crosses the cylinder surface. The Strouhal number is counted from the zero-crossings of the lift, and the drag peaks are read after a low-pass filter at three times the shedding frequency.

The geometry is the benchmark's: a channel 22 D long and 4.1 D high, with the cylinder 2 D from the inlet and slightly off the centreline. That offset is what starts the shedding.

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

## Still open

The noise in the drag needs a better collision model (MRT or regularised) and an outlet that doesn't reflect. There is no run with D = 80 yet, so I can't show grid convergence properly.
