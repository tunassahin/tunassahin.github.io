"""Write assets/play/beams.json for the "Read the beam" game from a finished SketchBench run.

    python tools/play_data.py ../engineering-ai-evals results/gemini-3.5-flash-lite "Gemini 3.5 Flash-Lite"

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


def main(repo, run, name):
    repo = pathlib.Path(repo).resolve(); sys.path.insert(0, str(repo))
    from evals.report import Run
    r = Run(repo / run, repo / "sketchbench-dev")
    if not r.complete:
        raise SystemExit(f"not finished: {len(r.rows)} of {len(r.tasks)}")
    wrong = {i for i, ok in r.right.items() if not ok}
    if missing := wrong - SLIPS.keys():
        raise SystemExit(f"read these replies and add them to SLIPS: {sorted(missing)}")
    beams = []
    for i, t in r.tasks.items():
        b = {"id": i, "span": t.span, "loads": [[l.p, l.x] for l in t.loads], "ai": r.rows[i]["parsed"]}
        if i in wrong:
            b |= {"slip": SLIPS[i]}
        if t.note:
            b["note"] = t.note
        beams.append(b)
    out = pathlib.Path(__file__).resolve().parents[1] / "assets/play/beams.json"
    data = {"model": name, "date": r.meta["finished"][:10], "right": sum(r.right.values()), "total": len(r.rows), "beams": beams}
    out.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(out, len(beams), "beams", data["right"], "/", data["total"])


if __name__ == "__main__":
    main(*sys.argv[1:])
