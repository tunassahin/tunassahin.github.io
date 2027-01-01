---
date: 2027-01-01 23:30:00 +0100
image: /assets/covers/the-key-was-wrong.jpg
image_alt: "Two numbers from a company report, 3,066,600 and 1,927,900. The answer key says the change is -59.1 %. The right answer is -37.1 %."
title: "The table said 37, the answer key said 59"
description: "I spent the end of 2026 checking the answer keys of AI tests. Two teams corrected theirs, and my own list of mistakes reached 24. What I keep from it for 2027."
tags: [AI evaluation, notes]
---

A company's number falls from 3,066,600 to 1,927,900. How much is that in percent?

Take the difference, divide by where you started: −37.1 %. The company prints the same −37.1 % in its own table. The answer key of the test said −59.1 %, because it divided by the new number.

A model that solved this question correctly got no point for it.

The question is from MultiHiertt, a test about tables in company reports. I found 27 answers like that in it, 16 of them with this same slip, and sent them to the authors on 28 December. Two days later they released a reviewed version with all 27 corrected, along with many others they had found themselves.

## How I got here

I began reading about how AI models are tested in mid-2025. Since the middle of 2026 I have been doing it: first writing and reviewing tasks, then making [a small test of my own](/projects/engineering-ai-evals/) with beam drawings. My own test had two wrong tolerances in it. Then I started on other people's keys.

I grew up around CNC machines in my family's workshop. There you check the number before you cut, because afterwards it is a part in the scrap bin. An answer key has no scrap bin. If it is wrong, the score still comes out, with a decimal and everything.

By the end of December I had looked at [twelve tests besides my own](/checked/). In one I found nothing. In another somebody else had reported everything before me. Most of the wrong answers are on [one list, row by row](/checked/findings/), so anyone can check me.

## The other list

I keep a second list, of [what I got wrong](/mistakes/). It has 24 entries now.

My answer grader read 1.250 as one and a quarter. In Turkish, my own language, that is one thousand two hundred and fifty. My print estimator gave a price of 0 for two cubes, because one was written inside out and the two volumes cancelled. And in the list of other people's wrong answers, two of my corrections were in thousands where the question asked for millions.

The newest entry is from today. I had sent 48 corrections to the authors of DocMath-Eval, another test about financial documents. 45 of them were the authors' own corrections to MultiHiertt, which had never reached this second test. In their reviewed version all 48 are changed, and in 47 the new answer is the one I gave. In the last one the key was wrong and so was I: I had used the right numbers from the wrong years.

They found that because they worked it out again and didn't just copy my number. I would like everyone to treat my reports that way.

## What I keep for 2027

- Recompute first, then look at the key. With the key in front of you it is too easy to find a reason why it is right.
- Say what I didn't check. 27 wrong answers is not an error rate, and there are probably more in the same file.
- Let a second check try to break every report before it goes out.

And there is one thing I want to build. A correction usually ends up in a GitHub issue, and whoever downloads the old file next year will never see it. I would like those corrections in one place, in a form that the program running the test can read, so that it can say "this question has a known problem" next to the score.

If there is a test whose score you don't quite believe, [tell me which one](/#contact). Happy new year.
