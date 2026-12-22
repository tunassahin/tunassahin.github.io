---
layout: project
permalink: /projects/tolerance-stack/
title: tolerance-stack
tag: Machine design · tolerances · Python
description: "Will the parts fit, and how loose can they be? Worst case, RSS, a statistical method with process capability and mean shifts, a seeded Monte Carlo, and tolerance allocation by ISO 286 grades. Try it with your own stack."
image: /assets/covers/tolerance-stack.jpg
repo: tolerance-stack
calc: tolerance
facts:
  - label: Methods
    value: "worst case, RSS, statistical, MC"
  - label: ISO 286 check
    value: "19 table values"
  - label: Re-centring
    value: "30 ppm → 0 ppm"
  - label: Tests
    value: "43, in CI"
---

## The problem

Every assembly has a gap somewhere that must stay inside a band: the axial play of a shaft, the clearance of a lid, the stand-off of a sensor. The gap is a sum of part dimensions, each with its own tolerance. Adding the worst cases is safe but expensive, because it assumes every part comes out at its limit at once. Adding them statistically is cheaper, but it only holds if the processes behave. A designer needs both, and a way to see which part is actually responsible.

## Method

- **Worst case:** the extreme assembly, built from the extreme parts.
- **RSS:** the root sum of squares of the tolerances, which equals ±3σ when every part is a centred normal process with C<sub>p</sub> = 1.
- **Statistical:** each part gets a distribution (normal with its own C<sub>p</sub>, uniform for sorted parts, triangular) and an optional mean shift; the gap's mean and σ follow from them, and so do the yield and C<sub>pk</sub>.
- **Monte Carlo:** random parts, built into assemblies one by one with a seeded generator. It needs no normal assumption and handles non-linear stacks by running the parts through the function itself.
- **Allocation:** given the band the gap must stay in, share it among the parts you can change, in proportion to their current tolerances or to their ISO 286 tolerance units, so every part lands in about the same IT grade. Bought parts keep their tolerances.

<div class="eqs">
<div class="eq" data-tex="T_{wc} = \sum_i |a_i|\, t_i \qquad T_{RSS} = \sqrt{\sum_i (a_i t_i)^2}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>T</mi><mrow><mi>w</mi><mi>c</mi></mrow></msub><mo>=</mo><munder><mo>∑</mo><mi>i</mi></munder><mi mathvariant="normal">∣</mi><msub><mi>a</mi><mi>i</mi></msub><mi mathvariant="normal">∣</mi><mtext> </mtext><msub><mi>t</mi><mi>i</mi></msub><mspace width="2em"/><msub><mi>T</mi><mrow><mi>R</mi><mi>S</mi><mi>S</mi></mrow></msub><mo>=</mo><msqrt><mrow><munder><mo>∑</mo><mi>i</mi></munder><mo stretchy="false">(</mo><msub><mi>a</mi><mi>i</mi></msub><msub><mi>t</mi><mi>i</mi></msub><msup><mo stretchy="false">)</mo><mn>2</mn></msup></mrow></msqrt></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Worst case and RSS half bands, with sensitivities a<sub>i</sub> (+1 opens the gap, −1 closes it).</p>
<div class="eq" data-tex="\sigma_{gap}^2 = \sum_i a_i^2 \sigma_i^2, \qquad \sigma_i = \frac{t_i}{3 C_p}\ \text{(normal)},\ \frac{t_i}{\sqrt{3}}\ \text{(uniform)}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msubsup><mi>σ</mi><mrow><mi>g</mi><mi>a</mi><mi>p</mi></mrow><mn>2</mn></msubsup><mo>=</mo><munder><mo>∑</mo><mi>i</mi></munder><msubsup><mi>a</mi><mi>i</mi><mn>2</mn></msubsup><msubsup><mi>σ</mi><mi>i</mi><mn>2</mn></msubsup><mo separator="true">,</mo><mspace width="2em"/><msub><mi>σ</mi><mi>i</mi></msub><mo>=</mo><mfrac><msub><mi>t</mi><mi>i</mi></msub><mrow><mn>3</mn><msub><mi>C</mi><mi>p</mi></msub></mrow></mfrac><mtext> (normal)</mtext><mo separator="true">,</mo><mtext> </mtext><mfrac><msub><mi>t</mi><mi>i</mi></msub><msqrt><mn>3</mn></msqrt></mfrac><mtext> (uniform)</mtext></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">The statistical method: each part's σ from its distribution.</p>
<div class="eq" data-tex="i = 0.45\,\sqrt[3]{D} + 0.001\,D \quad [\mu m],\qquad IT7 = 16\,i"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>i</mi><mo>=</mo><mn>0.45</mn><mtext> </mtext><mroot><mi>D</mi><mn>3</mn></mroot><mo>+</mo><mn>0.001</mn><mtext> </mtext><mi>D</mi><mspace width="1em"/><mo stretchy="false">[</mo><mi>μ</mi><mi>m</mi><mo stretchy="false">]</mo><mo separator="true">,</mo><mspace width="2em"/><mi>I</mi><mi>T</mi><mn>7</mn><mo>=</mo><mn>16</mn><mtext> </mtext><mi>i</mi></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">The ISO 286 tolerance unit, from the geometric mean D of the size range.</p>
</div>

