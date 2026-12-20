"""Render two 3.6 s reel segments (column-buckling, fatigue-life) as PNG frames in the reel's style."""
import math, sys
import numpy as np
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from PIL import Image, ImageDraw, ImageFont, ImageFilter
# usage: python tools/reel_segments.py ../column-buckling ../fatigue-life /path/to/fonts
sys.path[:0] = sys.argv[1:3]
from buckling import formulas as bf, fem
import fatigue_life as fl

W, H, FPS, N = 1280, 720, 30, 108
F = sys.argv[3].rstrip("/") + "/"  # plex400.ttf, plex600.ttf, inter600.ttf (from @fontsource, converted with fonttools)
fm.fontManager.addfont(F + "plex400.ttf")
PLEX = fm.FontProperties(fname=F + "plex400.ttf")
BG, GRID, PANEL = (23, 24, 29), (32, 33, 38), "#1c1f25"
ORANGE, BLUE, GREY, TXT = "#ff9a3c", "#5aa0e6", "#8a8f98", "#d7d9de"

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

from matplotlib.lines import Line2D
def legend(ax, items, anchor):
    hs = [Line2D([], [], color=c, lw=2, ls=ls) if ls != "o" else Line2D([], [], color=c, marker="o", ls="", ms=7) for _, c, ls in items]
    lg = ax.legend(hs, [n for n, _, _ in items], loc="upper right", bbox_to_anchor=anchor, frameon=False, prop=fm.FontProperties(fname=F + "plex400.ttf", size=9.5))
    for t in lg.get_texts(): t.set_color(GREY)

ease = lambda t: 0.5 - 0.5 * math.cos(math.pi * min(max(t, 0), 1))

# ---------------- column-buckling ----------------
def buckling_frames(out):
    E, SY, P = 207e9, 370e6, 20e3
    d = 0.033; sec = bf.Section.round_bar(d); r = sec.r; S1 = bf.transition_slenderness(E, SY)
    S = np.linspace(1, 250, 400)
    col = np.array([bf.critical_stress(E, SY, s) for s in S]) / 1e6
    eul = np.pi**2 * E / S**2 / 1e6
    fake = bf.Section(1.0, 1.0, 2e-3 * sec.c / r**2)
    sec_curve = np.array([bf.secant_load(fake, E, SY, s, 1.0) for s in S]) / 1e6
    modes = []
    for sup in ("pinned-pinned", "fixed-free", "fixed-pinned", "fixed-fixed"):
        vals, x, w = fem.buckling(1.0, 1.0, sup, n_el=60, modes=1)
        k = math.pi / math.sqrt(vals[0])
        w = w[:, 0] * np.sign(w[np.argmax(np.abs(w[:, 0])), 0])
        modes.append((sup.replace("-", "–"), k, x, w))
    base = background(); text_layer(base, "column-buckling  //  33 mm steel rod, how long can it get?", "Column buckling: Euler, Johnson and the secant formula")
    for i in range(N):
        t = i / (N - 1)
        L = 0.25 + 1.25 * ease((t - 0.08) / 0.7)
        s_now = L / r; pcr = bf.critical_load(sec, E, SY, L)[0]
        fig = plt.figure(figsize=(10.3, 4.6), dpi=100); fig.patch.set_alpha(0)
        ax = fig.add_axes([0.07, 0.13, 0.55, 0.8]); style(ax)
        ax.plot(S, np.minimum(eul, 500), color=GREY, lw=1.4, ls=(0, (4, 3)))
        ax.plot(S, col, color=ORANGE, lw=2.6)
        ax.plot(S, sec_curve, color=BLUE, lw=2.0)
        ax.axvline(S1, color="#3a3f48", lw=1)
        ax.text(S1 + 3, 8, "S1 = 105", color=GREY, fontproperties=PLEX, fontsize=10)
        ax.plot([s_now], [pcr / sec.area / 1e6], "o", ms=10, color=ORANGE, mec=PANEL, mew=2)
        ax.plot([s_now], [P / sec.area / 1e6], "o", ms=7, color="#6cc28a", mec=PANEL, mew=2)
        branch = "Johnson" if s_now < S1 else "Euler"
        ax.text(0.0, 1.035, f"L = {L:.2f} m    Pcr = {pcr / 1e3:.1f} kN    n = {pcr / P:.2f}    {branch}", transform=ax.transAxes,
                ha="left", va="bottom", color=TXT, fontproperties=PLEX, fontsize=12)
        legend(ax, [("column curve", ORANGE, "-"), ("Euler beyond its range", GREY, "--"), ("secant, e = 2 mm", BLUE, "-"), ("20 kN working load", "#6cc28a", "o")], (0.99, 0.99))
        ax.set_xlim(0, 250); ax.set_ylim(0, 420)
        ax.set_xlabel("slenderness KL/r", fontproperties=PLEX); ax.set_ylabel("critical stress (MPa)", fontproperties=PLEX)
        ax2 = fig.add_axes([0.66, 0.13, 0.32, 0.8]); ax2.set_facecolor("none"); ax2.axis("off")
        ax2.set_xlim(-0.6, 4.1); ax2.set_ylim(-0.12, 1.12)
        ax2.text(1.75, 1.08, "first modes from the FEM", ha="center", color=TXT, fontproperties=PLEX, fontsize=10.5)
        for k, (name, K, x, w) in enumerate(modes):
            a = ease((t - 0.15 - 0.12 * k) / 0.3)
            if a <= 0: continue
            cx = k * 1.15
            ax2.plot([cx, cx], [0, 1], color="#3a3f48", lw=1)
            ax2.plot(cx + 0.38 * a * w, x, color=[ORANGE, BLUE, "#6cc28a", "#e07ab8"][k], lw=2.4, alpha=min(1, 2 * a))
            ax2.text(cx, -0.09, f"K = {K:.3g}", ha="center", color=GREY, fontproperties=PLEX, fontsize=9.5, alpha=min(1, 2 * a))
        frame = base.copy(); fimg = fig_to_image(fig); plt.close(fig)
        frame.paste(fimg, (125, 140), fimg); frame.save(f"{out}/{i:04d}.png")

