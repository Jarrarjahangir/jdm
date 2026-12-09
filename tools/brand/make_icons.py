#!/usr/bin/env python3
"""
Draws the JDM mark and writes every icon the project ships: the app's window and tray images, the
Windows .ico and the browser-extension icons. Run from the repository root:

    python3 tools/brand/make_icons.py

The mark: a white "J" whose hook cups a progress bar, on a teal tile. Saffron is the one colour in the
product that means "happening now", so the bar is the only saffron thing on the icon.
Needs Pillow.
"""
import math, os, sys
from PIL import Image, ImageDraw

TEAL = (10, 124, 118)
TEAL_DARK = (7, 94, 90)
SAFFRON = (242, 167, 27)
WHITE = (255, 255, 255)
SS = 4  # supersampling factor

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def mark(size, tile=True, fg=WHITE, bar=SAFFRON, bg=TEAL, track_alpha=70, small_bar_boost=True):
    """The mark at size x size, RGBA. tile=False draws only the glyph (for template/mono icons)."""
    n = size * SS
    u = n / 1024.0
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def R(x0, y0, x1, y1, r, fill):
        d.rounded_rectangle([x0 * u, y0 * u, x1 * u, y1 * u], radius=r * u, fill=fill)

    if tile:
        R(64, 64, 960, 960, 210, bg + (255,))

    # The J as a mask: stem with a serif bar on top, a half-ring hook, a rounded tail.
    sw = 128 if size >= 24 else 150          # stroke width
    cx, cy, r = 512, 535, 140                # hook centre and radius
    top = 190
    stem_x = cx + r
    tail_x = cx - r
    tail_top = 455
    m = Image.new("L", (n, n), 0)
    md = ImageDraw.Draw(m)
    # hook: bottom half of an annulus
    o, i = r + sw / 2, r - sw / 2
    md.pieslice([(cx - o) * u, (cy - o) * u, (cx + o) * u, (cy + o) * u], 0, 180, fill=255)
    md.pieslice([(cx - i) * u, (cy - i) * u, (cx + i) * u, (cy + i) * u], 0, 180, fill=0)
    # stem and serif bar
    md.rectangle([(stem_x - sw / 2) * u, top * u, (stem_x + sw / 2) * u, cy * u], fill=255)
    md.rectangle([(stem_x - sw / 2 - 112) * u, top * u, (stem_x + sw / 2) * u, (top + 84) * u], fill=255)
    # tail with a round end
    md.rectangle([(tail_x - sw / 2) * u, (tail_top + sw / 2) * u, (tail_x + sw / 2) * u, cy * u], fill=255)
    md.ellipse([(tail_x - sw / 2) * u, tail_top * u, (tail_x + sw / 2) * u, (tail_top + sw) * u], fill=255)
    img.paste(Image.new("RGBA", (n, n), fg + (255,)), (0, 0), m)

    # progress bar under the hook: a saffron fill on a pale track
    by0, by1 = (775, 835) if size >= 32 or not small_bar_boost else (765, 845)
    bx0, bx1 = 300, 724
    R(bx0, by0, bx1, by1, (by1 - by0) / 2, fg + (track_alpha,))
    R(bx0, by0, bx0 + (bx1 - bx0) * 0.62, by1, (by1 - by0) / 2, bar + (255,))

    return img.resize((size, size), Image.LANCZOS)


def glyph_template(size):
    """Black glyph on transparent, for the macOS menu bar (a template image: the OS tints it)."""
    return mark(size, tile=False, fg=(0, 0, 0), bar=(0, 0, 0), track_alpha=90)


def save(img, rel):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, optimize=True)
    print("wrote", rel)


def main():
    for s in (16, 24, 32, 48, 64, 128, 256, 512):
        save(mark(s), f"xdm-app/src/main/resources/images/jdm-logo-{s}.png")
    for s in (32, 44, 64, 88):
        save(glyph_template(s), f"xdm-app/src/main/resources/images/jdm-tray-mac-{s}.png")

    # Windows .ico
    sizes = [16, 24, 32, 48, 64, 128, 256]
    big = mark(256)
    ico_path = os.path.join(ROOT, "packaging/icons/jdm.ico")
    big.save(ico_path, format="ICO", sizes=[(s, s) for s in sizes])
    print("wrote packaging/icons/jdm.ico")

    # Linux hicolor icon + flatpak
    save(mark(512), "packaging/icons/jdm-512.png")
    save(mark(1024), "packaging/icons/jdm-1024.png")

    # Browser extensions: colour, and a grey "idle" one
    for ext in ("chrome-extension", "firefox-extension"):
        for s in (16, 48, 128):
            save(mark(s), f"browser-extension/{ext}/icon{s}.png")
            m = mark(s, bg=(120, 134, 132), bar=(230, 236, 235), fg=(255, 255, 255))
            save(m, f"browser-extension/{ext}/icon{s}-mono.png")

    # SVG source of truth, for docs and the README
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="256" height="256">
  <rect x="64" y="64" width="896" height="896" rx="210" fill="#0A7C76"/>
  <path fill="#fff" d="M588 190H716V535A204 204 0 0 1 308 535V455A64 64 0 0 1 436 455V535A76 76 0 0 0 588 535V274H476Z"/>
  <rect x="300" y="775" width="424" height="60" rx="30" fill="#fff" fill-opacity=".27"/>
  <rect x="300" y="775" width="263" height="60" rx="30" fill="#F2A71B"/>
</svg>
'''
    os.makedirs(os.path.join(ROOT, "tools/brand"), exist_ok=True)
    open(os.path.join(ROOT, "tools/brand/jdm-logo.svg"), "w").write(svg)
    print("wrote tools/brand/jdm-logo.svg")


if __name__ == "__main__":
    main()
