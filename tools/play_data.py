"""Write assets/play/beams.json for the "Read the beam" game and the answer maps from two finished SketchBench runs.

    python tools/play_data.py ../engineering-ai-evals results/gemini-3.5-flash-lite results/gemini-3.5-flash-lite-hard "Gemini 3.5 Flash-Lite"

The answers are the model's own, copied from the run; nothing here is made up or edited.
SLIPS explains, in one sentence, a wrong answer whose working has been read by a person.
"""
import json, pathlib, sys

SLIPS = {
    "sb2027-0018": "It left out the last 0.5 m, so it took the 12 kN load to sit right on support B.",
    "sb2027-0097-d": "It counted one 0.5 m step twice, which moved the 10 kN load to 7.5 m and put the 12 kN load on top of support B.",
    "sb2027-0059-d": "It worked out 22.75 and 23 kN·m under two of the loads and then called 22.75 the largest. The grader let that pass, because it is only 1.1 % off.",
    "sb2027-0005-d": "It called the loads completely symmetrical and split them equally. They are 1.5 m and 2 m from the ends.",
}



def _same(rb, load):
    return f"It worked out {rb} kN at B, which is right, and then gave A the same \"by symmetry\". Together that is {2 * float(rb):g} kN, and the loads are {load} kN."


HARD = {
    "almost-002": _same("28.5", 60), "almost-006": _same("18.75", 40), "almost-007": _same("34.8", 66),
    "almost-010": _same("21.5", 46), "almost-013": _same("18.4", 40), "almost-015": _same("17.5", 38),
    "almost-020": _same("28.5", 54), "almost-033": _same("26.4", 56), "almost-035": _same("19", 36),
    "almost-005": "It called the loads completely symmetrical and split them equally. The second 20 kN load is 1 m from B, not 1.5 m.",
    "almost-011": "It called the loads symmetrical and put the second 18 kN load 1 m from B. The drawing says 1.5 m.",
    "almost-022": "It worked out 20.667 kN at B, which is right. Then it called the loads completely symmetrical and answered with 22, half of the total.",
    "almost-024": "It listed every distance right and then split the load equally \"due to the symmetry\".",
    "almost-026": "It worked out 16.1 kN at B, which is right. Then it called the loads symmetrical and answered with 17, half of the total.",
    "almost-032": "Both reactions are right. Then it took the largest moment at mid-span, because it had called the beam symmetrical.",
    "almost-039": "It listed every distance right, called the loading completely symmetrical and split it equally.",
    "almost-040": "It listed every distance right, called the loading completely symmetrical and split it equally.",
    "almost-014": "Both reactions are right. In the moment it used the 4 kN load's distance to B instead of its distance to the section.",
    "almost-021": "It read everything right and added up wrong: 8 + 22.5 + 52.5 + 64 is 147, not 151.",
    "baselines-012": "Both reactions are right. In the moment it used the 14 kN load's distance to B instead of its distance to the section.",
    "missing-004": "It used the 1.75 m that comes after the gap for the gap itself, so the last two loads moved. It didn't notice the 0.75 m left over at the end.",
    "missing-005": "It used the 0.75 m that comes after the gap for the gap itself. It didn't notice that 1.25 m was left over at the end.",
    "missing-017": "It put the gap between the wrong two loads, so the second and third load moved.",
    "missing-025": "It took the 2.75 m between the last two loads for the distance to B. That one is the gap.",
    "missing-026": "It used the 3.25 m that comes after the gap for the gap itself, so the last two loads moved. It didn't notice the 2 m left over at the end.",
    "missing-031": "It worked the missing dimension out as 3.25 m. It is 4 m.",
    "missing-032": "It wrote 7 − 1.75 = 5.75 for the place of the last load. That is 5.25.",
    "missing-033": "It used the 1.5 m that comes after the gap for the gap itself. It didn't notice the 1 m left over at the end.",
    "missing-040": "It used 1.25 m twice. It saw that the sum came to 8.25 m on an 8 m beam and went on with it.",
    "missing-039": "It found the missing dimension. Then it wrote the moments of two loads down and didn't subtract them.",
    "crowded-006": "It skipped the 16 kN load's place in the chain, so the last two loads sit one step too far to the right.",
    "crowded-018": "It read all seven distances right and added them up to 6.5 m. The beam is 6 m long.",
    "crowded-021": "It read everything right and subtracted wrong: 47.45 instead of 47.95. The grader let that pass, because it is only 1 % off.",
    "crowded-023": "It read everything right and subtracted wrong: 33.17 instead of 32.17.",
    "crowded-028": "It read all seven distances right and added them up to 7.5 m. The beam is 7 m long.",
    "crowded-030": "It read everything right. In the largest moment it wrote 45 for 15 × 3.25, which is 48.75.",
    "crowded-033": "It wrote the moments of three loads down and didn't subtract them.",
    "crowded-037": "It read everything right and added up wrong: 290 instead of 292. The grader let that pass, because it is less than 2 % off.",
}


def main(repo, run, hard_run, name):
    repo = pathlib.Path(repo).resolve(); sys.path.insert(0, str(repo))
    from evals.hard import HardRun
    from evals.report import Run

    def collect(r, slips, extra):
        if not r.complete:
            raise SystemExit(f"not finished: {len(r.rows)} of {len(r.tasks)}")
        wrong = {i for i, ok in r.right.items() if not ok}
        if wrong != slips.keys():
            raise SystemExit(f"read these replies and add them to the list: {sorted(wrong ^ slips.keys())}")
        beams = [{"id": i, "span": t.span, "loads": [[l.p, l.x] for l in t.loads], "ai": r.rows[i]["parsed"]}
                 | ({"slip": slips[i]} if i in wrong else {}) | extra(t) for i, t in r.tasks.items()]
        return {"date": r.meta["finished"][:10], "right": sum(r.right.values()), "total": len(r.rows), "beams": beams}

    data = {"model": name} | collect(Run(repo / run, repo / "sketchbench-dev"), SLIPS, lambda t: {"note": t.note} if t.note else {})
    data["hard"] = collect(HardRun(repo / hard_run, repo / "sketchbench-hard"), {"sh2028-" + k: v for k, v in HARD.items()},
                           lambda t: {"kind": t.variant} | ({"blank": t.blank} if t.variant == "missing" else {}) | ({"fromB": t.from_b} if t.variant == "baselines" else {}))
    out = pathlib.Path(__file__).resolve().parents[1] / "assets/play/beams.json"
    out.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n")
    for d in (data, data["hard"]):
        print(len(d["beams"]), "beams", d["right"], "/", d["total"])


if __name__ == "__main__":
    main(*sys.argv[1:])
