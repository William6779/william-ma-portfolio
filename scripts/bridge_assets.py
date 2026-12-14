"""Export the web assets used by html/project-bridge.html.

Run from any directory: python scripts/bridge_assets.py
Requires Pillow. Reads assets/Engineering/Bridge and writes assets/previews/bridge:

- The CAD screenshots (black lines on white) become white lines on a transparent
  background, so they print onto the blueprint page. Grey dimension text keeps its
  lighter weight. The lightbox still opens the original screenshots.
- The photographs become WebP previews with a longest edge of 1600 px.
- assets/previews/PedestrianBridge.webp is the home page timeline image.

Prints each output's width and height for the page markup.
"""

from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "assets" / "Engineering" / "Bridge"
OUT = ROOT / "assets" / "previews" / "bridge"

DRAWINGS = {
    "Screenshot 2026-12-14 115844.png": "framing-plan",
    "Screenshot 2026-12-14 115922.png": "part-beam",
    "Screenshot 2026-12-14 120033.png": "part-ramp-stringer",
    "Screenshot 2026-12-14 120058.png": "part-posts",
    "Screenshot 2026-12-14 120127.png": "part-brace",
}
PHOTOS = {
    "bridgefull.jpg": "render",
    "FinishedBridge.jpeg": "finished",
    "TeamPicture.jpeg": "team",
}


def report(target, image):
    size = target.stat().st_size // 1024
    print(f"  {target.relative_to(ROOT).as_posix():48s} {image.width}x{image.height}  {size} KB")


def white_lines(source):
    """Ink darkness becomes alpha; every pixel becomes white."""
    image = Image.open(source)
    flat = Image.new("RGB", image.size, "white")
    flat.paste(image, mask=image.getchannel("A") if image.mode == "RGBA" else None)
    ink = ImageOps.invert(flat.convert("L"))
    ink = ink.crop(ink.getbbox())
    ink = ImageOps.expand(ink, border=24, fill=0)
    lines = Image.new("RGBA", ink.size, (255, 255, 255, 0))
    lines.putalpha(ink)
    return lines


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    print("Drawings")
    for name, stem in DRAWINGS.items():
        lines = white_lines(SOURCE / name)
        if max(lines.size) > 1800:
            lines.thumbnail((1800, 1800), Image.LANCZOS)
        target = OUT / f"{stem}.webp"
        lines.save(target, "WEBP", quality=88, method=6)
        report(target, lines)

    print("Photographs")
    for name, stem in PHOTOS.items():
        photo = ImageOps.exif_transpose(Image.open(SOURCE / name)).convert("RGB")
        photo.thumbnail((1600, 1600), Image.LANCZOS)
        target = OUT / f"{stem}.webp"
        photo.save(target, "WEBP", quality=80, method=6)
        report(target, photo)
        if stem == "finished":
            photo.thumbnail((1000, 1000), Image.LANCZOS)
            target = ROOT / "assets" / "previews" / "PedestrianBridge.webp"
            photo.save(target, "WEBP", quality=80, method=6)
            report(target, photo)


if __name__ == "__main__":
    main()
