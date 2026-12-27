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
    value: "296 of 300, then 122 of 160 on harder ones; six models since, 125 to 160"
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

**So this set is too easy.** If a small model solves 99 % of it, it can't separate good models from very good ones. The harder one is [below](#harder-drawings-122-of-160).

### All 300 answers

Every square is one drawing. Tap one to see it and what the model answered.

<div class="play map" data-map><p>The map needs JavaScript.</p></div>

Take the data and check me: [this page's file](/assets/play/beams.json) has every beam with the model's answer, and the [full replies](https://github.com/tunassahin/engineering-ai-evals/tree/main/results/gemini-3.5-flash-lite) are in the repository.

Want to try the same beams? The ones it got wrong are in there.

<div class="play" data-play><p>The game needs JavaScript.</p></div>

## Harder drawings: 122 of 160

I built the second set from those mistakes. It has four kinds of drawing, 40 of each, with the same question and the same physics.

<figure class="wide">
  <img src="/assets/projects/sketchbench-hard.png" alt="Four beam drawings: six loads with many short steps, an almost symmetrical one, one with dimensions from both ends, and one with a dimension missing" width="2168" height="765" loading="lazy">
  <figcaption>One drawing of each kind.</figcaption>
</figure>

| Drawings | Solved | 95 % interval |
|---|---|---|
| Almost symmetrical | 21 of 40 | 37–67 % |
| One dimension missing | 30 of 40 | 60–86 % |
| Six loads, many short steps | 32 of 40 | 65–90 % |
| Dimensions from both ends | 39 of 40 | 87–100 % |

### It read the drawing and then didn't use it

None of the 40 almost symmetrical beams is symmetrical. One load is 25 or 50 cm away from where its mirror image would be. In 17 of the 19 it got wrong, the model called the beam symmetrical anyway, and in 15 of those it had just listed every distance correctly.

One reply shows it best. The model takes moments and gets 20.667 kN at B, which is right. Then it writes "Wait, let's check the positions", lists 0.5, 1, 4.5 and 5.5 m on a 6 m beam, calls that completely symmetric and answers 22.

Nine times it kept the right number for B and gave A the same. Then the two supports no longer carry the load. In one beam they carry 36.8 kN of 40, and the largest moment comes out at 10 kN·m instead of 19.6. Adding up the two reactions would have caught it. In 11 of the 17 the moment is too low, and that is the dangerous direction for a beam. I wrote [a post](/blog/2026/12/almost-symmetrical/) about it.

### What I had expected

I thought the short steps would be the trap, because two of them had caught it before. It misread one chain out of 40. The other seven mistakes there are arithmetic, with six loads to add up. Dimensions from both ends were hardly a problem at all.

The missing dimension was. Six times the model used the number next to the gap for the gap itself, and the beam then ended up to 2 m before support B.

### All 160 answers

<div class="play map" data-map="hard" data-first="sh2028-almost-022"><p>The map needs JavaScript.</p></div>

Every reply is in the [repository](https://github.com/tunassahin/engineering-ai-evals/tree/main/results/gemini-3.5-flash-lite-hard), with all 38 mistakes sorted one by one. The 160 drawings and their answers are also a [Hugging Face dataset](https://huggingface.co/datasets/tunassahin/sketchbench).

### Six models on the same drawings

On 25 December I gave the 160 drawings to six models through Kaggle, one run each.

| Model | All 160 | Almost symmetrical, of 40 |
|---|---|---|
| Gemma 4 31B | 160 | 40 |
| GPT-6.2 Sol | 159 | 39 |
| Claude Sonnet 5.5 | 158 | 39 |
| Claude Haiku 5.5 | 146 | 34 |
| GPT-6 Luna | 144 | 35 |
| Gemini 3.5 Flash-Lite | 125 | 20 |

Gemma got every one. It is a model you can download, and on Kaggle it was by far the slowest of the six. The three at the top are too close to call, so for them the set is already too easy. The three small ones all fall for the almost symmetrical beams. Luna gave B exactly half the load in all five it got wrong there.

### Is it the drawing?

All six have also solved the same beams in words: the same loads and dimensions as a list, no picture.

| Model | Almost symmetrical, drawing → words | Missing dimension, drawing → words |
|---|---|---|
| Gemma 4 31B | 40 → 40 | 40 → 40 |
| GPT-6.2 Sol | 39 → 40 | 40 → 40 |
| Claude Sonnet 5.5 | 39 → 40 | 40 → 40 |
| Claude Haiku 5.5 | 34 → 35 | 38 → 39 |
| GPT-6 Luna | 35 → 37 | 31 → 37 |
| Gemini 3.5 Flash-Lite | 20 → 22 | 32 → 39 |

For symmetry it isn't. Flash-Lite got 12 of the same beams wrong both ways. It has the distances in a list in front of it and still calls the beam symmetrical.

For the missing dimension it is, but not the way I expected. From the drawing, Flash-Lite put the next number into the gap eight times and pushed every load after it along the beam. In words it never did. The list says "not given" there, though, and the drawing just has no number. So I drew the same 40 beams once more with a question mark in the gap, for the three models that had stumbled.

| Missing dimension, right of 40 | Drawing, three runs | With a question mark |
|---|---|---|
| Claude Haiku 5.5 | 38, 36, 36 | 39, 40, 38 |
| GPT-6 Luna | 31, 38, 33 | 37, 37, 39 |
| Gemini 3.5 Flash-Lite | 32, 28, 33 | 37, 39, 38 |

One question mark, and all eight of those beams came out right. Over all runs, the gap put a load in the wrong place 46 times in 360 drawings, and once in 360 with the mark. The models can read the drawing and they can work out the missing length. With an empty gap, though, the small ones sometimes put a load in the wrong place and don't say that a number is missing. 44 of those 46 replies never mention it, while other replies do point it out.

The replies and the answers that needed a closer look are in the [notes](https://github.com/tunassahin/engineering-ai-evals/blob/main/results/NOTES-kaggle.md).

## From a folder to a service

[eval-board](https://github.com/tunassahin/eval-board) is this benchmark as a small web service. You sign up, create an API key and submit a model's answers, and a few seconds later there is a graded report and a place on the leaderboard. Reports only say pass or fail, so nobody can copy the answer key from them. Teams can upload their own benchmarks, which only their members see, and write and review new tasks in the browser. It's built with FastAPI, PostgreSQL and Docker, and its 89 tests run in CI on two databases. More on its [project page](/projects/eval-board/). The [live demo](https://eval-board.onrender.com) runs on free hosting, so the first visit after a quiet spell takes about a minute to wake up.

## Next

The largest models on the harder set, from the drawing and in words.

The set also runs in [Inspect AI](https://inspect.aisi.org.uk) and on [Kaggle Benchmarks](https://www.kaggle.com/benchmarks), so anyone can try a model I don't have. After that come more kinds of figure: shafts, bolted joints, free-body diagrams, gear trains.
