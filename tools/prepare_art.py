#!/usr/bin/env python3
"""Prepare ChatGPT-made character/art images for the game.

Usage:
  python3 tools/prepare_art.py INPUT_DIR [--out src/art/characters] [--size 512] [--keyout]

* Resizes to SIZE x SIZE (keeps aspect, centred on a transparent square) and saves as WebP (small, supports transparency).
* --keyout removes a flat background (white / magenta / any solid colour) by flood-filling from the four corners.
  Do this only if ChatGPT could not give you a real transparent PNG.
Logo example: python3 tools/prepare_art.py ~/Downloads/logo --out src/art --size 1200 --keyout --keep-aspect
File names are kept: barry.png -> barry.webp, barry_sad.png -> barry_sad.webp.
"""
import argparse, os
from collections import deque
from PIL import Image

def key_out(im, tol=38):
    im = im.convert("RGBA"); w, h = im.size; px = im.load()
    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    bg = tuple(sum(c[i] for c in corners) // 4 for i in range(3))
    close = lambda p: all(abs(p[i] - bg[i]) <= tol for i in range(3))
    seen = bytearray(w * h); q = deque([(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)])
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or seen[y * w + x]: continue
        seen[y * w + x] = 1
        if not close(px[x, y]): continue
        px[x, y] = (0, 0, 0, 0)
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return im

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("input"); ap.add_argument("--out", default="src/art/characters"); ap.add_argument("--size", type=int, default=512); ap.add_argument("--keyout", action="store_true"); ap.add_argument("--keep-aspect", action="store_true", help="for logos/backgrounds: do not pad to a square, just limit the longest side to --size")
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); total = 0
    for name in sorted(os.listdir(a.input)):
        if not name.lower().endswith((".png", ".jpg", ".jpeg", ".webp")): continue
        im = Image.open(os.path.join(a.input, name)).convert("RGBA")
        if a.keyout: im = key_out(im)
        bbox = im.getbbox()
        if bbox: im = im.crop(bbox)
        if a.keep_aspect:
            sq = im.copy(); sq.thumbnail((a.size, a.size), Image.LANCZOS)
        else:
            s = max(im.size); sq = Image.new("RGBA", (s, s), (0, 0, 0, 0)); sq.paste(im, ((s - im.width) // 2, (s - im.height) // 2), im)
            sq = sq.resize((a.size, a.size), Image.LANCZOS)
        dst = os.path.join(a.out, os.path.splitext(name)[0].lower().replace(" ", "_") + ".webp"); sq.save(dst, "WEBP", quality=88, method=6)
        kb = os.path.getsize(dst) / 1024; total += kb; print(f"{name:32s} -> {dst}  {kb:5.0f} KB")
    print(f"total {total:.0f} KB")
main()
