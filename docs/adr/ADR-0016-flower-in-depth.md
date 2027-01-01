# ADR-0016: The flower in depth

- **Status:** Accepted
- **Date:** 2027-01-01
- **Context LOOP:** 29
- **Amends:** ADR-0012 (one painter), ADR-0013 (flat look, glow only on Play), ADR-0015 (friends and scenes)

## Context

The owner asked for ten rendering effects to lift the look of the page: displacement map, clear coat, ambient
occlusion, HDRI sky, roughness map, planar reflection, particles, volumetric fog, motion blur and colour grading.

## Decision

- **Only the stage gets them.** Buttons, fields and cards stay flat, so controls remain plain and readable and
  the flower is the one rich thing on the page.
- **Our own WebGL 2 renderer** (`apps/web/src/viz/depth/`), about 11 kB compressed and loaded after the first
  drawing. Three.js would be many times larger, and most of these effects would need custom shaders anyway.

| Effect            | How                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------ |
| Displacement map  | A computed vein and swelling map moves the petal surface                             |
| Roughness map     | A second channel of that map: veins are duller than the skin between them            |
| Clear coat        | A second, glassy highlight over the petal, from its smooth shape                     |
| HDRI sky          | A half-float panorama made from the scene's colours, with a sun far brighter than 1  |
| Ambient occlusion | Screen-space, from the height of neighbouring petals                                 |
| Planar reflection | The flower drawn again through a mirrored camera; scene and friends are mirrored too |
| Particles         | Motes in the air and a spray from each ring as its note sounds                       |
| Volumetric fog    | A 9-step march through noise, thicker near the floor, shaded by the flower           |
| Motion blur       | Along each petal's own speed; sparks are stretched along their path                  |
| Colour grade      | Shadows lean to the top of the scene's sky, lights to its horizon                    |

- **It draws onto the existing 2D canvas**, over the painted scene. Names, layout and tests stay the same, and
  the video and pictures use it through the same call.
- **The flat flower stays** for devices without the means, the link preview server and the GIF, whose 255 colours
  would show bands.
- **On by default, with limits:** off with data saver, on phones with 2 GB of memory or less, and where drawing
  would fall to the processor. If playback is slow it gives up sharpness first, then depth. "3D flower" under
  Fine-tune overrides the first choice and is kept as `swara.depth` on the device.
- **Motion rules do not change:** it moves only on entrance and while the tune plays, and never with reduced
  motion.

## Consequences

- Petal outlines now exist twice, in `core/paint.ts` and in the petal shader. They must change together.
- The stage is 34 px taller when depth is on, to make room for the floor.
- Pixels differ between graphics chips. The model does not.
