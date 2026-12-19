# Icy Worlds

Visualizations and analysis of public NASA data from deep space probes.

[Explore Enceladus](https://icy-worlds.pages.dev/) · [Design guide](BRAND.md)

The opening shows Enceladus and Cassini’s 23 numbered encounters in sequence, starting at the plume crossing E21 and wrapping from E22 to E0. Each 16-second pass has a fixed viewpoint, followed by a five-second turn. The visible and infrared maps crossfade at the same scale. A short wake marks the flight direction. A diamond marks closest approach.

Drag the globe, use the arrow keys, change layers or zoom to stop the automatic motion. Reset or press Home to return to the starting view. Reduced motion starts the scene still. The dropdown under **Around Saturn** includes all 23 flybys in chronological order and links back to the chosen pass on the globe.

## Reconstructed encounters

[Flight samples](flights.json) come from [NASA/JPL NAIF reconstructed spacecraft kernels](https://naif.jpl.nasa.gov/pub/naif/pds/data/co-s_j_e_v-spice-6-v1.0/cosp_1000/data/spk/). Each record identifies the kernel and time of minimum center distance. Positions are geometric kilometers relative to Enceladus in the rotating IAU_ENCELADUS frame. The renderer linearly interpolates two-second samples and projects them in the same camera frame as the 252 km sphere. The close-up omits the intervening Saturn orbits.

The enlarged [Cassini illustration](public/cassini.svg) faces the projected center of the moon to make the target clear. Its pointing is illustrative. The Saturn icon uses the projected moon-to-Saturn unit vector at closest approach. Its distance is compressed for legibility, its rings are stylized and it disappears when the viewer faces away from Saturn. The flyby dates do not date individual pixels of the global maps.

To reproduce the trajectory samples and packed mesh, install NumPy and SpiceyPy and run `python3 scripts/flight.py`. The script downloads the [listed SPKs](scripts/kernels.txt), planetary constants, leap seconds and NASA glTF into a temporary cache. The spacecraft mesh remains available as a standalone asset. The page loads only local data and needs no SPICE runtime. On browsers without WebGL the site uses a software sphere and the vector illustration.

## Three time scales

- [Around Saturn](https://icy-worlds.pages.dev/#orbit) shows one Saturn revolution per encounter, from one maximum distance to the next. Both tracks use geometric Saturn-centered positions projected onto Cassini’s orbital plane at closest approach. The moon’s line traces approximately one revolution near the encounter. The moving markers interpolate positions from the same clock. Symbols are enlarged and the probe faces Saturn in this view. The 32-second replay holds for 2.4 seconds at the encounter. Altitudes subtract a mean radius of 252 km, so local topography is excluded.
- [Magnetic field](https://icy-worlds.pages.dev/#magnetic) shows the calibrated one-second BTOTAL averages from [Cassini MAG, revolution 224](https://pds-ppi.igpp.ucla.edu/data/cassini-mag-cal/data-1sec-krtp/2015/15294_15308_224_FGM_KRTP_1S.xml). The window contains 241 consecutive samples centered on the bin nearest E21. The maximum was 337.410 nT at 15:22:38.5 UTC, 3.096 seconds before closest approach. The field arrows are drawn only along the measured track. The KRTP vector components are transformed into IAU_ENCELADUS coordinates using the Saturn-to-probe vector and Saturn’s pole at each timestamp. Tilt is the angle with the negative spin axis of the moon. The color scale saturates at 323 and 337 nT. The path interpolates between samples, with a direction arrow every 12 seconds and one for the selected second. The measurements do not describe a volume around the moon.
- [Where the ice erupts](https://icy-worlds.pages.dev/#plume) shows 49 ordered frames sampled from the [NASA/JPL-Caltech/Space Science Institute PIA17198 movie](https://science.nasa.gov/photojournal/changing-view-of-the-enceladus-plume/). This separate observation spans 6½ hours on May 10, 2015. The center crop preserves the full image height. Playback uses frame order without assigning acquisition times. Changing illumination accounts for most of the apparent brightening. These compressed images are for viewing only.

### 3D jet geometry

[Jet data](jets.json) contains the 98 entries with tilt and azimuth in Table 2 of [Porco, DiNino & Nimmo (2014)](https://doi.org/10.1088/0004-6256/148/3/45). Each row holds planetocentric latitude, Voyager west longitude, zenith angle, clockwise azimuth from north in degrees and fracture name. The model applies the [westward 3.5° mosaic shift](https://science.nasa.gov/photojournal/map-of-enceladus-december-2011/) and plots directions in the local up, east and north basis on a 252 km sphere. Positions, directions and registration have uncertainties. The equal-length fading rays encode neither speed nor observed jet height. The survey predates the 2015 movie and combines many dates. The movie slider deliberately controls the photographs alone.

Run `python3 scripts/observations.py /tmp/icy-cache` after generating the flyby samples. This requires NumPy, SpiceyPy and FFmpeg with WebP support. The script downloads mission files into the specified cache, then writes [the time series](public/observations.json) and [the frame sheet](public/plume.webp). Each trajectory row holds elapsed seconds, Cassini x and y, then Enceladus x and y in projected kilometers. The source kernels and full instrument archive stay outside the site.

## Data and interpretation

| Layer | Source | Treatment |
| --- | --- | --- |
| Camera mosaic | [PIA11680](https://science.nasa.gov/photojournal/map-of-enceladus-october-2009/), NASA/JPL/Space Science Institute | 2009 Cassini ISS mosaic with a Voyager image filling a gap. Border removed, resampled to 2560 × 1280 and tinted with synthetic light. |
| Infrared | [PIA24027](https://science.nasa.gov/photojournal/enceladus-in-the-infrared-map-view/), NASA/JPL-Caltech/University of Arizona/LPG/CNRS/University of Nantes/Space Science Institute | VIMS and ISS false-color composite resampled to 2048 × 1024 with mild limb shading. Red highlights fresher ice. Temperature needs separate CIRS observations. |
| Flybys | [PDS Atmospheres Node event summary](https://pds-atmospheres.nmsu.edu/data_and_services/atmospheres_data/Cassini_PDS3/logs/Enceladus_EventsTable.htm), 110818 reference trajectory v4 | Transcribed numbered E0–E22 rows into [CSV](public/flybys.csv), converting dates to ISO. Dots use log base 10 of range, spaced in encounter order. Six ranges are below 50 km. The minimum is 24.6 km at E5. |

The 3D view maps observations onto a sphere. It does not measure elevation or simulate the Sun's actual position. Both mosaics combine multiple encounters and have uneven coverage. They support visual comparison, not precise change detection. The flight plan values can differ from reconstructed trajectories. For exact geometry, use [archived SPICE kernels](https://naif.jpl.nasa.gov/pub/naif/pds/data/co-s_j_e_v-spice-6-v1.0/cosp_1000/data/).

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
