"""The list at /checked/findings/: _data/findings.json (the page), checked/findings/findings.json and .csv (downloads).

    python tools/findings.py /path/to/FinQA /path/to/MultiHiertt /path/to/MathVerse /path/to/TAT-QA

FinQA at 0f16e28, MultiHiertt at 2d991a1, MathVerse at 937b090 and TAT-QA at 870accc give the question and the published answer. The calculation of every row is written
here, and a row whose result agrees with the published answer stops the script. The questions themselves are not copied: a row
says in our words what is asked, and names the row and the id in the benchmark's own file.
"""
import ast
import csv
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
FQ = json.load(open(pathlib.Path(sys.argv[1]) / "dataset/test.json"))
MH = json.load(open(pathlib.Path(sys.argv[2]) / "dataset/test_gold.json"))
MA = json.load(open(pathlib.Path(sys.argv[3]) / "data/testmini.json"))
TQ = json.load(open(pathlib.Path(sys.argv[4]) / "dataset_raw/tatqa_dataset_test_gold.json"))
OUT = []


def num(v):
    if abs(v) >= 1000:
        t = f"{v:,.0f}" if abs(v) >= 1e4 or v == int(v) else f"{v:,.1f}"
    else:
        t = f"{v:.5g}" if abs(v) >= 1e-4 else f"{v:.5f}"
    return t.replace("-", "−")


def show(calc):
    s = calc.replace("**", "^").replace("*", " × ").replace("/", " / ").replace("-", " − ").replace("+", " + ")
    s = re.sub(r"\be6\b|(?<=\d)e6", " million", s)
    return re.sub(r"\s+", " ", s).replace("( − ", "(−").replace("^ ", "^").strip().removeprefix("− ") if not calc.startswith("-") else "−" + re.sub(r"\s+", " ", s).strip()[2:]


def asks(c):
    """What a calculation is, in a few words."""
    if re.fullmatch(r"\((\S+?)-(\S+?)\)/(\S+)", c):
        return "Change in percent" if re.fullmatch(r"\((\S+?)-(\S+?)\)/\2", c) else "Share of a total"
    if re.fullmatch(r"\([\d.+]+\)/\d", c):
        return "Average of " + {2: "two", 3: "three", 4: "four"}[c.count("+") + 1] + " numbers"
    return "Sum" if re.fullmatch(r"-?[\d.]+([+-][\d.]+)+", c) else "Ratio"


def add(bench, row, kind, about, published, correct, why, report, version, uid=""):
    slug = {"FinQA": "finqa", "MultiHiertt": "multihiertt", "MedMCQA": "medmcqa", "EngiBench": "engibench", "MechVQA": "mechvqa", "MathVerse": "mathverse", "TAT-QA": "tatqa"}[bench]
    OUT.append({"id": f"{slug}-{str(row).replace(' and ', '-')}" + ("-rewritten" if "rewritten" in version else ""), "benchmark": bench, "row": str(row), "kind": kind,
                "about": about, "published": published, "correct": correct, "why": why,
                "report": report, "version": version, "uid": uid})


