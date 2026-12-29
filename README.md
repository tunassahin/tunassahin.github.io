# tunassahin.github.io

Source of [tunasahin.com](https://tunasahin.com): Jekyll on GitHub Pages.

## Calculators

Fourteen project pages run the project's own code in the browser: `column-buckling`, `fatigue-life`,
`airfoil-panel-method`, `beam-fem`, `stl-print-cost`, `dxf-check`, `tolerance-stack`, `gcode-check`,
`shop-scheduler`, `robot-arm-control`, `sheet-nest`, `stock-policy`, `go-no-go` and `grader-check`. The JavaScript in `assets/js/calc-*.js` is a port of each Python
library; a page opts in with `calc: <name>` in its front matter and a `<div class="calc" data-calc="<name>">`.
`calc_needs: <name>` loads another calculator first (sheet-nest reads DXF files with the one from dxf-check).

`tools/check_calculators.py` runs random cases through both versions and compares them
(2,000 columns, 2,000 shafts, 120 airfoils, 500 beams, 300 STL files, 500 DXF drawings; the DXF
files are written with ezdxf):

```bash
python tools/check_calculators.py ../column-buckling ../fatigue-life ../airfoil-panel-method ../beam-fem ../stl-print-cost ../dxf-check
```

`tools/check_more_calculators.py` does the same for the next three (1,000 random tolerance
stacks with the same Monte Carlo seed, 1,500 random G-code programs, 300 random job shops; the
schedules must match operation for operation). It needs only the three libraries and node:

```bash
python tools/check_more_calculators.py ../tolerance-stack ../gcode-check ../shop-scheduler
```

`tools/check_new_calculators.py` covers the last three (300 random arms and moves, 300 random nesting
jobs, 500 random items with the same random demand; every nested part must land in the same place):

```bash
python tools/check_new_calculators.py ../robot-arm-control ../sheet-nest ../stock-policy
```

`tools/check_eval_calculators.py` covers go-no-go (its example questions and 400 with other numbers) and
grader-check (all 650 replies in three layouts and 6,000 random ones, with and without the decimal comma). Labels and verdicts must be identical.
The example questions on the page come from the library: `python tools/gonogo_questions.py ../go-no-go`.

```bash
python tools/check_eval_calculators.py ../go-no-go ../grader-check
```

## Equations

Display equations are written as `<div class="eq" data-tex="…"></div><!--/eq-->` in the Markdown and
turned into MathML once, so pages load no maths library:

```bash
npm i --no-save katex && node tools/equations.mjs
```

## Reel

`assets/reel.mp4` is assembled with ffmpeg crossfades (0.5 s). The column-buckling and fatigue-life segments
are drawn by `tools/reel_segments.py` (matplotlib + Pillow, 108 frames each at 30 fps), then encoded with
`ffmpeg -framerate 30 -i %04d.png -c:v libx264 -crf 18 -pix_fmt yuv420p` and inserted before the closing card.
The tolerance-stack, gcode-check and shop-scheduler segments come from `tools/reel_segments_2.py` (same style,
108 frames each) and were inserted the same way, after fatigue-life; the reel is now 43.1 s.

## Game, questions and corrections

- **Read the beam** (`play/`, also on the home page and the engineering-ai-evals page): `assets/js/play.js`, data in `assets/play/beams.json`. After a new SketchBench run: `python tools/play_data.py ../engineering-ai-evals results/<model> "<name>"`. It stops until every wrong reply has been read and explained in `SLIPS`; borderline ones are decided in the run's `review.json`.
- **Guess first** (`assets/js/guess.js`): questions under a calculator, in the page's front matter (`guess:`). The result is read from the calculator, never typed. After a change, `python tools/check_guess.py <url> <pages>` plays them all; compare the marked answer with the printed result.
- **What I got wrong** (`mistakes/`): add a correction here whenever a published number or tool turns out wrong.
- **Benchmarks I checked** (`checked/`): for each test, what was looked at, what was found, what was not checked, and the status of the report. Update the status when the authors reply. No error rate unless the questions were drawn at random.
- **The list of single mistakes** (`checked/findings/`): made by `tools/findings.py`, which works every row out again. Add the new row there and run it; the page, the CSV and the JSON follow.
- **Check your own test** (`checked/your-test/`): `assets/js/testcheck-core.js` is a port of `choices.py` and `steps.py` from grader-check. After a change in either, run `tools/check_testcheck.py`.
- The carousel on the home page holds six projects on purpose; all of them are in the grid below it.
- **Answer map** (`data-map`) and **beam to drag** (`data-drag`) are in `play.js` too.
- **Phones** (max 640 px): project cards are compact rows and the list starts with six; `assets/js/fold.js` closes the long technical sections of project pages until tapped. Desktop is unchanged.
- **Things I measure for fun** (`fun/`, `assets/js/fun.js`): gold chart game, coasting car, clarinet as a pipe. `node tools/check_fun.mjs` tests the maths; `tools/gold_data.py` refreshes the prices (World Bank, CC BY 4.0). Change a label from "Model, not measured yet" only when there is a real measurement.

## Visitor counter

`goatcounter` in `_config.yml` is the account name at [GoatCounter](https://www.goatcounter.com). With a name there, every page except the ones of the Pratica app counts a visit, without cookies, and the about page says so. Empty means that nothing is counted. The script is a copy in `assets/js/count.js` (ISC license). To leave out your own visits, open `https://tunasahin.com/#toggle-goatcounter` once in each browser.
