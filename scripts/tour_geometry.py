"""Bake Onshape glTF exports into the guided tours' surfaces and crease lines.

Run from any directory with Python and NumPy:

    python scripts/tour_geometry.py              # every project
    python scripts/tour_geometry.py swerve ev    # selected projects

Each project writes assets/Models/tour/<name>.bin. The interactive GLB viewers are
independent of these files. Group 0 is the context drawing; groups 1+ are the parts a
chapter can highlight. Part assignments depend on each export's node names and
positions: check them after re-exporting the CAD.

File layout (little-endian, gzip-compressed):
    "TOUR", u32 group count, f32 frame width mm, f32 frame height mm, f32 depth mm
    per group: u32 vertices, u32 indices, u32 lines, then
        vertices: i16 x3 position (0.01 mm), i8 x3 normal, u8 material
        indices:  u32
        lines:    i16 x4 start, i16 x4 end (xyz in 0.01 mm, w = chain distance in 0.1 mm)
"""

import base64
import gzip
import json
import re
import struct
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

MODELS = Path(__file__).resolve().parents[1] / "assets" / "Models"
OUTPUT = MODELS / "tour"
COMPONENTS = {5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "u1"}
WIDTHS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


class Export:
    """A glTF file with an embedded base64 buffer, as Onshape writes it."""

    def __init__(self, name):
        raw = (MODELS / name).read_bytes()
        uris = re.findall(rb'"uri"\s*:\s*"data:[^,"]*,([^"]*)"', raw)
        self.buffers = [base64.b64decode(uri) for uri in uris]
        raw = re.sub(rb'"uri"\s*:\s*"data:[^"]*"', b'"uri":""', raw)
        self.source = json.loads(raw)
        self.nodes = self.source["nodes"]
        self.meshes = self.source["meshes"]
        self.cache = {}

    def accessor(self, i):
        a = self.source["accessors"][i]
        width = WIDTHS[a["type"]]
        kind = np.dtype(COMPONENTS[a["componentType"]])
        if "bufferView" not in a:  # An accessor without data reads as zeros.
            return np.zeros((a["count"], width) if width > 1 else (a["count"] // 3, 3), kind)
        view = self.source["bufferViews"][a["bufferView"]]
        start = view.get("byteOffset", 0) + a.get("byteOffset", 0)
        stride = view.get("byteStride", kind.itemsize * width)
        data = self.buffers[view["buffer"]]
        if stride == kind.itemsize * width:
            values = np.frombuffer(data, kind, a["count"] * width, start)
        else:
            rows = np.frombuffer(data, "u1", stride * (a["count"] - 1) + kind.itemsize * width, start)
            values = np.lib.stride_tricks.as_strided(
                rows, (a["count"], kind.itemsize * width), (stride, 1)
            ).copy().view(kind)
        return values.reshape(-1, width) if width > 1 else values.reshape(-1, 3)

    def geometry(self, mesh):
        if mesh not in self.cache:
            positions, normals, triangles, materials = [], [], [], []
            offset = 0
            for p in self.meshes[mesh]["primitives"]:
                draco = p.get("extensions", {}).get("KHR_draco_mesh_compression")
                if draco:
                    points, normal, faces = self.draco(draco)
                else:
                    points = self.accessor(p["attributes"]["POSITION"])
                    normal = self.accessor(p["attributes"]["NORMAL"])
                    faces = self.accessor(p["indices"]).astype(np.int64)
                positions.append(points)
                normals.append(normal)
                triangles.append(faces + offset)
                materials.append(np.full(len(points), p.get("material", 0)))
                offset += len(points)
            self.cache[mesh] = tuple(map(np.concatenate, (positions, normals, triangles, materials)))
        return self.cache[mesh]

    def draco(self, extension):
        """Decode a Draco-compressed primitive (pip install DracoPy)."""
        import DracoPy

        view = self.source["bufferViews"][extension["bufferView"]]
        start = view.get("byteOffset", 0)
        data = DracoPy.decode(self.buffers[view["buffer"]][start:start + view["byteLength"]])
        ids = extension["attributes"]
        points = np.asarray(data.get_attribute_by_unique_id(ids["POSITION"])["data"], "<f4")
        normal = np.asarray(data.get_attribute_by_unique_id(ids["NORMAL"])["data"], "<f4")
        return points.reshape(-1, 3), normal.reshape(-1, 3), np.asarray(data.faces, np.int64)

    def color(self, material):
        factor = self.source["materials"][material]["pbrMetallicRoughness"]
        return np.asarray(factor.get("baseColorFactor", [0.5, 0.5, 0.5, 1])[:3])

    def parts(self, orientation):
        """Yield (node path, mesh, 4x4 world matrix in metres) for every mesh node."""

        def walk(i, parent, path):
            node = self.nodes[i]
            matrix = parent @ np.asarray(node.get("matrix", np.eye(4))).reshape(4, 4).T
            path = path + (i,)
            if node.get("mesh") is not None:
                yield path, node["mesh"], matrix
            for j in node.get("children", []):
                yield from walk(j, matrix, path)

        for root in self.source["scenes"][0]["nodes"]:
            yield from walk(root, orientation, ())

    def names(self, path):
        return [self.nodes[i].get("name", "") for i in path]


def feature_lines(pos, triangles, minimum):
    # Weld seams between CAD faces. Keep boundaries and sharp folds, never
    # the diagonals inside planar faces or the facets of a round surface.
    points, ids = np.unique(pos, axis=0, return_inverse=True)
    faces = ids.reshape(-1)[triangles]
    a, b, c = points[faces].astype(float).transpose(1, 0, 2)
    normal = np.cross(b - a, c - a)
    lengths = np.linalg.norm(normal, axis=1)
    valid = lengths > 0
    normal = normal[valid] / lengths[valid, None]
    faces = faces[valid]
    edges = np.sort(faces[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2))
    keys = edges[:, 0] * len(points) + edges[:, 1]
    order = np.argsort(keys)
    _, starts, counts = np.unique(keys[order], return_index=True, return_counts=True)
    first = order[starts]
    last = order[starts + counts - 1]
    cosine = np.sum(normal[first // 3] * normal[last // 3], axis=1)
    chosen = edges[first[(counts == 1) | (cosine < 0.78)]]
    # Chain neighboring segments to give hidden-line dots continuous spacing.
    adj = defaultdict(set)
    for u, v in chosen.tolist():
        adj[u].add(v)
        adj[v].add(u)
    lines = []
    for start in sorted(adj, key=lambda k: len(adj[k]) == 2):
        while adj[start]:
            u, length, chain = start, 0, []
            while adj[u]:
                v = min(adj[u])
                adj[u].remove(v)
                adj[v].remove(u)
                distance = np.linalg.norm(points[v].astype(float) - points[u]) / 100
                # The dash phase wraps well before the 16-bit distance does.
                if length + distance > 3000:
                    length = 0
                chain.append(
                    [*points[u], round(length * 10), *points[v], round((length + distance) * 10)]
                )
                length += distance
                u = v
                if u == start:
                    break
            if length >= minimum:
                lines.extend(chain)
    return np.asarray(lines, dtype="<i2").reshape(-1, 8)


def cluster(pos, n, tri, mat, step):
    """Merge vertices on a grid of `step` hundredths of a millimetre."""
    _, rep, ids = np.unique(
        np.rint(pos / step).astype(np.int64), axis=0, return_index=True, return_inverse=True
    )
    tri = ids.reshape(-1)[tri]
    tri = tri[np.all(tri != np.roll(tri, 1, axis=1), axis=1)]
    return pos[rep], n[rep], tri, mat[rep]


def pack(pos, normal, material, tri, lines):
    packed = np.column_stack((pos.view("u1"), normal.view("u1"), material.astype("u1")))
    vertices, remap = np.unique(packed, axis=0, return_inverse=True)
    return vertices, remap.reshape(-1)[tri], lines


def write(name, groups, frame, depth):
    output = bytearray(struct.pack("<4sI3f", b"TOUR", len(groups), *frame, depth))
    for group, parts in enumerate(groups):
        vertices, faces, lines = [], [], []
        offset = 0
        for verts, indices, segments in parts:
            vertices.append(verts)
            faces.append(indices + offset)
            lines.append(segments)
            offset += len(verts)
        v = np.concatenate(vertices) if vertices else np.empty((0, 10), "u1")
        f = (np.concatenate(faces) if faces else np.empty((0, 3))).astype("<u4")
        e = np.concatenate(lines) if lines else np.empty((0, 8), "<i2")
        box = ""
        if len(v):
            mm = v[:, :6].copy().view("<i2").reshape(-1, 3) / 100
            box = f", centre {np.round((mm.min(0) + mm.max(0)) / 2)} size {np.round(np.ptp(mm, 0))}"
        print(f"  group {group}: {len(v)} vertices, {f.size // 3} triangles, {len(e)} lines{box}")
        output += struct.pack("<III", len(v), f.size, len(e))
        output += v.tobytes() + f.tobytes() + e.tobytes()
    OUTPUT.mkdir(exist_ok=True)
    data = gzip.compress(output, compresslevel=9, mtime=0)
    (OUTPUT / f"{name}.bin").write_bytes(data)
    print(f"  {name}.bin: {len(data) / 1e6:.2f} MB")


# ---------------------------------------------------------------------------
# Robot Tour: hand-tuned by mesh number for this export.


def robot_tour():
    cad = Export("Robot_Tour_Model.gltf")
    nodes = cad.nodes
    # Mesh numbers in this export, shared by both left and right occurrences.
    DRIVE = {2, 8, 9, 10, 13, 14, 16, 22, 23, 25, 26, 30, 34}
    BELTS = {8, 16, 26}
    FRAME = {1, 4, 12, 15, 19, 21, 27, 29, 32}
    # Omit threads, small fasteners and the interior of the rear omni wheel.
    OMIT = {0, 6, 11, 17, 24, 144, 146}
    assert "Wheel" in nodes[220]["name"] and nodes[220]["mesh"] == 34
    assert nodes[292]["name"].startswith("Raspberry Pi")
    assert nodes[511]["name"].startswith("3624 Series Omni")
    groups = [[] for _ in range(4)]
    # Children are walked before their parent, as in the original bake.
    order = []

    def walk(i, parent):
        node = nodes[i]
        matrix = parent @ np.asarray(node.get("matrix", np.eye(4))).reshape(4, 4).T
        for j in node.get("children", []):
            walk(j, matrix)
        if node.get("mesh") is not None:
            order.append((node["mesh"], matrix))

    walk(0, np.eye(4))
    for m, matrix in order:
        if m in OMIT:
            continue
        p, n, tri, mat = cad.geometry(m)
        rotation = matrix[:3, :3]
        # Signed hundredths of a millimeter, centered on the assembly.
        pos = np.rint(((p @ rotation.T + matrix[:3, 3]) * 1000 - [16, 45, -22]) * 100).astype("<i2")
        size = np.ptp(pos.astype(int), axis=0).max() / 100
        if size < 3:
            continue
        group = 3 if 35 <= m <= 142 else 2 if m in FRAME else 1 if m in DRIVE else 0
        if m in {22, 23} and abs(pos[:, 0].mean()) < 4000:
            group = 0  # Internal guide bearings, not the two driven axles.
        # Keep the small details on the solid model. Simplify their wire outlines.
        minimum = 36 if m in BELTS else 8 if group == 3 else 21
        lines = np.empty((0, 8), dtype="<i2")
        if m in FRAME | BELTS | {3, 7, 25, 34, 49, 51, 52, 75, 83, 116, 124, 132, 135, 140, 143}:
            lines = feature_lines(pos, tri, minimum)
        if group != 3 and ((len(tri) > 12000 and m not in FRAME) or m in (14, 17, 22, 23, 143)):
            # Cluster dense curved faces to half-millimeter precision for the guided view.
            pos, n, tri, mat = cluster(pos, n, tri, mat, 50)
        normal = np.rint(n @ rotation.T * 127).astype("i1")
        # Byte 9 distinguishes metal, rubber, circuit board and the frame in the shader.
        material = np.where(mat == 19, 3, np.where(np.isin(mat, [1, 5, 10, 18, 27]), 1, 0))
        if m in (16, 26):
            material[:] = 2
        groups[group].append(pack(pos, normal, material, tri, lines))
    write("robot-tour", groups, (345, 268), 450)


# ---------------------------------------------------------------------------
# Other projects: one generic pass, configured by part names and positions.


def rotation(axis, degrees):
    c, s = np.cos(np.radians(degrees)), np.sin(np.radians(degrees))
    i, j = {"x": (1, 2), "y": (2, 0), "z": (0, 1)}[axis]
    m = np.eye(4)
    m[i, i] = m[j, j] = c
    m[i, j], m[j, i] = -s, s
    return m


def generic(name, file, classify, orientation=np.eye(4), groups=4, grid=100, dense=1500,
            minimum=20, outlined=20, smallest=4, belts=("belt",), frame=None):
    """Bake one export.

    classify(names, center, size) returns a group number or None to omit the part.
    `names` lists the node names from the root; `center` is the part's mm
    position in the oriented, recentred assembly (+Y up); `size` is its largest
    dimension in mm.
    grid: clustering step for dense parts, in hundredths of a millimetre.
    dense: triangle count above which a part is clustered.
    minimum: shortest crease chain to draw, in millimetres.
    outlined: parts smaller than this many mm are shaded without crease lines.
    smallest: parts whose largest dimension is under this many mm are omitted.
    """
    print(name)
    cad = Export(file)
    parts = list(cad.parts(orientation))
    # Recentre on the bounding box of every part, using accessor bounds.
    corners = []
    for _, m, matrix in parts:
        for p in cad.meshes[m]["primitives"]:
            a = cad.source["accessors"][p["attributes"]["POSITION"]]
            box = np.array([[x, y, z, 1] for x in (a["min"][0], a["max"][0])
                            for y in (a["min"][1], a["max"][1]) for z in (a["min"][2], a["max"][2])])
            corners.append((box @ matrix.T)[:, :3])
    corners = np.concatenate(corners) * 1000
    low, high = corners.min(0), corners.max(0)
    middle = (low + high) / 2
    extent = high - low
    print("  size mm:", np.round(extent), "centre:", np.round(middle))
    assert extent.max() < 640, "positions would overflow 16-bit hundredths of a mm"

    batches = [[] for _ in range(groups)]
    dark = {}
    for path, m, matrix in parts:
        p, n, tri, mat = cad.geometry(m)
        rotation_ = matrix[:3, :3]
        world = (p @ rotation_.T + matrix[:3, 3]) * 1000 - middle
        size = np.ptp(world, axis=0).max()
        if size < smallest:
            continue
        names = [s.lower() for s in cad.names(path)]
        group = classify(names, (world.min(0) + world.max(0)) / 2, size)
        if group is None:
            continue
        pos = np.rint(world * 100).astype("<i2")
        # Trace creases on the exact CAD faces, then simplify the shaded surface.
        lines = np.empty((0, 8), dtype="<i2")
        if size >= outlined:
            lines = feature_lines(pos, tri, minimum)
        if len(tri) > dense:
            pos, n, tri, mat = cluster(pos, n, tri, mat, grid)
        normal = np.rint(n @ rotation_.T * 127).astype("i1")
        # Byte 9 selects the shader colour: metal/plastic, dark, accent, circuit board.
        material = np.zeros(len(mat), "u1")
        for k in np.unique(mat):
            if k not in dark:
                r, g, b = cad.color(int(k))
                luminance = 0.3 * r + 0.59 * g + 0.11 * b
                dark[k] = 3 if g > r + 0.12 and g > b else 1 if luminance < 0.2 else 0
            material[mat == k] = dark[k]
        if any(word in names[-1] for word in belts):
            material[:] = 2
        elif "pcb" in names[-1]:
            material[:] = 3
        batches[group].append(pack(pos, normal, material, tri, lines))
    if frame is None:
        across = float(np.hypot(extent[0], extent[2]))
        frame = (across * 1.05, across * 1.05 * 268 / 345)
    write(name, batches, frame, float(np.linalg.norm(extent)) * 0.75)


def swerve():
    # The CAD export uses -Z as up.
    def classify(names, center, size):
        joined = " / ".join(names)
        if any(w in names[-1] for w in ("screw", "nut", "washer", "thread")):
            return None
        if "assembly 2 <2>" in joined:
            return 1  # The module featured in the mechanical chapter.
        if "assembly 2 <" in joined:
            return 2  # The other two modules.
        if "assembly 4 <1>" in joined:
            return 3  # Arm and claw.
        if any(w in joined for w in ("raspberry_pi", "rpi-picow", "tca9548a")):
            return 4
        return 0

    generic("swerve", "Swerve_Assembly.gltf", classify, rotation("x", 90), groups=5,
            grid=120, minimum=30, outlined=25)


def ev():
    # x runs from the steered front wheel (negative) to the driven rear axle.
    def classify(names, center, size):
        joined = " / ".join(names)
        x = center[0]
        if any(w in names[-1] for w in ("screw", "nut", "washer")):
            return None
        if "assembly 1 (1)" in joined:
            return 3  # Arduino Uno.
        if "assembly 1 <1>" in joined:
            return 4  # Spring-loaded odometry pod.
        if "assembly 4" in joined or "servo" in joined or (x < -40 and size < 140):
            return 2  # Front wheel, servo and four-bar linkage.
        if x > 177 and size < 100:
            return 1  # Rear wheels, axle, gears and drive motor.
        return 0

    generic("ev", "EV_3D_Model.gltf", classify, groups=5)


def ftc():
    # The CAD export uses +X as up. Classify in its original frame: height is
    # the export's x, and y runs from the intake (negative) to the back.
    def classify(names, center, size):
        joined = " / ".join(names)
        if any(w in names[-1] for w in ("screw", "nut", "washer", "thread")):
            return None
        height = center[1] + 149
        y = -center[0] - 37
        if "assembly 4 <1>" in joined or "limelight" in joined or height > 230:
            return 4  # Turret, flywheel, hood and camera.
        if height < 30 or "mecanum" in joined:
            return 1  # Mecanum drivetrain and chassis rails.
        if y < -110 or "gecko" in joined or "intake" in joined:
            return 2  # Intake rollers and belts.
        return 3  # Sorter and pusher between intake and turret.

    generic("ftc", "FTC_Robot3DModel.gltf", classify, rotation("z", 90), groups=5,
            grid=200, dense=800, minimum=45, outlined=40, smallest=8)


PROJECTS = {"robot-tour": robot_tour, "swerve": swerve, "ev": ev, "ftc": ftc}

if __name__ == "__main__":
    for project in sys.argv[1:] or PROJECTS:
        PROJECTS[project]()
