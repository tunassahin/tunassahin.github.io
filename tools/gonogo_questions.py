"""Write assets/js/calc-gonogo-questions.js from the example files of go-no-go, so both show the same questions.

    python tools/gonogo_questions.py ../go-no-go
"""
import json, pathlib, sys

SHOW = [("benchmark/shaft-diameter", "Shaft diameter"), ("benchmark/vessel-wall", "Wall of a pressure vessel"), ("more/beam-one-metre", "Cantilever, 1 m long"),
        ("more/heat-exchanger", "Heat exchanger area"), ("more/pipe-pressure-drop", "Pressure drop in a pipe"), ("more/tube-torsion", "Torsion of a thin tube"),
        ("benchmark/bolt-torque", "Bolt torque"), ("more/spring-rate", "Spring rate")]
src = pathlib.Path(sys.argv[1], "examples")
data = [[name.split("/")[1], label, (src / f"{name}.txt").read_text()] for name, label in SHOW]
out = pathlib.Path(__file__).resolve().parents[1] / "assets/js/calc-gonogo-questions.js"
out.write_text("/* Written by tools/gonogo_questions.py from the example files of go-no-go. */\nwindow.GoNoGoQuestions = "
               + json.dumps(data, ensure_ascii=False, indent=1) + ";\n")
print(out, len(data))
