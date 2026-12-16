"""Lesson-specific webtoon fixes for making/toy-motorcycle-01.

Loaded by edit_pages.py via `build-webtoon.sh webtoon-sources/toy-motorcycle-01.pdf
making/toy-motorcycle-01 --fixes scripts/webtoon/fixes/toy-motorcycle-01.py`.
Runs after the common watermark removal. Coordinates are for the source PDF
rendered at 72 dpi (2688x1512 px).

Page 5, top-left speech bubble: the original line said to switch on, let the
wheel spin up, then put the motorcycle down. The lesson teaches the opposite
order (floor, teacher check, switch on, hands off) and never holding it while
it is on, so the bubble text is cleared and re-lettered with the lesson's
order. The drawing (the maker holding the motorcycle) is kept; it now reads as
the maker explaining while holding it (owner decision 2026-12-16).
"""
from __future__ import annotations

from PIL import Image, ImageDraw, ImageFont

PAGE_SIZE = (2688, 1512)

FONT_PATH = "/System/Library/Fonts/AppleSDGothicNeo.ttc"
FONT_INDEX = 6  # Bold
SUPERSAMPLE = 4
INK = (0, 0, 0)

BUBBLE_PAPER = (253, 253, 253)  # the bubble interior
BUBBLE_CLEAR = (180, 155, 563, 297)  # old ink (x 188-555, y 163-289) plus a margin
TEXT_CENTER_X = 372  # centre of the old ink box
LINE_CENTERS_Y = (179, 225, 271)  # centres of the three old lines (163-195, 209-241, 255-288)
LINE_INK_HEIGHT = 33  # ink height of a full Hangul line in the original
LINES = ("바닥에 먼저 놓고,", "선생님 확인 뒤 스위치 켜!", "그다음 손을 떼야 해!")
REF_TEXT = "바닥에"  # sets the scale so every line shares one glyph size


def text_mask(text: str, size: int) -> Image.Image:
    """Ink mask ('L') of text at size px, supersampled then reduced, with rows
    spanning the font's ascent..descent so lines share a baseline."""
    font = ImageFont.truetype(FONT_PATH, size * SUPERSAMPLE, index=FONT_INDEX)
    ascent, descent = font.getmetrics()
    x0, _, x1, _ = font.getbbox(text)
    m = Image.new("L", (x1 - x0, ascent + descent), 0)
    ImageDraw.Draw(m).text((-x0, 0), text, font=font, fill=255)
    return m.resize((max(1, m.width // SUPERSAMPLE), max(1, m.height // SUPERSAMPLE)), Image.LANCZOS)


def font_size_for(ink_height: int) -> int:
    """Largest font size whose reference glyphs are at most ink_height tall."""
    size = ink_height
    while size < ink_height * 2:
        bbox = text_mask(REF_TEXT, size + 1).getbbox()
        if bbox is None or bbox[3] - bbox[1] > ink_height:
            break
        size += 1
    return size


def reletter_bubble(img: Image.Image) -> None:
    ImageDraw.Draw(img).rectangle(BUBBLE_CLEAR, fill=BUBBLE_PAPER)
    size = font_size_for(LINE_INK_HEIGHT)
    ref = text_mask(REF_TEXT, size).getbbox()
    ref_mid = (ref[1] + ref[3]) / 2  # Hangul ink centre inside the ascent..descent box
    for text, cy in zip(LINES, LINE_CENTERS_Y):
        m = text_mask(text, size)
        x = round(TEXT_CENTER_X - m.width / 2)
        y = round(cy - ref_mid)
        img.paste(Image.new("RGB", m.size, INK), (x, y), m)


def apply(page_no: int, img: Image.Image) -> Image.Image:
    if img.size != PAGE_SIZE:
        raise SystemExit(f"toy-motorcycle-01 fixes expect {PAGE_SIZE}, got {img.size}")
    if page_no == 5:
        reletter_bubble(img)
    return img
