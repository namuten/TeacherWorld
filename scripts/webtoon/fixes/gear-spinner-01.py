"""Lesson-specific webtoon fixes for making/gear-spinner-01.

Loaded by edit_pages.py via `build-webtoon.sh <pdf> making/gear-spinner-01
--fixes scripts/webtoon/fixes/gear-spinner-01.py`. Runs after the common
watermark removal. Coordinates are for the source PDF rendered at 72 dpi
(2688x1512 px).

Page 5, bottom-right panel:
  * the blue arrows above "2번" and "4번" point clockwise; mirror only the
    arrow strokes so they point counter-clockwise (as on page 4). Labels are
    untouched.
  * remove the faint blue rotation marks on gear 2 (contradictory: the left
    one reads clockwise) and, by owner decision, the red direction marks on
    gears 1 and 3. Gear 4's red mark reads counter-clockwise and is kept.
"""
from __future__ import annotations

from PIL import Image, ImageFilter

from imaging import Box, dilate, inpaint

PAGE_SIZE = (2688, 1512)

# Page 5 arrows (strokes only, below the labels) and gear-2 marks.
P5_ARROWS = [
    (1770, 1141, 1896, 1190),  # above "2번"
    (2020, 1083, 2136, 1133),  # above "4번"
]
P5_GEAR2_MARKS = (1806, 1204, 1882, 1252)  # faint blue marks
# (box, min red excess): gear 3's face has an orange rim, so it needs a
# stricter threshold than gear 1's near-white face.
P5_RED_MARKS = [
    ((1712, 1228, 1762, 1276), 30),  # gear 1
    ((1976, 1168, 2022, 1212), 70),  # gear 3
]


def is_blue_mark(r: int, g: int, b: int) -> bool:
    return b - r > 12 and b > g


def red_mark(excess: int):
    return lambda r, g, b: r - g > excess and r - b > excess


def blueness(c: tuple[int, ...]) -> float:
    """0..1: how much a pixel looks like the blue arrow ink (b well above r)."""
    s = c[2] - c[0]
    return min(1.0, max(0.0, (s + 5) / 30))


def mirror_arrow(img: Image.Image, box: Box) -> None:
    x0, y0, x1, y1 = box
    src = img.crop(box)
    sp = src.load()
    w, h = src.size
    alpha = Image.new("L", (w, h))
    ap = alpha.load()
    for y in range(h):
        for x in range(w):
            ap[x, y] = round(255 * blueness(sp[x, y]))
    # Drop specks: keep only pixels inside the dilated strong core.
    core = alpha.point(lambda v: 255 if v > 200 else 0).filter(ImageFilter.MaxFilter(7))
    alpha = Image.composite(alpha, Image.new("L", (w, h)), core)
    ap = alpha.load()
    # 1) erase the old stroke plus its soft white glow (up to 5 px out), but
    #    never neighbouring gear teeth (neutral grey, not near-white).
    stroke = {(x0 + x, y0 + y) for y in range(h) for x in range(w) if ap[x, y] > 10}
    px = img.load()

    def is_scenery(p: tuple[int, int]) -> bool:
        r, g, b = px[p][:3]
        neutral = max(r, g, b) - min(r, g, b) < 18
        return neutral and (r + g + b) / 3 < 225

    near = dilate(stroke, 2)  # anti-aliased edge: always erase
    erase = {
        p
        for p in dilate(stroke, 5)
        if x0 <= p[0] < x1 and y0 <= p[1] < y1 and (p in near or not is_scenery(p))
    }
    inpaint(img, erase)
    # 2) paste the horizontally mirrored stroke with its own soft alpha.
    flipped = src.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    falpha = alpha.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    base = img.crop(box)
    img.paste(Image.composite(flipped, base, falpha), (x0, y0))


def remove_marks(
    img: Image.Image, box: Box, is_mark=is_blue_mark, grow: int = 2
) -> None:
    x0, y0, x1, y1 = box
    px = img.load()
    marks = set()
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b = px[x, y][:3]
            if is_mark(r, g, b):
                marks.add((x, y))
    inpaint(img, {p for p in dilate(marks, grow) if x0 <= p[0] < x1 and y0 <= p[1] < y1})


def apply(page_no: int, img: Image.Image) -> Image.Image:
    if page_no != 5:
        return img
    if img.size != PAGE_SIZE:
        raise ValueError(f"gear-spinner-01 fixes expect {PAGE_SIZE}, got {img.size}")
    for box in P5_ARROWS:
        mirror_arrow(img, box)
    remove_marks(img, P5_GEAR2_MARKS)
    for box, excess in P5_RED_MARKS:
        remove_marks(img, box, red_mark(excess), grow=3)
    return img
