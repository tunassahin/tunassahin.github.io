---
layout: project
permalink: /projects/stock-policy/
title: stock-policy
tag: Operations management · inventory · Python
description: "When to reorder, and how much? The classic formulas for order quantities and reorder points, an exact optimum to compare with, and a simulation that shows where the textbook misses its own target. Enter an item, or paste its past demand."
image: /assets/covers/stock-policy.jpg
repo: stock-policy
post: /blog/2026/12/reorder-point-misses-its-target/
calc: stock
facts:
  - label: Textbook, target 98 %
    value: "reaches 96.5 %"
  - label: With the daily check
    value: "97.9 %"
  - label: Exact optimum
    value: "matches the 1991 table"
  - label: Tests
    value: "134, in CI"
guess:
  - {"q": "Promise 99.9 % from the shelf instead of 98 %. How much more money sits in stock?", "options": ["About 2 % more", "About a quarter more", "Twice as much"], "answer": 1, "set": {"Served from the shelf": "99.9"}, "read": "On the shelf, on average", "why": "The last few customers are the expensive ones: you stock up for weeks that hardly ever come."}
  - {"q": "Demand doubles. How big should an order be now?", "options": ["The same", "About 1.4 times as big", "Twice as big"], "answer": 1, "set": {"Demand per day": "8"}, "read": "Order", "why": "The best order grows with the square root of demand, so you also order more often."}
---

## The problem

Every shelf asks the same two questions. Order too much and the money sits there; order too late and a job waits for a box of screws. The formulas for both are a century old and in every operations management textbook. I wanted to know whether they do what they promise, so I put them next to a simulation.

## Try it

One item, a target share of the demand that should be served straight from the shelf, and 1000 simulated years. Try your own order quantity or reorder point against the computed ones, or paste past demand. The page runs a JavaScript port of the Python library; a script in this site's repository runs 500 random items through both, and with the same seed they see the same demand and give the same result.

<div class="calc" data-calc="stock"><p>The calculator needs JavaScript. <code>python -m stockpolicy examples/shelf.csv --check</code> does the same for a whole shelf.</p></div>

## Method

- **How much:** the economic order quantity, plus quantity discounts, production batches and one-off orders (the newsvendor).
- **When:** a reorder point for a target fill rate, from the demand during a lead time that can itself vary.
- **Simulation:** day by day, with demand that is random and never negative, random lead times, and shortages that are delivered later.
- **Exact optimum:** Zheng and Federgruen's algorithm finds the cheapest (s, S) policy for Poisson demand, as a yardstick for the rules of thumb.

