"""Write assets/fun/gold.json: monthly gold prices since 1975 for the chart game.

    git clone https://github.com/datasets/gold-prices && python tools/gold_data.py gold-prices/data/monthly.csv

Source: World Bank Commodity Price Data (the "Pink Sheet"), CC BY 4.0, monthly averages in US dollars per troy ounce.
"""
import csv, json, pathlib, sys

rows = [(d, float(p)) for d, p in list(csv.reader(open(sys.argv[1])))[1:] if d >= "1975-01"]
months = [int(d[:4]) * 12 + int(d[5:]) for d, _ in rows]
assert all(b - a == 1 for a, b in zip(months, months[1:])), "a month is missing"
out = pathlib.Path(__file__).resolve().parents[1] / "assets/fun/gold.json"
out.write_text(json.dumps({"start": rows[0][0], "end": rows[-1][0], "price": [p for _, p in rows]}, separators=(",", ":")) + "\n")
print(out, len(rows), rows[0], rows[-1])
