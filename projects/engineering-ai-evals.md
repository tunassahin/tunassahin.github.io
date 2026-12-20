---
layout: project
permalink: /projects/engineering-ai-evals/
title: engineering-ai-evals
tag: AI evaluation · Python
description: "An open benchmark of mechanical engineering problems for AI models, built around one question: does the model actually read the drawing, or recognise a familiar problem and answer from memory?"
image: /assets/covers/engineering-ai-evals.jpg
repo: engineering-ai-evals
post: /blog/2026/12/does-the-model-read-the-drawing/
live: https://eval-board.onrender.com
facts:
  - label: Tasks
    value: "5 text + 12 images"
  - label: Ground truth
    value: "computed in code"
  - label: Key metric
    value: "perturbation gap"
  - label: Service
    value: "eval-board"
---

## The problem

A lot of AI evaluation in engineering is multimodal: the model gets a figure and a question, and has to solve it from what is drawn. One correct answer can't tell you whether it really read the figure. A beam with a load near mid-span "looks like" a hundred textbook problems, so a plausible number is easy to produce without looking closely.

## Method

**Every reference answer is computed from first principles in code**, so each one can be audited and reproduced. The benchmark has two parts:

- **Five text tasks** cover bolted joints, shaft design, heat transfer, pressure vessels and vibrations. Each has a computed answer, a tolerance and a three-point rubric for grading the reasoning, not just the number.
- **Twelve beam sketches**, where every value appears **only in the image**. The text prompt contains no numbers and is the same for every sketch.

The key idea is the **perturbed twin**. Every original sketch has a twin with the same layout, in which one load changes in value and position. The generator rejects any change that would move either answer by less than 10 %, so the original's answer can never pass on the twin.

<div class="pair">
<figure>
  <img src="/assets/projects/evals-beam-01.png" alt="Original beam sketch with point loads and dimensions" width="704" height="293" loading="lazy">
  <figcaption>Original: R<sub>B</sub> = 9.17 kN, M<sub>max</sub> = 22.92 kN·m</figcaption>
</figure>
<figure>
  <img src="/assets/projects/evals-beam-01-perturbed.png" alt="Perturbed twin of the same beam with one load changed in value and position" width="704" height="293" loading="lazy">
  <figcaption>Perturbed twin: R<sub>B</sub> = 17.75 kN, M<sub>max</sub> = 32.38 kN·m</figcaption>
</figure>
</div>

## The result: one number

The grader reports the **perturbation gap**, the accuracy on originals minus the accuracy on twins. A model that reads the drawing scores the same on both, so its gap is about zero. A model that anchors on a familiar version of the problem does well on originals and badly on twins, so the gap is large. In the test suite, a simulated image-ignoring model gets a gap of exactly 1.0, which is what the grader should report.

The tests also enforce the writing rules, not just the code:

- Every text answer matches an independent hand calculation.
- No prompt leaks its own answer.
- Every beam satisfies equilibrium.
- Generation is deterministic, and every twin really changes the answer.

## From a folder to a service

[**eval-board**](https://github.com/tunassahin/eval-board) turns this benchmark into a small multi-user web service. You sign up, create an API key and submit a model's answers, and you get a graded report and a leaderboard place in seconds. Reports say pass or fail only, so the answer key never leaks. It's built with FastAPI, PostgreSQL and Docker, and its 27 tests run in CI on two databases. The [live demo](https://eval-board.onrender.com) runs on free hosting, so the first visit after a quiet spell takes about a minute to wake up.

## What's next

- More figure types: free-body diagrams, gear trains, piping sketches
- *Distractor* perturbations: changing a label that should **not** affect the answer
- A held-out set of new sketches that never goes to GitHub
