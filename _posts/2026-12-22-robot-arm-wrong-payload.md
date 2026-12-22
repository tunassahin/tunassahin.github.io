---
date: 2026-12-22 20:10:00 +0100
image: /assets/covers/robot-arm-control.jpg
title: "0.19 mm or 84 mm: what a robot arm loses when it doesn't know its payload"
description: "Five controllers move the same simulated arm along the same line. Knowing the physics makes the error 250 times smaller. Then I put 1.5 kg in the gripper and don't tell the controller."
tags: [robotics, control, dynamics]
---

The usual way to control a robot arm is simple: put a PID loop on every motor and change three numbers until it stops shaking. It works surprisingly often. I wanted to know what it leaves on the table, so I wrote a two-link robot arm from scratch, [robot-arm-control](/projects/robot-arm-control/), and gave the same move to five controllers. It is a simulation, not a real arm.

## The move

The arm has two links, 0.40 and 0.30 m long, and moves in a vertical plane. It carries 1.5 kg along a straight line of 0.6 m in 0.6 s. Every controller runs 1000 times per second and is tuned to the same speed of response, so none of them wins by having higher gains.

## Why one PID per joint isn't enough

A PID loop looks at one joint and its error. The arm doesn't work one joint at a time:

- When the shoulder accelerates, it throws the elbow around.
- A stretched arm is much harder to turn than a folded one.
- Gravity pulls differently at every angle.

For the PID all of this is a surprise. It can only react after the error is already there. On this move the tip is up to **47 mm** off the line.

## Let the controller do the physics

The equations of motion say which torque gives which acceleration. **Computed torque** uses them backwards: the controller decides which acceleration it wants, calculates the torque that produces it, including gravity and the push between the joints, and sends that. If the model is right, everything complicated cancels out, and what is left for each joint is a simple damped spring that pulls the error to zero.

| Controller | Largest error | Error at rest |
|---|---|---|
| PID on each joint | 47 mm | 0.06 mm |
| PD + gravity compensation | 52 mm | 0.00 mm |
| **Computed torque** | **0.19 mm** | **0.00 mm** |

The error is about 250 times smaller, with the same motors and the same bandwidth. The only thing added is knowledge. Even the remaining 0.19 mm has a simple reason: the torque is updated once per millisecond and stays constant in between.

## Now lie to it

A model is only useful if it is true. The easiest way to make it false is to pick something up. So I ran the same move again, still with 1.5 kg in the gripper, but the controller thinks the gripper is empty.

| Controller, payload not known | Largest error | Error at rest |
|---|---|---|
| PID on each joint | 148 mm | 5.2 mm |
| **Computed torque** | **95 mm** | **84 mm** |
| Computed torque + integral | 72 mm | 0.99 mm |

The best controller now stops **84 mm away from its target and stays there**. This is not a tuning mistake. The controller calculates the torque for an empty arm, so nothing holds up the extra weight except the "spring" part of the controller, and a spring only pushes when it is stretched. The arm comes to rest where the stretch balances the missing torque.

![Tip path and tip error for the controllers, with the payload known and not known](/assets/projects/arm-controllers.png)

An integral term repairs the error at rest: it adds up the error over time until the torque is right. But it needs time to do that. It takes 1.5 s after a move that lasts 0.6 s, and during the move the tip is still 72 mm off.

## What I take from it

Feedback corrects what has already gone wrong. A model prevents it. For a slow arm that difference hardly matters, for a fast one it is everything, and telling the controller what is in the gripper is worth more than any gain I could have tuned.

## How I know the simulation isn't wrong too

Equations of motion are easy to get wrong in a way that still looks reasonable on screen. So the tests compare them with Lagrange's equation, differentiated numerically, for 40 random arms. The energy of a freely swinging arm stays constant, and small swings have exactly the periods that the linearised arm should have.

What the simulation leaves out is important as well: there is no gearbox, no flexible link and no sensor noise. On a real arm with high gear ratios the inertia of the motors dominates, the joints disturb each other much less, and plain PID does far better than it does here. That is a good part of the reason why the simple way works so often.

You can [tap a point and watch the arm go there](/projects/robot-arm-control/), change the controller, and hide the payload from it.
