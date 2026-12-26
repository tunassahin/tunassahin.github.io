"""Score the codes that people copy from /read-check/: one code per line in a text file.

    python tools/read_codes.py codes.txt
"""

import base64
import json
import re
import sys

# reaction at B; for the first four, where a dimension is missing, also what the next number in the gap would give
KEY = {"d1": (9.7778, 15.6667), "d2": (11.9444, 16.6667), "d3": (45.0, 22.25), "d4": (30.5, 26.3333),
       "d5": (18.9643, None), "d6": (16.3889, None), "d7": (22.3125, None), "d8": (20.4167, None)}


def near(v, x, tol=0.02):
    return v is not None and x is not None and abs(v / x - 1) <= tol


def read(text):
    """Every whole code in the text. The same code twice is one person."""
    out = {}
    for c in re.findall(r"RC1-([A-Za-z0-9+/=]+)", text):
        r = json.loads(base64.b64decode(c))
        if r.get("v") != 1 or sorted(x[0] for x in r["rows"]) != sorted(KEY):
            raise ValueError("a code is damaged")
        out[c] = r
    return list(out.values())


def main(path):
    people = read(open(path, encoding="utf-8").read())
    total = {"gap": [0, 0, 0], "full": [0, 0, 0]}           # right, next number in the gap, asked
    for n, p in enumerate(people, 1):
        cells = []
        for i, v, secs, note in sorted(p["rows"]):
            right, slip = near(v, KEY[i][0]), near(v, KEY[i][1])
            t = total["gap" if KEY[i][1] else "full"]
            t[0] += right
            t[1] += slip
            t[2] += 1
            cells.append(f"{i} {'right' if right else 'NEXT NUMBER' if slip else 'no answer' if v is None else f'wrong ({v:g})'}, {secs} s" + (f", {note!r}" if note else ""))
        print(f"{n}. {p['role']}, {p['lang']}: " + "; ".join(cells))
    for k, name in (("gap", "one dimension missing"), ("full", "all dimensions there")):
        r, s, n = total[k]
        print(f"{name}: {r} of {n} right" + (f", next number in the gap: {s}" if k == "gap" else ""))


if __name__ == "__main__":
    main(sys.argv[1])
