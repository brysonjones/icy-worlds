# Icy Worlds

Visualizations and analysis of public NASA data from deep space probes.

[Explore Enceladus](https://icy-worlds.pages.dev/) · [Design guide](BRAND.md)

The opening shows Enceladus and Cassini’s 23 numbered encounters in sequence, starting at the plume crossing E21 and wrapping from E22 to E0. Each 16-second pass has a fixed viewpoint, followed by a five-second turn. The visible and infrared maps crossfade at the same scale. A short wake marks the flight direction. A diamond marks closest approach.

Drag the globe, use the arrow keys, change layers or zoom to stop the automatic motion. Reset or press Home to return to the starting view. Reduced motion starts the scene still. The dropdown under **Around Saturn** includes all 23 flybys in chronological order and links back to the chosen pass on the globe.

The original spacecraft illustration takes its proportions from [NASA’s Cassini spacecraft model](https://science.nasa.gov/resource/cassini-3d-model/).

## Reconstructed encounters

[Flight samples](flights.json) come from [NASA/JPL NAIF reconstructed spacecraft kernels](https://naif.jpl.nasa.gov/pub/naif/pds/data/co-s_j_e_v-spice-6-v1.0/cosp_1000/data/spk/). Each record identifies the kernel and time of minimum center distance. Positions are geometric kilometers relative to Enceladus in the rotating IAU_ENCELADUS frame. The renderer linearly interpolates two-second samples and projects them in the same camera frame as the 252 km sphere. The close-up omits the intervening Saturn orbits.

The enlarged [Cassini illustration](public/cassini.svg) faces the projected center of the moon to make the target clear. Its pointing is illustrative. The Saturn icon uses the projected moon-to-Saturn unit vector at closest approach. Its distance is compressed for legibility, its rings are stylized and it disappears when the viewer faces away from Saturn. The flyby dates do not date individual pixels of the global maps.

To reproduce the trajectory samples and packed mesh, install NumPy and SpiceyPy and run `python3 scripts/flight.py`. The script downloads the [listed SPKs](scripts/kernels.txt), planetary constants, leap seconds and NASA glTF into a temporary cache. The spacecraft mesh remains available as a standalone asset. The page loads only local data and needs no SPICE runtime. On browsers without WebGL the site uses a software sphere and the vector illustration.

## Interactive views

- [Around Saturn](https://icy-worlds.pages.dev/#orbit) shows one Saturn revolution per encounter, from one maximum distance to the next. Both tracks use geometric Saturn-centered positions projected onto Cassini’s orbital plane at closest approach. The moon’s line traces approximately one revolution near the encounter. The moving markers interpolate positions from the same clock. Symbols are enlarged and the probe faces Saturn in this view. Each orbit plays for 18 seconds with a two-second hold at the diamond marking closest approach. Playback advances through the 23 passes and wraps from E22 to E0. Drag the timeline to pause and inspect a date. Reduced motion starts paused. Altitudes subtract a mean radius of 252 km, so local topography is excluded.
- [An ocean under ice](https://icy-worlds.pages.dev/#interior) uses a representative 20 km ice shell, 50 km ocean and 182 km core radius from the ranges in [Čadek et al. (2016)](https://doi.org/10.1002/2016GL068634). Selecting a layer removes the material above it while retaining the camera, scale and cut angle. The ice shell opens onto water, the ocean opens onto the seafloor and the core is shown whole. Dashed outlines retain the radii of the removed layers. Dimension marks show model values. The renderer intersects camera rays with fixed cut planes and the sphere below each layer. Only the outside is mapped imagery. The internal colors and stipple are illustrative.
- [From ocean to orbit](https://icy-worlds.pages.dev/#plume) shows 49 ordered frames sampled from the [NASA/JPL-Caltech/Space Science Institute PIA17198 movie](https://science.nasa.gov/photojournal/changing-view-of-the-enceladus-plume/). This separate observation spans 6½ hours on May 10, 2015. The center crop preserves the full image height. Playback uses frame order without assigning acquisition times. Changing illumination accounts for most of the apparent brightening. These compressed images are for viewing only. Playback loops while visible, with a pause button and a static first view under reduced motion. The scale diagram compares the moon to [Webb’s 2022 water vapor detection](https://science.nasa.gov/asset/webb/enceladus-plume-webb-nirspec-and-cassini-image/). Its fan is schematic.
- [Ingredients for life](https://icy-worlds.pages.dev/#chemistry) shows the five gas volume mixing ratios in [Waite et al. (2017), Table 1](https://doi.org/10.1126/science.aai8703). These ranges describe the plume gas sampled by INMS. The phosphorus view uses an estimate for the water feeding the jets, inferred from [phosphates in E-ring ice grains](https://doi.org/10.1038/s41586-023-05987-9). Each phosphate contains one phosphorus atom. The 2023 range of 0.8–21 mmol/L multiplied by 30.974 mg/mmol gives about 25–650 mg of phosphorus per liter, or 0.0025–0.065 g per 100 mL (percent mass/volume). This cannot be compared directly with gas volume fractions. [Freezing and fragmentation](https://doi.org/10.1126/sciadv.aee7256) add uncertainty. The rotating illustration uses the same 98 sources as the jet survey. Short connections approximate fracture traces. Particle counts, motion and colors are illustrative. The data do not resolve chemical differences among individual jets. The rotatable molecule illustrations use approximate bond angles. Lengths, colors and atom sizes are diagrammatic.

[Numbered references and credits](https://icy-worlds.pages.dev/#references) · [Eight further visualization ideas](IDEAS.md)

### 3D jet geometry

[Jet data](jets.json) contains the 98 entries with tilt and azimuth in Table 2 of [Porco, DiNino & Nimmo (2014)](https://doi.org/10.1088/0004-6256/148/3/45). The [downloadable CSV](public/jets.csv) includes the original Table 2 identifiers in source order. Each JSON row holds planetocentric latitude, Voyager west longitude, zenith angle, clockwise azimuth from north in degrees and fracture name. The model applies the [westward 3.5° mosaic shift](https://science.nasa.gov/photojournal/map-of-enceladus-december-2011/) and plots directions in the local up, east and north basis on a 252 km sphere. Positions, directions and registration have uncertainties. The equal-length fading rays encode neither speed nor observed jet height. The survey predates the 2015 movie and combines many dates. The independent jet model does not imply that all these jets erupted simultaneously. Azimuths are particularly uncertain for entries 94–98, which rely on a single image sequence each. [Sheets of spray](https://doi.org/10.1038/nature14368) can also look like individual jets from certain angles.

Run `python3 scripts/observations.py /tmp/icy-cache` after generating the flyby samples. This requires NumPy, SpiceyPy and FFmpeg with WebP support. The script downloads mission files into the specified cache, then writes [the time series](public/observations.json) and [the frame sheet](public/plume.webp). Each trajectory row holds elapsed seconds, Cassini x and y, then Enceladus x and y in projected kilometers. Source kernels and the original NASA movie stay outside the site.

## Terrain and time series

- [Heat along the fault](https://icy-worlds.pages.dev/#terrain) uses a 72 km square south polar stereographic patch around Baghdad Sulcus. The WebGL mesh uses a smoothed, downsampled Schenk & McKinnon elevation grid referenced to the authors’ ellipsoid. Height is exaggerated 5× for visibility. The fallback offers a rotating flat map. The thermal layer retains the published CIRS false colors inside the scan. Its registration to the ISS mosaic is a similarity fit to matching features, with residual uncertainty from the imagery and the original scan alignment. Color encodes emitted radiation, which depends on temperature and the area emitting it. The 21 diamonds come from the subset of Baghdad jet coordinates in this crop. They are projected annotations. Ray lengths and moving particles are illustrative.
- [The pull of Saturn](https://icy-worlds.pages.dev/#tides) replays one idealized cycle. The dot positions are a manual sampling of resolved marker centers from NASA plot PIA17187. Overlapping points and error bars are omitted. Both series use their original vertical positions on a plot without numeric brightness units. The diagram exaggerates eccentricity and shows a possible flexing mechanism. Its opening and spray cycle are schematic, independent of the plotted points.
- [Through the plume](https://icy-worlds.pages.dev/#starlight) reads the original big-endian UVIS high-speed photometer counts in rows 221000 through 228999 (zero-based). Sampling follows the 2 ms integration and sampling interval in the label and [Hansen et al.](https://www.lpi.usra.edu/meetings/lpsc2008/pdf/2014.pdf). The label’s start/stop duration conflicts with the row count, so the display uses elapsed time in this window only. Each 0.1 second bin is divided by a linear baseline fitted to the outer three seconds on each side. The gas stream shapes illustrate the reported interpretation. No gas density has been inferred from an individual bin.
- [A glow on Saturn](https://icy-worlds.pages.dev/#aurora) uses an ideal dipole to illustrate the magnetic link. The model is independent of the three cropped UVIS polar frames from Aug. 26, 2008. The white boxes and incomplete final coverage are in NASA’s frames. The radio clip comes from a separate November 2009 encounter. Bars show the RMS amplitude of the published audio.

### Rebuild the science assets

The browser-ready derivatives in `public/science` are committed. To reproduce them, run `python3 scripts/science.py /path/to/data` with NumPy, Pillow, OpenCV and FFmpeg. Save the following source files locally under the indicated names. The large GeoTIFFs stay outside the repository.

| File | Public source |
| --- | --- |
| `m` | [Schenk & McKinnon ISS mosaic, 100 m](https://asc-astropedia.s3.us-west-2.amazonaws.com/Enceladus/Cassini/Enceladus_Cassini_mosaic_global_100m_schenk2024.tif) |
| `dem.tif` | [Schenk & McKinnon elevation grid, 200 m](https://asc-astropedia.s3.us-west-2.amazonaws.com/Enceladus/Cassini/Enceladus_Cassini_DEM_global_200m_schenk2024.tif) |
| `thermal.jpg` | [PIA11696](https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia11/pia11696/PIA11696.jpg) |
| `hsp.dat` | [COUVIS_0021 HSP2007_297_16_59](https://pds-rings.seti.org/holdings/volumes/COUVIS_0xxx/COUVIS_0021/DATA/D2007_297/HSP2007_297_16_59.DAT) |
| `a640` | [NASA UVIS footprint movie](https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia13/pia13764/PIA13764_spotmovie20110304-640.mp4) |
| `hiss.mp4` | [NASA RPWS audio source](https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia13/pia13766/PIA13766_hiss20110414-640.mp4) |

## Data and interpretation

| Layer | Source | Treatment |
| --- | --- | --- |
| Camera mosaic | [PIA11680](https://science.nasa.gov/photojournal/map-of-enceladus-october-2009/), NASA/JPL/Space Science Institute | 2009 Cassini ISS mosaic with a Voyager image filling a gap. Border removed, resampled to 2560 × 1280 and tinted with synthetic light. |
| Infrared | [PIA24027](https://science.nasa.gov/photojournal/enceladus-in-the-infrared-map-view/), NASA/JPL-Caltech/University of Arizona/LPG/CNRS/University of Nantes/Space Science Institute | VIMS and ISS false-color composite resampled to 2048 × 1024 with mild limb shading. Red highlights fresher ice. Temperature needs separate CIRS observations. |
| Flybys | [PDS Atmospheres Node event summary](https://pds-atmospheres.nmsu.edu/data_and_services/atmospheres_data/Cassini_PDS3/logs/Enceladus_EventsTable.htm), 110818 reference trajectory v4 | Transcribed numbered E0–E22 rows into [CSV](public/flybys.csv), converting dates to ISO. The event dates and speeds set search windows for trajectory reconstruction. |

The opening 3D view maps observations onto a sphere. It does not measure elevation or simulate the Sun's actual position. Both mosaics combine multiple encounters and have uneven coverage. They support visual comparison, not precise change detection. The flight plan values can differ from reconstructed trajectories. For exact geometry, use [archived SPICE kernels](https://naif.jpl.nasa.gov/pub/naif/pds/data/co-s_j_e_v-spice-6-v1.0/cosp_1000/data/).

### More public observations

- [PDS Ring-Moon Systems](https://pds-rings.seti.org/cassini/) provides image, infrared and ultraviolet products. Look for ISS frames, VIMS spectral cubes, CIRS thermal spectra and UVIS starlight absorption.
- [INMS gas samples](https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=CO-S-INMS-3-L1A-U-V2.0) and [CDA grain signals](https://pds.nasa.gov/ds-view/pds/viewBundle.jsp?identifier=urn%3Anasa%3Apds%3Acassini_cda&version=1.0) probe the plume. Converting instrument signals into abundances requires calibration.
- [Gravity measurements and wobble](https://science.nasa.gov/mission/cassini/science/enceladus/) constrain models of the interior. [Webb NIRSpec](https://science.nasa.gov/asset/webb/enceladus-plume-webb-nirspec-and-cassini-image/) adds later observations of the water plume at a much larger scale.

## Run locally

Use Node 24. The public maps are included. To reproduce them separately, run `bash scripts/maps.sh` with curl and ImageMagick 6.

```sh
npm ci
npm run dev
```

## Verify and publish

```sh
npx playwright install chromium
npm run build
npm test
npx wrangler@4.158.0 pages deploy dist --project-name icy-worlds --branch main
SITE_URL=https://icy-worlds.pages.dev npm test
```

Use an authenticated Wrangler session with the personal Cloudflare account selected. This is a Pages Direct Upload project. A Git push alone does not deploy changes. Rebuild, test and deploy after each change.

Independent project. NASA and its partners have not endorsed this site. Self-hosted fonts are distributed under the [Anton](public/fonts/anton-license.txt) and [DM Sans](public/fonts/dm-sans-license.txt) Open Font Licenses.
