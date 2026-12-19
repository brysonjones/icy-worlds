# Icy Worlds

Visualizations and analysis of public NASA data from deep space probes.

[Explore Enceladus](https://icy-worlds.pages.dev/) · [Design guide](BRAND.md)

The homepage replays four separate flybys on a 76-second loop. Each pass lasts 16 seconds at a fixed viewpoint, followed by a three-second turn to the next encounter. Only the visitor controls zoom. The visible and infrared maps crossfade at the same scale.

A short wake shows the last few seconds of flight. **See full orbit** follows the selected encounter out to Saturn. A mint diamond marks the instant of minimum distance from the center of Enceladus. The countdown gives mission seconds relative to that moment.

Pause the tour or drag its timeline to inspect a moment. Dragging the globe, using the arrow keys, choosing a layer or zooming pauses playback. Press Home to reset to the opening view. Choose **Inspect Cassini** to rotate and zoom the spacecraft separately. With reduced motion enabled the tour starts paused.

## Reconstructed encounters

| Pass | Closest approach (UTC) | Window | Replay speed |
| --- | --- | --- | --- |
| E21 | 2015-10-28 15:22:41 | ±48 s | 6× |
| E12 | 2010-11-30 11:53:59 | ±64 s | 8× |
| E17 | 2012-03-27 18:30:09 | ±48 s | 6× |
| E5 | 2008-10-09 19:06:39 | ±24 s | 3× |

[Flight samples](flights.json) come from [NASA/JPL NAIF reconstructed spacecraft kernels](https://naif.jpl.nasa.gov/pub/naif/pds/data/co-s_j_e_v-spice-6-v1.0/cosp_1000/data/spk/). Each record identifies the kernel and time of minimum center distance. Positions are geometric kilometers relative to Enceladus in the rotating IAU_ENCELADUS frame. The renderer linearly interpolates two-second samples and projects them in the same camera frame as the 252 km sphere. The close-up omits the intervening Saturn orbits.

The enlarged [Cassini illustration](public/cassini.svg) faces the projected center of the moon to make the target clear. Its pointing is illustrative. The separate 3D viewer renders the [NASA VTAD model](https://science.nasa.gov/resource/cassini-3d-model/) in the same flat palette. The flyby dates do not date individual pixels of the global maps.

To reproduce the trajectory samples and packed mesh, install NumPy and SpiceyPy and run `python3 scripts/flight.py`. The script downloads the four SPKs, planetary constants, leap seconds and NASA glTF into a temporary cache. No SPICE package or remote data fetch is required at runtime. On browsers without WebGL the site uses a software sphere and the vector illustration.

## Three time scales

- [Around Saturn](https://icy-worlds.pages.dev/#orbit) shows one Saturn revolution per encounter, from one maximum distance to the next. Both tracks use geometric Saturn-centered positions projected onto Cassini’s orbital plane at closest approach. The moon’s line traces approximately one revolution near the encounter. The moving markers interpolate positions from the same clock. Symbols are enlarged and the probe faces Saturn in this view. The 32-second replay holds for 2.4 seconds at the encounter. Altitudes subtract a mean radius of 252 km, so local topography is excluded.
- [Magnetic field](https://icy-worlds.pages.dev/#magnetic) shows the calibrated one-second BTOTAL averages from [Cassini MAG, revolution 224](https://pds-ppi.igpp.ucla.edu/data/cassini-mag-cal/data-1sec-krtp/2015/15294_15308_224_FGM_KRTP_1S.xml). The window contains 241 consecutive samples centered on the bin nearest E21. The maximum was 337.410 nT at 15:22:38.5 UTC, 3.096 seconds before closest approach. Timing alone cannot establish a cause.
- [Ice in the sunlight](https://icy-worlds.pages.dev/#plume) shows 49 ordered frames sampled from the [NASA/JPL-Caltech/Space Science Institute PIA17198 movie](https://science.nasa.gov/photojournal/changing-view-of-the-enceladus-plume/). This separate observation spans 6½ hours on May 10, 2015. The center crop preserves the full image height. Playback uses frame order without assigning acquisition times. Changing illumination accounts for most of the apparent brightening. These compressed images are for viewing only.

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
