---
layout: project
permalink: /projects/robot-arm-control/
title: robot-arm-control
tag: Robotics · control · Python
description: "A two-link robot arm from scratch: kinematics, dynamics and five controllers. Tap a point, watch the arm go there, and see how much a controller gains from knowing the physics, and what it loses when the payload is not what it thinks."
image: /assets/covers/robot-arm-control.jpg
repo: robot-arm-control
post: /blog/2026/12/robot-arm-wrong-payload/
calc: arm
facts:
  - label: Model right
    value: "0.19 mm tip error"
  - label: Payload unknown
    value: "84 mm off at rest"
  - label: Controllers
    value: "PD to computed torque"
  - label: Tests
    value: "28, in CI"
guess:
  - {"q": "Take the best controller, computed torque, but don't tell it about the 1.5 kg in the gripper. How far from the target does it stop?", "options": ["Less than 1 mm", "About 8 mm", "About 84 mm"], "answer": 2, "set": {"Controller": "computed-torque", "The controller knows the payload": false}, "read": "Error at rest", "why": "It trusts its model, and the model is wrong. Nothing in the controller notices that it never arrived."}
  - {"q": "Same hidden weight, but a plain PID on each joint. Where does it end up?", "options": ["Even further off", "About 5 mm off, and closing in", "Within 0.1 mm of the target"], "answer": 1, "set": {"Controller": "pid", "The controller knows the payload": false}, "read": "Error at rest", "why": "Its gains were set for an empty gripper, so it is slow. But the integral term needs no model: it keeps pushing for as long as there is an error."}
---

## The problem

A robot arm is hard to control for a reason that doesn't show in its drawings: its joints push each other around. When the shoulder accelerates, the elbow feels it. The inertia changes with the pose, gravity changes with the angle, and whatever the gripper picks up changes both. A PID loop on each joint treats all of that as a disturbance. A controller that carries a model of the arm can cancel it before it causes an error, if the model is right.

## Try it

Tap inside the ring and the tip goes there. Change the controller and its gains, put more weight in the gripper, or stop telling the controller about it. The simulation runs in your browser; the JavaScript is a port of the Python library, and a script in this site's repository runs 300 random arms, moves and controllers through both. They agree to 10⁻¹¹.

<div class="calc" data-calc="arm"><p>The simulator needs JavaScript. <code>python example.py</code> prints the same numbers for the first move.</p></div>

## Method

- **Kinematics:** closed-form forward and inverse, both elbow configurations, the Jacobian, and straight-line moves of the tip with exact joint speeds and accelerations.
- **Dynamics:** the full equations of motion with a payload at the tip, viscous and Coulomb friction, integrated with a fourth-order Runge–Kutta scheme.
- **Controllers:** PD and PID on each joint, PD with gravity compensation, computed torque, and computed torque with an integral term. They run at a fixed rate with limited torque, like a real drive, and each one gets its own model of the arm, which may be wrong.
- **Fastest move:** inverse dynamics along the path gives the torque each joint needs, and a bisection finds the shortest duration that stays within the limits.

