#!/usr/bin/env python3
"""
Crop a TeacherWorld Cooking Lab recipe infographic PNG (lesson-sources/food/*.png)
into WebP assets under public/assets/content/cooking/<slug>/:
  - hero.webp         (top-right finished dish photo)
  - ingredients.webp  (ingredients + seasoning strip)
  - step-01..NN.webp  (individual numbered recipe step cards, 2x3 or 2x4 grid)

Usage:
  /usr/local/bin/python3.13 .agents/skills/cooking-lesson-factory/scripts/crop-recipe-source.py \
    "<source.png>" <slug> [--cols 3|4] [--out-root public/assets/content/cooking] [--verify /tmp/verify.png]
"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def save_webp(im: Image.Image, out_path: Path, max_w: int, quality: int = 84) -> int:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.Resampling.LANCZOS)
    im.save(out_path, format="WEBP", quality=quality, method=6)
    return out_path.stat().st_size


def crop_recipe(src: Path, slug: str, cols: int, out_root: Path, verify_path: Path | None) -> None:
    im = Image.open(src).convert("RGB")
    w, h = im.size
    arr = np.array(im)

    # Detect outer white panel horizontal bounds from the lower "만드는 법" panel
    white = (arr[:, :, 0] > 250) & (arr[:, :, 1] > 250) & (arr[:, :, 2] > 248)
    lower_white = white[int(h * 0.55) : int(h * 0.85)]
    xs = np.where(lower_white.mean(axis=0) > 0.25)[0]
    if len(xs) == 0:
        raise RuntimeError(f"Could not detect white card boundaries in {src}")
    card_x0, card_x1 = int(xs[0]), int(xs[-1])

    # Detect "재료" dark-green badge top
    left_zone = arr[420:660, card_x0 : card_x0 + 260]
    g_mask = (left_zone[:, :, 1].astype(int) > left_zone[:, :, 0].astype(int) + 15) & (left_zone[:, :, 0] < 95)
    g_ys = np.where(g_mask.sum(axis=1) > 40)[0]
    if len(g_ys) == 0:
        raise RuntimeError(f"Could not detect ingredients badge in {src}")
    ing_y0 = int(g_ys[0]) + 420

    # Detect "만드는 법" dark-green badge top (fixed ~73px badge height; avoids matching green food below)
    make_zone = arr[880:1060, card_x0 : card_x0 + 260]
    m_mask = (make_zone[:, :, 1].astype(int) > make_zone[:, :, 0].astype(int) + 15) & (make_zone[:, :, 0] < 95)
    m_ys = np.where(m_mask.sum(axis=1) > 40)[0]
    if len(m_ys) == 0:
        raise RuntimeError(f"Could not detect steps badge in {src}")
    make_y0 = int(m_ys[0]) + 880

    # Detect bottom of steps white card
    step_rows = np.where(white[make_y0 + 80 : int(h * 0.90), card_x0 + 30 : card_x1 - 30].mean(axis=1) > 0.4)[0]
    if len(step_rows) == 0:
        raise RuntimeError(f"Could not detect steps panel bottom in {src}")
    steps_y1 = int(step_rows[-1]) + make_y0 + 80

    # 1) Top-right hero photo (starts cleanly right of title calligraphy; trims dark screenshot border)
    hero_x0 = card_x0 + 718
    hero_x1 = w - 6
    while hero_x1 > w - 30 and arr[80:200, hero_x1].mean() < 60:
        hero_x1 -= 1
    bg = arr[15, 15].astype(int)
    hero_y1 = ing_y0 - 14
    for y in range(ing_y0 - 6, int(ing_y0 * 0.65), -1):
        strip_diff = np.abs(arr[y, hero_x0 + 40 : hero_x1 - 40].astype(int) - bg).max(axis=1)
        if (strip_diff > 20).mean() > 0.35:
            hero_y1 = y
            break
    hero_crop = im.crop((hero_x0, 2, hero_x1, hero_y1))

    # 2) Ingredients + seasoning card strip
    ing_crop = im.crop((max(0, card_x0 - 12), max(0, ing_y0 - 14), min(hero_x1, card_x1 + 12), make_y0 - 12))

    # 3) Step grid (2 rows x cols)
    grid_x0 = card_x0 + 14
    grid_x1 = card_x1 - 14
    grid_y0 = make_y0 + 78
    grid_y1 = steps_y1 - 8

    mid_lo = grid_y0 + int((grid_y1 - grid_y0) * 0.45)
    mid_hi = grid_y0 + int((grid_y1 - grid_y0) * 0.56)
    sep_scores = white[mid_lo:mid_hi, grid_x0 + 20 : grid_x1 - 20].mean(axis=1)
    row_split = mid_lo + int(np.argmax(sep_scores))

    out_dir = out_root / slug
    written: list[tuple[str, int]] = []
    written.append(("hero.webp", save_webp(hero_crop, out_dir / "hero.webp", 960)))
    written.append(("ingredients.webp", save_webp(ing_crop, out_dir / "ingredients.webp", 1200)))

    cell_w = (grid_x1 - grid_x0) / cols
    step_num = 1
    for ry0, ry1 in ((grid_y0, row_split), (row_split, grid_y1)):
        for c in range(cols):
            cx0 = max(card_x0, int(round(grid_x0 + c * cell_w)) - 4)
            cx1 = min(card_x1, int(round(grid_x0 + (c + 1) * cell_w)) + 4)
            cell = im.crop((cx0, ry0, cx1, ry1))
            fname = f"step-{step_num:02d}.webp"
            written.append((fname, save_webp(cell, out_dir / fname, 640)))
            step_num += 1

    total_kb = sum(b for _, b in written) / 1024
    print(f"{slug}: wrote {len(written)} WebP files ({total_kb:.1f} KB) to {out_dir}")
    for name, b in written:
        print(f"  {name:18s} {b / 1024:6.1f} KB")

    if verify_path is not None:
        sheet = Image.new("RGB", (1400, 720), (235, 235, 235))
        h_im = Image.open(out_dir / "hero.webp")
        i_im = Image.open(out_dir / "ingredients.webp")
        h_im.thumbnail((360, 240))
        i_im.thumbnail((980, 240))
        sheet.paste(h_im, (10, 10))
        sheet.paste(i_im, (390, 10))
        for k in range(1, cols * 2 + 1):
            s_im = Image.open(out_dir / f"step-{k:02d}.webp")
            r = (k - 1) // cols
            c = (k - 1) % cols
            s_im.thumbnail((1340 // cols - 10, 210))
            sheet.paste(s_im, (10 + c * (1360 // cols), 270 + r * 220))
        verify_path.parent.mkdir(parents=True, exist_ok=True)
        sheet.save(verify_path)
        print(f"Verification contact sheet saved: {verify_path}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Crop recipe infographic PNG into Cooking Lab WebP assets.")
    parser.add_argument("source", type=Path, help="Path to source PNG image")
    parser.add_argument("slug", help="Lesson slug (e.g. carrot-egg-01)")
    parser.add_argument("--cols", type=int, choices=(3, 4), default=3, help="Step columns per row (3 for 6-step, 4 for 8-step)")
    parser.add_argument("--out-root", type=Path, default=Path("public/assets/content/cooking"), help="Output root directory")
    parser.add_argument("--verify", type=Path, default=None, help="Optional path to save a visual verification contact sheet PNG")
    args = parser.parse_args()

    if not args.source.exists():
        print(f"Error: source not found: {args.source}", file=sys.stderr)
        return 1
    crop_recipe(args.source, args.slug, args.cols, args.out_root, args.verify)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
