---
layout: project
permalink: /projects/eval-board/
title: eval-board
tag: Web service · FastAPI · PostgreSQL
description: "A web service that grades AI models on engineering benchmarks. Sign up, create an API key, submit a model's answers and get a graded report in seconds. Teams can keep benchmarks that only their members see, and write and review their own tasks."
image: /assets/covers/eval-board.jpg
repo: eval-board
post: /blog/2026/12/eval-board/
live: https://eval-board.onrender.com
facts:
  - label: Stack
    value: "FastAPI · SQLAlchemy"
  - label: Databases
    value: "SQLite · PostgreSQL 16"
  - label: Tests
    value: "89, in CI + Docker"
  - label: Answer leaks
    value: "none: pass/fail only"
---

## The problem

A benchmark in a folder works for one person. When several people want to compare models on it, there are new questions. Who submitted which run? Can a report show what went wrong without giving away the answer key? Can a team test its models on tasks that never become public?

## What it does

You create an account and up to five API keys, and you can revoke any of them. Passwords are hashed with scrypt, every form has a CSRF token, and API keys are shown once and stored only as SHA-256 hashes.

You send a model's answers through a JSON API or as a file, at most 20 times an hour. Missing or malformed answers count as wrong, so leaving tasks out can't raise a score. The report says pass or fail for each task and never shows the expected value. Otherwise one submission would be enough to copy every answer into the next.

The best public run per user and model goes on the leaderboard. Private runs are visible only to their owner.

The [How it works](https://eval-board.onrender.com/docs) page explains the grading, the perturbation gap and the `benchmark.json` format, and there is an [example report](https://eval-board.onrender.com/example) to look at before you sign up.

<figure>
  <img src="/assets/projects/eval-board-report.jpg" alt="Run report with overall score, per-group accuracy and the perturbation gap, followed by pass/fail per task" width="1280" height="660" loading="lazy">
  <figcaption>A run report: scores per group, the perturbation gap, and pass/fail for each task. The expected values are never shown.</figcaption>
</figure>

## Teams and private benchmarks

A team has owners and members. Owners invite people with single-use links that expire after seven days and are stored only as hashes. They also upload their own `benchmark.json` files, through the web or the API. These benchmarks live in the database, never on GitHub, so they can serve as held-out test sets.

Only its members can see a team's tasks, runs and leaderboard. Everyone else gets the same 404 as for a benchmark that doesn't exist, so not even the names leak. A team always keeps at least one owner. Uploaded benchmarks go through the same validator as the built-in ones.

<figure>
  <img src="/assets/projects/eval-board-team.jpg" alt="A team-only benchmark page with a team-only badge, prompt download, an empty leaderboard and its first published task" width="1200" height="700" loading="lazy">
  <figcaption>A team benchmark: visible only to the team, where every run counts on the board.</figcaption>
</figure>

## Writing and reviewing tasks

A task with a wrong answer is easy to miss. So tasks are written inside the team, and each one has to prove its answer before anyone else sees it.

Next to the prompt and the answer goes the working, as plain lines like `I = pi * d**4 / 64` and `answer = …`. The server runs it and refuses to send the task to review unless it reproduces the typed answer within a quarter of the tolerance. A dropped digit or a unit slip is caught right there. The calculation is never run as Python. The server parses the text and allows only numbers, arithmetic, variables and a fixed set of math functions. There are no imports, attributes or loops, and every number is a float, so `10**10**10` overflows and doesn't hang.

Then a second person looks at it. Reviewers approve a task or send it back with a comment, and nobody can review their own. Every decision is kept with the revision it applied to. An owner publishes all approved tasks for a benchmark at once, as v2, v3… Old runs keep the version they were graded on. Editing a published task reopens it, and the benchmark keeps the reviewed version until the new one is approved.

Members see only their own tasks. Reviewers and owners see all of them with the answers.

<figure>
  <img src="/assets/projects/eval-board-review.jpg" alt="A task in review: prompt, answer 52.9 kN, the author's calculation with a green check, a note to the reviewer, and Approve / Request changes buttons" width="1200" height="1160" loading="lazy">
  <figcaption>A task waiting for review. The calculation reproduces the answer, so the reviewer can focus on the prompt.</figcaption>
</figure>

## Trying to break it

In December I went through the service as an attacker would, on my own copy. The worst hole was in a team's name. It was printed inside a small script on the team page, so a name with the right quotes in it ran as code in the browser of any member who pressed "Leave". The name is plain text now, and the browser is told to accept scripts only from the site's own file.

The rest was smaller. Nothing slowed down password guessing, the login answered faster when an address had no account, and a request could be any size. All of it is fixed, with a test for each. The [README](https://github.com/tunassahin/eval-board#security) has the list and what is still missing.

## Engineering notes

CI runs all 108 tests on SQLite and on PostgreSQL 16, then builds the Docker image and checks that it starts and serves the leaderboard.

Teams and task review were added as new tables only, so the running database picked them up on deploy. Before the deploy, the new version was started on a database created and filled by the previous version, to check that the old data and the new features both worked. A test pins the columns of the existing tables, so a later change can't silently break the live database.

It runs in Docker on Render's free tier, with a PostgreSQL database on Neon. The free server sleeps after 15 minutes, so the first visit takes about a minute.

<figure>
  <img src="/assets/projects/eval-board-leaderboard.jpg" alt="The leaderboard of SketchBench hard with six models, from Gemma 4 31B with 100 % to Gemini 3.5 Flash-Lite with 78.1 %" width="1200" height="990" loading="lazy">
  <figcaption>Six real models on 160 beam drawings. A click on a model opens its report, and every task there links to its drawing. The other board, Engineering Mechanics v1, still has only two baselines, labelled as synthetic.</figcaption>
</figure>

## Not there yet

There is no email verification and no password reset. Tasks can only be written in the browser, not imported from a script. The six models on the board are runs I recorded with [engineering-ai-evals](/projects/engineering-ai-evals/); nobody else has submitted one yet.