# ---------------------------------------------------------------- FinQA: what models are scored against is exe_ans
F17, FV = "https://github.com/czyssrs/FinQA/issues/17", "dataset/test.json at 0f16e28"
p = lambda new, old: (new - old) / old  # noqa: E731
CALC, DIFF, AVG, SCALE, OTHER = "difference, not percent", "", "average", "wrong scale", "wrong calculation"
W = {17: "(703.1+705.4)/2", 53: "3.0e6/401362", 75: "(11.02-9.52)/9.52", 84: "(1.11-1.08)/1.08", 122: "(327-184)/327", 170: "(3.7-3.5)/3.5",
     183: "(128.16-100)/100", 186: "(44.11-39.03)/39.03", 231: "(24-31)/31", 234: "707*48.87", 260: "(1636-5205)/5205", 265: "(163000-57800)/163000",
     298: "(104+61+73)/3", 343: "1.7779**(1/5)-1", 348: "60600/0.22", 360: "(17057.4-16772.9)/16772.9", 381: "(665-2239)/2239", 389: "(8985-11057)/11057",
     430: "(46.7-38.9)/38.9", 460: "0.706-0.055", 528: "(23596+63003+50131+11589)/4/1000", 578: "(209-191)/191", 615: "109.8e6/2616618", 642: "(177.26-151.16)/151.16",
     678: "259.7/802.6", 706: "27+37+14", 713: "(56616+217692+145095)/3/1000", 803: "64.8e6/1.11", 817: "7/4700", 833: "100000*2.1181", 872: "10.6+11+11.2",
     878: "(7327-20963)/20963", 882: "121417/93200", 884: "(217692-145095)/145095", 897: "1473/4218", 926: "199/2655", 950: "(721.3-705.4)/705.4",
     967: "(231.1+203.4+221.1)/3", 995: "(1410.5-1229.0)/1229.0", 999: "(558368-506032)/506032", 1007: "(160.62-100)/100", 1016: "48/7000",
     1042: "(326.5+328.4+322.4)/3", 1044: "(9.3-8.4)/8.4", 1047: "(509-707)/707",
     341: "1300/804", 384: "2900/900.1", 328: "400*1000000*(4.50-4.25)/100", 129: "151700/800", 636: "8.0/13.4", 896: "612.5*1000000*4.46/100"}
NOTE = {265: "57,800 is in the table. A footnote says about 57,100, which gives 65.0 %.", 384: "The question says 2009, but the 2.9 billion were borrowed in 2008. 2.9 is in billions and 900.1 in millions.",
        678: "The 259.7 are cash and other assets, which the table calls primarily inventories and receivables. So the share is an estimate.",
        817: "The question doesn't say what the gain is compared with. This takes the value of the securities, as the written answer does.",
        897: "How much could also mean the amount, 1,473 in the table. The written answer is a share, 35 %.",
        713: "The table is in thousands and the question asks for millions. The written answer, 139801, is in thousands too.",
        528: "The table is in thousands and the question asks for millions. It doesn't say average, but the written answer is one. The written answer, 37079.75, is in thousands too.",
        833: "100,000 dollars become 311,810, so the gain is 211,810.", 803: "This is for 2007. The question names no year, and 2006 gives 58.9 million.",
        348: "Both numbers are rounded in the text, so this is not exact.", 53: "The 3.0 million is rounded.",
        926: "The program divides 1990 and not 199.", 341: "1.3 is in billions and 804 in millions.", 
        328: "The program takes 0.25 percent as 0.25.", 129: "The question asks for thousands of dollars.", 636: "The key divides 2011 by 2010.",
        896: "After the hedge these notes cost 4.46 %. The 4.72 % in the key belongs to another loan in the same text."}
UNIT = {17: "million dollars", 234: "thousand dollars", 298: "million dollars", 328: "dollars", 615: "dollars", 706: "million shares", 713: "million dollars", 528: "million dollars",
        872: "million dollars", 129: "thousand dollars", 833: "dollars", 896: "dollars", 348: "million dollars", 53: "dollars", 1042: "million shares", 967: "million dollars"}
ROUGH = {348: "about 275,000", 803: "about 58.4 million", 53: "about 7.47"}
ABOUT = {713: "Average of three numbers, in millions", 528: "Average of four numbers, in millions", 53: "Cash received for each warrant", 234: "Total value of some shares", 343: "Return per year over five years", 348: "Total assets", 460: "Next year's ratio, with the same improvement",
         615: "Price of one share", 803: "Number of shares, from the dividends paid", 833: "Gain on 100,000 dollars after five years", 129: "Price of each site, in thousands", 328: "Interest saved in a year",
         896: "Interest in a year, after a hedge", 878: "Change in percent", 678: "Share of a total", 897: "Share of a total", 926: "Share of a total", 1016: "Share of a total"}
