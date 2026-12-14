"""Lesson-specific webtoon fixes for making/seesaw-01.

Loaded by edit_pages.py via `build-webtoon.sh webtoon-sources/seesaw-01.pdf
making/seesaw-01 --fixes scripts/webtoon/fixes/seesaw-01.py`. Runs after the
common watermark removal. Coordinates are for the source PDF rendered at
72 dpi (2688x1512 px).

Page 4, bottom panel: the beam's left end is down, but 3 coin-clips hang on
each side, which contradicts "the heavier side goes down". Make it 3 vs 1:
  * remove the two inner coin-clips on the right (keep the one at the end).
    Beam: clip pixels are replaced by the beam one hole spacing along its own
    axis (so the holes line up). Scene below: rebuilt row by row from clean
    pixels of the same region (floor above the desk's far edge, desk top
    below it), then the far edge line is redrawn through the gap.
  * the caption no longer says "3세트": clear its box and re-letter it.
"""
from __future__ import annotations

from PIL import Image, ImageDraw, ImageFont

PAGE_SIZE = (2688, 1512)

# Beam outline (top and bottom edge) near the right-hand clips: y = a + k*(x - 1455).
BEAM_TOP = (1128, -0.26)
BEAM_BOTTOM = (1179, -0.29)
HOLE_STEP = (37, -10)  # one hole spacing along the beam, left to right

# Beam pixels hidden by the clips: (x0, x1, top y, source step), applied in
# order, each from the image as left by the previous one. Every pixel of the
# beam band from `top y` down is replaced by the beam one hole spacing along
# its axis (so holes and outlines line up), recoloured per column to the beam
# colour seen above the clip (the inner clip sits on the yellow-to-blue blend).
BEAM_PATCHES = [
    (1464, 1499, 1139, -1),  # inner clip
    (1521, 1549, 1123, +1),  # middle clip, from the blue part on its right
]
# The middle clip's back jaw, at the beam's lower edge left of the clip; it is
# copied from the rebuilt beam on its right, so it runs after mirror_rim.
JAW_PATCH = (1510, 1521, 1150, +1)
# Its right rim cannot copy from the right (the end clip is there): mirror the
# rebuilt beam across the hole the clip hung from, along the beam's slope.
MIRROR_PATCH = (1549, 1559, 1123)
MIRROR_X = 1539.5  # centre of that hole

# Scene below the beam hidden by the two clips and their coins: (x0, x1, y1)
# per coin. In each row the span from the first to the last grey pixel is
# rebuilt by blending clean pixels of the same region (floor above the desk's
# far edge, desk top below it) on its left and right. A side whose samples are
# beam, clip or coin halo is ignored; with no clean side at all, the rebuilt
# pixel above is repeated.
SCENE_PATCHES = [(1452, 1508, 1251), (1508, 1567, 1247)]
SCENE_SAMPLE = 3  # px averaged on each side of a gap
SCENE_GROW = 5  # coins have a light halo: rebuild this far past the grey
HALO_LUM = 236  # lighter than any floor/desk pixel here: a clip/coin halo
# The near desk's far edge (dark brown line): a corner hidden by the inner coin.
DESK_EDGE = [(1395, 1232), (1471, 1220), (1625, 1272)]
DESK_EDGE_WIDTH = 3.2
DESK_EDGE_SAMPLE = (1440, 1225)  # a clean pixel of that line, for its colour

CAPTION_BOX = (88, 810, 620, 953)  # white interior of the caption box
CAPTION_INK = (0, 0, 0)
CAPTION_LINES = [
    # (text, ink left x, ink top y) as measured on the original lettering.
    ("똑같은 동전과 집게로", 116, 833),
    ("바꿔 올려도 결과는 같다.", 116, 888),
]
# The 2nd line is unchanged: its original ink box (w, h) sets the scale, so
# the new 1st line matches the original lettering's size.
CAPTION_REF_INK = (422, 43)
FONT_PATH = "/System/Library/Fonts/AppleSDGothicNeo.ttc"
FONT_INDEX = 6  # Bold
SUPERSAMPLE = 4
FONT_SIZE = 44 * SUPERSAMPLE
# The original strokes are a little heavier than this Bold: thicken by
# 1/SUPERSAMPLE px.
FONT_STROKE = 1


