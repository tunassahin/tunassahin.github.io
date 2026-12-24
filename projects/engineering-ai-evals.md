---
layout: project
permalink: /projects/engineering-ai-evals/
title: engineering-ai-evals
tag: AI evaluation · Python
description: "An open benchmark of mechanical engineering problems for AI models. It asks one question: does the model read the drawing, or does it recognise a familiar problem and answer from memory?"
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
    value: "296 of 300 solved"
  - label: Service
    value: "eval-board"
---

## The problem

A model gets a figure and a question, and has to solve it from what is drawn. One correct answer can't tell you whether it read the figure. A beam with a load near mid-span "looks like" a hundred textbook problems, so a plausible number is easy to produce without looking closely.

## Method

Every reference answer is computed in code, so anyone can check it. There are five text tasks and twelve beam sketches. The text tasks cover bolted joints, shaft design, heat transfer, pressure vessels and vibrations. Each has a computed answer, a tolerance checked with [go-no-go](/projects/go-no-go/) and a three-point rubric for the reasoning. In the beam sketches every value appears **only in the image**. The text prompt has no numbers and is the same for every sketch.

Every original sketch has a **perturbed twin** with the same layout, in which one load changes in value and position. The generator rejects any change that would move either answer by less than 10 %, so the original's answer can never pass on the twin.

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

## The perturbation gap

The grader reports the perturbation gap, the accuracy on originals minus the accuracy on twins. A model that reads the drawing scores the same on both, so its gap is about zero. A model that anchors on a familiar version of the problem does well on originals and badly on twins, so the gap is large. In the test suite, a fake model that ignores the image gets a gap of exactly 1.0, as it should.

The tests also check the tasks themselves. Every text answer has to match a separate hand calculation, no prompt may contain its own answer, every beam has to be in equilibrium, and every twin has to change the answer.

## SketchBench: hundreds of beams

Twelve sketches are enough to show the idea and too few for a benchmark. **SketchBench** generates as many beams as you want from a seed. Each one comes in three variants with the same text prompt. The original is as generated. In the perturbed one, a load is moved and changed so that both answers shift by more than 10 %. The distractor is the original plus a note with the section, the material and Young's modulus. The beam is statically determinate, so none of these can change its reactions or bending moments. A model that uses them anyway has been distracted.

That gives a second number next to the perturbation gap: the distractor drop, the accuracy on originals minus the accuracy on distractors. The size and the seed determine the whole set, so anyone can generate the public one again with the same beams and answers. For a held-out set I use a seed that I don't publish.

A small runner sends the tasks to Anthropic, OpenAI, Gemini or any OpenAI-compatible vision model with the user's own API key, says what a run will cost before it starts, and keeps every raw reply. A reply only counts if it ends with an `ANSWER:` line, so nothing is guessed from free text. A reply cut off by the token limit is asked again. The report gives 95 % intervals that take into account that three variants of a beam are not three independent observations. It also sorts the errors by kind: the answer of the original figure, the two supports swapped, only the moment wrong. I only publish real runs.

<figure>
  <img src="/assets/projects/sketchbench-variants.png" alt="The same beam task in three variants: original, perturbed with one load changed, and with a distractor note listing section, material and modulus" width="704" height="1236" loading="lazy" style="max-width:520px">
  <figcaption>One SketchBench task in its three variants. The distractor has the same answers as the original.</figcaption>
</figure>

## The first model: 296 of 300

On 23 December 2026 I ran the whole public set through Gemini 3.5 Flash-Lite, a small, fast model, on its free tier.

<figure class="wide">
  <img src="/assets/projects/sketchbench-results.png" alt="Accuracy of Gemini 3.5 Flash-Lite: 99 % on originals, 100 % on perturbed figures, 97 % with a distractor note, with 95 % intervals" width="1650" height="427" loading="lazy">
  <figcaption>Both numbers within 2 %. Bars are 95 % intervals over the 100 beams.</figcaption>
</figure>

| Figures | Solved | 95 % interval |
|---|---|---|
| Original | 99 of 100 | 95–100 % |
| Perturbed | 100 of 100 | 96–100 % |
| With a distractor note | 97 of 100 | 92–99 % |

It reads these drawings, and there is no sign that it answers from memory. The four mistakes say more than the score.

Twice it misread a 0.5 m dimension next to support B, once by leaving it out and once by counting a step twice. Both times a 12 kN load ended up right on the support.

The third time it took a shortcut. In its own words: "This loading is completely symmetrical." The loads were 1.5 m and 2 m from the ends. Later in the same reply it wrote "Wait, let's re-verify the distances", read them correctly, and still kept the wrong reaction.

The fourth one I had counted as right. The model worked out moments of 22.75 and 23 kN·m and then named 22.75 as the largest. That is 1.1 % off, and I accept ±2 %. I first published 297 of 300, until [go-no-go](/projects/go-no-go/) made me look again. Now a person has to read every accepted answer that is too far off for rounding.

It solved the same four beams in their other variants, so it can do them. And four errors are far too few to give a rate.

**So my benchmark is too easy.** If a small model solves 99 % of it, it can't separate good models from very good ones. The next figures need what caught it here, short chained dimensions and layouts that are almost symmetrical, and then parts that are harder than a beam.

### All 300 answers

Every square is one drawing. Tap one to see it and what the model answered.

<div class="play map" data-map><p>The map needs JavaScript.</p></div>

Take the data and check me: [this page's file](/assets/play/beams.json) has every beam with the model's answer, and the [full replies](https://github.com/tunassahin/engineering-ai-evals/tree/main/results/gemini-3.5-flash-lite) are in the repository.

Want to try the same beams? The ones it got wrong are in there.

<div class="play" data-play><p>The game needs JavaScript.</p></div>

## From a folder to a service

[eval-board](https://github.com/tunassahin/eval-board) is this benchmark as a small web service. You sign up, create an API key and submit a model's answers, and a few seconds later there is a graded report and a place on the leaderboard. Reports only say pass or fail, so nobody can copy the answer key from them. Teams can upload their own benchmarks, which only their members see, and write and review new tasks in the browser. It's built with FastAPI, PostgreSQL and Docker, and its 89 tests run in CI on two databases. More on its [project page](/projects/eval-board/). The [live demo](https://eval-board.onrender.com) runs on free hosting, so the first visit after a quiet spell takes about a minute to wake up.

## Harder figures next

I start from the mistakes above. Then more models on the same set, and more kinds of figure: shafts, bolted joints, free-body diagrams, gear trains.
