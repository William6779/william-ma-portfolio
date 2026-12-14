"""Draw wireframe views of the bridge from its Onshape OBJ export.

Run from any directory: python scripts/bridge_wireframes.py
Requires numpy and scipy. Reads assets/Models/Bridge/Bridge OBJ.obj, a local file
kept out of the repository (34 MB), and writes:

- assets/previews/bridge/wire-*.svg: white wireframes used faintly behind sheets.
- assets/previews/bridge/wire-cover.txt: the cover view's <g class="ink"> paths, to
  paste into html/project-bridge.html, where js/bridge.js plots them part by part.

Each body becomes its outline edges. Boards with rounded edges are replaced by their
smallest enclosing box, so every board is twelve clean lines. Nets are drawn as a
diamond mesh clipped to each panel instead of their thousands of strands. Parts
further from the viewer are drawn lighter.
"""

from pathlib import Path

import numpy as np
from scipy.spatial import ConvexHull

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "assets" / "Models" / "Bridge" / "Bridge OBJ.obj"
OUT = ROOT / "assets" / "previews" / "bridge"
INCH = 0.0254

# name: (azimuth about the vertical axis, elevation), both in degrees.
VIEWS = {
    "cover": (-32, 24),
    "iso-rear": (148, 20),
    "below": (-58, -18),
    "top": (-14, 58),
}


def read_obj(path):
    verts, bodies, body = [], [], None
    for line in path.open(encoding="utf8"):
        if line.startswith("v "):
            verts.append([float(t) for t in line.split()[1:4]])
        elif line.startswith("g "):
            body = []
            bodies.append(body)
        elif line.startswith("f "):
            body.append([int(t.split("/")[0]) - 1 for t in line.split()[1:]])
    points = (np.array(verts) - np.min(verts, axis=0)) / INCH  # inches, Y up
    return points, [np.array(b) for b in bodies]


def box_edges(corners):
    """Twelve edges of a box given as bottom ring (4) + top ring (4)."""
    ring = [(0, 1), (1, 2), (2, 3), (3, 0)]
    edges = [(corners[a], corners[b]) for a, b in ring]
    edges += [(corners[a + 4], corners[b + 4]) for a, b in ring]
    edges += [(corners[i], corners[i + 4]) for i in range(4)]
    return edges


def min_rect(points2d):
    """Smallest-area rectangle around 2D points (rotating calipers over the hull)."""
    hull = points2d[ConvexHull(points2d).vertices]
    best = None
    for i in range(len(hull)):
        edge = hull[(i + 1) % len(hull)] - hull[i]
        u = edge / np.linalg.norm(edge)
        v = np.array([-u[1], u[0]])
        a, b = hull @ u, hull @ v
        area = (a.max() - a.min()) * (b.max() - b.min())
        if best is None or area < best[0]:
            best = (area, u, v, a.min(), a.max(), b.min(), b.max())
    _, u, v, a0, a1, b0, b1 = best
    return [u * a + v * b for a, b in ((a0, b0), (a1, b0), (a1, b1), (a0, b1))]


def feature_edges(points, faces, angle=25):
    """Edges between faces that meet at more than `angle` degrees, plus open edges."""
    tri = points[faces]
    normals = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    normals /= np.linalg.norm(normals, axis=1, keepdims=True) + 1e-12
    seen = {}
    for f, face in enumerate(faces):
        for k in range(3):
            a, b = sorted((face[k], face[(k + 1) % 3]))
            seen.setdefault((a, b), []).append(f)
    limit = np.cos(np.radians(angle))
    edges = []
    for (a, b), fs in seen.items():
        if len(fs) == 1 or normals[fs[0]] @ normals[fs[1]] < limit:
            edges.append((points[a], points[b]))
    return edges


def clip_segment(p, q, polygon):
    """Clip segment pq to a convex polygon (Cyrus-Beck). Polygon is counter-clockwise."""
    t0, t1 = 0.0, 1.0
    d = q - p
    for i in range(len(polygon)):
        a, b = polygon[i], polygon[(i + 1) % len(polygon)]
        normal = np.array([a[1] - b[1], b[0] - a[0]])  # inward for CCW
        num, den = normal @ (p - a), normal @ d
        if abs(den) < 1e-12:
            if num < 0:
                return None
            continue
        t = -num / den
        if den > 0:
            t0 = max(t0, t)
        else:
            t1 = min(t1, t)
        if t0 > t1:
            return None
    return p + d * t0, p + d * t1


