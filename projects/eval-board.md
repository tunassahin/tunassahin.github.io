---
layout: project
permalink: /projects/eval-board/
title: eval-board
tag: Web service · FastAPI · PostgreSQL
description: "A multi-user web service that grades AI models on verifiable engineering benchmarks. Sign up, create an API key, submit a model's answers and get a graded report in seconds. Teams can keep private benchmarks that only their members see."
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
    value: "41, in CI + Docker"
  - label: Answer leaks
    value: "none: pass/fail only"
---

## The problem

A benchmark that lives in a folder works for one person. As soon as several people want to compare models on it, the questions change. Who submitted which run? Can a report show what went wrong without giving away the answer key? Can a team test its models on tasks that never become public?

## What it does

- **Accounts and API keys.** Passwords are hashed with scrypt, every form has a CSRF token, and API keys are shown once and stored only as SHA-256 hashes. A user can have up to five keys and revoke any of them.
- **Submissions** through a JSON API or a file upload, limited to 20 an hour per account. Missing or malformed answers count as wrong, never as errors, so leaving tasks out can never raise a score.
- **Reports that don't leak.** A report says pass or fail for each task, never the expected value. Otherwise one submission would be enough to copy every answer into the next.
- **Leaderboards.** The best public run per user and model goes on the board. Private runs are visible only to their owner.

<figure>
  <img src="/assets/projects/eval-board-report.jpg" alt="Run report with overall score, per-group accuracy and the perturbation gap, followed by pass/fail per task" width="1280" height="660" loading="lazy">
  <figcaption>A run report: scores per group, the perturbation gap, and pass/fail for each task. The expected values are never shown.</figcaption>
</figure>

## Teams and private benchmarks

A team is a shared space with owner and member roles. Owners invite people with single-use links that expire after seven days and are stored only as hashes. They also upload their own `benchmark.json` files, through the web or the API. These benchmarks live in the database, never on GitHub, so they can serve as held-out test sets.

The access rule is simple: a team's tasks, runs and leaderboard are visible to its members only. Everyone else gets the same 404 as for a benchmark that doesn't exist, so not even the names leak. A team always keeps at least one owner. Uploaded benchmarks go through the same validator as the built-in ones.

<figure>
  <img src="/assets/projects/eval-board-team.jpg" alt="A team-only benchmark page with a team-only badge, prompt download and an empty leaderboard" width="1200" height="700" loading="lazy">
  <figcaption>A team benchmark: visible only to the team, where every run counts on the board.</figcaption>
</figure>

## Engineering notes

- **Two databases, one test suite.** CI runs all 41 tests on SQLite and on PostgreSQL 16, then builds the Docker image and checks that it starts and serves the leaderboard.
- **Upgrading a live database without migrations.** Teams were added as new tables only, so the running database picked them up on deploy. Before the deploy, the new version was started on a database created and filled by the previous version, to check that the old data and the new features both worked. A test pins the columns of the existing tables, so a later change can't silently break the live database.
- **Hosting.** Docker on Render's free tier, with an external PostgreSQL on Neon. The free server sleeps after 15 minutes, so the first visit takes about a minute.

<figure>
  <img src="/assets/projects/eval-board-leaderboard.jpg" alt="Public leaderboard with two synthetic baselines" width="1280" height="780" loading="lazy">
  <figcaption>The public leaderboard. Both rows are synthetic baselines, labelled as such: the reference answers (100 %) and an image-blind run (gap +100 pp).</figcaption>
</figure>

## What's next

- A review workflow: authors write tasks, reviewers approve or send them back, approved tasks become a new benchmark version
- Real model results from the SketchBench runner in [engineering-ai-evals](/projects/engineering-ai-evals/)
- Email verification and password reset
