---
image: /assets/covers/cylinder-vortex-shedding.jpg
title: "Getting the vortex street right: a Lattice Boltzmann solver vs. a 30-year-old benchmark"
description: "Flow past a cylinder at Re = 100 is the standard test for unsteady CFD. The shedding frequency came out right on day one; drag and lift took two fixes."
tags: [CFD, lattice Boltzmann]
---

If you want to know whether an unsteady CFD code can be trusted, you run flow past a cylinder at Re = 100. The wake becomes unstable and vortices leave from the top and the bottom in turn. This is the von Kármán vortex street. The "2D-2" benchmark of Schäfer & Turek (1996) gives narrow reference ranges for what you should measure.

I wrote a Lattice Boltzmann solver and compared it with those ranges: [cylinder-vortex-shedding](https://github.com/tunassahin/cylinder-vortex-shedding).

![vorticity](https://raw.githubusercontent.com/tunassahin/cylinder-vortex-shedding/main/docs/vorticity.png)

## The setup

The lattice is D2Q9 with BGK collision, and numba compiles the slow loop. The geometry is the benchmark's: a channel 22 D long and 4.1 D high, with a parabolic inflow and Re = U·D/ν = 100. The cylinder sits slightly off the centre line, and that small asymmetry is what starts the shedding. I get the forces with the momentum-exchange method, summed over every link that crosses the wall.

## The frequency was right at once, the forces were not

The Strouhal number, which is the shedding frequency without units, came out at **0.303** in the first version. The reference range is 0.295–0.305. The frequency is easy to get: if the physics is roughly right, the wake swings at the right rate.

The forces are harder. In the first version drag and lift were **12–20 % too high**. Two changes fixed most of it.

The first was the cylinder wall. Plain bounce-back turns the circle into a staircase of square cells. *Interpolated* bounce-back uses the exact distance from each fluid node to the real surface. At the same resolution it brought the peak lift coefficient from 1.21 down to 0.98, and the reference is 0.99–1.01.

The second was the outlet. With a simple zero-gradient outlet, mass slowly built up in the channel and the drag drifted over long runs. A fixed-pressure outlet stopped that.

| Quantity | D = 20 | D = 40 | Schäfer & Turek |
|---|---|---|---|
| Strouhal number | 0.303 | 0.303 | 0.295 – 0.305 |
| Max lift coefficient | 0.979 | 1.062 | 0.99 – 1.01 |
| Mean drag coefficient | 3.264 | 3.278 | ≈ 3.2 |

## What is still off

Peak drag is about **5 % high**. Pressure waves bounce between the inlet and the outlet, which is a known weakness of simple open boundaries in LBM, and they push the peaks up. A better collision model (MRT or regularised) and a non-reflecting outlet should fix it. I haven't done either yet.

The right frequency told me almost nothing about the forces. If I had stopped at the Strouhal number, I would have published a solver with 20 % too much lift. Check every quantity a benchmark gives you.

The code, the tests and the figures are on [GitHub](https://github.com/tunassahin/cylinder-vortex-shedding). CI draws the figures again on every change to the solver.