def beam_y(edge: tuple[float, float], x: float) -> float:
    a, k = edge
    return a + k * (x - 1455)


def sat(c) -> int:
    return max(c[:3]) - min(c[:3])


def lum(c) -> float:
    return sum(c[:3]) / 3


def is_beam_fill(c) -> bool:
    return sat(c) > 60 and lum(c) > 120


def is_clip_in_scene(c) -> bool:
    # Clip metal and coins are grey; the floor is light and the desk is tan.
    return (sat(c) < 25 and lum(c) < 215) or lum(c) < 90


def column_fill(px, x: int, y0: int, y1: int):
    cs = [px[x, y] for y in range(y0, y1) if is_beam_fill(px[x, y])]
    if not cs:
        return None
    return [sorted(c[i] for c in cs)[len(cs) // 2] for i in range(3)]


def fix_beam(img: Image.Image, patches) -> None:
    px = img.load()
    for x0, x1, clip_top, step in patches:
        dx, dy = step * HOLE_STEP[0], step * HOLE_STEP[1]
        src = img.copy()
        sp = src.load()
        offs = {}
        for x in range(x0, x1):
            top = round(beam_y(BEAM_TOP, x)) - 3
            want = column_fill(sp, x, top, clip_top)
            have = column_fill(sp, x + dx, top + dy, clip_top + dy)
            offs[x] = (want, [w - h for w, h in zip(want, have)] if want and have else None)
        for x in range(x0, x1):
            # Smooth the per-column colour shift so it does not band.
            near = [offs[i][1] for i in range(x - 4, x + 5) if i in offs and offs[i][1]]
            off = [sum(o[i] for o in near) / len(near) for i in range(3)] if near else [0, 0, 0]
            want = offs[x][0]
            blue = bool(want) and want[2] > want[0]
            top = round(beam_y(BEAM_TOP, x)) - 3
            bottom = round(beam_y(BEAM_BOTTOM, x)) + 3
            for y in range(max(top, clip_top - 2), bottom + 1):
                c = sp[x + dx, y + dy]
                if is_beam_fill(c):
                    c = tuple(max(0, min(255, round(c[i] + off[i]))) for i in range(3))
                elif blue and c[0] - c[2] > 40:
                    # Brown outline of the yellow part -> navy outline of the blue part.
                    c = (round(c[2] * 0.6), round(c[1] * 0.7), round(c[0] * 0.55))
                px[x, y] = c


def mirror_rim(img: Image.Image) -> None:
    x0, x1, clip_top = MIRROR_PATCH
    k = (BEAM_TOP[1] + BEAM_BOTTOM[1]) / 2
    src = img.copy()
    sp = src.load()
    px = img.load()
    for x in range(x0, x1):
        top = round(beam_y(BEAM_TOP, x)) - 3
        bottom = round(beam_y(BEAM_BOTTOM, x)) + 3
        mx = round(2 * MIRROR_X - x)
        for y in range(max(top, clip_top - 2), bottom + 1):
            px[x, y] = sp[mx, round(y - 2 * k * (x - MIRROR_X))]


def desk_edge_y(x: float) -> float:
    (ax, ay), (bx, by), (cx, cy) = DESK_EDGE
    if x <= bx:
        return ay + (by - ay) * (x - ax) / (bx - ax)
    return by + (cy - by) * (x - bx) / (cx - bx)


def fix_scene(img: Image.Image) -> None:
    px = img.load()

    def scene(x: int, y: int) -> bool:
        return y > beam_y(BEAM_BOTTOM, x) + 3

    def desk(x: int, y: int) -> bool:
        return y > desk_edge_y(x)

    def clean(cs) -> bool:
        return bool(cs) and not any(is_clip_in_scene(c) or lum(c) > HALO_LUM for c in cs)

    for x0, x1, y1 in SCENE_PATCHES:
        top = min(round(beam_y(BEAM_BOTTOM, x)) for x in range(x0, x1)) + 4
        for y in range(top, y1):
            row = [x for x in range(x0, x1) if scene(x, y)]
            hits = [x for x in row if is_clip_in_scene(px[x, y])]
            if not hits:
                continue
            # Close the span (coin faces have light highlights) and grow it.
            a = max(row[0], hits[0] - SCENE_GROW)
            b = min(x1 + SCENE_GROW, hits[-1] + SCENE_GROW + 1)
            for x in range(a, b):
                r = desk(x, y)
                left = [px[i, y] for i in range(a - SCENE_SAMPLE, a) if scene(i, y) and desk(i, y) == r]
                right = [px[i, y] for i in range(b, b + SCENE_SAMPLE) if desk(i, y) == r]
                left = left if clean(left) else []
                right = right if clean(right) else []
                if not left and not right:
                    px[x, y] = px[x, y - 1]
                    continue
                left = left or right
                right = right or left
                lc = [sum(c[i] for c in left) / len(left) for i in range(3)]
                rc = [sum(c[i] for c in right) / len(right) for i in range(3)]
                t = (x - a + 1) / (b - a + 1)
                px[x, y] = tuple(round(lc[i] * (1 - t) + rc[i] * t) for i in range(3))


def redraw_desk_edge(img: Image.Image, colour) -> None:
    x0 = SCENE_PATCHES[0][0] - 2
    x1 = SCENE_PATCHES[-1][1] + 2
    k = 4  # supersample for an anti-aliased line
    pts = [(x, desk_edge_y(x)) for x in (x0, DESK_EDGE[1][0], x1)]
    ys = [y for _, y in pts]
    y0, y1 = int(min(ys)) - 4, int(max(ys)) + 5
    mask = Image.new("L", ((x1 - x0) * k, (y1 - y0) * k))
    ImageDraw.Draw(mask).line(
        [((x - x0) * k, (y - y0) * k) for x, y in pts],
        fill=255,
        width=round(DESK_EDGE_WIDTH * k),
        joint="curve",
    )
    mask = mask.resize((x1 - x0, y1 - y0), Image.LANCZOS)
    img.paste(Image.new("RGB", mask.size, colour), (x0, y0), mask)


def render_line(text: str, font) -> Image.Image:
    """Anti-aliased ink mask of one line, cropped to its ink (at 4x)."""
    bx0, by0, bx1, by1 = font.getbbox(text, stroke_width=FONT_STROKE)
    pad = 8
    mask = Image.new("L", (bx1 - bx0 + 2 * pad, by1 - by0 + 2 * pad))
    ImageDraw.Draw(mask).text(
        (pad - bx0, pad - by0), text, font=font, fill=255, stroke_width=FONT_STROKE, stroke_fill=255
    )
    return mask.crop(mask.point(lambda v: 255 if v >= 128 else 0).getbbox())


def fix_caption(img: Image.Image) -> None:
    x0, y0, x1, y1 = CAPTION_BOX
    sample = img.getpixel((x0 + 200, y0 + 4))
    ImageDraw.Draw(img).rectangle((x0, y0, x1 - 1, y1 - 1), fill=sample)
    font = ImageFont.truetype(FONT_PATH, FONT_SIZE, index=FONT_INDEX)
    ref = render_line(CAPTION_LINES[-1][0], font)
    sx = CAPTION_REF_INK[0] / ref.width
    sy = CAPTION_REF_INK[1] / ref.height
    for text, left, top in CAPTION_LINES:
        mask = render_line(text, font)
        mask = mask.resize((round(mask.width * sx), round(mask.height * sy)), Image.LANCZOS)
        img.paste(Image.new("RGB", mask.size, CAPTION_INK), (left, top), mask)


def apply(page_no: int, img: Image.Image) -> Image.Image:
    if page_no != 4:
        return img
    if img.size != PAGE_SIZE:
        raise ValueError(f"seesaw-01 fixes expect {PAGE_SIZE}, got {img.size}")
    edge_colour = img.getpixel(DESK_EDGE_SAMPLE)
    fix_beam(img, BEAM_PATCHES)
    mirror_rim(img)
    fix_beam(img, [JAW_PATCH])
    fix_scene(img)
    redraw_desk_edge(img, edge_colour)
    fix_caption(img)
    return img
