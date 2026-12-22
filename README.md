# tunassahin.github.io

Source of [tunasahin.com](https://tunasahin.com): Jekyll on GitHub Pages.

## Calculators

Twelve project pages run the project's own code in the browser: `column-buckling`, `fatigue-life`,
`airfoil-panel-method`, `beam-fem`, `stl-print-cost`, `dxf-check`, `tolerance-stack`, `gcode-check`,
`shop-scheduler`, `robot-arm-control`, `sheet-nest` and `stock-policy`. The JavaScript in `assets/js/calc-*.js` is a port of each Python
library; a page opts in with `calc: <name>` in its front matter and a `<div class="calc" data-calc="<name>">`.
`calc_needs: <name>` loads another calculator first (sheet-nest reads DXF files with the one from dxf-check).

`tools/check_calculators.py` runs random cases through both versions and compares them
(2,000 columns, 2,000 shafts, 120 airfoils, 500 beams, 300 STL files, 300 DXF drawings; the DXF
files are written with ezdxf):

```bash
python tools/check_calculators.py ../column-buckling ../fatigue-life ../airfoil-panel-method ../beam-fem ../stl-print-cost ../dxf-check
```

`tools/check_more_calculators.py` does the same for the next three (1,000 random tolerance
stacks with the same Monte Carlo seed, 600 random G-code programs, 300 random job shops; the
schedules must match operation for operation). It needs only the three libraries and node:

```bash
python tools/check_more_calculators.py ../tolerance-stack ../gcode-check ../shop-scheduler
```

`tools/check_new_calculators.py` covers the last three (300 random arms and moves, 300 random nesting
jobs, 500 random items with the same random demand; every nested part must land in the same place):

```bash
python tools/check_new_calculators.py ../robot-arm-control ../sheet-nest ../stock-policy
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
