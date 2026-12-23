---
date: 2026-12-20 17:00:00 +0100
image: /assets/covers/eval-board.jpg
title: "From a benchmark folder to a service: building Eval Board"
description: "How I turned an engineering benchmark into a small web service for several users, with a grader that never shows the answers and tests that run on two databases."
tags: [AI evaluation, web, testing]
---

[engineering-ai-evals](https://github.com/tunassahin/engineering-ai-evals) is a folder of tasks and a grading script. That works when I'm the only one running it. As soon as a second person wants to try a model, there are new questions. Who submitted what? Where are the results kept? How do you stop someone from reading the answer key?

[Eval Board](https://github.com/tunassahin/eval-board) is the same benchmark inside a small web service. You can [try it live](https://eval-board.onrender.com); it runs on free hosting, so the first visit after a quiet spell takes about a minute to wake up.

## What a user does

1. Sign up and create an API key.
2. Download the prompts as JSONL. They contain the questions and the beam sketches, never the answers.
3. Run a model, then upload its answers as a JSON file or `POST` them to the API.
4. Get a report in a second: the overall score, the score per group (text, original sketches, perturbed twins) and the **perturbation gap**. They can then choose whether the run shows up on the public leaderboard.

![Run report and leaderboard](/assets/covers/eval-board.jpg)

Right now the leaderboard has two rows, and neither is a real model. Both are synthetic baselines. The first is the reference answers themselves, at 100 %. The second is an "image-blind" run that answers every perturbed sketch as if it were the original, which gives a gap of +100 points. So you can see what the grader reports at the two extremes.

## Keeping the answers and the keys safe

The report says pass or fail and nothing more. The original grading script prints the expected value next to each wrong answer, the way a test runner does. That's fine on my own machine, but on a public service a single submission would be enough to copy the whole answer key into the next run. Now no page, API response or download contains a reference value. One test checks every public view of every task for any of the answer numbers.

Passwords and API keys are stored in different ways. A password is short and guessable, so it gets a slow, salted hash (scrypt). An API key is 256 random bits, so nobody can guess it, and a fast SHA-256 hash is enough. The fast hash also lets the server find a key by its hash in one lookup. Either way the database never holds the secret itself, and a new key is shown exactly once.

Adding a benchmark needs no new code. Each one is a folder with a `benchmark.json`, which the server checks when it starts: unique ids, known groups, images that actually exist. The engineering benchmark is generated from the original repository by a script, so the two can't drift apart. A held-out test set works the same way, except that its folder lives on the server and never goes to GitHub.

## Testing it like a service

The tests cover the grading maths, and also check that:

- a private run is invisible to anyone else, both on its page and through the API
- a revoked key stops working at once
- a submission over the hourly limit is refused
- a form posted without a valid CSRF token is rejected
- an image request can't climb out of its folder with `../`

The suite runs twice in CI, on SQLite and on PostgreSQL 16, because the production setup uses PostgreSQL and the two databases don't behave identically. A third job builds the Docker image, starts it and checks that it serves the leaderboard.

## What it can't promise

This benchmark's answers are public on purpose, so anyone can check them. A model could have seen them during training for the same reason, so the leaderboard is only a demonstration, and the benchmark page says so. Accounts have no email verification yet. Next I want a held-out set of new sketches that never goes to GitHub. That is why every benchmark has its own folder.
