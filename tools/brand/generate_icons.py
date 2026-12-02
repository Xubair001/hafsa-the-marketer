"""Generates the site's brand images (favicon, app icons, link-preview image).

    python tools/brand/generate_icons.py [path/to/CormorantGaramond-Medium.ttf]

Needs Pillow. The font is the one the website uses for headings (Cormorant Garamond, SIL Open
Font License); without it the script falls back to a generic serif so it still runs anywhere.
Outputs are committed, so you only run this when the design changes.
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "frontend/src/app"
ICONS = ROOT / "frontend/public/icons"

INK, CREAM, GOLD, MUTED = "#2b2622", "#faf6ee", "#a9814f", "#6f6458"
FALLBACK_FONTS = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf",
]


def find_font() -> str:
    candidates = [sys.argv[1]] if len(sys.argv) > 1 else []
    candidates += [str(ROOT / "tools/brand/CormorantGaramond-Medium.ttf")] + FALLBACK_FONTS
    for path in candidates:
        if Path(path).exists():
            return path
    raise SystemExit("No serif font found. Pass the path to a .ttf file as the first argument.")


FONT_PATH = find_font()


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_PATH, size)


def mark(size: int, *, content_scale: float = 1.0, rounded: bool = False) -> Image.Image:
    """The icon: a cream serif H on dark ink with a small gold bar beneath it."""
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    radius = int(size * 0.22) if rounded else 0
    draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=INK)

    letter = font(int(size * 0.74 * content_scale))
    box = draw.textbbox((0, 0), "H", font=letter)
    letter_w, letter_h = box[2] - box[0], box[3] - box[1]
    bar_h = max(2, int(size * 0.028 * content_scale))
    gap = int(size * 0.055 * content_scale)
    block_h = letter_h + gap + bar_h
    top = (size - block_h) / 2
    draw.text(((size - letter_w) / 2 - box[0], top - box[1]), "H", font=letter, fill=CREAM)
    bar_w = int(letter_w * 0.42)
    bar_y = int(top + letter_h + gap)
    draw.rectangle([(size - bar_w) // 2, bar_y, (size + bar_w) // 2, bar_y + bar_h], fill=GOLD)
    return image


def tracked(draw: ImageDraw.ImageDraw, xy: tuple[float, float], text: str, face, fill, spacing: float):
    """Draws letter-spaced text (used for the small capitals under the wordmark)."""
    x, y = xy
    for character in text:
        draw.text((x, y), character, font=face, fill=fill)
        x += draw.textlength(character, font=face) + spacing


def tracked_width(draw, text: str, face, spacing: float) -> float:
    return sum(draw.textlength(c, font=face) + spacing for c in text) - spacing


def link_preview() -> Image.Image:
    """1200x630 image shown when the site is shared (WhatsApp, Facebook, search results)."""
    width, height = 1200, 630
    image = Image.new("RGB", (width, height), CREAM)
    draw = ImageDraw.Draw(image)
    draw.rectangle([28, 28, width - 29, height - 29], outline=GOLD, width=2)

    wordmark = font(250)
    box = draw.textbbox((0, 0), "Hafsa", font=wordmark)
    draw.text(((width - (box[2] - box[0])) / 2 - box[0], 130 - box[1]), "Hafsa", font=wordmark, fill=INK)

    small = font(34)
    label = "THE MARKETER"
    label_w = tracked_width(draw, label, small, 16)
    tracked(draw, ((width - label_w) / 2, 400), label, small, MUTED, 16)

    draw.rectangle([width / 2 - 40, 468, width / 2 + 40, 470], fill=GOLD)
    tagline = font(40)
    text = "Pakistani fashion, thoughtfully made"
    t_box = draw.textbbox((0, 0), text, font=tagline)
    draw.text(((width - (t_box[2] - t_box[0])) / 2 - t_box[0], 500 - t_box[1]), text, font=tagline, fill=MUTED)
    return image


def main() -> None:
    master = mark(1024, rounded=False)
    print(f"font: {FONT_PATH}")

    # Browser tab icon (several sizes in one .ico) and the larger PNG some browsers prefer.
    master.resize((48, 48), Image.LANCZOS).save(
        APP / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)]
    )
    mark(1024).resize((512, 512), Image.LANCZOS).save(APP / "icon.png")
    # iPhone/iPad home screen: iOS rounds the corners itself, so this one is a plain square.
    master.resize((180, 180), Image.LANCZOS).save(APP / "apple-icon.png")
    # Android / installed-app icons (referenced from the web manifest).
    master.resize((192, 192), Image.LANCZOS).save(ICONS / "icon-192.png")
    master.resize((512, 512), Image.LANCZOS).save(ICONS / "icon-512.png")
    # "Maskable": Android may crop it to a circle or squircle, so keep the mark well inside the middle.
    mark(1024, content_scale=0.72).resize((512, 512), Image.LANCZOS).save(ICONS / "icon-maskable-512.png")

    preview = link_preview()
    preview.save(APP / "opengraph-image.png", optimize=True)
    preview.save(APP / "twitter-image.png", optimize=True)
    (APP / "opengraph-image.alt.txt").write_text("Hafsa - The Marketer: Pakistani fashion, thoughtfully made\n")
    (APP / "twitter-image.alt.txt").write_text("Hafsa - The Marketer: Pakistani fashion, thoughtfully made\n")
    print("brand images written")


if __name__ == "__main__":
    main()
