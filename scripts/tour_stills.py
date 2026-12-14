"""Make the guided-view images for projects that have a CAD render but no 3D export.

Run with Python and Pillow from any directory: python scripts/tour_stills.py

For each render on a white background this writes two WebP images with alpha to
assets/previews/tour/: <name>-lines.webp, a pale crease drawing, and
<name>-solid.webp, the render shaded in the tours' highlight teal, with its background removed. The page shows the
drawing and reveals the solid render around the part each chapter describes.
"""

from pathlib import Path

from PIL import Image, ImageChops, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "assets" / "previews" / "tour"
RENDERS = {
    "lever": "assets/Engineering/MachinesCAD.png",
    "jarvissort": "assets/Engineering/JarvisCAD.png",
}
INK = (209, 247, 255)


def stills(name, source):
    image = Image.open(ROOT / source).convert("RGB")
    image.thumbnail((1400, 1400))
    gray = ImageOps.grayscale(image)
    # Opacity of the part: distance from the white background.
    coverage = ImageOps.invert(gray).point(lambda v: min(255, v * 5))
    # Shade the part in the same teal as the 3D tours' highlighted groups.
    solid = ImageOps.colorize(ImageOps.autocontrast(gray, 1), (10, 38, 58), (190, 250, 240), (96, 196, 190))
    solid = solid.convert("RGBA")
    solid.putalpha(coverage)
    solid.save(OUTPUT / f"{name}-solid.webp", quality=88, method=6)

    # Crease drawing: shading edges plus the silhouette, as pale ink.
    edges = gray.filter(ImageFilter.GaussianBlur(0.8)).filter(ImageFilter.FIND_EDGES)
    edges = edges.point(lambda v: 255 if v > 26 else int(v * 6))
    outline = coverage.filter(ImageFilter.FIND_EDGES).point(lambda v: 255 if v > 40 else 0)
    ink = ImageChops.lighter(edges, outline)
    # FIND_EDGES marks the image border; clear it.
    ink = ImageOps.expand(ink.crop((2, 2, ink.width - 2, ink.height - 2)), 2, 0)
    ink = ink.filter(ImageFilter.GaussianBlur(0.5))
    # A faint tint of the part keeps the drawing legible between lines.
    alpha = ImageChops.lighter(ink, coverage.point(lambda v: v * 22 // 255))
    lines = Image.new("RGBA", image.size, INK + (0,))
    lines.putalpha(alpha)
    lines.save(OUTPUT / f"{name}-lines.webp", quality=90, method=6)
    print(name, image.size)


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, source in RENDERS.items():
        stills(name, source)
