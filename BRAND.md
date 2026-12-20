# Icy Worlds design guide

Use the **Eclipse composition (02)** with the **Glacier palette (03)** on every page, chart and interaction.

## Visual language

Use the 1960s transparency overlays, strong lettering and simple silhouettes of [The Grand Tour by Invisible Creature for NASA/JPL-Caltech](https://www.jpl.nasa.gov/galleries/visions-of-the-future/#grid-127451-1) as the starting point. Draw original artwork. The Icy Worlds mark combines an icy ridge, a circular world and an orbit. Keep the proportions in `public/mark.svg`. Give the mark at least a quarter of its height in clear space.

Frame each world with sparse stars. Leave open space around the title. Reserve lines near a moon for meaningful measurements and reconstructed paths. Draw spacecraft with the same crisp silhouettes, ink outlines and flat colors as the illustration of Saturn.

## Glacier palette

| Role | Variable | Color |
| --- | --- | --- |
| Ice background | `--paper` | #DEF2EF |
| Navy text and outlines | `--ink` | #082F49 |
| Cobalt actions and selections | `--accent` | #1949AE |
| Teal accents and chart marks | `--sea` | #006F73 |
| Mint highlights | `--highlight` | #78D6BE |
| Periwinkle overlays | `--overlay` | #6773CF |

Use the six variables in `themes.css` as the source of truth. Use ink on paper for text and paper on action for the primary button. Use highlight for the closest approach diamond on paper and illustrations. In dark sections, use paper text and a paper diamond on ink with mint controls. Check normal text at 4.5:1 or better. Never use hue alone to communicate a selection.

## Composition and type

- Set destinations in Anton Regular, uppercase with tight spacing and 1.04 line height. Use DM Sans for every explanation, measurement and control. Keep paragraphs at 16–21 px with 1.5 line height. Use tabular numbers in changing readouts.
- Give each view one question, one main image and one next action. Use roughly 6% side margins. On phones, stack the title, map, controls and short explanation. Keep the controls within thumb reach. Check the layout at 320 px and 1440 px.
- Use rules and whitespace between sections. Keep labels near the objects they describe. Avoid enclosing the globe or each fact in a separate panel.
- Keep the globe at a fixed scale. Change the viewing angle between passes. Stop the opening animation during manual exploration. Keep replay controls in the dedicated data sections. Label camera images and inferred 3D geometry separately. Respect reduced motion, provide visible keyboard focus and provide buttons for precision tasks.

## Evidence and voice

- Start with what a visitor can see. Use everyday words and short sentences. Put instrument names, source files and caveats one level deeper.
- Separate the art from the map. The close-up uses a short wake and a target-facing probe. The orbit view uses a thicker line for elapsed flight and an enlarged marker that faces Saturn. Never place invented terrain, trajectory lines or instrument footprints on the data layer.
- Keep scientific colors independent of the brand. State the source, units and meaning of false color. Label estimates, planning data and models. Cite observations with bracketed numbers that link to one ordered reference list at the bottom. Keep instrument credits and links to the original files there.
- Render only while the scene is visible. Stop the animation loop on pause and load the second map after the first. Maintain a usable fallback for browsers without WebGL.
