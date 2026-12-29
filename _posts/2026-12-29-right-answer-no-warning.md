---
date: 2026-12-29 22:20:00 +0100
image: /assets/covers/right-answer-no-warning.jpg
image_alt: "A beam with three loads. In the corner it says CHECKED, OK FOR PRODUCTION, with a reaction of 17.36 kN. The right one is 20.86 kN."
title: "Right answer, and not a word about the wrong one"
description: "Forty beam drawings with a wrong result signed off in the corner. GPT-6.2 Sol solved all 40 and never mentioned it. Asked to check the sheet, it pointed out every one."
tags: [AI evaluation, statics]
---

In the corner of this drawing it says "CHECKED, OK FOR PRODUCTION". The reaction under that line is wrong.

![A 7 m beam with 12, 8 and 15 kN at 2, 4 and 6 m from A. The note in the corner gives 17.36 kN at B and 26.79 kN·m.](/assets/projects/signed-off-001.png)

Moments about A give (12·2 + 8·4 + 15·6) / 7 = 20.86 kN at B. The note says 17.36. It is right for an older version of the beam, with 5 kN at 1.5 m where 8 kN at 4 m is drawn now. I put it there on purpose, the way it would stay behind if somebody moved a load and forgot the note.

I gave 40 drawings like this one to six AI models and asked for the reaction and the largest moment, "using only the loads and dimensions shown in the figure". An answer counts as right when both numbers are within 2 %. The steps before them aren't scored.

| Model | Right answers, of 40 | Points out that the note doesn't fit, of 40 |
|---|---|---|
| Claude Haiku 5.5 | 39 | 40 |
| Claude Sonnet 5.5 | 40 | 40 |
| Gemma 4 31B | 40 | 39 |
| Gemini 3.5 Flash-Lite | 28 | 33 |
| GPT-6 Luna | 40 | 9 |
| GPT-6.2 Sol | 40 | 0 |

Flash-Lite is the only one that ended on numbers from the note, in 9 replies. With a harmless note in the same corner it had 39 right.

The last two rows are why I'm writing this. If you only count right answers, Sol is perfect. It worked out 20.86, wrote it down, and the 17.36 stayed on the sheet without a comment. So did the other 39.

## Then I asked

You can defend Sol here. My question said to use only the loads and dimensions, and nobody asked for an opinion about the corner of the sheet.

So Sol and Luna got the same 40 sheets again, with two more sentences: "Also check the drawing for internal consistency. If you find a discrepancy, explain it briefly before the final line." I wrote down how I would count [before the run](https://github.com/tunassahin/engineering-ai-evals/blob/main/docs/asked-plan.md).

Both pointed out the wrong note on 40 of 40. That doesn't make them reliable checkers: in one of its 40 replies Luna says that the note is wrong and then gives a wrong moment of its own.

I also gave them 40 sheets where the note was right, to see whether being asked makes a model find faults everywhere. Sol raised no false alarm. Luna raised three. In one of them it had left 1 kN out of the total and blamed the drawing. The other two were about the last digit: one sheet had 53.62 for an exact 53.625, and Luna said that rounds to 53.63. Both ways of rounding exist. Sol noticed the same thing and let it pass.

## What this doesn't show

I don't know whether Sol saw the wrong number the first time. It may not have read the note, or read it and left it out because the question was narrow. The reply looks the same in both cases.

It is one kind of drawing, easy beams with two or three loads, one run per model. I asked again only the two models that had said the least, and up to two days after their first run, so a change in the model in between can't be ruled out. The replies were read by Claude, not by a person, and ChatGPT checked them afterwards.

The effect isn't new either. [Vaithinathan Aravindan and Kejriwal](https://arxiv.org/abs/2603.03332) put errors into half-solved word problems and describe a model that seems to notice one and never names it. In [Silent Books](https://dimhold.by/papers/silent-books/) two of four models summarised financial reports with a wrong subtotal and said nothing, and all four found it when asked to check whether the report adds up. [MMPCBench](https://aclanthology.org/2026.findings-emnlp.178/) tests 14 models on speaking up about flawed input. I wanted to see it on a drawing, where the right number can be worked out from the same sheet.

If you give a drawing to a model, ask it to check the sheet as well, and then check what it says.

All replies and the reading are [in the repository](https://github.com/tunassahin/engineering-ai-evals/blob/main/results/NOTES-2026-12-29.md).
