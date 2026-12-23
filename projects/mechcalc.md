---
layout: project
permalink: /projects/mechcalc/
title: MechCalc
tag: Web app · iPhone app · JavaScript · SwiftUI
description: "Bolt torque, shaft diameter, beam deflection and heat-sink fin spacing on your phone, without a signal. There is a web app and a native iPhone app, and both use the same tested formulas."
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
    value: "11, against the Python library"
---

## The problem

There are four checks I kept redoing by hand: the tightening torque for a bolt, the minimum diameter of a shaft, how far a beam bends, and how far apart heat-sink fins should be. None is hard, but each one sends me to a table. I wanted them on my phone, working with no signal, and giving exactly the same numbers as my tested Python code.

## Try it

This is the web version, running live inside the page. On a phone, open [tunasahin.com/mechcalc](/mechcalc/) and choose *Add to Home Screen* to install it.

<div class="phone"><iframe src="/mechcalc/" title="MechCalc web app" loading="lazy"></iframe></div>

{% if site.appstore_url != "" %}The native iPhone app is [on the App Store]({{ site.appstore_url }}).{% else %}The native iPhone app has been submitted to the App Store.{% endif %}

## How it is built

All formulas are in `calc.js` as pure functions with no page code, so the same file runs in the browser and under Node's test runner in CI. The tests use numbers from [machine-design-calcs](/projects/machine-design-calcs/): an M10 class 8.8 bolt gives 25.2 kN of preload and 50.5 N·m of torque, a 3 kW shaft at 1450 rpm gives 22.23 mm, a 50 mm heat sink at 20 Pa gives a 1.30 mm fin gap.

On an iPhone the web version fills the screen, keeps clear of the notch, opens the number keypad and follows dark mode. A web manifest and a service worker let you install it and use it offline. The native app is written in SwiftUI, with the same functions ported to Swift. It is free, has no ads, needs no account and collects no data.

## What the numbers assume

The bolt torque uses a nut factor of 0.2, the textbook value for an unspecified thread condition, and a preload of 75 % of proof load for a reusable joint (90 % for a permanent one). Class 8.8 has a proof strength of 580 MPa up to M16 and 600 MPa above (ISO 898-1); the first iPhone version still uses 600 for every size, about 3 % high for the small ones, until its next update.

The shaft size is a static distortion-energy check. For a rotating shaft it is only a lower bound, because fatigue usually governs. The beam uses small-deflection Euler–Bernoulli theory for a rectangular section. The fin spacing starts from the Bejan & Sciubba scaling law and is refined with my [heat-sink-cfd](/projects/heat-sink-cfd/) study.

In the [blog post](/blog/2026/12/mechcalc-one-set-of-formulas/) I wrote about how the formulas got from Python to the web to Swift, and what App Review asked for.
