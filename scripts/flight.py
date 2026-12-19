"""Build lightweight browser assets from the NASA VTAD mesh and JPL reconstructions.

Run with python3 scripts/flight.py [cache-directory] from the repository root.
Requires numpy and spiceypy. Cached source files stay outside the repository.
"""
import json
from pathlib import Path
import struct
import sys
from tempfile import mkdtemp
from urllib.request import urlretrieve

import numpy as np
import spiceypy as spice

cache = Path(sys.argv[1] if len(sys.argv) > 1 else mkdtemp())
cache.mkdir(parents=True, exist_ok=True)
naif = "https://naif.jpl.nasa.gov/pub/naif/"
spk = "pds/data/co-s_j_e_v-spice-6-v1.0/cosp_1000/data/spk/"
encounters = [
    # Number, file coverage, approximate UTC, seconds either side of closest approach.
    ("E21", "15279_15310", "2015-10-28T15:23", 48),
    ("E12", "10302_10341", "2010-11-30T11:54", 64),
    ("E17", "12077_12093", "2012-03-27T18:30", 48),
    ("E5", "08272_08300", "2008-10-09T19:07", 24),
]


def source(url):
    file = cache / url.split("/")[-1]
    if not file.exists():
        urlretrieve(url, file)
    return file


def position(t):
    # Geometric spacecraft center relative to Enceladus in its rotating frame, km.
    return spice.spkpos("-82", t, "IAU_ENCELADUS", "NONE", "602")[0]


def tracks():
    for kernel in ("lsk/naif0012.tls", "pck/pck00011.tpc"):
        spice.furnsh(str(source(naif + "generic_kernels/" + kernel)))
    flights = []
    for name, dates, approx, span in encounters:
        filename = f"200128RU_SCPSE_{dates}.bsp"
        spice.furnsh(str(source(naif + spk + filename)))
        # Bracket each pass locally, then refine the minimum center distance.
        t = spice.str2et(approx)
        for step in (1, .01, .0001):
            t = min(t + step * np.arange(-110, 111), key=lambda x: np.linalg.norm(position(x)))
        assert np.linalg.norm(position(t)) < 330
        xyz = [position(t + dt).round(4).tolist() for dt in range(-span, span + 1, 2)]
        flights.append(dict(id=name, closestUTC=spice.et2utc(t, "ISOC", 3) + "Z",
                            kernel=filename, stepSeconds=2, km=xyz))
    Path("flights.json").write_text(json.dumps(flights, separators=(",", ":")) + "\n")


def mesh():
    # This specific glTF has uncompressed, tightly packed accessors and translation-only nodes.
    url = "https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/c/Cassini.glb"
    with source(url).open("rb") as file:
        magic, version, size, n, kind = struct.unpack("<4sIIII", file.read(20))
        assert magic == b"glTF" and version == 2
        model = json.loads(file.read(n))
        n, kind = struct.unpack("<II", file.read(8))
        raw = file.read(n)

    def array(index, width):
        a = model["accessors"][index]
        view = model["bufferViews"][a["bufferView"]]
        dtype = {5126: "<f4", 5123: "<u2"}[a["componentType"]]
        assert "byteStride" not in view
        offset = view.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(raw, dtype, width * a["count"], offset).reshape(-1, width)

    vertices, indices, count = [], [], 0
    for node in model["nodes"]:
        assert not ({"rotation", "matrix", "scale"} & node.keys())
        for part in model["meshes"][node["mesh"]]["primitives"]:
            if model["materials"][part["material"]]["name"] == "transparent":
                continue
            attr = part["attributes"]
            xyz = array(attr["POSITION"], 3) + node["translation"]
            normals = array(attr["NORMAL"], 3)
            # 10 bytes per vertex. Millimeters, unit normal and VTAD material index.
            assert np.abs(xyz).max() < 32
            packed = np.zeros(len(xyz), dtype=[("p", "<i2", 3), ("n", "i1", 3), ("m", "u1")])
            packed["p"] = np.rint(xyz * 1000)
            packed["n"] = np.rint(normals * 127)
            packed["m"] = part["material"]
            vertices.append(packed.tobytes())
            indices.append(array(part["indices"], 1) + count)
            count += len(xyz)
            assert count < 65536
    Path("public/cassini.bin").write_bytes(
        struct.pack("<I", count) + b"".join(vertices) + np.concatenate(indices).astype("<u2").tobytes()
    )


if __name__ == "__main__":
    tracks()
    mesh()
