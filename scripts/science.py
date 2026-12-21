"""Derive the small browser data layers from the archived instrument products.
Pass a local data directory. File names and source links are listed in README.
Requires numpy, opencv-python, Pillow and ffmpeg. Run from the repository root.
"""
import json
from pathlib import Path
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image

raw = Path(sys.argv[1])
out = Path('public/science')
out.mkdir(exist_ok=True)
Image.MAX_IMAGE_PIXELS = 140000000  # 16098 x 8049 float32 USGS ISS mosaic


def polar(file, x, y):
    # South polar stereographic km, prime meridian up, east to the right.
    # Convert to planetocentric coordinates, then use each GeoTIFF tie point.
    lon = np.arctan2(x, y) % (2*np.pi)
    lat = 2*np.arctan(np.hypot(x, y)/504)-np.pi/2
    raster = Image.open(raw/file)
    sx, sy, _ = raster.tag_v2[33550]
    _, _, _, ox, oy, _ = raster.tag_v2[33922]
    col = (256200*(lon-np.pi)-ox)/sx-.5
    row = (oy-256200*lat)/sy-.5
    return cv2.remap(np.asarray(raster), col.astype('f'), row.astype('f'),
                     cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


# A 72-km square aligned with the Baghdad Sulcus observation. The center
# corresponds to (810,820) on a 50 m/pixel polar grid centered on (-22,38).
def ground(u, v):
    return -26.5+.81*u+.58643*v, 42+.58643*u-.81*v


def terrain():
    axis = (np.arange(1024)+.5)*72/1024-36
    u, v = np.meshgrid(axis, axis)
    x, y = ground(u, v)
    intensity = polar('m', x, y)
    height = polar('dem.tif', x, y)
    # Mask missing pixels and smooth the stereo solution over ~200 m.
    valid = height > -3
    average = lambda data: cv2.GaussianBlur(data.astype('f'), (0, 0), 2.8)
    z = average(np.where(valid, height, 0))/np.maximum(.0001, average(valid))
    print('Relief (km)', np.percentile(z[valid],[0,5,50,95,100]))
    relief = np.clip((z+1.4)*160, 1, 255).astype('uint8')
    relief[~valid] = 0
    Image.fromarray(relief).resize((512,512), Image.Resampling.NEAREST).save(out/'relief.png')
    gray = np.clip((intensity-7000)*.038, 0, 255).astype('uint8')
    Image.fromarray(gray).save(out/'baghdad.webp', quality=90)

    # Match PIA11696 to the polar ISS mosaic. Similarity fit to 20 image
    # features (SIFT + RANSAC, 14 px tolerance on the 50 m grid). Preserve
    # only the released false colors. Do not infer temperatures from RGB.
    src = cv2.imread(str(raw/'thermal.jpg'))
    src = cv2.resize(src, None, fx=.24, fy=.24, interpolation=cv2.INTER_AREA)
    registration = np.array([[.976793,.047863,398.629],
                             [-.047863,.976793,160.128],[0,0,1]])
    dst = np.array([[.81,.58643,-26.5],[.58643,-.81,42],[0,0,1]])
    grid = np.array([[.05,0,-67],[0,-.05,83],[0,0,1]])
    px = np.array([[1024/72,0,511.5],[0,1024/72,511.5],[0,0,1]])
    matrix = px @ np.linalg.inv(dst) @ grid @ registration
    saturation = cv2.cvtColor(src, cv2.COLOR_BGR2HSV)[:,:,1]
    src = cv2.cvtColor(src,cv2.COLOR_BGR2RGBA)
    src[:,:,3] = np.clip((saturation.astype('f')-20)*5,0,255)
    ir = cv2.warpAffine(src, matrix[:2], (1024,1024), flags=cv2.INTER_LINEAR)
    Image.fromarray(ir).save(out/'radiation.webp', quality=95)
    # Convert the catalog from Voyager west longitude to IAU east.
    points=[]
    for lat, west, zenith, azimuth, name in json.loads(Path('jets.json').read_text()):
        if name!='Baghdad':
            continue
        r=504*np.tan(np.radians(lat+90)/2)
        lon=np.radians(-west-3.5)
        a,b,_ = np.linalg.solve(dst,[r*np.sin(lon),r*np.cos(lon),1])
        if max(abs(a),abs(b))<35:
            # North is radially outward on this south polar projection.
            bearing=lon+np.radians(azimuth)
            tilt=np.radians(zenith)
            dx,dz=np.linalg.solve(dst[:2,:2],[np.sin(bearing),np.cos(bearing)])*np.sin(tilt)
            points.append([round(a,2),round(b,2),round(dx,4),round(np.cos(tilt),4),round(dz,4)])
    print('Baghdad sources',len(points))
    return points


def occultation():
    # HSP2007_297_16_59, 2 ms per sample per PDS SAMPLING_PARAMETER_INTERVAL.
    # Preserve a 16-second window. Average 50 counts per plotted point.
    counts = np.fromfile(raw/'hsp.dat',dtype='>u2')
    assert counts.size == 365715
    bins = counts[221000:229000].reshape(-1,50).mean(axis=1)
    # Remove a slight baseline drift by fitting the two outer 3 s windows.
    t=np.arange(len(bins))
    clear=(t<30)|(t>=130)
    base=np.polyval(np.polyfit(t[clear],bins[clear],1), t)
    return np.round(bins/base*100,2).tolist()


def radio():
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',raw/'hiss.mp4',
                    '-vn','-ac','1','-b:a','80k',out/'hiss.mp3'],check=True)
    pcm=subprocess.check_output(['ffmpeg','-loglevel','error','-i',out/'hiss.mp3',
                                 '-f','s16le','-ac','1','-ar','12000','-'])
    wave=np.frombuffer(pcm,dtype='<i2').astype('f')
    energy=np.array([np.sqrt(np.mean(x*x)) for x in np.array_split(wave,96)])
    return np.rint(energy/energy.max()*100).astype(int).tolist()


