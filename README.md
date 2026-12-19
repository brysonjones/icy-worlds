# Icy Worlds

Visualizations and analysis of public NASA data from deep space probes.

[Explore Enceladus](https://icy-worlds.pages.dev/) · [Compare brand directions](https://icy-worlds.pages.dev/directions) · [Design guide](BRAND.md)

Rotate the moon by dragging or with the arrow keys. Zoom with + and − and press Home to reset. Switch layers to compare surface features. The data library links to the underlying science, and the flyby chart compares the 23 numbered encounters.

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
