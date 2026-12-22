---
date: 2026-12-22 20:20:00 +0100
image: /assets/covers/stock-policy.jpg
title: "Why the textbook reorder point misses its own target"
description: "The formula promises that 98 % of the demand is served from the shelf. Simulated for 1000 years, it delivers 96.5 %. The missing part is a detail the formula never mentions: someone has to look at the shelf."
tags: [operations, inventory, simulation]
---

Every operations management book has a formula for when to reorder. You choose a service level, put in the average demand, how much it varies and how long the supplier takes, and out comes a number: order when the stock falls to this level. I study business next to engineering, and an engineer's first question about a formula is whether it does what it says. So I built [stock-policy](/projects/stock-policy/), which runs the formulas and then simulates what happens.

## The shelf

Ten items of a small metal workshop. The items and prices are invented, but the numbers are the kind you would expect. Take the first one, 3 mm steel sheet: 4 sheets are used per day on average, on some days one, on others ten. The supplier needs about 5 days. An order is 85 sheets.

The target is a **fill rate of 98 %**: out of 100 sheets that are needed, 98 should come straight from the shelf. The textbook formula says to reorder at **23 sheets**.

## 1000 simulated years later

| Item | Target | Textbook reorder point | Fill rate reached |
|---|---|---|---|
| Steel sheet 3 mm | 98 % | 23 | 96.5 % |
| Aluminium bar 40 mm | 98 % | 38 | 96.7 % |
| Cutting disc 125 mm | 98 % | 22 | 96.8 % |
| Bearing 6204 | 99 % | 23 | 98.2 % |
| Screw M8×30 | 99 % | 598 | 98.3 % |

It misses on all ten items, always in the same direction. 96.5 % instead of 98 % sounds harmless until you look at it from the other side: the shortages are 3.5 % instead of 2 %, about **70 % more** than planned.

A shortfall on every item, and never a surplus, isn't bad luck. Something systematic is missing, and it is not in the code: it is in what the formula assumes.

## The hidden assumption

The formula assumes that the order goes out **at the exact moment** the stock reaches 23. That would be true if someone stood next to the shelf and watched every sheet leave.

In the simulation, as in most workshops, the stock is checked once a day. In the morning there are 25 sheets and everything is fine. During the day 6 are used. In the evening someone counts 19 and places the order, 4 sheets too late. The stock never waits at the reorder point. It jumps over it.

This jump is called the **undershoot**, and its average has a neat formula:

average undershoot ≈ E[D²] / (2 · E[D])

where D is the demand of one day. For the steel sheet that is 2.8 sheets, about 70 % of a day's demand. It is more than half a day because a day with high demand is more likely to be the one that crosses the line.

## The repair

The reorder point has to cover the demand while waiting for the supplier **and** the undershoot. With this one addition, 23 becomes 26 sheets:

| Item | Target | Corrected reorder point | Fill rate reached |
|---|---|---|---|
| Steel sheet 3 mm | 98 % | 26 | 97.9 % |
| Aluminium bar 40 mm | 98 % | 43 | 98.1 % |
| Cutting disc 125 mm | 98 % | 29 | 98.2 % |
| Bearing 6204 | 99 % | 27 | 98.9 % |
| Screw M8×30 | 99 % | 716 | 99.0 % |

![Left: half a year of stock. Right: the fill rate promised by each formula and reached in simulation](/assets/projects/stock-policy.png)

I didn't discover the undershoot. It is well known in inventory theory, and more advanced books treat it properly. But the version most students learn leaves it out, usually without saying so.

## The other formula is much kinder

The same books give a formula for *how much* to order, the economic order quantity. It has a reputation for being unrealistic, because nobody knows the exact cost of placing an order. It hardly matters: ordering 1.5 times the ideal quantity costs only 8 % more, and twice the ideal quantity 25 % more. The cost curve is flat around its minimum, so a rough guess is good enough.

It is a useful contrast. One formula looks rough and is very forgiving. The other looks precise and is off by the thing it doesn't mention.

## What I take from it

A formula is a promise with conditions, and the conditions are often not printed next to it. A simulation doesn't share them, and that is why the two disagreeing was the most useful result of the project.

It has its own limits. Demand here has no season and no trend, and every item is planned alone. For very irregular items even the corrected formula is a bit optimistic, and then I would trust the simulation.

You can [try it with your own item](/projects/stock-policy/), or paste the past demand of something you really keep on a shelf.
