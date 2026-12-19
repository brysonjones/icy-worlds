"""Rebuild the Saturn map, magnetic trace and image sequence. See README.md."""
from datetime import datetime, timedelta
import json
from pathlib import Path
import subprocess

import numpy as np
import spiceypy as spice

from flight import source, naif, spk, kernels

spice.furnsh(str(source(naif + "generic_kernels/lsk/naif0012.tls")))
flights = json.loads(Path("flights.json").read_text())
spice.furnsh(str(source(naif + "generic_kernels/pck/pck00011.tpc")))
for file in kernels:
    spice.furnsh(str(source(naif + spk + file)))


def saturn(t, body="-82"):
    return spice.spkpos(body, t, "J2000", "NONE", "699")[0]


def apoapsis(t, direction):
    # First local radial maximum on this side of the encounter.
    def radius(time):
        return np.linalg.norm(saturn(time))

    step = direction * 3600
    while radius(t + step) < radius(t):
        t += step
    while radius(t + step) > radius(t):
        t += step
    lo, hi = t - 3600, t + 3600
    for _ in range(30):
        a, b = (2 * lo + hi) / 3, (lo + 2 * hi) / 3
        if radius(a) > radius(b):
            hi = b
        else:
            lo = a
    return (lo + hi) / 2


def unit(x):
    return x / np.linalg.norm(x)


def orbit(flight):
    t = spice.str2et(flight["closestUTC"].rstrip("Z"))
    start, end = apoapsis(t, -1), apoapsis(t, 1)
    # Orthographic projection onto the spacecraft's orbital plane at the encounter.
    state = spice.spkezr("-82", t, "J2000", "NONE", "699")[0]
    pole = unit(np.cross(state[:3], state[3:]))
    y = unit(np.cross(pole, saturn(start)))
    plane = np.array([np.cross(y, pole), y])

    def project(time, body):
        return np.rint(plane @ saturn(time, body)).astype(int).tolist()

    # Preserve the exact crossing as a keyframe. Sample more densely near Saturn.
    times = np.unique(np.r_[np.linspace(start, end, 481), t + np.arange(-36000, 36001, 450)])
    points = [[round(float(time - start), 3), *project(time, "-82"), *project(time, "602")]
              for time in times]
    return dict(id=flight["id"], start=spice.et2utc(start, 'ISOC', 3) + "Z",
                encounter=round(t - start, 3), points=points)


def magnetic():
    file = source("https://pds-ppi.igpp.ucla.edu/data/cassini-mag-cal/data-1sec-krtp/"
                  "2015/15294_15308_224_FGM_KRTP_1S.TAB")
    start = datetime.fromisoformat("2015-10-28T15:20:41.5")
    values, positions, vectors = [], [], []
    with file.open() as rows:
        for row in rows:
            if not "2015-10-28T15:20:41.5" <= row[:21] <= "2015-10-28T15:24:41.5":
                continue
            utc, br, bt, bp, total, count = row.split()
            assert datetime.fromisoformat(utc) == start + timedelta(seconds=len(values))
            assert int(count) > 0 and 0 < float(total) < 1000
            values.append(float(total))
            t = spice.str2et(utc)
            positions.append(spice.spkpos("-82", t, "IAU_ENCELADUS", "NONE", "602")[0].round(2).tolist())
            # PDS KRTP basis at Cassini, expressed in the moon's rotating frame.
            transform = spice.pxform("J2000", "IAU_ENCELADUS", t)
            r = unit(saturn(t))
            north = spice.pxform("IAU_SATURN", "J2000", t)[:, 2]
            phi = unit(np.cross(north, r))
            theta = np.cross(phi, r)
            field = float(br)*r + float(bt)*theta + float(bp)*phi
            vectors.append((transform @ field).round(3).tolist())
    assert len(values) == 241
    return dict(start=start.isoformat(timespec="milliseconds") + "Z", values=values, positions=positions, vectors=vectors)


def plume():
    movie = source("https://assets.science.nasa.gov/content/dam/science/psd/"
                   "photojournal/pia/pia17/pia17198/PIA17198.mp4")
    # Sample once per still, avoiding title frames, dissolves and repeats.
    filters = ("select='eq(n,587)+between(n,596,1301)*not(mod(n-596,15))',"
               "crop=960:720,scale=512:384,tile=7x7")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(movie), "-vf", filters,
                    "-frames:v", "1", "-quality", "90", "public/plume.webp"], check=True)


data = dict(orbits=[orbit(f) for f in flights], magnetic=magnetic())
Path("public/observations.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
plume()