# ---------------- fatigue-life ----------------
def fatigue_frames(out):
    Sut, Sy = 690.0, 580.0; Ma, Tm = 140e3, 120e3; n = 1.5
    d = 30.0
    for _ in range(50):
        rr = 0.1 * d
        Kf = fl.fatigue_stress_concentration(1.7, fl.notch_sensitivity(Sut, rr, "bending"))
        Kfs = fl.fatigue_stress_concentration(1.5, fl.notch_sensitivity(Sut, rr, "torsion"))
        Se = fl.endurance_limit(Sut, finish="machined", d=d, load="bending")["Se"]
        dn = fl.de_goodman_diameter(n=n, Se=Se, Sut=Sut, Ma=Ma, Tm=Tm, Kf=Kf, Kfs=Kfs)
        if abs(dn - d) < 1e-9: break
        d = dn
    sa, sm = fl.von_mises_stresses(d=d, Ma=Ma, Tm=Tm, Kf=Kf, Kfs=Kfs)
    d_static = (16 * n / (math.pi * Sy) * math.sqrt(4 * Ma**2 + 3 * Tm**2)) ** (1 / 3)
    x = np.linspace(0, Sut, 300)
    lines = [("Goodman", ORANGE, Se * (1 - x / Sut), x),
             ("Gerber", GREY, Se * (1 - (x / Sut) ** 2), x),
             ("ASME elliptic", BLUE, Se * np.sqrt(np.clip(1 - (np.minimum(x, Sy) / Sy) ** 2, 0, 1)), np.minimum(x, Sy))]
    base = background(); text_layer(base, "fatigue-life  //  rotating shaft at a shoulder fillet, n = 1.5", "Fatigue: why the shaft needs 56 % more diameter")
    for i in range(N):
        t = i / (N - 1)
        fig = plt.figure(figsize=(10.3, 4.6), dpi=100); fig.patch.set_alpha(0)
        ax = fig.add_axes([0.07, 0.13, 0.55, 0.8]); style(ax)
        for k, (name, c, y, xx) in enumerate(lines):
            a = ease((t - 0.05 - 0.1 * k) / 0.35); m = max(2, int(a * len(xx)))
            if a > 0: ax.plot(xx[:m], y[:m], color=c, lw=2.4 if k == 0 else 1.8)
        a = ease((t - 0.45) / 0.3)
        if a > 0:
            ax.plot([0, sm * a], [0, sa * a], color=TXT, lw=1.2, ls=(0, (2, 3)))
            ax.plot([sm * a], [sa * a], "o", ms=9, color=TXT, mec=PANEL, mew=2)
        if t > 0.75:
            ax.text(sm + 15, sa + 12, rf"$\sigma_a'$ {sa:.0f}, $\sigma_m'$ {sm:.0f} MPa", color=TXT, fontproperties=PLEX, fontsize=10.5)
        legend(ax, [("Goodman", ORANGE, "-"), ("Gerber", GREY, "-"), ("ASME elliptic", BLUE, "-")], (0.99, 0.99))
        ax.set_xlim(0, Sut * 1.03); ax.set_ylim(0, Se * 1.3)
        ax.set_xlabel(r"mean stress $\sigma_m'$ (MPa)", fontproperties=PLEX); ax.set_ylabel(r"alternating stress $\sigma_a'$ (MPa)", fontproperties=PLEX)
        ax2 = fig.add_axes([0.66, 0.13, 0.32, 0.8]); ax2.axis("off"); ax2.set_xlim(0, 60); ax2.set_ylim(-34, 32); ax2.set_aspect("equal")
        g = ease((t - 0.2) / 0.5)
        df = d_static + (d - d_static) * g
        for (dd, cx, col, lab) in [(d_static, 14, GREY, "static yield"), (df, 44, ORANGE, "fatigue")]:
            ax2.add_patch(plt.Circle((cx, 0), dd / 2, color=col, alpha=0.92))
            ax2.text(cx, -17.5, lab, ha="center", color=TXT, fontproperties=PLEX, fontsize=11)
            ax2.text(cx, -23.5, f"{dd:.1f} mm", ha="center", color=TXT, fontproperties=PLEX, fontsize=13)
        ax2.text(30, 26, "shaft section, same loads", ha="center", color=TXT, fontproperties=PLEX, fontsize=10.5)
        if t > 0.75:
            ax2.text(30, -31, f"Kf {Kf:.2f}    Se {Se:.0f} MPa", ha="center", color=GREY, fontproperties=PLEX, fontsize=10)
        frame = base.copy(); fimg = fig_to_image(fig); plt.close(fig)
        frame.paste(fimg, (125, 140), fimg); frame.save(f"{out}/{i:04d}.png")
    print("d", d, "static", d_static, "Se", Se, "Kf", Kf)

import os
for name, fn in (("buckling", buckling_frames), ("fatigue", fatigue_frames)):
    os.makedirs(f"reel-frames/{name}", exist_ok=True); fn(f"reel-frames/{name}")
print("done")