for i, c in W.items():
    q, v = FQ[i]["qa"], eval(c)
    e = float(q["exe_ans"])
    assert abs(v - e) > 1e-3 * abs(v), (i, v, e)
    pct = "%" in str(q["answer"]) or re.search(r"percent|growth rate|rate of return", q["question"])
    kind = "wrong scale" if i in (341, 384, 328, 129) else "wrong calculation"
    right = (ROUGH.get(i) or num(v)) + (" " + UNIT[i] if i in UNIT else "") + (f" ({v * 100:.3g} %)".replace("-", "−") if pct and abs(v) < 20 else "")
    add("FinQA", i, kind, ABOUT.get(i) or asks(c), num(e), right, f"{show(c)}." + (" " + NOTE[i] if i in NOTE else ""), F17 if i not in (341, 384, 328, 129, 636, 896) else "", FV, FQ[i]["id"])
add("FinQA", 157, "wrong calculation", "Share of a total", "349", FQ[157]["qa"]["answer"].replace("%", " %") + " (the written answer in the same row)",
    "The program adds three years, 126 + 111 + 112, and never divides by the total.", F17, FV, FQ[157]["id"])
add("FinQA", 921, "wrong calculation", "Change in basis points", num(float(FQ[921]["qa"]["exe_ans"])), "11", "3.79 − 3.68 = 0.11 percentage points. The key takes 100 away instead of multiplying by it.", F17, FV, FQ[921]["id"])
add("FinQA", 1030, "wrong calculation", "Interest rate of some notes", num(float(FQ[1030]["qa"]["exe_ans"])), "6.25 %", "The notes are called 6.25 % notes. The key divides the interest that had built up by the sum paid back.", "", FV, FQ[1030]["id"])

# ---------------------------------------------------------------- MultiHiertt
M6, MV = "https://github.com/psunlpgroup/MultiHiertt/issues/6", "dataset/test_gold.json at 2d991a1"
A = {123: "(497-583)/583", 255: "(7056-8191)/8191", 260: "(51-46)/46", 277: "(16-6)/6", 280: "(5-6)/6", 337: "(70467-64729)/64729", 599: "(1927900-3066600)/3066600",
     855: "(3143-2618)/2618", 993: "(4-8)/8", 1006: "(188.10-208.12)/208.12", 1077: "(402.4-408.1)/408.1", 1104: "(21.7-26.0)/26.0", 1147: "(1684-2176)/2176",
     1376: "(152.51-206.02)/206.02", 1382: "(146-125)/125", 1451: "(8056-7153)/7153"}
B = {331: "-2165.4+1632", 365: "-21202+37948+1018", 473: "241400-7509", 708: "-31127+27258+23518", 872: "141180-6641", 1492: "-1114+1597"}
TABLE = {599: " The table itself says −37.1 %.", 1104: " The table itself says −16.5 %.", 1451: " The table itself says 13 %."}
C = {203: ("0.706-0.055", "The ratio fell from 76.1 % to 70.6 %, and the same improvement lowers it again. The key adds it."),
     970: ("9010-2952+4245-2424", "2004, with 679, is greater than 1 as well. The key leaves that year out."),
     1018: ("3", "The question asks how many. 6,747, 6,272 and 4,649 are above the average, and the key gives the average."),
     1057: ("91", "The greatest of 91, −108 and −17. The key adds the three."),
     1417: ("2022+7+10", "The lease can be extended by seven and by ten years. The key adds nine and ten.")}
for i, c, kind, why in ([(i, c, "divided by the new value", f"{show(c)}. The key divides by the new value.{TABLE.get(i, '')}") for i, c in A.items()]
                        + [(i, c, "lost minus sign", f"{show(c)}. The key lost the minus sign of a table cell.") for i, c in B.items()]
                        + [(i, c, "wrong calculation", w) for i, (c, w) in C.items()]):
    q, v = MH[i]["qa"], eval(c)
    assert abs(v - q["answer"]) > min(.1, 1e-3 * abs(q["answer"])), i
    pc = (lambda x: f" ({x * 100:.3g} %)".replace("-", "−")) if kind.startswith("divided") else (lambda x: "")
    add("MultiHiertt", i, kind, {203: "Next year's ratio, with the same improvement", 970: "Sum over the years above a limit", 1018: "How many numbers are above the average", 1057: "The greatest of three numbers", 1417: "Last year of a lease with two extensions"}.get(i) or asks(c), *(("2041", "2039") if i == 1417 else (num(q["answer"]) + pc(q["answer"]), num(v) + pc(v) + (" thousand" if i == 970 else ""))), why, M6, MV, MH[i]["uid"])

