---
date: 2026-12-20 17:00:00 +0100
image: /assets/covers/eval-board.jpg
title: "From a benchmark folder to a service: building Eval Board"
description: "Turning an engineering benchmark into a small multi-user web service: accounts, API keys, a grader that never leaks answers, and tests that run on two databases."
tags: [AI evaluation, web, testing]
---

[engineering-ai-evals](https://github.com/tunassahin/engineering-ai-evals) is a folder of tasks and a grading script. That works when I'm the only one running it. As soon as a second person wants to try a model, the questions change: who submitted what, where are the results kept, how do you stop someone from reading the answer key, and how do you compare runs fairly?

[Eval Board](https://github.com/tunassahin/eval-board) is my answer to those questions: the same benchmark, wrapped in a small web service. You can [try it live](https://eval-board.onrender.com); it runs on free hosting, so the first visit after a quiet spell takes about a minute to wake up.

## What a user does

1. Sign up and create an API key.
2. Download the prompts as JSONL. They contain the questions and the beam sketches, never the answers.
3. Run a model, then upload its answers as a JSON file or `POST` them to the API.
4. Get a report in a second: the overall score, the score per group (text, original sketches, perturbed twins) and the **perturbation gap**. They can then choose whether the run shows up on the public leaderboard.

![Run report and leaderboard](/assets/covers/eval-board.jpg)

Right now the leaderboard holds two rows, and both are **synthetic baselines, not models**. The first is the reference answers themselves, at 100 %. The second is an "image-blind" run that answers every perturbed sketch as if it were the original, which gives a gap of +100 points. Together they show what the grader reports at the two extremes.

## Three decisions that mattered

**The report says pass or fail, nothing more.** The original grading script prints the expected value next to each wrong answer, the way a test runner does. That's fine on my own machine, but on a public service a single submission would be enough to copy the whole answer key into the next run. Now no page, API response or download contains a reference value. One test checks every public view of every task for any of the answer numbers.

**Passwords and API keys are stored differently.** A password is short and guessable, so it gets a slow, salted hash (scrypt). An API key is 256 random bits, so nobody can guess it, and a fast SHA-256 hash is enough. The fast hash also lets the server find a key by its hash in one lookup. Either way the database never holds the secret itself, and a new key is shown exactly once.

**A benchmark is data, not code.** Each benchmark is a folder with a `benchmark.json`, which the server checks when it starts: unique ids, known groups, images that actually exist. The engineering benchmark is generated from the original repository by a script, so the two can't drift apart. A held-out test set works the same way, except that its folder lives on the server and never goes to GitHub.

## Testing it like a service

The 27 tests cover more than the grading maths. They also check that:

- a private run is invisible to anyone else, both on its page and through the API
- a revoked key stops working at once
- a submission over the hourly limit is refused
- a form posted without a valid CSRF token is rejected
- an image request can't climb out of its folder with `../`

The suite runs twice in CI, on SQLite and on PostgreSQL 16, because the production setup uses PostgreSQL and the two databases don't behave identically. A third job builds the Docker image, starts it and checks that it serves the leaderboard.

## Honest limits

This benchmark's answers are public on purpose, so anyone can audit them. That also means a model could have seen them during training, so the leaderboard is a demonstration and not a contamination-free test; the benchmark page says so. Accounts have no email verification yet. The next step is a held-out set of new sketches that never goes to GitHub, which is exactly the case the folder-per-benchmark design was built for.
