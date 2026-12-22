---
layout: project
permalink: /projects/shop-scheduler/
title: shop-scheduler
tag: Operations management · scheduling · Python
description: "Which job should the free machine take next? Classic dispatching rules, a tabu search for the shortest day or the fewest late jobs, and checks against proven optima from an exact solver. Edit the jobs and see the Gantt chart."
image: /assets/covers/shop-scheduler.jpg
repo: shop-scheduler
post: /blog/2026/12/no-best-dispatching-rule/
calc: schedule
facts:
  - label: Rules
    value: "8, Giffler–Thompson"
  - label: Optimum found
    value: "14 of 17 benchmarks"
  - label: Worst gap
    value: "1.4 % above optimal"
  - label: Tests
    value: "168, in CI"
---

## The problem

In a machine shop every job follows its own route: saw, lathe, mill, drill, inspection, in an order that depends on the part. A machine does one thing at a time, so whenever one becomes free someone decides which waiting job it takes. That decision, repeated all day, sets when everything is finished and which jobs are late. It is the job-shop scheduling problem, one of the hardest in combinatorial optimisation, and in practice it is usually answered with a simple rule of thumb.

## Method

- **Dispatching rules:** SPT, LPT, most and least work remaining, most operations remaining, first come first served, earliest due date and critical ratio. They are applied through the Giffler–Thompson algorithm, so every schedule is active: no operation could start earlier without delaying another.
- **Tabu search, makespan:** swaps two adjacent operations on a critical path that share a machine (the neighbourhood of van Laarhoven, Aarts and Lenstra). Such a swap never creates an infeasible schedule. The reverse swap is forbidden for a random number of iterations, unless it beats the best schedule so far.
- **Tabu search, tardiness:** the same search over every adjacent pair on every machine, minimising the total minutes late, then the makespan.
- **Checks:** a separate function verifies every schedule (job order, no overlap), and the results are compared with optima proven by an exact solver (OR-Tools CP-SAT).

<div class="eqs">
<div class="eq" data-tex="C_{max} = \max_j C_j \;\ge\; \max\Big(\max_j \sum_k p_{jk},\ \max_m \sum_{(j,k) \in m} p_{jk}\Big)"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><msub><mi>C</mi><mrow><mi>m</mi><mi>a</mi><mi>x</mi></mrow></msub><mo>=</mo><munder><mrow><mi>max</mi><mo>⁡</mo></mrow><mi>j</mi></munder><msub><mi>C</mi><mi>j</mi></msub><mtext>  </mtext><mo>≥</mo><mtext>  </mtext><mi>max</mi><mo>⁡</mo><mo fence="false" stretchy="true" minsize="1.8em" maxsize="1.8em">(</mo><munder><mrow><mi>max</mi><mo>⁡</mo></mrow><mi>j</mi></munder><munder><mo>∑</mo><mi>k</mi></munder><msub><mi>p</mi><mrow><mi>j</mi><mi>k</mi></mrow></msub><mo separator="true">,</mo><mtext> </mtext><munder><mrow><mi>max</mi><mo>⁡</mo></mrow><mi>m</mi></munder><munder><mo>∑</mo><mrow><mo stretchy="false">(</mo><mi>j</mi><mo separator="true">,</mo><mi>k</mi><mo stretchy="false">)</mo><mo>∈</mo><mi>m</mi></mrow></munder><msub><mi>p</mi><mrow><mi>j</mi><mi>k</mi></mrow></msub><mo fence="false" stretchy="true" minsize="1.8em" maxsize="1.8em">)</mo></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">The makespan, and the lower bound no schedule can beat: the longest job or the busiest machine.</p>
<div class="eq" data-tex="T = \sum_j \max(0,\ C_j - d_j)"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>T</mi><mo>=</mo><munder><mo>∑</mo><mi>j</mi></munder><mi>max</mi><mo>⁡</mo><mo stretchy="false">(</mo><mn>0</mn><mo separator="true">,</mo><mtext> </mtext><msub><mi>C</mi><mi>j</mi></msub><mo>−</mo><msub><mi>d</mi><mi>j</mi></msub><mo stretchy="false">)</mo></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Total tardiness against the due dates d<sub>j</sub>.</p>
</div>

<figure>
  <img src="/assets/projects/shop-schedules.png" alt="Two Gantt charts of the same ten jobs on five machines: the shortest day, with eight late jobs, and a schedule with every job on time" width="1320" height="726" loading="lazy">
  <figcaption>The same workshop scheduled for two goals. Both are optimal for their goal.</figcaption>
</figure>

## The worked example

Ten jobs on five machines, with due dates over two shifts. The mill carries 675 minutes of work, so no day can be shorter than that.

| Schedule | Makespan | Mean flow | Late jobs | Total tardiness |
|---|---|---|---|---|
| FCFS | 735 | 413.5 | 5 | 590 |
| LWKR | 845 | **336.5** | 3 | 155 |
| MWKR | 715 | 513.5 | 8 | 1590 |
| EDD | 870 | 355.5 | 1 | 30 |
| Tabu search, makespan | **700** | 578.5 | 8 | 1880 |
| Tabu search, tardiness | 790 | 361.5 | **0** | **0** |

**There is no best rule, only a best rule for a goal.** The tabu search reaches both exact optima: CP-SAT proves 700 minutes is the shortest possible day and that a schedule with no late job exists. The two goals pull in opposite directions, and the shortest day leaves eight of ten jobs late.

## Try it

Edit the jobs (one per line: name, due date in minutes, route) and pick a rule or a search. The schedule is computed in your browser by a JavaScript port of the library; a script in this site's repository runs 300 random shops through both, and every rule and both searches produce exactly the same machine sequences.

<div class="calc" data-calc="schedule"><p>The scheduler needs JavaScript. <code>python -m jobshop examples/workshop.json --tabu</code> gives the same schedule.</p></div>

## Against proven optima

Fisher and Thompson's 6 × 6 instance (optimum 55) and 16 random instances from 6 × 6 to 10 × 10, all solved to proven optimality by CP-SAT. The tabu search finds the optimum of 14 of the 17, is never more than 1.4 % above (mean 0.18 %), and takes at most 2 s each. The best of six dispatching rules is 14 % above on average.

## Verification

Every rule on every benchmark gives a feasible schedule that never beats the proven optimum. Giffler–Thompson schedules are active, checked gap by gap. On one machine, SPT gives the least mean flow time and EDD the least maximum lateness, checked against all 720 orders of six jobs (Smith's and Jackson's rules). The critical path is a chain with no slack from zero to the makespan, and machine orders that contradict the routes are rejected.

## Limits

The classic job shop: one machine per operation, no set-up or transport times, everything available at the start, no breakdowns. The tabu search is a strong heuristic, not a proof, and it recomputes the whole schedule for every neighbour, so it is meant for shops of tens of jobs, not thousands.

## What's next

- Set-up times between jobs and alternative machines (flexible job shop)
- Release dates, so jobs can arrive during the day
- Rescheduling after a machine breaks down
