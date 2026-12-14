"""Pixel helpers shared by the webtoon build and per-lesson fix modules.

Pillow only (no numpy); pure-Python loops, meant for small regions.
"""
from __future__ import annotations

from PIL import Image

Point = tuple[int, int]
Box = tuple[int, int, int, int]


def inpaint(img: Image.Image, mask: set[Point]) -> None:
    """Onion-peel fill: each masked pixel becomes the mean of its known
    8-neighbours, working inwards from the mask border."""
    px = img.load()
    w, h = img.size
    todo = set(mask)
    while todo:
        layer = {}
        for x, y in todo:
            acc = [0, 0, 0]
            n = 0
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    q = (x + dx, y + dy)
                    if q == (x, y) or q in todo:
                        continue
                    if 0 <= q[0] < w and 0 <= q[1] < h:
                        r, g, b = px[q][:3]
                        acc[0] += r
                        acc[1] += g
                        acc[2] += b
                        n += 1
            if n >= 2 or (n == 1 and len(todo) < 4):
                layer[(x, y)] = tuple(round(c / n) for c in acc)
        if not layer:  # isolated leftovers: accept single-neighbour fills
            for x, y in todo:
                for dx, dy in ((-1, 0), (0, -1), (1, 0), (0, 1)):
                    q = (x + dx, y + dy)
                    if q not in todo and 0 <= q[0] < w and 0 <= q[1] < h:
                        layer[(x, y)] = px[q][:3]
                        break
        for p, c in layer.items():
            px[p] = c
        todo -= layer.keys()


def dilate(mask: set[Point], r: int) -> set[Point]:
    out = set()
    for x, y in mask:
        for dx in range(-r, r + 1):
            for dy in range(-r, r + 1):
                if dx * dx + dy * dy <= r * r + 1:
                    out.add((x + dx, y + dy))
    return out
