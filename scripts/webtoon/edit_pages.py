#!/usr/bin/env python3
"""Clean up webtoon pages rendered from a NotebookLM PDF.

Usage: edit_pages.py <inDir> <outDir> [--fixes <file.py>] [--review <dir>]
  <inDir> holds pdftoppm output p-1.png .. p-N.png (or zero-padded p-01.png).
  Writes p1.png .. pN.png to <outDir>.

Every page: remove the bottom-right watermark (logo + "... Notebook" text, and
the flat light pill some pages put behind it). Boxes are fractions of the page
size, tuned on a 2688x1512 reference page.

--fixes: a Python file defining `apply(page_no: int, img) -> img`, run after
the common step for lesson-specific edits (see fixes/). It can import the
helpers in imaging.py.

--review: write <dir>/pN-corner.png per page: the bottom-right corner at 2x,
before (top) and after (bottom).

Needs Pillow only (no numpy).
"""
from __future__ import annotations

import argparse
import importlib.util
import re
import statistics
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from imaging import Box, Point, dilate, inpaint  # noqa: E402

REF_W, REF_H = 2688, 1512

# Watermark text + logo search box, as fractions of the page.
WM_TEXT_BOX = (2478 / REF_W, 1478 / REF_H, 1.0, 1508 / REF_H)
GLYPH_MAX_LUMA = 150  # the mark is near-black
PILL_MIN_STEP = 6  # luma step at the pill's left edge, to count as a pill
REVIEW_BOX = (0.85, 0.93, 1.0, 1.0)


def luma(px, p: Point) -> float:
    r, g, b = px[p][:3]
    return (r + g + b) / 3


def find_glyphs(img: Image.Image, box: Box) -> set[Point]:
    px = img.load()
    x0, y0, x1, y1 = box
    return {
        (x, y)
        for y in range(y0, y1)
        for x in range(x0, x1)
        if luma(px, (x, y)) < GLYPH_MAX_LUMA
    }


def find_pill(img: Image.Image, glyphs: set[Point], s: float) -> tuple[int, int] | None:
    """Return (left, top) of the flat light pill behind the mark, or None.

    The pill shows as a straight vertical luma step a few px left of the logo
    over the whole text height, and a horizontal step just above the text."""
    px = img.load()
    xt = min(x for x, _ in glyphs)
    yt = min(y for _, y in glyphs)
    yb = max(y for _, y in glyphs)
    best = None
    for x in range(xt - round(14 * s), xt - 1):
        d = [luma(px, (x + 1, y)) - luma(px, (x - 1, y)) for y in range(yt, yb + 1)]
        m = statistics.median(d)
        same = sum(1 for v in d if abs(v) >= 3 and (v > 0) == (m > 0)) / len(d)
        if abs(m) >= PILL_MIN_STEP and same >= 0.8 and (best is None or abs(m) > best[1]):
            best = (x + 1, abs(m))
    if best is None:
        return None
    left = best[0]
    # Top: in each column just right of the edge, the lowest strong step
    # above the text (scene lines higher up are ignored).
    tops = []
    for x in range(left + round(8 * s), left + round(60 * s)):
        steps = [
            y
            for y in range(yt - round(20 * s), yt)
            if abs(luma(px, (x, y)) - luma(px, (x, y - 1))) >= PILL_MIN_STEP
        ]
        if steps:
            tops.append(max(steps))
    top = round(statistics.median(tops)) if tops else yt - round(8 * s)
    return left, top


def fill_pill(img: Image.Image, left: int, top: int, s: float) -> None:
    """The pill flattens what is under it: rebuild each column from the
    median of a clean band just above it, then feather the left seam."""
    px = img.load()
    w, h = img.size
    x0, y0 = left - max(1, round(s)), top
    s0 = top - round(4 * s)
    for x in range(x0, w):
        band = sorted((px[x, y][:3] for y in range(s0, y0)), key=sum)
        c = band[len(band) // 2]
        for y in range(y0, h):
            px[x, y] = c
    for y in range(y0 - 1, h):
        for k, a in enumerate((0.75, 0.5, 0.25)):
            x = x0 + k
            inner, outer = px[x, y][:3], px[x0 - 1, y][:3]
            px[x, y] = tuple(round(a * o + (1 - a) * i) for i, o in zip(inner, outer))


def remove_watermark(img: Image.Image) -> str:
    w, h = img.size
    s = w / REF_W
    fx0, fy0, fx1, fy1 = WM_TEXT_BOX
    box = (int(fx0 * w), int(fy0 * h), int(fx1 * w), int(fy1 * h))
    glyphs = find_glyphs(img, box)
    if not glyphs:
        return "no watermark found"
    pill = find_pill(img, glyphs, s)
    if pill:
        fill_pill(img, *pill, s)
        glyphs = find_glyphs(img, box)
    pad = round(4 * s)
    inpaint(img, {p for p in dilate(glyphs, round(3 * s)) if box[0] - pad <= p[0] < w and p[1] < h})
    return "watermark removed" + (" (with pill)" if pill else "")


def review_crop(before: Image.Image, after: Image.Image) -> Image.Image:
    w, h = before.size
    fx0, fy0, fx1, fy1 = REVIEW_BOX
    box = (int(fx0 * w), int(fy0 * h), int(fx1 * w), int(fy1 * h))
    cw, ch = (box[2] - box[0]) * 2, (box[3] - box[1]) * 2
    out = Image.new("RGB", (cw, ch * 2 + 6), (255, 0, 255))
    out.paste(before.crop(box).resize((cw, ch)), (0, 0))
    out.paste(after.crop(box).resize((cw, ch)), (0, ch + 6))
    return out


def load_fixes(path: Path):
    spec = importlib.util.spec_from_file_location("webtoon_fixes", path)
    if spec is None or spec.loader is None:
        sys.exit(f"cannot load fixes: {path}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if not callable(getattr(mod, "apply", None)):
        sys.exit(f"{path} must define apply(page_no, img) -> img")
    return mod


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("in_dir", type=Path)
    ap.add_argument("out_dir", type=Path)
    ap.add_argument("--fixes", type=Path)
    ap.add_argument("--review", type=Path)
    args = ap.parse_args()

    pages = sorted(
        (int(m.group(1)), p)
        for p in args.in_dir.glob("p-*.png")
        if (m := re.fullmatch(r"p-(\d+)\.png", p.name))
    )
    if not pages:
        sys.exit(f"no p-N.png pages in {args.in_dir}")
    fixes = load_fixes(args.fixes) if args.fixes else None
    args.out_dir.mkdir(parents=True, exist_ok=True)
    if args.review:
        args.review.mkdir(parents=True, exist_ok=True)
    for n, path in pages:
        before = Image.open(path).convert("RGB")
        img = before.copy()
        note = remove_watermark(img)
        if fixes:
            img = fixes.apply(n, img)
        img.save(args.out_dir / f"p{n}.png")
        if args.review:
            review_crop(before, img).save(args.review / f"p{n}-corner.png")
        print(f"p{n}: {img.size[0]}x{img.size[1]}, {note}")


if __name__ == "__main__":
    main()