<figure>
  <img src="/assets/projects/tolerance-stack.png" alt="Monte Carlo histograms of the axial play before and after re-centring, with worst-case and RSS bands, and each part's share of the band and of the variance" width="1320" height="506" loading="lazy">
  <figcaption>200 000 assemblies of the worked example, as drawn and with the housing depth re-centred, and where the play comes from.</figcaption>
</figure>

## The worked example

A shaft sits between two bearings. The axial play is the housing bore depth (57.00 +0.10/0) minus two bearing widths (15.00 0/−0.12), a spacer (25.00 ±0.05) and a retaining ring (1.75 0/−0.06), and it must stay between 0.05 and 0.60 mm.

| Case | Worst case | ±3σ | Out of spec | C<sub>pk</sub> |
|---|---|---|---|---|
| As drawn | 0.200 – 0.700 | 0.336 – 0.564 | 30 ppm | 1.31 |
| Housing boring runs 30 % of t high | 0.200 – 0.700 | 0.351 – 0.579 | 195 ppm | 1.18 |
| Spacers sorted from a wider batch | 0.200 – 0.700 | 0.315 – 0.585 | 160 ppm (normal model: 412) | 1.11 |
| Housing depth re-centred to 56.875 | 0.075 – 0.575 | 0.211 – 0.439 | 0 ppm | 2.40 |

**The drawing fails because the band is off-centre, not because the tolerances are wide.** Moving one nominal by 0.125 mm puts even the worst case inside. With the bearings and ring treated as bought parts, a worst-case design lets the housing and the spacer loosen from ±0.05 to about ±0.06; a statistical one lets them go to about ±0.18, three to four times looser.

## Try it

Edit the parts, their deviations and the limits. Everything runs in your browser with a JavaScript port of the library; a script in this site's repository runs 1,000 random stacks through both, with the same Monte Carlo seed, and they agree to 10⁻¹¹.

<div class="calc" data-calc="tolerance"><p>The calculator needs JavaScript. <code>python -m tolstack examples/shaft-play.csv --lsl 0.05 --usl 0.60</code> gives the same numbers.</p></div>

## Verification

The worst case equals the extreme assembly built by hand, and RSS equals ±3σ for C<sub>p</sub> = 1 parts. Normal, uniform and triangular draws have the right mean and σ within 1 %, and the bounded ones never leave their band. The Monte Carlo σ agrees with the analytic one within 1 %, and its yield with the normal yield within four standard errors. Numerical sensitivities match the derivatives of a non-linear stack to 10⁻⁷. The ISO formula reproduces 19 published IT values within the table's rounding, and every allocation hits its target exactly.

## Limits

One-dimensional loops only: a 2D stack has to be written as a function of the dimensions, and there are no geometric tolerances (position, flatness) as such. The statistical method treats the gap as normal; with few parts and non-normal distributions, the Monte Carlo is the one to trust.

## What's next

- Geometric tolerances (position and profile) as contributors
- Reading a stack from a CSV in the browser
- Cost-weighted allocation: tighten the parts that are cheapest to tighten
