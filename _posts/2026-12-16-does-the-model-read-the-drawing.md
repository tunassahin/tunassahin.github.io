---
image: /assets/covers/engineering-ai-evals.jpg
title: "Does the model actually read the drawing?"
description: "A small test for AI on engineering figures. Same prompt, same layout, one load moved, and one number that shows whether the model is looking at the image."
tags: [AI evaluation, statics]
---

A lot of my work in AI training is multimodal. A model gets an engineering figure and a question, and has to solve it from what is drawn. Behind all of it there is one question:

> Is the model reading the figure, or recognising a familiar-looking problem and answering from memory?

A single correct answer can't tell you. A textbook-style beam with a load near mid-span "looks like" a hundred problems the model has seen, so a plausible number is easy to produce without looking closely.

## A twin that is almost the same

So I built a small open benchmark, [engineering-ai-evals](https://github.com/tunassahin/engineering-ai-evals). In it, every beam diagram has a **perturbed twin**. The prompt is the same word for word and has no numbers in it, so every value has to come from the image. The layout is the same too: pin at A, roller at B, chained dimensions underneath. Only one load changes, in value and position. If the change moves either answer by less than 10 %, the generator throws it away and tries again.

| Original | Perturbed |
|---|---|
| ![original beam](https://raw.githubusercontent.com/tunassahin/engineering-ai-evals/main/images/beam-01.png) | ![perturbed beam](https://raw.githubusercontent.com/tunassahin/engineering-ai-evals/main/images/beam-01-perturbed.png) |
| R_B = 9.17 kN, M_max = 22.92 kN·m | R_B = 17.75 kN, M_max = 32.38 kN·m |

A model that reads the drawing should do equally well on both. A model that anchors on the "typical" version of the problem will do well on originals and fall apart on twins.

## The perturbation gap

The grader reports

```text
perturbation gap = accuracy(originals) − accuracy(perturbed twins)
```

Close to zero means the model is using the figure. A large gap means it is guessing from the shape of the problem. In the repo's tests I also run the worst case, a fake model that answers every twin with the original's answer. Its gap comes out at exactly 1.0, as it should.

## Where the right answers come from

Python computes every reference answer from statics, so anyone can derive it again and check me. The tests also check equilibrium for every task (ΣF = 0 and M(L) = 0). Without that, a typo in the generator could give a wrong "correct" answer and nobody would see it. The twins come from the same generator, so there are no copy-paste mistakes between the two versions.

I use the same rule when I review other people's tasks: if the answer can't be verified, the task isn't ready.

Beams are the easy case. I want to add figures that are harder to read, such as free-body diagrams, gear trains and piping sketches. I also want **distractors**, where a label changes that should *not* affect the answer. They would catch a model that reacts to every change in the picture.

The code and the tasks are on [GitHub](https://github.com/tunassahin/engineering-ai-evals).
