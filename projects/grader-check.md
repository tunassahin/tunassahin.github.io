---
layout: project
permalink: /projects/grader-check/
title: grader-check
tag: AI evaluation · graders · Python
description: "When an AI model takes a test, a small program marks the answers. This one tests the program: 650 replies whose verdict is known, right ones written in unusual ways and wrong ones that look right."
image: /assets/covers/grader-check.jpg
repo: grader-check
calc: grader
facts:
  - label: Replies
    value: "650, from 24 quantities"
  - label: Graders tried
    value: "7 common ones + mine"
  - label: Wrong unit accepted
    value: "by all 7"
  - label: Tests
    value: "96, in CI"
---

## The problem

A benchmark with a thousand questions is not marked by hand. A program looks for the answer in the model's reply and compares it with the key. If it refuses "8.797 × 10¹ N·m" because it expected 87.97, the model loses a point it earned. If it accepts 87.97 kN·m, the model gets a point for a torque that is a thousand times too big.

## Try it

You are the model. The right answer is a tightening torque of 87.97 N·m. Write a reply, or take one of the samples, and see what four graders make of it. The first three are the kind that people write in five minutes.

<div class="calc" data-calc="grader"><p>The calculator needs JavaScript.</p></div>

## Method

I took 24 quantities from my other projects and from typical design questions, from the viscosity of water to the modulus of aluminium. A script writes each of them in up to 18 right ways: with a power of ten, in LaTeX, in words, rounded to three digits, with a decimal comma, converted to another unit. It also writes up to 11 wrong replies that look right: the number with the wrong unit, two answers at once, "less than 87.97", 5 % off.

Any grader that is a Python function can be put through the list. I tried three simple ones and four that others have published. The published ones were made for maths and science questions where the unit is agreed on beforehand. I wanted to know what happens if somebody uses them for engineering.

## What came out

| Grader | Right, accepted | Other unit, accepted | Wrong, accepted |
|---|---|---|---|
| number is in the reply | 70 % | 52 % | 66 % |
| last number, ±2 % | 70 % | 4 % | 37 % |
| last number, knows powers of ten | 89 % | 4 % | 36 % |
| gsm8k regex (lm-evaluation-harness) | 63 % | 4 % | 36 % |
| match(numeric) (inspect-ai) | 60 % | 4 % | 36 % |
| math-verify | 79 % | 52 % | 36 % |
| equiv, ±5 % (SciBench) | 55 % | 52 % | 38 % |
| my unit reader | 98 % | 100 % | 0 % |

All seven compare numbers and ignore the unit, so all of them accept 87.97 kN·m. They also refuse many right answers. Three of the four published ones fail on a plain "88 N·m", because they have no tolerance.

The percentages are shares of my list, in which every way of writing counts the same. They are not error rates of a real benchmark, because models don't write in all these ways equally often.

<figure>
  <img src="/assets/projects/grader-check.png" alt="Which of 29 ways of writing an answer each of the eight graders marks correctly" width="1610" height="1540" loading="lazy">
  <figcaption>Blue is marked correctly, orange wrongly. The last column is the grader of this project.</figcaption>
</figure>

## A grader that reads units

It takes the number together with its unit, converts both, and compares. It has three verdicts: right, wrong with a reason, and unclear. "42 or 85" and "less than 42" go to a person.

It is [on PyPI](https://pypi.org/project/grader-check/). You can use it on its own, or as a scorer in [Inspect AI](https://inspect.aisi.org.uk), the evaluation tool of the UK's AI Security Institute. There it can also mark a finished run again without asking the model a second time.

```bash
pip install "grader-check[inspect]"
inspect score logs/my-run.eval --scorer gradercheck/quantity
```

I wrote the list and the grader, so doing well on it proves little. So I also gave it 548 sentences that Gemini 3.5 Flash-Lite wrote in my [beam benchmark](/projects/engineering-ai-evals/), where I know the result. It read 545 correctly. In two of the other three the model gives two different values, and one has no result in it.

## Limits

Plain numbers only: no ranges, vectors or formulas. A joule and a newton metre are the same for it. An unknown word after a number, such as "12 furlongs", is taken for text and not for a unit.