# ---------------------------------------------------------------- EngiBench
E2, EV = "https://github.com/AI4Engi/EngiBench/issues/2", "Level1&2_dataset.csv at 9f145ed, column answer"
for r in ((1004, "Flow in a pipe that runs half full", "7.72 m³/s", "3.87 m³/s", "The key takes the area of the full pipe."),
          (957, "Scale of a dam model, 197 and 0.04 m³/s", "57.09", "30.0", "(197 / 0.04)^(2/5). The key fits 0.008 m³/s."),
          (643, "Bending strength of concrete, loaded at the third points", "6.60 and 7.33 MPa", "4.40 and 4.89 MPa", "PL / bd². The key uses the formula for one load in the middle."),
          (1003, "Rectangular weir, three times the flow", "1.55 times the head", "2.08 times the head", "3^(2/3). The key fits a triangular weir."),
          (1142, "Wave force of 130 N on a model, scale 40", "8320 N", "8320 kN", "130 × 40³ = 8,320,000 N."),
          (978, "Temperature in a tyre that bursts at 300 K", "240 °C", "240 K (−33 °C)", "300 / 1.251, the value that the question gives for 2^(1/3), is 240 K and not °C. With the exact root it is 238 K."),
          (1163, "Speed of a two-stage pump, part (d)", "365 rpm", "357 rpm", "Half the head per stage, if the specific speed stays the same. The question doesn't say so, but the file solves its own rewritten version this way.")):
    add("EngiBench", r[0], "wrong unit" if r[0] in (1142, 978) else "wrong calculation", *r[1:], E2, EV)
for r in ((955, "1278.75 × 0.0258", "52.45 m³/s", "33.0 m³/s"), (957, "0.000142857^0.4", "0.0546", "0.0290"), (997, "1.887^2.857", "5.42", "6.14"), (1016, "(1/8) × 0.050 × 1000 × 3²", "112.5 N/m²", "56.3 N/m²"),
          (1080, "1250 / (2.2 × 8.4^1.5)", "11.73 m, so 2 bays", "23.3 m, so 4 bays"), (1123, "1.7688^2.515", "7.345, so 881 kPa", "4.20, so 504 kPa"), (1139, "0.5 × 1260 × 0.0004 × 72.97 / 4", "11.00", "4.60"),
          (1174, "0.125^0.4", "0.495", "0.435"), (839, "60 × 3 / (0.04 × 9)", "5000 V/m", "500 V/m"), (761, "4π·10⁻⁷ × 600 × 200 × 5·10⁻⁴ / 0.1", "2.4π·10⁻⁶ H", "2.4π·10⁻⁴ H")):
    add("EngiBench", r[0], "step doesn't add up", r[1], r[2], r[3], "The calculation in the file doesn't give the number written after it.", E2, EV.replace("column answer", "column rewritten_answer"))

# ---------------------------------------------------------------- MechVQA and MedMCQA
V6, VV = "https://github.com/xiaofengShi/MechVQA/issues/6", "mechvqa_benchmark.jsonl at 2551ad8"
add("MechVQA", 971, "contradiction that isn't one", "Is 23 next to 17 + 17 a contradiction?", "yes", "no", "The 23 starts at the centre of a circle and the 17 + 17 at the tip of the ear.", V6, VV)
add("MechVQA", 978, "contradiction that isn't one", "Hex head: is e min = 3.38 with s min = 3.02 a contradiction?", "yes", "no", "3.38 is a lower limit. A regular hexagon with s = 3.02 has e = 3.49.", V6, VV)
add("MechVQA", 979, "contradiction that isn't one", "Is 125 next to 60 + 60 a contradiction?", "yes", "no", "The section shows a gap between the two hubs: 60 + 5 + 60 = 125.", V6, VV)
add("MechVQA", 1144, "wrong calculation", "Total height of the part", "115", "can't be read from the drawing", "14 + 34 + 26 + 26 + 15 leaves out one stretch that has no number.", V6, VV)
D9, DV = "https://huggingface.co/datasets/openlifescienceai/medmcqa/discussions/9", "validation split at 91c6572"
add("MedMCQA", "455 and 2966", "same question, two answers", "Dose of an antibiotic", "20 mg in one, 60 mg in the other", "one of them is wrong", "The four options are the same in both rows.", D9, DV)
add("MedMCQA", "2069 and 3644", "same question, two answers", "Start of the closing of the palate", "8 weeks in one, 10 weeks in the other", "one of them is wrong", "Both values are options in both rows.", D9, DV)
for i, w in ((988, "The marked option is there under two letters."), (1406, "The marked option is there under two letters."), (2733, "The marked option is there under two letters."), (1341, "All four options are the same. Arrows seem to have been lost.")):
    add("MedMCQA", i, "right option twice", "Four options to choose from", "one letter", "more than one letter fits", w, D9, DV)

