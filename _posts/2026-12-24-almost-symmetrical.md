---
date: 2026-12-24 10:05:00 +0100
image: /assets/covers/almost-symmetrical.jpg
image_alt: "A 6 m beam with loads at 0.5, 1, 4.5 and 5.5 m. The model works out 20.667 kN at B, calls the beam symmetrical and answers 22."
title: "It read the drawing right, then answered something else"
description: "An AI model got the reaction of a beam right, decided that the beam looked symmetrical, and changed its answer to a wrong one. It did that kind of thing on 17 of 40 drawings."
tags: [AI evaluation, statics]
---

Here is a beam, 6 m long, with four loads.

![A beam with 6, 16, 16 and 6 kN at 0.5, 1, 4.5 and 5.5 m from support A](/assets/projects/almost-022.png)

If the second 16 kN load were at 5 m, the beam would be symmetrical and each support would carry 22 kN. But it is at 4.5 m, so support A carries a little more than half and support B a little less: 20.67 kN.

I gave a drawing of this beam to Gemini 3.5 Flash-Lite. It listed all four distances correctly, took moments about A and got 20.667 kN for B. Then it wrote "Wait, let's check the positions" and listed them again, correctly again. It matched the load at 1 m with the one at 4.5 m, said that both are 2 m from the middle, and answered **22**.

The load at 4.5 m is 1.5 m from the middle. It had the right answer on paper and replaced it.

## Forty beams that are almost symmetrical

On my [first set of drawings](/projects/engineering-ai-evals/) the same model solved 296 of 300, and one of its four mistakes was of this kind. So I made 40 beams to test only that. Each one starts out symmetrical, and then one load moves by 25 or 50 cm. If you treat it as symmetrical anyway, the reaction is always at least 5 % off, so it can't pass by luck.

It solved 21 of the 40. In 17 of the 19 it got wrong, the reply says somewhere that the beam is symmetrical, and in 15 of those 17 every distance had been listed correctly first.

| The reply | Drawings | Wrong |
|---|---|---|
| mentions symmetry | 26 | 18 |
| doesn't mention it | 14 | 1 |

One of those 18 is a plain adding mistake. The other 17 come from the symmetry.

## Half symmetrical is worse

Nine times it did something stranger. It worked out B from the drawing, correctly, and then gave A the same value "by symmetry".

One of these beams carries 40 kN in total. B gets 18.4 kN, which is right. A gets 18.4 kN too, and now 3.2 kN are missing. The largest bending moment comes out at 10 kN·m, and it should be 19.6. If you size the beam for that, the real stress is almost twice what you think.

In 11 of the 17 the moment is too low like this. In the other six it is too high, which only wastes material.

Adding the two reactions and comparing them with the load takes a few seconds, and it finds all nine. It doesn't find beams like the first one, where both supports got half: 22 + 22 is 44, as it should be. There you have to take moments. The loads turn the beam about A with 124 kN·m, and 22 kN at 6 m push back with 132.

## What the two numbers don't show

My grader sees two numbers per drawing, the reaction and the largest moment. From those I would have said that the model misreads drawings. The replies say that most of these it read fine.

They also corrected me on another kind of drawing. I had made 40 beams with six loads and many short dimensions, because short ones had caught the model before. It misread one of the 40. Seven more were wrong, all of them in the adding and subtracting.

So the next version of the question should ask for the position of every load as well, or at least for both reactions. Then the grader can tell where it went wrong without anyone reading 160 replies.

## What I don't know

This is one small model and one run. With 40 drawings, 21 right means anything between 37 and 67 %. I haven't tried larger models yet, and I can't say why it happens, only that it does.

You can [tap through all 160 answers](/projects/engineering-ai-evals/#harder-drawings-122-of-160), or read [how the mistakes were sorted, with every raw reply](https://github.com/tunassahin/engineering-ai-evals/blob/main/results/gemini-3.5-flash-lite-hard/NOTES.md). The [game](/play/) ends every round with a beam the model got wrong. If you find that a bigger model does this too, I would like to know.

**Update, 25 December:** I gave the same 160 drawings to six models. Three of them hardly make this mistake: Gemma 4 31B solved all 40 of the almost symmetrical beams, GPT-6.2 Sol and Claude Sonnet 5.5 solved 39. The smaller ones do make it. GPT-6 Luna got five wrong and gave B exactly half the load every time. Claude Haiku 5.5 did that in three of its six. A second run of Flash-Lite solved 20, one fewer than the first. I also gave the same beams in words, as a list without a drawing, and Flash-Lite solved 22. So the drawing isn't what fools it. [All six models](/projects/engineering-ai-evals/#six-models-on-the-same-drawings).
