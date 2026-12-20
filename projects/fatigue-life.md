---
layout: project
permalink: /projects/fatigue-life/
title: fatigue-life
tag: Machine design · Python
description: "Most machine parts that break in service fail from millions of small loads, not one big one. A tested library for the classic high-cycle fatigue method, from the endurance limit to rainflow counting and Miner's rule."
image: /assets/covers/fatigue-life.jpg
repo: fatigue-life
post: /blog/2026/12/why-the-shaft-needs-to-be-thicker/
facts:
  - label: Static check
    value: "16.6 mm shaft"
  - label: Fatigue check
    value: "25.9 mm (+56 %)"
  - label: Tests
    value: "30, in CI"
  - label: Method
    value: "Shigley · ASTM E1049"
---

## The problem

A static strength check compares the largest stress with the yield strength. A rotating shaft is different: every turn takes its surface from tension to compression and back, millions of times. Cracks start at notches such as shoulder fillets, and they grow at stresses well below yield. A static check simply can't see this.

**The worked example:** a rotating shaft with a shoulder fillet carries 140 N·m of bending and 120 N·m of steady torque. With a design factor of 1.5, a static yield check says **16.6 mm** is enough. The fatigue check with the same factor needs **25.9 mm**, a 56 % larger shaft.

## Method

The library follows Shigley's high-cycle method in four modules:

- **Endurance limit and stress concentration.** It starts from the endurance limit Se′ and applies the Marin factors (surface, size, load, temperature, reliability). Neuber's notch sensitivity then turns the geometric K<sub>t</sub> into the fatigue factor K<sub>f</sub>.
- **Mean-stress criteria.** Safety factors from Goodman, Gerber, ASME-elliptic and Soderberg, plus a first-cycle yield check (Langer) and a Basquin S-N curve.
- **Shaft sizing.** The minimum diameter from distortion energy plus Goodman or ASME-elliptic. The diameter changes the size factor and the fillet radius changes the notch sensitivity, so the solver iterates (6 steps in the example).
- **Variable loads.** Rainflow counting (ASTM E1049-85) splits an irregular load history into cycles, and Palmgren–Miner adds up the damage with a Goodman mean-stress correction.

<figure>
  <img src="/assets/projects/fatigue-criteria.png" alt="Haigh diagram with four mean-stress criteria, and a rainflow count of a variable-amplitude load history" width="1340" height="565" loading="lazy">
  <figcaption>Left: the four mean-stress criteria for the example shaft, with its operating point at Goodman n = 1.5. Right: the same shaft under a variable load with rare overloads. Only the cycles past the mean-corrected threshold do any damage.</figcaption>
</figure>

## How it is checked

The 30 tests compare the code with references it doesn't control, not with itself:

| Check | Reference |
|---|---|
| Rainflow on the standard sequence gives exactly 0.5 / 1.5 / 0.5 / 1.0 / 0.5 cycles | ASTM E1049-85 worked example |
| Rainflow on 20 random 400-point histories matches cycle for cycle | the independent `rainflow` package |
| Every excursion is counted exactly once | conservation of total path length |
| Points on each failure line give n = 1; all four criteria agree at zero mean stress | closed form |
| With pure reversed bending, the shaft formula reduces to the textbook closed form | closed form |
| The S-N line passes through f·S<sub>ut</sub> at 10³ and S<sub>e</sub> at 10⁶ cycles | Shigley's construction |

## Limits

These are textbook correlations for **steels in high-cycle fatigue**. They don't replace material test data or a design code. K<sub>t</sub> is an input: you read it from Peterson-type charts or get it from FEM. Aluminium and other alloys without a true endurance limit are out of scope. Miner's rule also ignores load sequence, and in practice the damage at failure scatters widely around 1.
