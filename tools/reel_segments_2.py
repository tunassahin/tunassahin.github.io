"""Render three more 3.6 s reel segments (tolerance-stack, gcode-check, shop-scheduler) as PNG
frames, in the same style as tools/reel_segments.py.

    python tools/reel_segments_2.py ../tolerance-stack ../gcode-check ../shop-scheduler /path/to/fonts

fonts: plex400.ttf, plex600.ttf, inter600.ttf (from @fontsource, converted with fonttools).
Frames go to reel-frames/<name>/0000.png ...
"""
import json, math, os, sys
from pathlib import Path
import numpy as np
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.collections import LineCollection
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.lines import Line2D
from PIL import Image, ImageDraw, ImageFont, ImageFilter

sys.path[:0] = sys.argv[1:4]
import tolstack, gcodecheck, jobshop  # noqa: E402

W, H, FPS, N = 1280, 720, 30, 108
F = sys.argv[4].rstrip("/") + "/"
fm.fontManager.addfont(F + "plex400.ttf")
PLEX = fm.FontProperties(fname=F + "plex400.ttf")
BG, GRID, PANEL = (23, 24, 29), (32, 33, 38), "#1c1f25"
ORANGE, BLUE, GREY, TXT, GREEN, RED = "#ff9a3c", "#5aa0e6", "#8a8f98", "#d7d9de", "#6cc28a", "#ff6b5e"
ease = lambda t: 0.5 - 0.5 * math.cos(math.pi * min(max(t, 0), 1))


def background():
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    for x in range(0, W, 32): d.line([(x, 0), (x, H)], fill=GRID)
    for y in range(0, H, 32): d.line([(0, y), (W, y)], fill=GRID)
    return im


def text_layer(im, header, caption):
    d = ImageDraw.Draw(im)
    d.text((133, 44), header, font=ImageFont.truetype(F + "plex600.ttf", 20), fill=(236, 146, 82))
    f = ImageFont.truetype(F + "inter600.ttf", 34)
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sh).text((50, 650), caption, font=f, fill=(0, 0, 0, 200))
    im.paste(sh.filter(ImageFilter.GaussianBlur(3)), (0, 0), sh.filter(ImageFilter.GaussianBlur(3)))
    d.text((48, 648), caption, font=f, fill=(240, 240, 242))


def style(ax):
    ax.set_facecolor(PANEL)
    for s in ax.spines.values(): s.set_color("#3a3f48")
    ax.tick_params(colors=GREY, labelsize=10)
    for t in ax.get_xticklabels() + ax.get_yticklabels(): t.set_fontproperties(PLEX)
    ax.grid(color="#2a2e36", lw=0.8)
    ax.xaxis.label.set_color(TXT); ax.yaxis.label.set_color(TXT)


def fig_to_image(fig):
    fig.canvas.draw()
    return Image.frombuffer("RGBA", fig.canvas.get_width_height(), fig.canvas.buffer_rgba()).copy()


def legend(ax, items, anchor, loc="upper right"):
    hs = [Line2D([], [], color=c, lw=lw, ls=ls) for _, c, ls, lw in items]
    lg = ax.legend(hs, [n for n, *_ in items], loc=loc, bbox_to_anchor=anchor, frameon=False,
                   prop=fm.FontProperties(fname=F + "plex400.ttf", size=9.5))
    for t in lg.get_texts(): t.set_color(GREY)


def side_text(ax, rows):
    for k, (txt, col) in enumerate(rows):
        ax.text(0.02, 0.92 - 0.12 * k, txt, transform=ax.transAxes, color=col, fontproperties=PLEX, fontsize=12.5)


