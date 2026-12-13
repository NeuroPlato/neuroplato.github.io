#!/usr/bin/env python3
"""NeuroPlato logo and wordmark, drawn from circles, arcs and lines (no font needed).

Run:  python3 assets/logo/make_logo.py      (from project_page/)
Writes the SVG files beside this script and the comparison sheet ../../logo_options.html.
With the argument "apply" it also puts the chosen wordmark (CHOICE below) into ../../index.html
between the markers <!-- wordmark:... --> and <!-- brand:... -->.

The letters are centre lines on a grid: baseline y = 100, x-height y = 40, capital and ascender height y = 10;
round letters are circles of radius 30. Weight = stroke width.
"""
import math
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
PAGE = HERE.parent.parent

INK = "#1c1c1a"
MOD = [("EEG", "#2a78d6"), ("MEG", "#eb6834"), ("MUA", "#1baf7a"), ("LFP", "#9460c9"), ("fMRI", "#3a3a38")]

# Gradients over the modality colours.  g1: EEG -> LFP -> MEG.  g2: MUA -> EEG -> LFP -> MEG.
GRADS = {
    "g1": [(0, "#2a78d6"), (0.45, "#9460c9"), (0.76, "#dd4f8c"), (1, "#eb6834")],
    "g2": [(0, "#1baf7a"), (0.28, "#2a78d6"), (0.58, "#9460c9"), (0.82, "#dd4f8c"), (1, "#eb6834")],
}


def circle(cx, cy=70, r=30):
    return f"M{cx - r},{cy} a{r},{r} 0 1 0 {2 * r},0 a{r},{r} 0 1 0 {-2 * r},0"


NEURO = [
    "M0,100 V10 L52,100 V10",                          # N
    "M76,70 H136 A30,30 0 1 0 129,89.3",               # e
    "M160,40 V73 A27,27 0 0 0 214,73 M214,40 V100",    # u
    "M244,100 V40 M244,70 A30,30 0 0 1 289,44",        # r
    circle(330),                                       # o
]
PLAT = [
    "M386,100 V10 H411 A25,25 0 0 1 411,60 H386",      # P
    "M462,10 V100",                                    # l
    circle(520) + " M550,40 V100",                     # a
    "M588,20 V82 A18,18 0 0 0 606,100 M572,40 H604",   # t
]
O2 = 662       # centre of the last o
W = 692        # right edge of the centre lines


def grad(gid, stops, x1, x2):
    s = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<linearGradient id="{gid}" gradientUnits="userSpaceOnUse" x1="{x1}" y1="0" x2="{x2}" y2="0">{s}</linearGradient>'


def iris(cx, cy, r, sw, dot, fmri="#3a3a38", ink=INK, span=60):
    """Ring of five arcs in the modality colours around one dot: five modalities, one shared space."""
    out = []
    for i, (_, col) in enumerate(MOD):
        if i == 4:
            col = fmri
        c = -90 + 72 * i
        a0, a1 = math.radians(c - span / 2), math.radians(c + span / 2)
        x0, y0 = cx + r * math.cos(a0), cy + r * math.sin(a0)
        x1, y1 = cx + r * math.cos(a1), cy + r * math.sin(a1)
        out.append(f'<path d="M{x0:.2f},{y0:.2f} A{r},{r} 0 0 1 {x1:.2f},{y1:.2f}" stroke="{col}" stroke-width="{sw}" stroke-linecap="butt"/>')
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{dot}" fill="{ink}" stroke="none"/>')
    return "".join(out)


def wordmark(sw, neuro, plat, last="iris", ink=INK, fmri="#3a3a38"):
    """Group with the ten letters. neuro / plat: paint of the two halves. last: 'iris' or a paint for a plain ring."""
    g = [f'<g fill="none" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">']
    g.append(f'<path d="{" ".join(NEURO)}" stroke="{neuro}"/>')
    g.append(f'<path d="{" ".join(PLAT)}" stroke="{plat}"/>')
    if last == "iris":
        g.append(iris(O2, 70, 30, sw, round(sw * 0.62, 1), fmri=fmri, ink=ink))
    else:
        g.append(f'<path d="{circle(O2)}" stroke="{last}"/>')
    g.append("</g>")
    return "".join(g)


def wm_box(sw, pad=3):
    return (-sw / 2 - pad, 10 - sw / 2 - pad, W + sw + 2 * pad, 90 + sw + 2 * pad)


def mark_iris(fmri="#3a3a38", ink=INK):
    return f'<g fill="none">{iris(50, 50, 34, 17, 11, fmri=fmri, ink=ink)}</g>'