<div class="eqs">
<div class="eq" data-tex="M(q)\,\ddot q + C(q,\dot q)\,\dot q + G(q) + f(\dot q) = \tau"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>M</mi><mo stretchy="false">(</mo><mi>q</mi><mo stretchy="false">)</mo><mtext> </mtext><mover accent="true"><mi>q</mi><mo>¨</mo></mover><mo>+</mo><mi>C</mi><mo stretchy="false">(</mo><mi>q</mi><mo separator="true">,</mo><mover accent="true"><mi>q</mi><mo>˙</mo></mover><mo stretchy="false">)</mo><mtext> </mtext><mover accent="true"><mi>q</mi><mo>˙</mo></mover><mo>+</mo><mi>G</mi><mo stretchy="false">(</mo><mi>q</mi><mo stretchy="false">)</mo><mo>+</mo><mi>f</mi><mo stretchy="false">(</mo><mover accent="true"><mi>q</mi><mo>˙</mo></mover><mo stretchy="false">)</mo><mo>=</mo><mi>τ</mi></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">The arm: inertia, the forces the joints exert on each other, gravity, friction, and the motor torques τ.</p>
<div class="eq" data-tex="\tau = M(q)\left(\ddot q_d + K_d\,\dot e + K_p\,e\right) + C(q,\dot q)\,\dot q + G(q) + f(\dot q)"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>τ</mi><mo>=</mo><mi>M</mi><mo stretchy="false">(</mo><mi>q</mi><mo stretchy="false">)</mo><mrow><mo fence="true">(</mo><msub><mover accent="true"><mi>q</mi><mo>¨</mo></mover><mi>d</mi></msub><mo>+</mo><msub><mi>K</mi><mi>d</mi></msub><mtext> </mtext><mover accent="true"><mi>e</mi><mo>˙</mo></mover><mo>+</mo><msub><mi>K</mi><mi>p</mi></msub><mtext> </mtext><mi>e</mi><mo fence="true">)</mo></mrow><mo>+</mo><mi>C</mi><mo stretchy="false">(</mo><mi>q</mi><mo separator="true">,</mo><mover accent="true"><mi>q</mi><mo>˙</mo></mover><mo stretchy="false">)</mo><mtext> </mtext><mover accent="true"><mi>q</mi><mo>˙</mo></mover><mo>+</mo><mi>G</mi><mo stretchy="false">(</mo><mi>q</mi><mo stretchy="false">)</mo><mo>+</mo><mi>f</mi><mo stretchy="false">(</mo><mover accent="true"><mi>q</mi><mo>˙</mo></mover><mo stretchy="false">)</mo></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">Computed torque: the controller asks for an acceleration and adds the torque that cancels the arm's own dynamics.</p>
<div class="eq" data-tex="\ddot e + K_d\,\dot e + K_p\,e = 0"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mover accent="true"><mi>e</mi><mo>¨</mo></mover><mo>+</mo><msub><mi>K</mi><mi>d</mi></msub><mtext> </mtext><mover accent="true"><mi>e</mi><mo>˙</mo></mover><mo>+</mo><msub><mi>K</mi><mi>p</mi></msub><mtext> </mtext><mi>e</mi><mo>=</mo><mn>0</mn></mrow></semantics></math></div><!--/eq-->
<p class="eq-note">What is left when the model is right: a damped spring for the error e.</p>
</div>

<figure>
  <img src="/assets/projects/arm-controllers.png" alt="Left: the tip's path for PID and computed torque. Middle: tip error over time when the controller knows the payload. Right: the same when it thinks the gripper is empty" width="1320" height="470" loading="lazy">
  <figcaption>The same 0.6 s move with 1.5 kg in the gripper. The error scale is logarithmic.</figcaption>
</figure>

## The worked example

The arm (0.40 + 0.30 m, 5 kg) carries 1.5 kg along a straight line of 0.6 m in 0.6 s. All controllers run at 1 kHz with the same nominal bandwidth.

| Controller | Payload | Largest tip error | Error at rest |
|---|---|---|---|
| PID on each joint | known | 47 mm | 0.06 mm |
| PD + gravity | known | 52 mm | 0.00 mm |
| **Computed torque** | **known** | **0.19 mm** | **0.00 mm** |
| Computed torque | not known | 95 mm | **84 mm** |
| Computed torque + integral | not known | 72 mm | 0.99 mm |

**The model makes the tracking error 250 times smaller, as long as it is right.** With a payload it doesn't know about, the same controller stops 84 mm from its target and stays there. An integral term removes that error, but slowly, because it can only correct what it has already seen.

## Verification

The equations of motion match Lagrange's equation differentiated numerically for 40 random arms, with a Lagrangian written separately from the velocities of the bodies. A free swing keeps its energy to 2·10⁻⁶ J over five seconds, halving the time step divides the integration error by 16, and small swings of the hanging arm repeat after exactly one period of its two natural modes. In closed loop, a PD controller sags by gravity torque over stiffness, and the computed-torque error decays as (1 + ωt)e<sup>−ωt</sup>, the closed form.

## Limits

Rigid links and ideal torque sources: no gearbox backlash, elasticity or rotor inertia, and the controller reads exact angles and speeds. On an arm with high gear ratios the rotor inertia dominates, and simple joint PID works much better than it does here. It is a simulation and has not been compared with a real arm.

## What's next

- Quantised encoders and an estimated speed
- Identifying the payload from the torques of the first move
- A third joint, so the arm leaves the plane