# ---------------- tolerance-stack ----------------
def tolerance_frames(out):
    base_dims = [tolstack.Dim("A", 57.00, 0.10, 0.0, 1), tolstack.Dim("B1", 15, 0, -0.12, -1),
                 tolstack.Dim("S", 25, 0.05, -0.05, -1), tolstack.Dim("B2", 15, 0, -0.12, -1),
                 tolstack.Dim("R", 1.75, 0, -0.06, -1)]
    shifted = [tolstack.Dim("A", 56.875, 0.10, 0.0, 1)] + base_dims[1:]
    total = 40_000
    mc0 = tolstack.monte_carlo(base_dims, total, seed=7, keep=total)
    mc1 = tolstack.monte_carlo(shifted, total, seed=7, keep=total)
    r0, r1 = tolstack.analyse(base_dims), tolstack.analyse(shifted)
    bins = np.linspace(0.0, 0.8, 121)
    base = background()
    text_layer(base, "tolerance-stack  //  shaft axial play, 5 parts, limits 0.05 .. 0.60 mm",
               "Tolerance stack-ups: worst case, RSS and Monte Carlo")
    for i in range(N):
        t = i / (N - 1)
        g = ease((t - 0.62) / 0.28)                       # re-centring
        n = int(total * ease(t / 0.5)) if t < 0.62 else total
        samples = np.array(mc0.samples[:max(n, 1)]) * (1 - g) + np.array(mc1.samples[:max(n, 1)]) * g
        r_wmin, r_wmax = r0.wc_min * (1 - g) + r1.wc_min * g, r0.wc_max * (1 - g) + r1.wc_max * g
        mid = r0.mid * (1 - g) + r1.mid * g
        fig = plt.figure(figsize=(10.3, 4.6), dpi=100); fig.patch.set_alpha(0)
        ax = fig.add_axes([0.07, 0.13, 0.58, 0.8]); style(ax)
        h, _ = np.histogram(samples, bins=bins)
        ax.bar(bins[:-1], h, width=bins[1] - bins[0], align="edge", color=ORANGE, alpha=0.9)
        top = 3300
        a = ease((t - 0.15) / 0.2)
        if a > 0:
            ax.plot([r_wmin, r_wmax], [top * 0.93] * 2, color=TXT, lw=2.2, alpha=a)
            ax.plot([mid - r0.rss_half, mid + r0.rss_half], [top * 0.86] * 2, color=BLUE, lw=5, alpha=a)
        for x in (0.05, 0.60):
            ax.axvline(x, color=RED, ls=(0, (4, 3)), lw=1.6)
        rr = tolstack.analyse(base_dims); rr.mean = r0.mean * (1 - g) + r1.mean * g
        out_ppm = 1e6 * (1 - tolstack.normal_yield(rr, 0.05, 0.60))
        ax.set_xlim(0, 0.8); ax.set_ylim(0, top)
        ax.set_xlabel("axial play (mm)", fontproperties=PLEX); ax.set_ylabel("assemblies", fontproperties=PLEX)
        legend(ax, [("worst case", TXT, "-", 2.2), ("RSS", BLUE, "-", 5), ("limits", RED, "--", 1.6)], (0.99, 0.99))
        ax2 = fig.add_axes([0.68, 0.13, 0.31, 0.8]); ax2.axis("off")
        rows = [(f"assemblies   {n:>6,d}", TXT),
                (f"worst case   {r_wmin:.3f}..{r_wmax:.3f}", TXT),
                (f"out of spec  {out_ppm:5.0f} ppm", RED if out_ppm >= 0.5 else GREEN)]
        if g > 0:
            rows.append((f"housing A    {57.0 - 0.125 * g:.3f} mm", ORANGE))
        if t > 0.9:
            rows.append(("re-centred: fits even", GREEN)); rows.append(("in the worst case", GREEN))
        side_text(ax2, rows)
        frame = base.copy(); fimg = fig_to_image(fig); plt.close(fig)
        frame.paste(fimg, (125, 140), fimg); frame.save(f"{out}/{i:04d}.png")


# ---------------- gcode-check ----------------
def gcode_frames(out, gear_path):
    mc = gcodecheck.Machine(accel=500, junction_deviation=0.01, rapid=6000, max_feed=6000)
    rep = gcodecheck.check(Path(gear_path).read_text(), mc)
    p = rep.plan
    segs, sp, times = [], [], []
    pos = None
    for s in p.segments:
        m = rep.program.moves[s.move]
        if m.kind == "rapid": continue
        st = m.start if pos is None or pos[0] != s.move else pos[1]
        en = tuple(st[k] + s.unit[k] * s.length for k in range(3))
        segs.append([st[:2], en[:2]]); sp.append((s.v_entry + s.v_exit) / 2 * 60); times.append(s.time); pos = (s.move, en)
    cum = np.cumsum(times); T = cum[-1]
    dist = np.cumsum([s.length for s in p.segments if rep.program.moves[s.move].kind != "rapid"])
    cmap = LinearSegmentedColormap.from_list("o", ["#7a4a22", "#ff9a3c", "#ffe0b8"])
    naive_cut = dist[-1] / 100.0
    base = background()
    text_layer(base, "gcode-check  //  gear outline for a laser, 0.2 mm segments, F6000",
               "G-code: the machine never reaches its feed rate")
    for i in range(N):
        t = i / (N - 1)
        tt = T * ease(t / 0.85)
        k = int(np.searchsorted(cum, tt))
        fig = plt.figure(figsize=(10.3, 4.6), dpi=100); fig.patch.set_alpha(0)
        ax = fig.add_axes([0.0, 0.02, 0.36, 0.96]); ax.axis("off"); ax.set_aspect("equal")
        ax.set_xlim(76, 124); ax.set_ylim(76, 124)
        ax.add_collection(LineCollection(segs, colors="#2f333b", linewidths=2))
        if k > 0:
            lc = LineCollection(segs[:k], cmap=cmap, linewidths=2.8); lc.set_array(np.array(sp[:k])); lc.set_clim(0, 2700)
            ax.add_collection(lc)
            ax.plot([segs[k - 1][1][0]], [segs[k - 1][1][1]], "o", ms=8, color="#fff", mec=ORANGE, mew=2)
        ax3 = fig.add_axes([0.43, 0.16, 0.55, 0.62]); style(ax3)
        upto = dist[k - 1] if k > 0 else 0
        x0 = max(0.0, upto - 40)
        sel = [(d, v) for d, v in zip(dist, sp) if x0 <= d <= upto]
        if sel:
            ax3.plot([d for d, _ in sel], [v for _, v in sel], color=ORANGE, lw=1.8)
        ax3.axhline(6000, color=GREY, ls=(0, (4, 3)), lw=1.4)
        ax3.text(x0 + 0.5, 6150, "programmed F6000", color=GREY, fontproperties=PLEX, fontsize=9.5)
        ax3.set_xlim(x0, x0 + 40); ax3.set_ylim(0, 6800)
        ax3.set_xlabel("distance along the cut (mm)", fontproperties=PLEX); ax3.set_ylabel("speed (mm/min)", fontproperties=PLEX)
        ax3.text(0.0, 1.06, f"cutting: planned {cum[k - 1] if k else 0:5.1f} s    length / feed {(upto / 100.0):4.1f} s",
                 transform=ax3.transAxes, color=TXT, fontproperties=PLEX, fontsize=13)
        if t > 0.88:
            ax3.text(0.0, 1.2, f"the outline takes {T:.1f} s, not {naive_cut:.1f} s  (x{T / naive_cut:.1f})",
                     transform=ax3.transAxes, color=ORANGE, fontproperties=PLEX, fontsize=13)
        frame = base.copy(); fimg = fig_to_image(fig); plt.close(fig)
        frame.paste(fimg, (125, 140), fimg); frame.save(f"{out}/{i:04d}.png")