# ---------------------------------------------------------------- MathVerse: the key is the same in all five versions of a problem
MVI, MVV = "https://github.com/ZrrSkywalker/MathVerse/issues/12", "data/testmini.json at 937b090"
CM2 = "The sides are given in cm."
for i, key, kind, *r in (
        (90, "C", "wrong option", "Angle on a circle, from an angle of 50° at the centre", "C (100°)", "B (25°)", "The angle on the circle is half of the one at the centre."),
        (91, "B", "wrong option", "Angle in a half circle, with one angle of 30°", "B (45°)", "C (30°)", "The arc AC is 120°, so CD is 60° and the angle over it is 30°."),
        (144, "D", "wrong option", "Height of a tennis racket at the hit", "D (8/15 m)", "B (4/3 m)", "0.8 × (6 + 4) / 6. The key is how far the racket is above the net."),
        (145, "B", "wrong option", "Angle at the centre of a circle", "B (70°)", "D (140°)", "The angle on the circle is 40° + 30° = 70°, and the one at the centre is twice that."),
        (273, "B", "wrong option", "A side in two similar triangles", "B (3.6)", "3, not among the options", "5 × 3.6 / 6. The key is the length of another side."),
        (433, "(2,-2)", "wrong calculation", "Middle of a rectangle's diagonals", "(2, −2)", "(2, 2)", "((−6 + 10) / 2, (5 − 1) / 2). The question itself says that they meet at (2, 2)."),
        (481, "domain: [-4, 0) and range: (-3, 1]", "wrong calculation", "Domain and range of a graph", "domain [−4, 0), range (−3, 1]", "domain (−3, 1], range [−4, 0]", "The two are swapped, and the 0 is left out."),
        (491, "\\text { Local minimum at }(-2,-2) \\text {, decreasing on }(-3,-2) \\text {, increasing on }(-2, \\infty)", "wrong calculation", "Highest and lowest points of a curve", "minimum at (−2, −2)", "maximum near (−3, 53), minimum near (3, −53)", "Read from the graph. At x = −2 the curve is near 45."),
        (494, "When x<=-3 $f(x) = -x-5$, when x>3, $f(x)=x+1$", "wrong calculation", "Equation of a graph in two pieces", "x + 1 for x > 3", "x + 1 for x > −3", "The second piece goes through (−1, 0) and (0, 1). The key lost the minus sign of the 3."),
        (502, "(-1.8,10)", "wrong calculation", "Absolute maximum of a cubic", "(−1.8, 10)", "there is none", "The curve goes up without end on one side. The key is only a local maximum."),
        (622, "C", "wrong option", "All statements that fit a crossing point", "C", "C and F", "F describes the same point in other words."),
        (629, "Bugs Bunny", "wrong calculation", "Water in a tub at the start", "Bugs Bunny", "360 litres", "The line starts at (0, 360)."),
        (703, "338 \\mathrm{cm}^2", "wrong calculation", "Surface of a prism", "338 cm²", "388 cm²", "2 × 42 + 8 × (10 + 18 + 5 + 5)."),
        (712, "288.6 \\mathrm{m}^2", "wrong calculation", "Surface of a pyramid, to two decimals", "288.6 m²", "288.68 mm²", "100 + 20 × √89. The sides are given in mm."),
        (720, "100", "wrong calculation", "Ratio of two volumes", "100", "64 : 1", "5760 / 90."),
        (728, "$144cm^3$", "wrong calculation", "Volume of a cube with a side of 12 cm", "144 cm³", "1728 cm³", "12³. The key is 12²."),
        (765, "23", "fraction cut off", "Area of a rectangle", "23", "70/3, about 23.33", "7 / (1/2 × 3/5). It was already like this in GeoS, where the problem comes from."),
        (767, "0", "fraction cut off", "Shaded part of a rectangle", "0", "5/8", "1 − 1/4 − 1/8. It was already like this in GeoS, where the problem comes from."),
        (770, "1", "fraction cut off", "Shaded area, in small circles", "1", "7/6", "Two half circles and a sixth of a circle. It was already like this in GeoS, where the problem comes from."),
        (681, "75.15 \\mathrm{m}^2", "wrong unit", "Area of a divider in a box", "75.15 m²", "75.15 cm²", CM2),
        (684, "94.59 \\mathrm{m}^2", "wrong unit", "Area of a divider in a box", "94.59 m²", "94.59 cm²", CM2),
        (709, "256.2 \\mathrm{m}^2", "wrong unit", "Surface of a pyramid", "256.2 m²", "256.2 cm²", CM2),
        (727, "$1690cm^2$", "wrong unit", "Volume of a prism", "1690 cm²", "1690 cm³", "A volume can't be in cm².")):
    k = [x for x in MA if int(x["problem_index"]) == i]
    assert len(k) == 5 and {x["answer"] for x in k} == {key}, (i, k[0]["answer"])
    add("MathVerse", i, kind, *r, MVI, MVV, "samples " + "–".join(str(f(int(x["sample_index"]) for x in k)) for f in (min, max)))

