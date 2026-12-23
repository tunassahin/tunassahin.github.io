---
date: 2026-12-22 15:00:00 +0100
image: /assets/covers/shop-scheduler.jpg
title: "There is no best dispatching rule: scheduling one day in a machine shop"
description: "Ten jobs, five machines, and the free machine has to take one of the waiting jobs. Eight rules of thumb, a tabu search and an exact solver give very different days, depending on what you want."
tags: [operations, scheduling, optimisation]
---

A machine in a workshop has just finished, three jobs are waiting for it, and someone has to say which one goes next. This happens many times a day. I study engineering and business, and this question belongs to both, so I wanted to see how much the choice matters. I built [shop-scheduler](/projects/shop-scheduler/) and gave it one realistic day to plan.

## The day

Ten jobs on five machines: a saw, a lathe, a mill, a drill and an inspection bench. A shaft goes saw → lathe → mill → inspection, a housing goes saw → mill → drill → inspection, a fixture visits all five, and so on. Each job has a due date, measured in minutes from the start of the first shift. The mill carries 675 minutes of work by itself, so whatever the order, the day can't be shorter than that.

This is the job-shop scheduling problem. It is easy to state and very hard to solve exactly: the number of possible orders grows like the factorial of the number of jobs on each machine, which is why real shops use rules of thumb.

## Eight rules of thumb

A dispatching rule is a way to break the tie when a machine becomes free. Shortest operation first (SPT), most work remaining (MWKR), earliest due date (EDD), first come first served (FCFS)… I applied each through the Giffler–Thompson algorithm, which builds the schedule step by step and never leaves a machine idle when a job could have used it.

| Rule | Day ends at | Average job finishes at | Late jobs | Minutes late in total |
|---|---|---|---|---|
| FCFS | 735 | 413.5 | 5 | 590 |
| LWKR (least work remaining) | 845 | **336.5** | 3 | 155 |
| MWKR (most work remaining) | **715** | 513.5 | 8 | 1590 |
| EDD | 870 | 355.5 | **1** | **30** |

Each rule wins at something. MWKR starts the long jobs early, so it gives the shortest day, but it leaves short urgent jobs waiting, and eight of ten are late. LWKR clears the small jobs quickly, so the average job is finished earliest. EDD has only one late job, and the day is 155 minutes longer than with MWKR. So when you choose a rule, you also choose a goal.

## Doing better than the rules

A rule only looks at the jobs that are waiting now. A search can look at the whole day. The tabu search in the library starts from a rule's schedule and keeps swapping two neighbouring operations on the same machine, always taking the best swap it hasn't just undone, even when that swap makes things worse for a while. That is how it gets out of a local minimum.

If I ask for the **shortest day**, it finds 700 minutes, 15 minutes better than any rule. If I ask for the least **lateness**, it finds a schedule where no job is late, with a 790-minute day.

I checked both against an exact solver (OR-Tools CP-SAT), which can prove that nothing better exists. 700 minutes is the shortest possible day, and a schedule with no late job does exist. On 17 standard and random benchmarks the tabu search finds the proven optimum 14 times and is never more than 1.4 % above it.

## Short day or no late jobs

The shortest possible day makes eight of ten jobs late. Getting every job out on time makes the day 90 minutes longer. Neither schedule is wrong. But a planner who only looks at one number, for example when the day ends, may not notice the eight late jobs.

The rules are still useful. EDD came within 30 late minutes of perfect with no search at all, and that may be good enough when the plan changes every hour anyway. The search is worth it when one goal clearly matters most.

You can try it [on the project page](/projects/shop-scheduler/): edit the jobs, change a due date or a route, and see how the Gantt chart and the late jobs change. It runs in the browser with a port of the same code, and a script checks that both versions produce exactly the same schedules.

It doesn't model set-up times between jobs, alternative machines for the same operation, jobs that arrive during the day, or machines that break down. A real shop has all four.
