"""Score the codes that people copy from /read-check/: put them in a text file, in any order, with anything around them.

    python tools/read_codes.py codes.txt
"""

import base64
import json
import re
import sys

# plate -> (true steps from the left edge, the step without a number or None). The same drawings are in SketchBench holes, seed 2031.
KEY = {
    "p1": ((65, 20, 65, 75, 45, 60), 0),      # ho2031-033-gap
    "p2": ((45, 65, 20, 70, 45, 35), 3),      # ho2031-003-gap
    "p3": ((20, 60, 90, 80, 50, 30), 2),      # ho2031-007-gap
    "p4": ((80, 80, 85, 35, 20, 30), None),      # ho2031-030-full
    "p5": ((40, 50, 25, 35, 40, 45), None),      # ho2031-013-full
    "p6": ((65, 55, 30, 25, 85, 30), None),      # ho2031-016-full
}
TOL = 0.5


def places(steps):
    return [sum(steps[:i]) for i in range(1, 6)]


def verdict(plate, got):
    """right, or what happened, in the words that evals.holes uses."""
    steps, at = KEY[plate]
    if got is None:
        return "no answer"

    def same(other):
        return all(abs(g - x) <= TOL for g, x in zip(got, places(other)))
    if same(steps):
        return "right"
    if at is not None:
        def filled(x):
            return [x if j == at else s for j, s in enumerate(steps)]
        if same(filled(steps[at + 1])) or same([s for j, s in enumerate(steps) if j != at]):
            return "next number"
        if at and same(filled(steps[at - 1])):
            return "number before"
        if same(filled(0)):
            return "left it out"
    return "wrong " + ", ".join(f"{g:g}" for g in got)


def read(text):
    """Every whole code in the text. The same code twice is one person."""
    out = {}
    for c in re.findall(r"RC2-([A-Za-z0-9+/=]+)", text):
        r = json.loads(base64.b64decode(c))
        if r.get("v") != 2 or sorted(x[0] for x in r["rows"]) != sorted(KEY):
            raise ValueError("a code is damaged")
        out[c] = r
    return list(out.values())


def main(path):
    people = read(open(path, encoding="utf-8").read())
    total = {"gap": [], "full": []}
    for n, p in enumerate(people, 1):
        cells = []
        for i, got, secs, note in sorted(p["rows"]):
            v = verdict(i, got)
            total["full" if KEY[i][1] is None else "gap"].append(v)
            cells.append(f"{i} {v}, {secs} s" + (f", {note!r}" if note else ""))
        print(f"{n}. {p['role']}, {p['lang']}, screen {p.get('w', '?')} px wide: " + "; ".join(cells))
    for k, name in (("gap", "one dimension missing"), ("full", "all dimensions there")):
        v = total[k]
        print(f"{name}: {v.count('right')} of {len(v)} right" + (f", a neighbour's number in the gap: {v.count('next number') + v.count('number before')}" if k == "gap" else ""))


if __name__ == "__main__":
    main(sys.argv[1])
