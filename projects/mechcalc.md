---
layout: project
permalink: /projects/mechcalc/
title: MechCalc
tag: Web app · iPhone app · JavaScript · SwiftUI
description: "Four machine-design checks in your pocket: bolt torque, shaft diameter, beam deflection and heat-sink fin spacing. An offline web app, a native iPhone app, and one set of tested formulas behind both."
image: /assets/covers/mechcalc.jpg
repo: mechcalc
post: /blog/2026/12/mechcalc-one-set-of-formulas/
live: /mechcalc/
facts:
  - label: Calculators
    value: "bolt, shaft, beam, fins"
  - label: Works offline
    value: "service worker"
  - label: Data collected
    value: "none"
  - label: Tests
    value: "9, against the Python library"
---

## The problem

There are four checks I kept redoing by hand: the tightening torque for a bolt, the minimum diameter of a shaft, how far a beam bends, and how far apart heat-sink fins should be. None is hard, but each one sends me to a table. I wanted them on my phone, working with no signal, and giving exactly the same numbers as my tested Python code.

## Try it

This is the web version, running live inside the page. On a phone, open [tunasahin.com/mechcalc](/mechcalc/) and choose *Add to Home Screen* to install it.

<div class="phone"><iframe src="/mechcalc/" title="MechCalc web app" loading="lazy"></iframe></div>

{% if site.appstore_url != "" %}The native iPhone app is [on the App Store]({{ site.appstore_url }}).{% else %}The native iPhone app has been submitted to the App Store.{% endif %}

## How it is built

- **One file of maths.** All formulas live in `calc.js` as pure functions with no page code, so the same file runs in the browser and under Node's test runner in CI.
- **Tested against the Python library.** The tests use numbers from [machine-design-calcs](/projects/machine-design-calcs/): an M10 class 8.8 bolt gives 25.2 kN of preload and 50.5 N·m of torque, a 3 kW shaft at 1450 rpm gives 22.23 mm, a 50 mm heat sink at 20 Pa gives a 1.30 mm fin gap.
- **A real app feel on iOS.** Full-screen display, safe areas for the notch, a bottom tab bar, numeric keypads and automatic dark mode. A web manifest and a service worker make it installable and offline.
- **A native version.** The SwiftUI app ports the same functions to Swift. It is free, has no ads, needs no account and collects no data.

## What the numbers assume

- **Bolt torque** uses a nut factor of 0.2, the textbook value for an unspecified thread condition, and a preload of 75 % of proof load for a reusable joint (90 % for a permanent one). Class 8.8 has a proof strength of 580 MPa up to M16 and 600 MPa above (ISO 898-1); the first iPhone version still uses 600 for every size, about 3 % high for the small ones, until its next update.
- **Shaft size** is a static distortion-energy check, a lower bound for a rotating shaft, where fatigue usually governs.
- **Beam deflection** is small-deflection Euler–Bernoulli theory for a rectangular section.
- **Fin spacing** starts from the Bejan & Sciubba scaling law and is refined with my [heat-sink-cfd](/projects/heat-sink-cfd/) study.

The [blog post](/blog/2026/12/mechcalc-one-set-of-formulas/) tells how the formulas travelled from Python to the web to Swift, and what App Review asked for along the way.

## What's next

- Bearing life (L10) and spur-gear Lewis stress tabs
- An SI / imperial unit switch