def mark_solid(paint):
    """Icosahedron seen along a three-fold axis: a Platonic solid."""
    R, r = 44, 20
    hexa = [(50 + R * math.cos(math.radians(-90 + 60 * k)), 50 + R * math.sin(math.radians(-90 + 60 * k))) for k in range(6)]
    tri = [(50 + r * math.cos(math.radians(-90 + 120 * k)), 50 + r * math.sin(math.radians(-90 + 120 * k))) for k in range(3)]
    d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in hexa) + " Z "
    d += "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in tri) + " Z "
    for k, (x, y) in enumerate(tri):
        for j in (2 * k - 1, 2 * k, 2 * k + 1):
            hx, hy = hexa[j % 6]
            d += f"M{x:.1f},{y:.1f} L{hx:.1f},{hy:.1f} "
    return f'<path d="{d}" fill="none" stroke="{paint}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>'


def mark_converge(ink=INK):
    """Five recordings run into one shared space."""
    out = ['<g fill="none" stroke-linecap="round">']
    for i, (_, col) in enumerate(MOD):
        a = math.radians(-90 + 72 * i)
        x0, y0 = 50 + 24 * math.cos(a), 50 + 24 * math.sin(a)
        x1, y1 = 50 + 41 * math.cos(a), 50 + 41 * math.sin(a)
        out.append(f'<path d="M{x0:.1f},{y0:.1f} L{x1:.1f},{y1:.1f}" stroke="{col}" stroke-width="10"/>')
    out.append(f'<circle cx="50" cy="50" r="11" stroke="{ink}" stroke-width="6"/></g>')
    return "".join(out)


def svg(inner, box, defs="", extra=""):
    x, y, w, h = box
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x:g} {y:g} {w:g} {h:g}" {extra}>'
            f'{"<defs>" + defs + "</defs>" if defs else ""}{inner}</svg>')


def lockup(mark, wm, sw, gap=34):
    """Mark (100 x 100 box, scaled to the capital height) to the left of the wordmark."""
    s = (90 + sw) / 100
    x0 = -sw / 2
    inner = f'<g transform="translate({x0 - gap - 100 * s:.1f},{10 - sw / 2:.1f}) scale({s:.3f})">{mark}</g>{wm}'
    bx, by, bw, bh = wm_box(sw)
    return inner, (bx - gap - 100 * s, by, bw + gap + 100 * s, bh)


# ------------------------------------------------------------------ the three proposals
def proposal(key, uid=""):
    """Returns (inner, box, defs). uid makes the gradient ids unique when several are inline in one document."""
    if key == "A":      # the last o is the mark
        sw = 15
        d = grad(f"gA{uid}", GRADS["g1"], 0, 610)
        return wordmark(sw, f"url(#gA{uid})", f"url(#gA{uid})"), wm_box(sw), d
    if key == "A2":     # as A with the four-colour gradient
        sw = 15
        d = grad(f"gA2{uid}", GRADS["g2"], 0, 610)
        return wordmark(sw, f"url(#gA2{uid})", f"url(#gA2{uid})"), wm_box(sw), d
    if key == "B":      # Platonic solid + heavy letters
        sw = 19
        inner, box = lockup(mark_solid(f"url(#gBm{uid})"), wordmark(sw, f"url(#gB{uid})", f"url(#gB{uid})", last=f"url(#gB{uid})"), sw)
        d = grad(f"gB{uid}", GRADS["g1"], 0, W) + grad(f"gBm{uid}", GRADS["g1"], 0, 100)
        return inner, box, d
    if key == "C":      # five lines into one + light letters, Plato in colour
        sw = 8
        inner, box = lockup(mark_converge(), wordmark(sw, INK, f"url(#gC{uid})", last=f"url(#gC{uid})"), sw, gap=30)
        d = grad(f"gC{uid}", GRADS["g1"], 386, W)
        return inner, box, d
    if key == "Adark":
        sw = 15
        d = grad(f"gAd{uid}", [(0, "#5a9cf0"), (0.45, "#b18ae6"), (0.76, "#f06fa6"), (1, "#ff8a55")], 0, 610)
        return wordmark(sw, f"url(#gAd{uid})", f"url(#gAd{uid})", ink="#ffffff", fmri="#b9b9b2"), wm_box(sw), d
    raise KeyError(key)


CHOICE = "A"   # the adopted logo


def write_files():
    for key, name in (("A", "neuroplato-wordmark"), ("A2", "neuroplato-wordmark-g2"), ("B", "neuroplato-option-b"),
                      ("C", "neuroplato-option-c"), ("Adark", "neuroplato-wordmark-dark")):
        inner, box, d = proposal(key)
        (HERE / f"{name}.svg").write_text(svg(inner, box, d, 'role="img" aria-label="NeuroPlato"') + "\n")
    (HERE / "neuroplato-mark.svg").write_text(svg(mark_iris(), (0, 0, 100, 100), "", 'role="img" aria-label="NeuroPlato"') + "\n")


