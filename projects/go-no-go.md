---
layout: project
permalink: /projects/go-no-go/
title: go-no-go
tag: AI evaluation · benchmarks · Python
description: "How close to the right answer is close enough? A question for an AI model needs a tolerance. This tool works out whether the tolerance lets right answers in and keeps wrong ones out. It found a mistake in my own published score."
image: /assets/covers/go-no-go.jpg
repo: go-no-go
calc: gonogo
calc_needs: gonogo-questions
facts:
  - label: In my benchmark
    value: "2 of 5 questions were bad"
  - label: Published score
    value: "297 → 296 of 300"
  - label: Misreadings tried
    value: "5,869 on 360 beams"
  - label: Tests
    value: "62, in CI"
guess:
  - q: "A shaft carries 210 N·m of bending and 75 N·m of torque. Somebody uses the wrong failure theory. With 80 N·m of bending instead, how far off is that person?"
    options: ["Even closer", "The same", "About four times as far"]
    answer: 2
    set: { "Question": "shaft-diameter", "M, bending moment": 80 }
    read: "Nearest wrong answer (NO-GO)"
    why: "The two theories differ only in the torque. As long as the bending is much larger, nobody can see which one was used."
  - q: "A cantilever is 1 m long. Its deflection grows with the cube of the length. Somebody forgets the cube. How far off is the answer?"
    options: ["Three times too small", "About 10 %", "Not at all"]
    answer: 2
    set: { "Question": "beam-one-metre" }
    read: "Nearest wrong answer (NO-GO)"
    why: "The first number belongs to the shaft; for the beam it is zero, because 1 cubed is 1. No tolerance can catch that, but a beam of 1.2 m can."
---

## The problem

Questions for AI models are often graded by comparing a number: right if it is within ±1 % or ±5 % of the reference. Somebody picked that tolerance, usually without checking. If it is too tight, a careful solver fails for rounding. If it is too wide, a wrong method passes, and the score says the model can do something it can't.

In a workshop there is a gauge for this. A go/no-go gauge has two ends. GO has to fit every good part, NO-GO must not fit any bad one.

## Try it

Pick a question and change its numbers. The green bar shows how far right answers spread, the lines are answers that somebody gets with one mistake. The grey box is the tolerance. The page runs a JavaScript port of the Python library, and a script in this site's repository compares the two on 413 questions.

<div class="calc" data-calc="gonogo"><p>The calculator needs JavaScript.</p></div>

## Method

You write down the solution of a question line by line, and the wrong methods you know. The program does the rest.

For **GO** it goes through every right route and rounds every combination of lines to three digits, with π as 3.14 and as 3.1416. The farthest answer counts. For **NO-GO** it takes your wrong methods and also damages the formula itself, one mistake at a time: a factor left out, a square forgotten, a term lost, a wrong sign. Programmers test their tests in the same way and call it mutation testing.

If GO is smaller than NO-GO, there is a window, and any tolerance in it works. If not, the numbers in the question have to change. The program then looks for one round number that opens a window.

<figure class="wide">
  <img src="/assets/projects/gonogo-windows.png" alt="Thirteen questions on a logarithmic scale: how far right answers reach, the tolerance, and where wrong answers lie. Six of them have a problem" width="1650" height="990" loading="lazy">
  <figcaption>Five questions from my benchmark and eight more. Bold ones have a problem at the tolerance they were given.</figcaption>
</figure>

## What it found in my own benchmark

I tried it on the five text questions of [engineering-ai-evals](/projects/engineering-ai-evals/) first. Two of them were bad.

The shaft question accepted the wrong failure theory. With 210 N·m of bending and only 75 N·m of torque, the answer is 23.82 mm instead of 23.71 mm, 0.47 % off. The question now has 80 N·m.

The pressure vessel question refused a right answer. The textbook formula gives a wall of 9.60 mm, the ASME formula 9.74 mm. That is 1.5 % off, and the tolerance was 1 %.

Then I worked out 5,869 misreadings of my 360 beam drawings: a dimension left out or counted twice, two loads mixed up, the wrong moment taken as the largest. At my tolerance of ±2 %, 294 of them pass. And one had really happened. I had published that Gemini 3.5 Flash-Lite solved 297 of 300 beams. In one of the 297 it had worked out moments of 22.75 and 23 kN·m and then named 22.75 as the largest. The score is 296.

Now a person has to read every accepted answer that is too far off for rounding before I publish a result.

## How it is checked

The formula language agrees with Python on 3,000 random formulas. All thirteen reference answers are worked out a second time by a different route. The error of the wrong shaft theory matches its closed form, and every suggested repair is run again to see that it works.

## Limits

It knows the wrong methods I list and the slips of the formula I write. Somebody can still find a new way to be wrong. And a suggested number is only arithmetic: the program doesn't know that oil can't leave a cooler hotter than it came in.
