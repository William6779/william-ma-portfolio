"""Export the web previews used by the artwork and photography pages.

Run from any directory: python scripts/gallery_previews.py
Requires Pillow. Writes assets/previews/gallery/<original name>.webp with a
longest edge of 1280 px, then prints each preview's width and height for the
page markup. The originals in assets/Artwork and assets/Photography stay
untouched; the viewer opens them at full size.
"""

from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "previews" / "gallery"
LONGEST_EDGE = 1280


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for folder in ("Artwork", "Photography"):
        print(folder)
        for source in sorted((ROOT / "assets" / folder).iterdir()):
            image = ImageOps.exif_transpose(Image.open(source)).convert("RGB")
            image.thumbnail((LONGEST_EDGE, LONGEST_EDGE), Image.LANCZOS)
            target = OUT / (source.stem + ".webp")
            image.save(target, "WEBP", quality=80, method=6)
            size = target.stat().st_size // 1024
            print(f"  {target.name:45s} {image.width}x{image.height}  {size} KB")


if __name__ == "__main__":
    main()
