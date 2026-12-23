---
date: 2026-12-19 17:00:00 +0100
image: /assets/covers/mechcalc.jpg
title: "One set of formulas, three places: building MechCalc"
description: "How a tested Python library became an offline web app and then a native iPhone app without the numbers drifting, and what App Review asked for along the way."
tags: [machine design, iOS, testing]
---

There are four machine-design checks I keep redoing by hand: the tightening torque for a bolt, the minimum diameter of a shaft, how far a beam bends, and how far apart heat-sink fins should be. None of them is hard, but each one sends me to a table or a formula sheet. So I made [MechCalc](https://github.com/tunassahin/mechcalc), a small calculator that runs offline on a phone.

The part that needed care was keeping one set of formulas correct in three different places.

## Step 1: a tested library

The maths started in Python, in [machine-design-calcs](https://github.com/tunassahin/machine-design-calcs). That library is tested against worked examples from Shigley and the values in ISO 898-1. That is where I decide *which* formula to trust and check that I typed it correctly.

## Step 2: a web app with no build step

The first app was a Progressive Web App: one HTML page, a web manifest, and a service worker that caches everything, so it keeps working with no signal. You open [tunasahin.com/mechcalc](https://tunasahin.com/mechcalc/) and choose *Add to Home Screen*.

All the maths is in a single file, `calc.js`, with only pure functions and no page code. That way the same file also runs under Node's test runner in CI. This is the bolt function, more or less in full:

```js
export function boltTorque({ d, pitch, propertyClass = "8.8", nutFactor = 0.2, reusable = true }) {
  const At = tensileStressArea(d, pitch ?? COARSE_PITCH[d]);
  const Sp = proofStrength(propertyClass, d);     // MPa, ISO 898-1
  const Fi = (reusable ? 0.75 : 0.9) * At * Sp;   // preload, N
  return { At, Fi, T: (nutFactor * Fi * d) / 1000 }; // torque, N·m
}
```

The tests compare it with numbers that came from the Python library:

| Reference case | Result |
|---|---|
| M10, class 8.8, reusable joint | preload 25.2 kN, torque 50.5 N·m |
| Shaft: 3 kW at 1450 rpm, M = 150 N·m, S<sub>y</sub> = 350 MPa, n = 2.5 | d<sub>min</sub> = 22.23 mm |
| Fin gap: 50 mm long sink, 20 Pa fan pressure | 1.30 mm, 22 fins of 1 mm in 50 mm |

If a "small cleanup" ever changes one of these numbers, CI turns red before anyone sees it.

**Correction, 22 December 2026.** The first row used to say 26.1 kN and 52.2 N·m. The library took 600 MPa as the proof strength of every class 8.8 bolt, but in ISO 898-1 that value is for bolts above 16 mm; up to M16 it is 580 MPa. The old torque was about 3 % too high. The tests didn't catch it because all three versions agreed with each other, and all three had the same wrong input: a shared reference protects against typing mistakes, not against a mistake in the reference. The library and the web app are fixed, and the iPhone app gets the fix in its next update.

**Correction, 24 December 2026.** The last row used to say 38 fins. That was the width divided by the gap, with no room for the fins themselves. If they are 1 mm thick, 22 fit.

## Step 3: a native iPhone app

Then I wrote the native SwiftUI version and ported the same functions to Swift. It's free, has no ads, needs no account and collects no data. All calculations run on the phone.

## What the numbers assume

You should know these before you use a number from it.

The bolt torque uses a nut factor of K = 0.2, the usual textbook value when the thread condition isn't specified. Lubrication or coatings lower it, and then the same torque gives a higher preload. The preload is 75 % of proof load for a reusable joint and 90 % for a permanent one, as in Shigley.

The shaft size is a *static* distortion-energy check. A rotating shaft under bending is loaded in fatigue, and that usually needs a thicker one. Take the result as a lower bound.

The beam uses small-deflection Euler–Bernoulli theory for a rectangular section. The fin spacing starts from the Bejan & Sciubba (1992) scaling law, and the app refines it with my [heat-sink-cfd](/blog/2026/12/heat-sink-fin-spacing/) study.

## What App Review asked for

My first submission came back with a request for more information. Apple wanted a screen recording from a real device, a short explanation of who the app is for, and answers on accounts, external services and in-app purchases.

If you are submitting your first app, put those answers in the App Review notes from the start, even for a simple offline app. It takes ten minutes and can save days. And if you upload a new build after a rejection, replying to the message is not enough. You also have to press *Resubmit to App Review*, or the app just sits there.

{% if site.appstore_url != "" %}MechCalc is now [on the App Store]({{ site.appstore_url }}).{% else %}As I write this, MechCalc is waiting for App Review.{% endif %} The web version works today, and every formula is on [GitHub](https://github.com/tunassahin/mechcalc) if you'd like to check my numbers.
