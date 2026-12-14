"""Lesson-specific webtoon fixes for insect/insect-body-01.

Loaded by edit_pages.py via `build-webtoon.sh webtoon-sources/insect-body-01.pdf
insect/insect-body-01 --fixes scripts/webtoon/fixes/insect-body-01.py`. Runs
after the common watermark removal. Coordinates are for the source PDF
rendered at 72 dpi (2688x1512 px).

The NotebookLM ant drawings put a hind leg on the abdomen, while the lesson
teaches that all six legs are on the thorax (learning goal 3). Two regenerated
tries had the same fault, so the two ant drawings are replaced with captures of
the app's own 3D ant (`insect-body-01/ant-*.png`: `#/dev/workspace?specimen=insect`,
labels off, 1920x1080 at device scale 2, camera dragged up from `side-left`;
cut out of the light floor by luminance):

Page 2, bottom-left panel: the labelled body diagram. The title box and the
speech bubble stay; the ant is the oblique capture with tinted zones and
머리 / 가슴 / 배 labels.

Page 3, right panel: the leg-counting scene (one leg on the abdomen, number 4
missing). The whole panel becomes the top-view capture with legs numbered
1-6, the boy's counting line as a caption, the thorax tinted yellow and a
footnote that all six legs are on it. The neighbouring
card that overlaps the panel's top-left corner is kept.

Page 4, bottom-right panel: the spider has nine legs. The second arch from the
left (rising behind the carapace, then running down behind the head) is
painted out with the sky colour of each row, and the outline of the leg in
front of it is redrawn.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

PAGE_SIZE = (2688, 1512)
ASSETS = Path(__file__).resolve().parent / "insect-body-01"

FONT_PATH = "/System/Library/Fonts/AppleSDGothicNeo.ttc"
FONT_INDEX = 6  # Bold
INK = (58, 31, 16)  # the page's dark-brown outline colour
PAPER = (251, 245, 222)  # cream panel tone of page 2's diagram panel
WHITE = (255, 255, 255)

# Zone tints like the original diagram (head pink, thorax yellow, abdomen blue).
TINT_HEAD = (246, 205, 205)
TINT_THORAX = (250, 228, 160)
TINT_ABDOMEN = (208, 212, 240)

TINT_THORAX_STRONG = (255, 214, 92)  # page 3 marks the thorax alone, so a bolder yellow

TAG_TEXT = "앱 속 3D 개미 모형"


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_PATH, size, index=FONT_INDEX)


def load_ant(name: str, width: int) -> Image.Image:
    ant = Image.open(ASSETS / name).convert("RGBA")
    h = round(ant.height * width / ant.width)
    return ant.resize((width, h), Image.LANCZOS)


def label(d: ImageDraw.ImageDraw, text: str, xy: tuple[float, float], size: int, anchor: str = "mm") -> None:
    d.text(xy, text, font=font(size), fill=INK, anchor=anchor)


def arrow(d: ImageDraw.ImageDraw, start: tuple[float, float], end: tuple[float, float], width: int = 5) -> None:
    d.line([start, end], fill=INK, width=width)
    # Small head: two short strokes back from the end.
    import math

    ang = math.atan2(end[1] - start[1], end[0] - start[0])
    for da in (2.6, -2.6):
        d.line([end, (end[0] + 22 * math.cos(ang + da), end[1] + 22 * math.sin(ang + da))], fill=INK, width=width)


def tag(d: ImageDraw.ImageDraw, right: int, bottom: int) -> None:
    f = font(30)
    x0, y0, x1, y1 = d.textbbox((0, 0), TAG_TEXT, font=f)
    w, h = x1 - x0 + 32, y1 - y0 + 18
    box = (right - w, bottom - h, right, bottom)
    d.rounded_rectangle(box, radius=14, fill=WHITE, outline=INK, width=3)
    d.text(((box[0] + box[2]) / 2, (box[1] + box[3]) / 2), TAG_TEXT, font=f, fill=INK, anchor="mm")


# --- page 2: labelled diagram -------------------------------------------------
P2_PANEL = (56, 778, 1628, 1457)  # interior, inclusive
P2_KEEP = [(56, 778, 800, 922), (56, 1150, 722, 1457)]  # title box, speech bubble
P2_ANT_X, P2_ANT_Y, P2_ANT_W = 840, 935, 700
# Part centres in ant-oblique.png pixels (1624 px wide) and their half sizes.
OBL_W = 1624
OBL_HEAD = (1100, 390, 175, 165)
OBL_THORAX = (792, 405, 205, 110)
OBL_ABDOMEN = (270, 400, 285, 215)


def page2(img: Image.Image) -> None:
    keep = [(b, img.crop((b[0], b[1], b[2] + 1, b[3] + 1))) for b in P2_KEEP]
    d = ImageDraw.Draw(img)
    d.rectangle(P2_PANEL, fill=PAPER)
    s = P2_ANT_W / OBL_W

    def at(cx: float, cy: float) -> tuple[float, float]:
        return P2_ANT_X + cx * s, P2_ANT_Y + cy * s

    for (cx, cy, rx, ry), tint in ((OBL_ABDOMEN, TINT_ABDOMEN), (OBL_THORAX, TINT_THORAX), (OBL_HEAD, TINT_HEAD)):
        x, y = at(cx, cy)
        d.ellipse((x - rx * s - 18, y - ry * s - 18, x + rx * s + 18, y + ry * s + 18), fill=tint)
    ant = load_ant("ant-oblique.png", P2_ANT_W)
    img.paste(ant, (P2_ANT_X, P2_ANT_Y), ant)

    hx, hy = at(OBL_HEAD[0], OBL_HEAD[1])
    tx, ty = at(OBL_THORAX[0], OBL_THORAX[1])
    ax, ay = at(OBL_ABDOMEN[0], OBL_ABDOMEN[1])
    # Labels sit in the gaps between legs; arrows end on each part.
    label(d, "배", at(150, 60), 64)
    arrow(d, at(190, 130), at(250, 230))
    label(d, "가슴", (at(845, 0)[0], P2_PANEL[1] + 62), 64)
    arrow(d, (at(845, 0)[0], P2_PANEL[1] + 102), at(845, 330))
    label(d, "머리", at(1450, 760), 64)
    arrow(d, at(1400, 680), at(1190, 520))
    tag(d, P2_PANEL[2] - 16, P2_PANEL[1] + 62)
    for b, crop in keep:
        img.paste(crop, (b[0], b[1]))


# --- page 3: leg counting -------------------------------------------------------
P3_PANEL = (1364, 54, 2632, 1458)  # interior, inclusive
P3_CARD = (1300, 86, 1533, 520)  # the overlapping card from the panel on the left
P3_CARD_RADIUS = 26
P3_ANT_X, P3_ANT_Y, P3_ANT_W = 1548, 450, 900
TOP_W = 1605
# ant-top.png pixels: thorax centre and leg tips (upper row left to right, then lower).
TOP_THORAX = (792, 585)
TOP_TIPS = [(330, 15), (808, 15), (1200, 15), (330, 1160), (808, 1160), (1200, 1160)]
P3_CAPTION = ["하나, 둘, 셋…", "반대쪽 넷, 다섯, 여섯!"]
P3_FOOT = "다리 6개가 모두 노란 '가슴'에 붙어 있어!"
NUM_FILL = (255, 214, 92)  # yellow number discs like the original panel


def page3(img: Image.Image) -> None:
    card = img.crop((P3_CARD[0], P3_CARD[1], P3_CARD[2] + 1, P3_CARD[3] + 1))
    mask = Image.new("L", card.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, card.width - 1, card.height - 1), radius=P3_CARD_RADIUS, fill=255)
    d = ImageDraw.Draw(img)
    d.rectangle(P3_PANEL, fill=PAPER)

    # Caption (the boy's counting line) right of the card.
    f = font(62)
    cx = (1560 + P3_PANEL[2]) / 2
    box = (1590, 110, P3_PANEL[2] - 40, 330)
    d.rounded_rectangle(box, radius=40, fill=WHITE, outline=INK, width=5)
    for i, line in enumerate(P3_CAPTION):
        d.text((cx, 172 + i * 92), line, font=f, fill=INK, anchor="mm")

    s = P3_ANT_W / TOP_W
    ant = load_ant("ant-top.png", P3_ANT_W)
    tx, ty = P3_ANT_X + TOP_THORAX[0] * s, P3_ANT_Y + TOP_THORAX[1] * s
    d.ellipse((tx - 165, ty - 95, tx + 165, ty + 95), fill=TINT_THORAX_STRONG)
    img.paste(ant, (P3_ANT_X, P3_ANT_Y), ant)

    fn = font(52)
    for n, (lx, ly) in enumerate(TOP_TIPS, start=1):
        x = P3_ANT_X + lx * s
        y = P3_ANT_Y + ly * s + (-48 if n <= 3 else 48)
        d.ellipse((x - 40, y - 40, x + 40, y + 40), fill=NUM_FILL, outline=INK, width=4)
        d.text((x, y + 2), str(n), font=fn, fill=INK, anchor="mm")


    ff = font(50)
    x0, y0, x1, y1 = d.textbbox((0, 0), P3_FOOT, font=ff)
    w = x1 - x0 + 70
    fy = P3_PANEL[3] - 170
    d.rounded_rectangle((cx - w / 2, fy - 50, cx + w / 2, fy + 50), radius=24, fill=WHITE, outline=INK, width=4)
    d.text((cx, fy), P3_FOOT, font=ff, fill=INK, anchor="mm")
    tag(d, P3_PANEL[2] - 16, P3_PANEL[3] - 16)

    img.paste(card, (P3_CARD[0], P3_CARD[1]), mask)


# --- page 4: ninth spider leg -----------------------------------------------------
# The arch behind the carapace (knee ~ (1850, 900)) and its pale lower part left
# of the head. Each polygon hugs the outlines of the legs, head and carapace
# around it, which stay.
LEG_ARCH = [(1806, 915), (1822, 902), (1840, 898), (1862, 898), (1878, 905), (1890, 932), (1902, 996), (1800, 996),
            (1795, 994), (1786, 982), (1776, 970), (1770, 960), (1782, 948), (1796, 928)]
LEG_PALE = [(1722, 995), (1733, 995), (1743, 1001), (1746, 1007), (1748, 1012), (1749, 1018), (1752, 1024),
            (1756, 1030), (1752, 1036), (1747, 1042), (1742, 1046), (1735, 1044), (1726, 1038), (1717, 1032),
            (1706, 1026), (1708, 1018), (1716, 1006)]
SKY_SAMPLE_X = (1600, 1990)  # row span sampled for the sky colour
SKY_MIN_LUMA = 236
# Outline of the leg in front of the arch, cut where the arch met it.
FRONT_LEG_EDGES = [[(1763, 957), (1774, 970), (1785, 983), (1796, 997)],
                   [(1736, 996), (1745, 1004), (1750, 1012), (1753, 1020)]]


def page4(img: Image.Image) -> None:
    px = img.load()
    mask = Image.new("L", img.size, 0)
    md = ImageDraw.Draw(mask)
    md.polygon(LEG_ARCH, fill=255)
    md.polygon(LEG_PALE, fill=255)
    mp = mask.load()
    x0 = min(x for x, _ in LEG_PALE)
    x1 = max(x for x, _ in LEG_ARCH)
    y0 = min(y for _, y in LEG_ARCH)
    y1 = max(y for _, y in LEG_PALE)
    for y in range(y0, y1 + 1):
        sky = sorted(
            (px[x, y][:3] for x in range(*SKY_SAMPLE_X) if sum(px[x, y][:3]) / 3 > SKY_MIN_LUMA),
            key=sum,
        )
        colour = sky[len(sky) // 2] if sky else PAPER
        for x in range(x0, x1 + 1):
            if mp[x, y]:
                px[x, y] = colour
    d = ImageDraw.Draw(img)
    for edge in FRONT_LEG_EDGES:
        d.line(edge, fill=INK, width=3, joint="curve")


def apply(page_no: int, img: Image.Image) -> Image.Image:
    if img.size != PAGE_SIZE:
        raise SystemExit(f"insect-body-01 fixes expect {PAGE_SIZE}, got {img.size}")
    if page_no == 2:
        page2(img)
    elif page_no == 3:
        page3(img)
    elif page_no == 4:
        page4(img)
    return img
