"""Draws the iPhone launch images for the installed app (public/splash) from the die in the launch intro.

Run from the repo root:  python3 scripts/generate-splash-images.py   (needs Pillow)

Each image shows the die alone, at the same size and spot as the first frame of the animated intro
(src/components/splash/SplashScreen.tsx), so the hand-off from iOS to the site is seamless.
Keep SPLASH_DEVICES in sync with src/lib/splashDevices.ts.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "splash"

PAGE = (6, 16, 28)  # #06101c, --color-page
FACE = (34, 211, 238)  # #22d3ee, --color-accent
LIP = (6, 182, 212)  # #06b6d4, --color-accent-strong
PIP = (3, 32, 41)  # #032029, --color-on-accent
SS = 4  # supersampling for smooth edges

# (CSS width, CSS height, pixel ratio, status bar height) for every iPhone shape since the SE.
# The app uses the "black" status bar, so the page (and the intro's centre) starts below it: the die is
# drawn half a status bar lower than the screen's centre to land where the intro draws it.
SPLASH_DEVICES = [
    (440, 956, 3, 62),  # 16 Pro Max, 17 Pro Max
    (420, 912, 3, 68),  # Air
    (402, 874, 3, 62),  # 16 Pro, 17, 17 Pro
    (430, 932, 3, 59),  # 14 Pro Max, 15 Plus / Pro Max, 16 Plus
    (393, 852, 3, 59),  # 14 Pro, 15, 15 Pro, 16
    (428, 926, 3, 47),  # 12 / 13 Pro Max, 14 Plus
    (390, 844, 3, 47),  # 12, 13, 14, 16e
    (375, 812, 3, 44),  # X, XS, 11 Pro, 12 / 13 mini
    (414, 896, 3, 44),  # XS Max, 11 Pro Max
    (414, 896, 2, 48),  # XR, 11
    (414, 736, 3, 20),  # 6 / 7 / 8 Plus
    (375, 667, 2, 20),  # 6 / 7 / 8, SE 2nd and 3rd gen
    (320, 568, 2, 20),  # SE 1st gen
]

# The die in the intro's 112 x 112 box (same numbers as the SVG in SplashScreen.tsx), face 5.
PIPS = [(30, 27), (82, 27), (56, 53), (30, 79), (82, 79)]


def draw_die(draw: ImageDraw.ImageDraw, left: float, top: float, unit: float) -> None:
    def box(x, y, w, h):
        return [left + x * unit, top + y * unit, left + (x + w) * unit, top + (y + h) * unit]

    draw.rounded_rectangle(box(8, 11, 96, 96), radius=22 * unit, fill=LIP)
    draw.rounded_rectangle(box(8, 5, 96, 96), radius=22 * unit, fill=FACE)
    for cx, cy in PIPS:
        draw.ellipse(box(cx - 9, cy - 9, 18, 18), fill=PIP)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for w, h, dpr, status in SPLASH_DEVICES:
        width, height = w * dpr, h * dpr
        big = Image.new("RGB", (width * SS, height * SS), PAGE)
        unit = dpr * SS  # 1 viewBox unit = 1 CSS px
        centre_x = w / 2
        centre_y = status + (h - status) / 2
        draw_die(ImageDraw.Draw(big), (centre_x - 56) * unit, (centre_y - 56) * unit, unit)
        big.resize((width, height), Image.LANCZOS).save(OUT / f"launch-{width}x{height}.png", optimize=True)


if __name__ == "__main__":
    main()
