# Icy Worlds design guide

This guide applies to every new page, chart and interaction. [Compare the four directions](https://icy-worlds.pages.dev/directions). Transit is the provisional preview while the owner chooses a palette.

## Visual language

Use the 1960s transparency overlays, strong lettering and simple silhouettes of [The Grand Tour by Invisible Creature for NASA/JPL-Caltech](https://www.jpl.nasa.gov/galleries/visions-of-the-future/#grid-127451-1) as the starting point. Draw original artwork. The Icy Worlds mark combines an icy ridge, a circular world and an orbit. Keep the proportions in `public/mark.svg`. Give the mark at least a quarter of its height in clear space.

| Direction | Paper | Ink | Action | Secondary | Highlight | Overlay | Graphic motif |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 01 Transit | #F6EAD3 | #201824 | #B52C27 | #047970 | #F2AA35 | #762451 | Broad overlapping tracks, dot terminals |
| 02 Eclipse | #101932 | #FFF2D7 | #FF9264 | #67D9DC | #FCC959 | #A28CD9 | Thin orbits, negative space, ice rim |
| 03 Glacier | #DEF2EF | #082F49 | #1949AE | #006F73 | #78D6BE | #6773CF | Angular ridges, fine horizontal rules |
| 04 Equinox | #3D1632 | #FFE8C2 | #FFB33F | #FF8781 | #FFD477 | #BD86C8 | Layered arcs, stepped bands of warm color |

Use the six variables in `themes.css` as the source of truth. Use ink on paper for text and paper on action for the primary button. Reserve highlight and overlay for illustration. Check normal text at 4.5:1 or better. Never use hue alone to communicate a selection.

## Composition and type

- Set destinations in Anton Regular, uppercase with tight spacing and 1.04 line height. Use DM Sans for every explanation, measurement and control. Keep paragraphs at 16–21 px with 1.5 line height. Use tabular numbers in changing readouts.
- Give each view one question, one main image and one next action. Use roughly 6% side margins. On phones, stack the title, map, controls and short explanation. Keep the controls within thumb reach. Check the layout at 320 px and 1440 px.
- Use rules and whitespace between sections. Keep labels near the objects they describe. Avoid enclosing the globe or each fact in a separate panel.
- Keep movement brief. Allow a single entrance and user-driven exploration. Respect reduced motion, provide visible keyboard focus and provide buttons for precision tasks.

## Evidence and voice

- Start with what a visitor can see. Use everyday words and short sentences. Put instrument names, source files and caveats one level deeper.
- Separate the art from the map. Rings and stars are decoration. Never place invented terrain, trajectory lines or instrument footprints on the data layer.
- Keep scientific colors independent of the brand. State the source, units and meaning of false color. Label estimates, planning data and models. Preserve instrument credits and keep original files traceable.
- Render on demand. Defer optional layers until requested. Maintain a usable fallback for browsers without WebGL.
