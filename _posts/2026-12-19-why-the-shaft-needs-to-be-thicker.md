---
date: 2026-12-19 18:00:00 +0100
image: /assets/covers/fatigue-life.jpg
title: "16.6 mm or 25.9 mm? Why a shaft needs fatigue design"
description: "The same shaft and the same loads: a static check says 16.6 mm is enough, a fatigue check says 25.9 mm. Where the difference comes from, and why one overload can matter more than a million normal cycles."
tags: [machine design, fatigue]
---

In my [MechCalc post](/blog/2026/12/mechcalc-one-set-of-formulas/) I wrote that the shaft calculator is only a static check, and that a rotating shaft is really limited by fatigue. That's easy to say, so I wanted the number. I built a small, tested library for it: [fatigue-life](https://github.com/tunassahin/fatigue-life).

![Fatigue criteria and a rainflow count for the example shaft](https://raw.githubusercontent.com/tunassahin/fatigue-life/main/docs/fatigue.png)

## The example

A steel shaft (S<sub>ut</sub> = 690 MPa, S<sub>y</sub> = 580 MPa) has a shoulder with a fillet radius of 10 % of the diameter. At the shoulder it carries **140 N·m of bending** and **120 N·m of steady torque**. The design factor is 1.5.

- **Static yield check:** 16.6 mm.
- **Fatigue check (Goodman):** 25.9 mm.

That is a 56 % larger diameter for the same loads and the same safety factor.

## Where the difference comes from

**The bending is fully reversed.** The moment is steady, but the shaft rotates, so every point on the surface goes from tension to compression once per revolution. A static check treats the stress as a constant value. In fatigue it is a cycle, every revolution, millions of times.

**The usable strength drops a lot.** A polished lab specimen survives forever below about half of S<sub>ut</sub>, which is 345 MPa here. A machined, 26 mm shaft is worse: the rougher surface and the larger size bring the endurance limit down to **241 MPa**. Compare that with 580 MPa for yield.

**The notch counts.** A fillet raises the local stress. For this geometry I take K<sub>t</sub> = 1.7 from stress-concentration charts. In fatigue the material doesn't feel the full value, and Neuber's notch sensitivity brings it down to K<sub>f</sub> ≈ 1.59. That still means about 60 % more alternating stress at the exact spot where cracks start.

There is one small complication. The size factor depends on the diameter, and so does the notch sensitivity, because the fillet scales with it. So the diameter has to be found by iteration. It settles after 6 steps.

## Which criterion?

With a steady torque there is also a mean stress, and the textbooks offer several failure lines. At the 25.9 mm design, the same stresses give:

| Criterion | Safety factor |
|---|---|
| Soderberg | 1.45 |
| Goodman | 1.50 |
| Gerber | 1.76 |
| ASME elliptic | 1.78 |

Goodman is the usual choice for design: it is simple and a little conservative. Gerber and ASME follow test data more closely. Soderberg is the most cautious of the four.

## Real loads are not one sine wave

The right half of the figure runs the same shaft through an irregular load block: mostly normal cycles plus a few rare overloads. **Rainflow counting** turns the history into individual cycles. My implementation reproduces the ASTM E1049 example exactly and matches an independent library cycle for cycle. **Miner's rule** then adds up the damage from each cycle.

The interesting result is that the normal cycles do **no damage at all**. After the mean-stress correction they stay under the endurance limit. All of the damage comes from the few overloads. The design check passes, and the part's life is decided by events the design load never mentioned.

## What I take from it

A static check is a lower bound, not a design. For anything that rotates or vibrates, start from fatigue: find the endurance limit for your real surface and size, put the notch in, and ask what the worst cycles look like, not the average one.

The code, the 30 tests and a short [THEORY.md](https://github.com/tunassahin/fatigue-life/blob/main/THEORY.md) are on [GitHub](https://github.com/tunassahin/fatigue-life).
