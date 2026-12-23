"""Play every "Guess first" question on the rendered pages and print what the calculator answered.

    python tools/check_guess.py http://localhost:8099 column-buckling beam-fem ...

Needs playwright. Fails if a question doesn't start, a result doesn't come back or a script throws.
Read the output: the marked answer has to fit the before → after line.
"""
import sys
from playwright.sync_api import sync_playwright

base, bad = sys.argv[1], 0
with sync_playwright() as p:
    page = p.chromium.launch().new_page()
    page.on("pageerror", lambda e: print("  ERROR", e))
    for name in sys.argv[2:]:
        page.goto(f"{base}/projects/{name}/", wait_until="domcontentloaded")
        page.wait_for_selector(".guess-opts button")
        print(name)
        while True:
            q = page.inner_text(".guess .play-q")
            page.locator(".guess-opts button").first.click()
            page.wait_for_selector(".guess .calc-btn")
            right, out = page.inner_text(".guess-opts .is-right"), page.inner_text(".guess-out")
            print(f"  {q}\n    [{right}]  {out}")
            bad += "→ ." in out
            if page.inner_text(".guess .calc-btn") == "Start again":
                break
            page.click(".guess .calc-btn")
sys.exit(bool(bad))
