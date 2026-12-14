"""Lesson-specific webtoon fixes for making/lever-lift-01.

Loaded by edit_pages.py via `build-webtoon.sh webtoon-sources/lever-lift-01.pdf
making/lever-lift-01 --fixes scripts/webtoon/fixes/lever-lift-01.py`. Runs
after the common watermark removal. Coordinates are for the source PDF
rendered at 72 dpi (2688x1512 px). The source PDF is the original pages 1-3
followed by the regenerated pages 4 and 5 (see webtoon-sources/README.md).

Page 4, top-left panel: the boy's name tag reads "하준"; he is 민준 on every
other page. Clear the two name glyphs and re-letter them, scaled to the
original ink height so the rest of the tag (": 호기심 많은 4학년") is untouched.

Page 5, left (yard) panel: the plank still rests on the ground under the
stone while the children say it was lifted, and the support sits nearer the
pushing end than the stone. It would teach a wrong lever, so the whole panel
interior is covered with paper and a framed caption that states the rule.
The panel's own border (left, top, bottom and the slanted right edge) stays.
"""
from __future__ import annotations

from PIL import Image, ImageDraw, ImageFont

PAGE_SIZE = (2688, 1512)

FONT_PATH = "/System/Library/Fonts/AppleSDGothicNeo.ttc"
FONT_INDEX = 6  # Bold
SUPERSAMPLE = 4
INK = (0, 0, 0)

# --- page 4: name tag -------------------------------------------------------
TAG_PAPER = (252, 252, 252)  # the tag box interior
TAG_CLEAR = (129, 795, 192, 836)  # "하준" ink (x 132-189, y 799-831) plus a margin
TAG_INK_BOX = (132, 799, 189, 831)  # where the new name's ink goes
TAG_TEXT = "민준"

# --- page 5: yard panel -----------------------------------------------------
PANEL_LEFT = 77  # first interior column (border x 71-76)
PANEL_TOP = 76  # first interior row (border y 70-75)
PANEL_BOTTOM = 1436  # last interior row (border y 1437-1442)


def panel_right(y: float) -> float:
    """Last interior column of the slanted right border at row y (outer edge
    x ~ 1391 - 0.1095 (y - 80), about 6 px thick)."""
    return 1391 - 0.1095 * (y - 80) - 7


PANEL_PAPER = (250, 246, 234)  # the page's cream panel tone (오늘의 핵심 panel)
CAPTION_LINES = ["받침점을 돌 가까이 두고,", "먼 끝을 꾹 누르면", "무거운 돌도 번쩍!"]
CAPTION_FONT_SIZE = 64
CAPTION_LINE_GAP = 12
CAPTION_PAD = (64, 36)  # box padding (x, y)
CAPTION_BOX_FILL = (255, 255, 255)
CAPTION_BORDER = 5


def text_mask(text: str, size: int, tight: bool = True) -> Image.Image:
    """Ink mask ('L') of text at size px, supersampled then reduced. tight
    crops to the ink; otherwise rows span the font's ascent..descent so lines
    share a baseline."""
    font = ImageFont.truetype(FONT_PATH, size * SUPERSAMPLE, index=FONT_INDEX)
    ascent, descent = font.getmetrics()
    x0, _, x1, _ = font.getbbox(text)
    m = Image.new("L", (x1 - x0, ascent + descent), 0)
    ImageDraw.Draw(m).text((-x0, 0), text, font=font, fill=255)
    bx0, by0, bx1, by1 = m.getbbox()
    m = m.crop((bx0, by0, bx1, by1) if tight else (bx0, 0, bx1, m.height))
    return m.resize((max(1, m.width // SUPERSAMPLE), max(1, m.height // SUPERSAMPLE)), Image.LANCZOS)


def fix_name_tag(img: Image.Image) -> None:
    ImageDraw.Draw(img).rectangle(TAG_CLEAR, fill=TAG_PAPER)
    x0, y0, x1, y1 = TAG_INK_BOX
    h = y1 - y0 + 1
    m = text_mask(TAG_TEXT, 64)
    m = m.resize((max(1, round(m.width * h / m.height)), h), Image.LANCZOS)
    # Right-align on the old ink so the gap before the colon stays the same.
    img.paste(Image.new("RGB", m.size, INK), (x1 + 1 - m.width, y0), m)


def cover_yard_panel(img: Image.Image) -> None:
    d = ImageDraw.Draw(img)
    d.polygon(
        [
            (PANEL_LEFT, PANEL_TOP),
            (panel_right(PANEL_TOP), PANEL_TOP),
            (panel_right(PANEL_BOTTOM), PANEL_BOTTOM),
            (PANEL_LEFT, PANEL_BOTTOM),
        ],
        fill=PANEL_PAPER,
    )
    masks = [text_mask(t, CAPTION_FONT_SIZE, tight=False) for t in CAPTION_LINES]
    line_h = max(m.height for m in masks)
    text_w = max(m.width for m in masks)
    text_h = line_h * len(masks) + CAPTION_LINE_GAP * (len(masks) - 1)
    bw, bh = text_w + 2 * CAPTION_PAD[0], text_h + 2 * CAPTION_PAD[1]
    cx = (PANEL_LEFT + panel_right((PANEL_TOP + PANEL_BOTTOM) / 2)) / 2
    cy = (PANEL_TOP + PANEL_BOTTOM) / 2
    bx, by = round(cx - bw / 2), round(cy - bh / 2)
    d.rectangle((bx, by, bx + bw, by + bh), fill=CAPTION_BOX_FILL, outline=INK, width=CAPTION_BORDER)
    y = by + CAPTION_PAD[1]
    for m in masks:
        x = round(cx - m.width / 2)
        img.paste(Image.new("RGB", m.size, INK), (x, y + line_h - m.height), m)
        y += line_h + CAPTION_LINE_GAP


def apply(page_no: int, img: Image.Image) -> Image.Image:
    if img.size != PAGE_SIZE:
        raise SystemExit(f"lever-lift-01 fixes expect {PAGE_SIZE}, got {img.size}")
    if page_no == 4:
        fix_name_tag(img)
    elif page_no == 5:
        cover_yard_panel(img)
    return img