def footprints():
    movie=cv2.VideoCapture(str(raw/'a640'))
    frames=[]
    for ms in (450,1450,2450):
        movie.set(cv2.CAP_PROP_POS_MSEC,ms)
        ok, frame = movie.read()
        assert ok
        frames.append(frame[16:304,176:464,::-1])
    Image.fromarray(np.hstack(frames)).save(out/'footprints.webp',quality=96)


# Approximate centers of resolvable points digitized from NASA PIA17187.
# The two series have no numeric y-axis labels. Retain relative plot height.
iss=[(109,614),(129,529),(153,525),(157,534),(293,569),(323,481),(336,457),
     (341,544),(345,565),(350,426),(351,572),(356,465),(357,544),(484,376),
     (556,283),(572,270),(580,285),(679,386),(684,357),(717,420),(795,543),
     (797,581),(802,530),(810,524),(822,607),(846,605),(862,619),(880,594),
     (889,575),(904,590)]
vims=[(112,522),(114,548),(117,565),(119,609),(127,589),(137,599),(144,564),
      (147,516),(151,463),(160,542),(169,521),(176,487),(183,474),(199,503),
      (207,482),(254,505),(259,522),(269,557),(287,550),(294,529),(299,585),
      (341,443),(348,521),(360,577),(369,449),(370,546),(378,527),(382,457),
      (386,501),(391,419),(396,413),(401,397),(402,463),(410,481),(418,465),
      (423,485),(431,303),(434,291),(440,456),(445,429),(448,243),(451,264),
      (455,370),(460,407),(465,445),(469,435),(476,348),(481,288),(487,373),
      (490,411),(496,294),(498,257),(500,222),(503,233),(507,315),(510,243),
      (514,354),(521,309),(525,337),(530,291),(535,270),(539,338),(545,283),
      (551,350),(558,310),(565,349),(567,299),(570,337),(865,551),(869,576),
      (877,561),(890,609),(903,565),(917,575),(920,492),(921,625)]
def positions(series):
    return [[round((x-109)/816,4),round((669-y)/545,4)] for x,y in series]


footprints()
data=dict(star=occultation(),wave=radio(),iss=positions(iss),vims=positions(vims),vents=terrain())
(out/'signals.json').write_text(json.dumps(data,separators=(',',':')))