<div class="eqs">
<div class="eq" data-tex="Q^{*} = \sqrt{\frac{2DK}{h}}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msup><mi>Q</mi><mo lspace="0em" rspace="0em">∗</mo></msup><mo>=</mo><msqrt><mfrac><mrow><mn>2</mn><mi>D</mi><mi>K</mi></mrow><mi>h</mi></mfrac></msqrt></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Economic order quantity: yearly demand D, cost of one order K, cost h of keeping a unit for a year.</p>
<div class="eq" data-tex="1-\beta = \frac{\sigma}{Q}\left[G\!\left(\frac{s-\mu}{\sigma}\right) - G\!\left(\frac{s+Q-\mu}{\sigma}\right)\right]"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mn>1</mn><mo>−</mo><mi>β</mi><mo>=</mo><mfrac><mi>σ</mi><mi>Q</mi></mfrac><mrow><mo fence="true">[</mo><mi>G</mi><mtext> ⁣</mtext><mrow><mo fence="true">(</mo><mfrac><mrow><mi>s</mi><mo>−</mo><mi>μ</mi></mrow><mi>σ</mi></mfrac><mo fence="true">)</mo></mrow><mo>−</mo><mi>G</mi><mtext> ⁣</mtext><mrow><mo fence="true">(</mo><mfrac><mrow><mi>s</mi><mo>+</mo><mi>Q</mi><mo>−</mo><mi>μ</mi></mrow><mi>σ</mi></mfrac><mo fence="true">)</mo></mrow><mo fence="true">]</mo></mrow></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Fill rate β for reorder point s, when the demand to be covered has mean μ and deviation σ.</p>
<div class="eq" data-tex="G(z)=\varphi(z)-z\,\Phi(-z)"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>G</mi><mo stretchy="false">(</mo><mi>z</mi><mo stretchy="false">)</mo><mo>=</mo><mi>φ</mi><mo stretchy="false">(</mo><mi>z</mi><mo stretchy="false">)</mo><mo>−</mo><mi>z</mi><mtext> </mtext><mi mathvariant="normal">Φ</mi><mo stretchy="false">(</mo><mo>−</mo><mi>z</mi><mo stretchy="false">)</mo></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">The normal loss function: how far a standard normal variable is above z on average.</p>
<div class="eq" data-tex="\mu = L\,E[D] + \frac{E[D^2]}{2\,E[D]}"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>μ</mi><mo>=</mo><mi>L</mi><mtext> </mtext><mi>E</mi><mo stretchy="false">[</mo><mi>D</mi><mo stretchy="false">]</mo><mo>+</mo><mfrac><mrow><mi>E</mi><mo stretchy="false">[</mo><msup><mi>D</mi><mn>2</mn></msup><mo stretchy="false">]</mo></mrow><mrow><mn>2</mn><mtext> </mtext><mi>E</mi><mo stretchy="false">[</mo><mi>D</mi><mo stretchy="false">]</mo></mrow></mfrac></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">What the reorder point has to cover: the demand during the lead time L, and the undershoot, the part by which the stock has already dropped below s when someone looks.</p>
</div>

<figure>
  <img src="/assets/projects/stock-policy.png" alt="Left: half a year of stock for 3 mm steel sheet. Right: the fill rate promised by the textbook formula, by the corrected formula, and reached in simulation, for each reorder point" width="1320" height="480" loading="lazy">
  <figcaption>The dots are 1000 simulated years each. They follow the corrected formula, not the textbook one.</figcaption>
</figure>

## The worked example

Ten items of a metal workshop, stock checked once a day:

| Item | Target | Textbook | Reached | With the daily check | Reached |
|---|---|---|---|---|---|
| Steel sheet 3 mm | 98 % | 23 | 96.5 % | **26** | **97.9 %** |
| Aluminium bar 40 mm | 98 % | 38 | 96.7 % | **43** | **98.1 %** |
| Cutting disc 125 mm | 98 % | 22 | 96.8 % | **29** | **98.2 %** |
| Bearing 6204 | 99 % | 23 | 98.2 % | **27** | **98.9 %** |
| Screw M8×30 | 99 % | 598 | 98.3 % | **716** | **99.0 %** |

**The textbook reorder point misses its target on all ten items, with 17 to 85 % more shortages than the target allows.** It assumes the order goes out at the very moment the stock hits the reorder point. In practice someone looks at the end of the day, and by then the stock is already lower. Covering that undershoot as well closes the gap. The items and prices are invented, but the effect doesn't depend on them.

The order quantity forgives much more: 1.5 times the EOQ costs 8 % more, twice the EOQ 25 %.

## Verification

The exact algorithm reproduces nine rows of the table in Zheng and Federgruen's paper to three decimals, and agrees with stockpyl, an independent library, on 30 random cases. Discounts, batches, the newsvendor and the loss function match stockpyl on another 113. The undershoot and the lead-time demand match random sampling, and a case without randomness is checked by hand, day by day.

## Limits

Each item is planned alone, with steady demand: no trend, no seasons, no shared orders and no budget. Demand is treated as normal when the reorder point is computed, so for very irregular items or targets above 99 % the simulation is the better guide. The EOQ is only as good as the order and holding costs you put in.

## What's next

- Seasonal demand and a simple forecast
- Joint orders from one supplier
- The best fill rates for a fixed budget across the whole shelf