# ---------------------------------------------------------------- TAT-QA: the row is the document's position and the question's order in it
TV = "dataset_raw/tatqa_dataset_test_gold.json at 870accc"
for d, o, c, key, kind, why in ((10, 8, "(36836-42432)/42432", 13.19, "lost minus sign", "The balance went down. The key says that it went up."),
                                (88, 8, "(12455-18418)/18418", 32.38, "lost minus sign", "The costs went down. The key says that they went up."),
                                (93, 8, "(21193-14135)/14135", .5, "wrong scale", "The key is 0.5 with the unit percent: it wasn't multiplied by 100.")):
    q, v = next(x for x in TQ[d]["questions"] if x["order"] == o), eval(c) * 100
    assert q["answer"] == key and q["scale"] == "percent" and abs(v - key) > 1
    add("TAT-QA", f"{d}-{o}", kind, "Change in percent", f"{key:g} %", f"{v:.2f} %".replace("-", "−"), f"{show(c)}. {why}", "", TV, q["uid"])

order = ["MathVerse", "MultiHiertt", "TAT-QA", "FinQA", "MedMCQA", "EngiBench", "MechVQA"]
OUT.sort(key=lambda r: (order.index(r["benchmark"]), "rewritten" in r["version"], int(re.match(r"\d+", r["row"])[0])))
assert len({r["id"] for r in OUT}) == len(OUT)
(ROOT / "_data").mkdir(exist_ok=True)
(ROOT / "checked/findings").mkdir(exist_ok=True)
(ROOT / "_data/findings.json").write_text(json.dumps(OUT, ensure_ascii=False, indent=1) + "\n")
for r in OUT:
    r["link"] = f"https://tunasahin.com/checked/findings/#{r['id']}"
(ROOT / "checked/findings/findings.json").write_text(json.dumps(OUT, ensure_ascii=False, indent=1) + "\n")
with open(ROOT / "checked/findings/findings.csv", "w", newline="", encoding="utf-8-sig") as f:
    w = csv.DictWriter(f, OUT[0].keys())
    w.writeheader()
    w.writerows(OUT)
from collections import Counter  # noqa: E402
print(len(OUT), Counter(r["benchmark"] for r in OUT), Counter(r["kind"] for r in OUT))
