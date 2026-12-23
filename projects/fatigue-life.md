---
layout: project
permalink: /projects/fatigue-life/
title: fatigue-life
tag: Machine design · Python
description: "Most machine parts that break in service fail from millions of small loads, not one big one. A tested library for the classic high-cycle fatigue method, from the endurance limit to rainflow counting and Miner's rule."
image: /assets/covers/fatigue-life.jpg
repo: fatigue-life
calc: fatigue
post: /blog/2026/12/why-the-shaft-needs-to-be-thicker/
facts:
  - label: Static check
    value: "16.6 mm shaft"
  - label: Fatigue check
    value: "25.9 mm (+56 %)"
  - label: Tests
    value: "33, in CI"
  - label: Method
    value: "Shigley · ASTM E1049"
guess:
  - {"q": "Double the bending moment. How much thicker must the shaft be?", "options": ["About 10 %", "About 23 %", "Twice as thick"], "answer": 1, "set": {"Alternating moment Ma": "280"}, "read": "Minimum diameter (DE-Goodman)", "why": "Bending stress falls with the cube of the diameter, so a little extra thickness goes a long way."}
  - {"q": "Leave the surface as forged instead of machining it. What does that cost?", "options": ["Nothing, it only looks worse", "About a fifth more diameter", "Twice the diameter"], "answer": 1, "set": {"Surface": "as-forged"}, "read": "Minimum diameter (DE-Goodman)", "why": "Fatigue cracks start at the surface. A rough one halves the endurance limit of this steel."}
  - {"q": "Remove the notch completely, so there is no stress concentration. Is the static size of 16.6 mm enough now?", "options": ["Yes, the notch was the whole problem", "No, it still needs a third more"], "answer": 1, "set": {"Kt, bending": "1", "Kts, torsion": "1"}, "read": "Minimum diameter (DE-Goodman)", "why": "The notch makes it worse, but the repeated load alone already asks for more than a static check."}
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

<div class="eqs">
<div class="eq" data-tex="S_e = k_a\,k_b\,k_c\,k_d\,k_e\,S_e&#x27;, \qquad S_e&#x27; = 0.5\,S_{ut}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>S</mi><mi>e</mi></msub><mo>=</mo><msub><mi>k</mi><mi>a</mi></msub><mtext> </mtext><msub><mi>k</mi><mi>b</mi></msub><mtext> </mtext><msub><mi>k</mi><mi>c</mi></msub><mtext> </mtext><msub><mi>k</mi><mi>d</mi></msub><mtext> </mtext><msub><mi>k</mi><mi>e</mi></msub><mtext> </mtext><msubsup><mi>S</mi><mi>e</mi><mo mathvariant="normal" lspace="0em" rspace="0em">′</mo></msubsup><mo separator="true">,</mo><mspace width="2em"/><msubsup><mi>S</mi><mi>e</mi><mo mathvariant="normal" lspace="0em" rspace="0em">′</mo></msubsup><mo>=</mo><mn>0.5</mn><mtext> </mtext><msub><mi>S</mi><mrow><mi>u</mi><mi>t</mi></mrow></msub></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Marin factors: surface, size, load, temperature and reliability (S<sub>ut</sub> up to 1400 MPa).</p>
<div class="eq" data-tex="K_f = 1 + q\,(K_t - 1), \qquad q = \frac{1}{1 + \sqrt{a}/\sqrt{r}}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>K</mi><mi>f</mi></msub><mo>=</mo><mn>1</mn><mo>+</mo><mi>q</mi><mtext> </mtext><mo stretchy="false">(</mo><msub><mi>K</mi><mi>t</mi></msub><mo>−</mo><mn>1</mn><mo stretchy="false">)</mo><mo separator="true">,</mo><mspace width="2em"/><mi>q</mi><mo>=</mo><mfrac><mn>1</mn><mrow><mn>1</mn><mo>+</mo><msqrt><mi>a</mi></msqrt><mi mathvariant="normal">/</mi><msqrt><mi>r</mi></msqrt></mrow></mfrac></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Neuber's notch sensitivity for a fillet of radius r.</p>
<div class="eq" data-tex="d = \left\{\frac{16 n}{\pi}\left[\frac{\sqrt{4 (K_f M_a)^2 + 3 (K_{fs} T_a)^2}}{S_e} + \frac{\sqrt{4 (K_f M_m)^2 + 3 (K_{fs} T_m)^2}}{S_{ut}}\right]\right\}^{1/3}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>d</mi><mo>=</mo><msup><mrow><mo fence="true">{</mo><mfrac><mrow><mn>16</mn><mi>n</mi></mrow><mi>π</mi></mfrac><mrow><mo fence="true">[</mo><mfrac><msqrt><mrow><mn>4</mn><mo stretchy="false">(</mo><msub><mi>K</mi><mi>f</mi></msub><msub><mi>M</mi><mi>a</mi></msub><msup><mo stretchy="false">)</mo><mn>2</mn></msup><mo>+</mo><mn>3</mn><mo stretchy="false">(</mo><msub><mi>K</mi><mrow><mi>f</mi><mi>s</mi></mrow></msub><msub><mi>T</mi><mi>a</mi></msub><msup><mo stretchy="false">)</mo><mn>2</mn></msup></mrow></msqrt><msub><mi>S</mi><mi>e</mi></msub></mfrac><mo>+</mo><mfrac><msqrt><mrow><mn>4</mn><mo stretchy="false">(</mo><msub><mi>K</mi><mi>f</mi></msub><msub><mi>M</mi><mi>m</mi></msub><msup><mo stretchy="false">)</mo><mn>2</mn></msup><mo>+</mo><mn>3</mn><mo stretchy="false">(</mo><msub><mi>K</mi><mrow><mi>f</mi><mi>s</mi></mrow></msub><msub><mi>T</mi><mi>m</mi></msub><msup><mo stretchy="false">)</mo><mn>2</mn></msup></mrow></msqrt><msub><mi>S</mi><mrow><mi>u</mi><mi>t</mi></mrow></msub></mfrac><mo fence="true">]</mo></mrow><mo fence="true">}</mo></mrow><mrow><mn>1</mn><mi mathvariant="normal">/</mi><mn>3</mn></mrow></msup></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">DE-Goodman: the minimum shaft diameter for a design factor n.</p>
<div class="eq" data-tex="D = \sum_i \frac{n_i}{N_i}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>D</mi><mo>=</mo><munder><mo>∑</mo><mi>i</mi></munder><mfrac><msub><mi>n</mi><mi>i</mi></msub><msub><mi>N</mi><mi>i</mi></msub></mfrac></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Palmgren–Miner: failure is expected when the summed damage reaches 1.</p>
</div>

<figure>
  <img src="/assets/projects/fatigue-criteria.png" alt="Haigh diagram with four mean-stress criteria, and a rainflow count of a variable-amplitude load history" width="1340" height="565" loading="lazy">
  <figcaption>Left: the four mean-stress criteria for the example shaft, with its operating point at Goodman n = 1.5. Right: the same shaft under a variable load with rare overloads. Only the cycles past the mean-corrected threshold do any damage.</figcaption>
</figure>

## Try it

Size a shaft at a shoulder fillet. Kf and the size factor both depend on the diameter, so every change reruns the same iteration as the library's example. The JavaScript is a port of the Python code, and a script in this site's repository checks the two against each other on 2,000 random shafts.

<div class="calc" data-calc="fatigue"><p>The calculator needs JavaScript. The same numbers come out of <code>examples/shaft_shoulder.py</code> in the repository.</p></div>

## How it is checked

The 33 tests compare the code with references it doesn't control, not with itself:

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