# ---------------- shop-scheduler ----------------
def schedule_frames(out, workshop_json):
    inst = jobshop.from_routes(json.loads(Path(workshop_json).read_text()))
    best, _ = jobshop.tabu_search(inst)
    rule = jobshop.dispatch(inst, "MWKR")
    cols = ["#ff9a3c", "#5aa0e6", "#6cc28a", "#e07ab8", "#c9a227", "#9b8cf0", "#ff6b5e", "#4fc3c7", "#d08a5a", "#a0a7b4"]
    base = background()
    text_layer(base, "shop-scheduler  //  10 jobs, 5 machines, one day in a machine shop",
               "Job-shop scheduling: tabu search vs. rules of thumb")
    for i in range(N):
        t = i / (N - 1)
        cursor = 760 * ease(t / 0.8)
        fig = plt.figure(figsize=(10.3, 4.6), dpi=100); fig.patch.set_alpha(0)
        ax = fig.add_axes([0.11, 0.14, 0.86, 0.72]); style(ax)
        for mi, seq in enumerate(best.sequences):
            for j, k in seq:
                pt = inst.jobs[j][k][1]; st = best.start[(j, k)]
                if st >= cursor: continue
                w = min(pt, cursor - st)
                ax.barh(mi, w, left=st, height=0.7, color=cols[j], edgecolor=PANEL, lw=1.2)
                if w > 45 and pt >= 45:
                    ax.text(st + w / 2, mi, inst.names[j].split(" ")[0], ha="center", va="center", color="#15171c",
                            fontproperties=PLEX, fontsize=9)
        ax.axvline(min(cursor, 760), color=TXT, lw=1, alpha=0.5)
        ax.axvline(675, color=GREY, ls=(0, (2, 3)), lw=1.2)
        ax.text(671, -0.5, "lower bound 675", color=GREY, fontproperties=PLEX, fontsize=9.5, ha="right", va="center")
        if cursor >= best.makespan:
            ax.axvline(best.makespan, color=ORANGE, lw=2)
            ax.axvline(rule.makespan, color=BLUE, lw=1.6, ls=(0, (4, 3)))
        ax.set_yticks(range(inst.n_machines), inst.machine_names)
        for tl in ax.get_yticklabels(): tl.set_fontproperties(PLEX); tl.set_color(TXT); tl.set_fontsize(11)
        ax.invert_yaxis(); ax.set_xlim(0, 760)
        ax.set_xlabel("minutes from the start of the shift", fontproperties=PLEX)
        msg = f"t = {min(cursor, best.makespan):3.0f} min"
        if cursor >= best.makespan:
            msg = f"tabu search {best.makespan} min (proven optimal)    best rule {rule.makespan} min"
        ax.text(0.0, 1.05, msg, transform=ax.transAxes, color=ORANGE if cursor >= best.makespan else TXT,
                fontproperties=PLEX, fontsize=13)
        frame = base.copy(); fimg = fig_to_image(fig); plt.close(fig)
        frame.paste(fimg, (125, 140), fimg); frame.save(f"{out}/{i:04d}.png")


if __name__ == "__main__":
    libs = [Path(a) for a in sys.argv[1:4]]
    jobs = (("tolerance", lambda o: tolerance_frames(o)),
            ("gcode", lambda o: gcode_frames(o, libs[1] / "examples" / "gear.nc")),
            ("schedule", lambda o: schedule_frames(o, libs[2] / "examples" / "workshop.json")))
    only = os.environ.get("ONLY")
    for name, fn in jobs:
        if only and name != only:
            continue
        os.makedirs(f"reel-frames/{name}", exist_ok=True)
        fn(f"reel-frames/{name}")
        print("done", name)
