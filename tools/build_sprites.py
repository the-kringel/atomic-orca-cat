#!/usr/bin/env python3
"""Cut 2x2 Nano Banana chibi Atomic Neon Cat crew sheets into crisp 128x128 RGBA WebP sprites.

Authoring-time tool only (requires Pillow + numpy; zero runtime dependencies).
Outputs:
  assets/sprites/<id>.webp   128x128 transparent RGBA WebP sprites
  lib/sprites-data.mjs       ESM module exporting SPRITE_URIS (data:image/webp;base64,...)
  docs/crew-preview.png      Split dark/light contact sheet for visual verification
"""

from __future__ import annotations

import base64
import json
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art"
OUT_SPRITES = ROOT / "assets" / "sprites"
OUT_DATA = ROOT / "lib" / "sprites-data.mjs"
OUT_PREVIEW = ROOT / "docs" / "crew-preview.png"

SIZE = 128
FOOT_Y = 120
MARGIN = 8

# id -> (sheet_number, quadrant: 0=TL, 1=TR, 2=BL, 3=BR)
LAYOUT: Dict[str, Tuple[int, int]] = {
    "orca": (1, 0),
    "racer": (1, 1),
    "spark": (1, 2),
    "chef": (1, 3),
    "engineer": (2, 0),
    "detective": (2, 1),
    "astronaut": (2, 2),
    "painter": (2, 3),
    "pirate": (3, 0),
    "orca_happy": (3, 1),
    "orca_alert": (3, 2),
    "orca_sleep": (3, 3),
}


def _grow(mask: np.ndarray, seed: np.ndarray) -> np.ndarray:
    cur = seed & mask
    while True:
        nxt = cur.copy()
        nxt[1:] |= cur[:-1]
        nxt[:-1] |= cur[1:]
        nxt[:, 1:] |= cur[:, :-1]
        nxt[:, :-1] |= cur[:, 1:]
        nxt &= mask
        if (nxt == cur).all():
            return cur
        cur = nxt


def _components(mask: np.ndarray) -> List[np.ndarray]:
    h, w = mask.shape
    seen = np.zeros_like(mask)
    out = []
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys, xs):
        if seen[y0, x0]:
            continue
        stack = [(y0, x0)]
        seen[y0, x0] = True
        pts = []
        while stack:
            y, x = stack.pop()
            pts.append((y, x))
            for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True
                    stack.append((yy, xx))
        out.append(np.array(pts))
    return out


def _erode(mask: np.ndarray, n: int) -> np.ndarray:
    m = mask.copy()
    for _ in range(n):
        e = m.copy()
        e[1:] &= m[:-1]
        e[:-1] &= m[1:]
        e[:, 1:] &= m[:, :-1]
        e[:, :-1] &= m[:, 1:]
        m = e
    return m


def cut_quadrant(arr: np.ndarray, quad: int) -> Image.Image:
    h, w = arr.shape[:2]
    qy, qx = divmod(quad, 2)
    sub = arr[qy * h // 2 : (qy + 1) * h // 2, qx * w // 2 : (qx + 1) * w // 2]
    f = sub.astype(np.int16)
    mx, mn = f.max(-1), f.min(-1)
    whiteish = (mn > 210) & (mx - mn < 34)
    border = np.zeros_like(whiteish)
    border[0, :] = border[-1, :] = border[:, 0] = border[:, -1] = True
    bg = _grow(whiteish, border)
    # Remove large enclosed white gaps (under arms/tail), keep small white details (orca patches/eyes/toque).
    for comp in _components(whiteish & ~bg):
        if len(comp) > 1200:
            bg[comp[:, 0], comp[:, 1]] = True
    fg = ~bg
    comps = _components(_erode(fg, 1))
    if comps:
        big = max(len(c) for c in comps)
        keep = np.zeros_like(fg)
        for c in comps:
            if len(c) > big * 0.015:
                keep[c[:, 0], c[:, 1]] = True
        fg = fg & _grow(fg, keep)
    fg = _erode(fg, 1)
    ys, xs = np.nonzero(fg)
    if len(ys) == 0:
        return Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    y0, y1, x0, x1 = int(ys.min()), int(ys.max()) + 1, int(xs.min()), int(xs.max()) + 1
    crop = sub[y0:y1, x0:x1]
    alpha = (fg[y0:y1, x0:x1] * 255).astype(np.uint8)
    rgba = Image.fromarray(np.dstack([crop, alpha]), "RGBA")

    max_w = SIZE - 2 * MARGIN
    max_h = FOOT_Y - MARGIN
    scale = min(max_w / rgba.width, max_h / rgba.height)
    nw = max(1, round(rgba.width * scale))
    nh = max(1, round(rgba.height * scale))
    resized = rgba.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    dx = (SIZE - nw) // 2
    dy = FOOT_Y - nh
    canvas.paste(resized, (dx, dy), resized)
    return canvas


def main() -> None:
    OUT_SPRITES.mkdir(parents=True, exist_ok=True)
    sheets = {
        n: np.asarray(Image.open(ART / f"crew_sheet_{n}.jpg").convert("RGB"))
        for n in (1, 2, 3)
    }

    uris: Dict[str, str] = {}
    sprites: List[Tuple[str, Image.Image]] = []
    for name, (sheet_n, quad) in LAYOUT.items():
        img = cut_quadrant(sheets[sheet_n], quad)
        webp_path = OUT_SPRITES / f"{name}.webp"
        img.save(webp_path, format="WEBP", quality=88, method=6)
        raw = webp_path.read_bytes()
        uris[name] = "data:image/webp;base64," + base64.b64encode(raw).decode("ascii")
        sprites.append((name, img))
        print(f"  {name:12s} -> {len(raw):6d} bytes")

    js = (
        "// Auto-generated by tools/build_sprites.py — do not edit by hand.\n"
        f"export const SPRITE_URIS = {json.dumps(uris, indent=2)};\n"
    )
    OUT_DATA.write_text(js, encoding="utf-8")
    print(f"Wrote {OUT_DATA} ({OUT_DATA.stat().st_size} bytes)")

    # Build split dark/light preview contact sheet
    cols, rows = 4, 3
    cell = 156
    sheet_img = Image.new("RGB", (cols * cell, rows * cell), (11, 15, 25))
    draw = ImageDraw.Draw(sheet_img)
    for idx, (name, sp) in enumerate(sprites):
        r, c = divmod(idx, cols)
        x0, y0 = c * cell, r * cell
        # Left half dark, right half light to inspect alpha halo on both themes
        draw.rectangle([x0, y0, x0 + cell // 2, y0 + cell], fill=(11, 15, 25))
        draw.rectangle([x0 + cell // 2, y0, x0 + cell, y0 + cell], fill=(241, 245, 249))
        sheet_img.paste(sp, (x0 + (cell - SIZE) // 2, y0 + 8), sp)
        draw.rectangle([x0, y0 + cell - 20, x0 + cell, y0 + cell], fill=(15, 23, 42))
        draw.text((x0 + 8, y0 + cell - 16), name, fill=(226, 232, 240))
    OUT_PREVIEW.parent.mkdir(parents=True, exist_ok=True)
    sheet_img.save(OUT_PREVIEW, format="PNG")
    print(f"Wrote {OUT_PREVIEW}")


if __name__ == "__main__":
    main()
