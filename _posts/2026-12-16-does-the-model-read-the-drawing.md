---
image: /assets/covers/engineering-ai-evals.jpg
title: "Does the model actually read the drawing?"
description: "A small experiment in testing AI on engineering figures: same prompt, same layout, one load moved — and a single number that shows whether the model is looking at the image."
tags: [AI evaluation, statics]
---

A lot of my work in AI training is multimodal: a model gets an engineering figure and a question, and has to solve it from what is drawn. The uncomfortable question behind all of it is simple:

> Is the model reading the figure, or recognising a familiar-looking problem and answering from memory?

A single correct answer can't tell you. A textbook-style beam with a load near mid-span "looks like" a hundred problems the model has seen, so a plausible number is easy to produce without looking closely.

## The trick: a twin that is almost the same

So I built a small open benchmark, [engineering-ai-evals](https://github.com/tunassahin/engineering-ai-evals), around one idea. Every beam diagram has a **perturbed twin**:

- the prompt is word-for-word identical, and contains **no numbers at all** — every value lives only in the image;
- the layout is the same: pin at A, roller at B, chained dimensions underneath;
- **one load changes value and position**, and the generator rejects any change that moves either answer by less than 10 %.

| Original | Perturbed |
|---|---|
| ![original beam](https://raw.githubusercontent.com/tunassahin/engineering-ai-evals/main/images/beam-01.png) | ![perturbed beam](https://raw.githubusercontent.com/tunassahin/engineering-ai-evals/main/images/beam-01-perturbed.png) |
| R_B = 9.17 kN, M_max = 22.92 kN·m | R_B = 17.75 kN, M_max = 32.38 kN·m |

A model that reads the drawing should do equally well on both. A model that anchors on the "typical" version of the problem will do well on originals and fall apart on twins.

## One number: the perturbation gap

The grader reports

```text
perturbation gap = accuracy(originals) − accuracy(perturbed twins)
```

Close to zero means the model is genuinely using the figure. A large gap means it is guessing from the shape of the problem. In the repo's tests I simulate the worst case — a "model" that answers every twin with the original's answer — and the gap comes out at exactly 1.0, which is what you want a metric to do: make the failure obvious.

## Why the ground truth lives in code

Every reference answer is computed from statics in Python, not typed by hand. That sounds like a detail, but it is the part that makes the benchmark trustworthy:

- anyone can re-derive any answer, so a reviewer can audit it;
- the tests check equilibrium for every task (ΣF = 0 and M(L) = 0), so a typo in the generator can't silently produce a wrong "correct" answer;
- perturbed twins are generated, not drawn by hand, so there are no copy-paste mistakes between versions.

It is the same discipline I try to apply when I review other people's tasks: if the answer can't be verified, the task isn't ready.

## What's next

Beams are the easy case. Next I want to add figure types where reading the image is harder — free-body diagrams, gear trains, piping sketches — and **distractor perturbations**: changing a label that should *not* affect the answer, to catch models that react to every visual change instead of the right ones.

The code, tasks and methodology are all on [GitHub](https://github.com/tunassahin/engineering-ai-evals).
