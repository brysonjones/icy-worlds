"""Build lightweight browser assets from the NASA VTAD mesh and JPL reconstructions.

Run with python3 scripts/flight.py [cache-directory] from the repository root.
Requires numpy and spiceypy. Cached source files stay outside the repository.
"""
import csv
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
kernels = Path("scripts/kernels.txt").read_text().splitlines()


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
    for kernel in kernels:
        spice.furnsh(str(source(naif + spk + kernel)))
    with open("public/flybys.csv") as file:
        encounters = list(csv.DictReader(file))
    for row in encounters:
        t = spice.str2et(row["date_utc"]+"T12:00:00")
        for step in (600, 10, 1, .01, .0001):
            t = min(t + step * np.arange(-75, 76), key=lambda x: np.linalg.norm(position(x)))
        assert abs(np.linalg.norm(position(t)) - 252 - float(row["range_km"])) < 40, row
        kernel = next(k for k in kernels if spice.wnelmd(t, spice.spkcov(str(cache/k), -82)))
        span = round(400 / float(row["speed_km_s"]) / 2)*2
        xyz = [position(t + dt).round(4).tolist() for dt in range(-span, span + 1, 2)]
        direction = spice.spkpos("699", t, "IAU_ENCELADUS", "NONE", "602")[0]
        flights.append(dict(id=row["id"], closestUTC=spice.et2utc(t, "ISOC", 3) + "Z",
                            kernel=kernel, stepSeconds=2, km=xyz,
                            saturn=(direction/np.linalg.norm(direction)).round(7).tolist()))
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