def sheet():
    def big(key, uid, h):
        inner, box, d = proposal(key, uid)
        return svg(inner, box, d, f'style="height:{h}px;width:auto;max-width:100%" role="img" aria-label="NeuroPlato"')

    marks = {"A": mark_iris(), "B": mark_solid("url(#gBm_m)"), "C": mark_converge()}
    mdefs = grad("gBm_m", GRADS["g1"], 0, 100)

    def small(key):
        m = svg(marks[key], (0, 0, 100, 100), mdefs if key == "B" else "", 'style="height:32px;width:32px"')
        m16 = svg(marks[key], (0, 0, 100, 100), "", 'style="height:16px;width:16px"') if key != "B" else svg(marks[key], (0, 0, 100, 100), "", 'style="height:16px;width:16px"')
        return f'<div class="row"><span class="lab">小尺寸</span>{big(key, "_s" + key, 22)}<span class="lab">图标 32 / 16 px</span>{m}{m16}</div>'

    cards = [
        ("A", "方案 A（2026-12-13 选定，已用在主页上）：最后一个 o 就是标志",
         "五段色环是五种神经模态，围着中间一个点（共享空间）；整体也像一只瞳孔，对应视觉。字母是圆头单线体，全部由圆和直线画成。"),
        ("B", "方案 B：柏拉图立体 + 粗体字",
         "左边是正二十面体的线框（柏拉图立体），字重更粗，整体更像一个产品名。"),
        ("C", "方案 C：五线汇聚 + 细体字",
         "五条模态色的线汇向中间的圆，呼应 Fig. 1 b；字重很细，只有 Plato 用渐变色。"),
    ]
    body = []
    for key, title, why in cards:
        body.append(f'<section><h2>{title}</h2><div class="stage">{big(key, "_" + key, 96 if key == "A" else 84)}</div>{small(key)}<p>{why}</p></section>')
    body.append('<section><h2>方案 A 的另外两种颜色</h2>'
                f'<div class="stage two">{big("A2", "_A2", 62)}</div><p>四色渐变：MUA 绿、EEG 蓝、LFP 紫、MEG 橙，颜色更多，更跳。</p>'
                f'<div class="stage dark">{big("Adark", "_Ad", 62)}</div><p>深色底上的版本（fMRI 一段改成浅灰，中心点改成白色）。</p></section>')
    html = f"""<!DOCTYPE html>
<html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>NeuroPlato 标志方案</title>
<style>
body {{ margin: 0; font-family: Arial, "PingFang SC", "Helvetica Neue", sans-serif; color: #1c1c1a; background: #fff; line-height: 1.6; }}
main {{ max-width: 980px; margin: 0 auto; padding: 36px 24px 60px; }}
h1 {{ font-size: 26px; margin: 0 0 6px; }} h2 {{ font-size: 18px; margin: 0 0 14px; }}
section {{ border-top: 1px solid #e4e4de; padding: 30px 0 8px; }}
.stage {{ border: 1px solid #e4e4de; border-radius: 14px; padding: 44px 24px; display: flex; justify-content: center; align-items: center; }}
.stage.two {{ padding: 30px 24px; }} .stage.dark {{ background: #16161a; border-color: #16161a; padding: 30px 24px; }}
.row {{ display: flex; align-items: center; gap: 16px; margin: 14px 0 6px; flex-wrap: wrap; }}
.lab {{ font-size: 13px; color: #8a8a82; }} p {{ margin: 10px 0 18px; color: #55554f; font-size: 15px; max-width: 720px; }}
svg {{ display: block; }}
</style></head><body><main>
<h1>NeuroPlato 标志与艺术字：三个方案</h1>
<p>字母不是现成字体，是按同一套网格用圆、弧和直线画出来的，所以不依赖任何字体文件。颜色取自图里的模态色。</p>
{''.join(body)}
</main></body></html>
"""
    (PAGE / "logo_options.html").write_text(html)


def apply():
    idx = PAGE / "index.html"
    t = idx.read_text()
    key = "Adark" if CHOICE == "A" else CHOICE          # the page is dark: the wordmark for dark backgrounds
    inner, box, d = proposal(key, "_hero")
    hero = svg(inner, box, d, 'role="img" aria-label="NeuroPlato"')
    inner, box, d = proposal(key, "_nav")
    nav = svg(inner, box, d, 'role="img" aria-label="NeuroPlato"')
    for name, frag in (("wordmark", hero), ("brand", nav)):
        pat = re.compile(rf"(<!-- {name}:start -->).*?(<!-- {name}:end -->)", re.S)
        assert pat.search(t), f"marker {name} not found in index.html"
        t = pat.sub(lambda m: m.group(1) + frag + m.group(2), t)
    idx.write_text(t)


if __name__ == "__main__":
    write_files()
    sheet()
    if "apply" in sys.argv[1:]:
        apply()
    print("written:", ", ".join(sorted(p.name for p in HERE.glob("*.svg"))), "| logo_options.html")
