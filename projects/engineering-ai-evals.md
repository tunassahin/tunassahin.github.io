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
play: true
facts:
  - label: Tasks
    value: "17 fixed + SketchBench"
  - label: Ground truth
    value: "computed in code"
  - label: First result
    value: "297 of 300 solved"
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

## SketchBench: the same idea at scale

Twelve sketches show the idea, but a benchmark needs hundreds of tasks. **SketchBench** generates the beam tasks at any size from a seed, and gives every task **three variants** with the same text prompt:

- **Original**, as generated.
- **Perturbed**, with one load moved and re-valued so that both answers shift by more than 10 %.
- **Distractor**, the original plus a note with the section, the material and Young's modulus. The beam is statically determinate, so none of these can change its reactions or bending moments. A model that uses them anyway is being pulled off course by irrelevant data.

<figure>
  <img src="/assets/projects/sketchbench-variants.png" alt="The same beam task in three variants: original, perturbed with one load changed, and with a distractor note listing section, material and modulus" width="704" height="1236" loading="lazy" style="max-width:520px">
  <figcaption>One SketchBench task in its three variants. The distractor has the same answers as the original.</figcaption>
</figure>

That gives a second number next to the perturbation gap: the **distractor drop**, the accuracy on originals minus the accuracy on distractors. A set is fully determined by its size and seed, so anyone can regenerate the public dev set with the same beams and answers. A held-out set uses a seed that is never published, which makes fresh, uncontaminated test sets possible on demand.

A small runner sends the tasks to Anthropic, OpenAI, Gemini or any OpenAI-compatible vision model with the user's own API key, says what a run will cost before it starts, and keeps every raw reply, so each score can be audited. A reply only counts if it ends with an explicit `ANSWER:` line, so nothing is guessed from free text. A reply cut off by the token limit is asked again instead of being counted as wrong. The report gives 95 % intervals that respect the design (three variants of a beam are not three independent observations) and sorts the errors by kind: the answer of the original figure, the two supports swapped, only the moment wrong. Only real runs are published.

## The first model: 297 of 300

On 23 December 2026 I ran the whole public set through Gemini 3.5 Flash-Lite, a small, fast model, on its free tier.

<figure>
  <img src="/assets/projects/sketchbench-results.png" alt="Accuracy of Gemini 3.5 Flash-Lite: 99 % on originals, 100 % on perturbed figures, 98 % with a distractor note, with 95 % intervals" width="1650" height="435" loading="lazy">
  <figcaption>Both numbers within 2 %. Bars are 95 % intervals over the 100 beams.</figcaption>
</figure>

| Figures | Solved | 95 % interval |
|---|---|---|
| Original | 99 of 100 | 95–100 % |
| Perturbed | 100 of 100 | 96–100 % |
| With a distractor note | 98 of 100 | 93–99 % |

It reads these drawings, and there is no sign that it answers from memory. The three mistakes are more interesting than the score:

- **Twice it misread a 0.5 m dimension next to support B**, once by leaving it out and once by counting a step twice. Both times a 12 kN load ended up right on the support.
- **Once it took a shortcut.** In its own words: "This loading is completely symmetrical." The loads were 1.5 m and 2 m from the ends. Later in the same reply it wrote "Wait, let's re-verify the distances", read them correctly, and still kept the wrong reaction.

It solved the same three beams in their other variants, so these are slips, not gaps in what it knows. And three errors are far too few to give a rate.

**What this says about my benchmark: it is too easy.** A set that a small model solves to 99 % can't separate good models from very good ones. The next figures need what caught it here, short chained dimensions and layouts that are almost symmetrical, and then parts that are harder than a beam.

### All 300 answers

Every square is one drawing. Tap one to see it and what the model answered.

<div class="play map" data-map><p>The map needs JavaScript.</p></div>

Take the data and check me: [this page's file](/assets/play/beams.json) has every beam with the model's answer, and the [full replies](https://github.com/tunassahin/engineering-ai-evals/tree/main/results/gemini-3.5-flash-lite) are in the repository.

Want to try the same beams? The three it got wrong are in there.

<div class="play" data-play><p>The game needs JavaScript.</p></div>

## From a folder to a service

[**eval-board**](https://github.com/tunassahin/eval-board) turns this benchmark into a small multi-user web service. You sign up, create an API key and submit a model's answers, and you get a graded report and a leaderboard place in seconds. Reports say pass or fail only, so the answer key never leaks. Teams can upload their own benchmarks, which stay visible to their members only, and write and review new tasks in the browser. It's built with FastAPI, PostgreSQL and Docker, and its 88 tests run in CI on two databases. More on its [project page](/projects/eval-board/). The [live demo](https://eval-board.onrender.com) runs on free hosting, so the first visit after a quiet spell takes about a minute to wake up.

## What's next

- Harder figures, starting from the three mistakes above
- More models on the same set
- More figure types: shafts, bolted joints, free-body diagrams, gear trains
- Held-out SketchBench sets served through eval-board team benchmarks