def net_edges(points, faces, pitch=3.2):
    """A diamond mesh across the net panel's outline, in its own plane (constant Z)."""
    used = points[np.unique(faces)]
    z = used[:, 2].mean()
    xy = used[:, :2]
    hull = xy[ConvexHull(xy).vertices]
    lo, hi = hull.min(0), hull.max(0)
    span = (hi - lo).sum()
    edges = []
    for slope in (1, -1):
        # Lines y = lo.y + c + slope * (x - lo.x), every `pitch` inches.
        for c in np.arange(-span, span, pitch):
            start = np.array([lo[0] - 1, lo[1] + c + slope * -1])
            end = np.array([hi[0] + 1, lo[1] + c + slope * (hi[0] - lo[0] + 1)])
            piece = clip_segment(start, end, hull)
            if piece:
                a, b = piece
                edges.append((np.array([a[0], a[1], z]), np.array([b[0], b[1], z])))
    return edges


def body_edges(points, faces):
    used = points[np.unique(faces)]
    if len(used) > 2000:  # a net
        return "net", net_edges(points, faces)
    if len(used) > 24:  # a board with rounded edges: use its enclosing box
        rect = min_rect(used[:, :2])
        z0, z1 = used[:, 2].min(), used[:, 2].max()
        corners = [np.array([x, y, z0]) for x, y in rect] + [np.array([x, y, z1]) for x, y in rect]
        return "board", box_edges(corners)
    return "part", feature_edges(points, faces)


def project(edges, azimuth, elevation):
    az, el = np.radians(azimuth), np.radians(elevation)
    # Camera looks along -forward; right and up span the drawing.
    forward = np.array([np.sin(az) * np.cos(el), np.sin(el), -np.cos(az) * np.cos(el)])
    right = np.array([np.cos(az), 0, np.sin(az)])
    up = np.cross(right, forward)
    flat = [((a @ right, -(a @ up)), (b @ right, -(b @ up))) for a, b in edges]
    depth = np.mean([(a + b) @ forward / 2 for a, b in edges]) if edges else 0
    return flat, depth


ORDER = {"part": 0, "board": 1, "net": 2}


def render(bodies, view):
    azimuth, elevation = VIEWS[view]
    drawn = []
    for kind, edges in bodies:
        flat, depth = project(edges, azimuth, elevation)
        drawn.append((kind, flat, depth))
    every = np.array([p for _, flat, _ in drawn for seg in flat for p in seg])
    lo, hi = every.min(0), every.max(0)
    pad = 3
    depths = np.array([d for _, _, d in drawn])
    near, far = depths.min(), depths.max()
    paths = []
    # Assembly order for plotting: frame, then boards, then nets; near before far.
    for kind, flat, depth in sorted(drawn, key=lambda t: (ORDER[t[0]], t[2])):
        if not flat:
            continue
        d = "".join(
            f"M{a[0] - lo[0] + pad:.1f} {a[1] - lo[1] + pad:.1f}L{b[0] - lo[0] + pad:.1f} {b[1] - lo[1] + pad:.1f}"
            for a, b in flat
        )
        # Nearer parts are stronger; far ones recede.
        strength = 1 - 0.6 * (depth - near) / max(1e-9, far - near)
        paths.append((kind, d, strength))
    width, height = hi - lo + 2 * pad
    return paths, width, height


def main():
    points, faces = read_obj(SOURCE)
    bodies = [body_edges(points, f) for f in faces]
    OUT.mkdir(parents=True, exist_ok=True)
    for view in VIEWS:
        paths, width, height = render(bodies, view)
        if view == "cover":
            lines = [f'<!-- viewBox="0 0 {width:.0f} {height:.0f}" -->']
            for kind, d, strength in paths:
                cls = ' class="mesh"' if kind == "net" else ""
                lines.append(f'<path{cls} stroke-opacity="{strength:.2f}" d="{d}" />')
            (OUT / "wire-cover.txt").write_text("\n".join(lines) + "\n", encoding="utf8")
            print(f"  wire-cover.txt  {len(paths)} paths  viewBox 0 0 {width:.0f} {height:.0f}")
            continue
        body = "\n".join(
            f'<path stroke-opacity="{strength * (0.55 if kind == "net" else 1):.2f}" d="{d}"/>'
            for kind, d, strength in paths
        )
        svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width:.0f} {height:.0f}" '
            f'width="{width * 6:.0f}" height="{height * 6:.0f}" fill="none" stroke="#eaf3ff" '
            f'stroke-width="0.22" stroke-linecap="round">\n{body}\n</svg>\n'
        )
        target = OUT / f"wire-{view}.svg"
        target.write_text(svg, encoding="utf8")
        print(f"  {target.name:20s} {width:.0f}x{height:.0f}  {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
