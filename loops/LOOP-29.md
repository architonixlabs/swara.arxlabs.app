# LOOP 29: The flower in depth

> LOOPS cycle: **L**ocate · **O**utline · **O**perate · **P**rove · **S**eal

## Locate

**Goal.** Lift the look of the page with ten rendering effects the owner named (ADR-0016).

**Acceptance.** All ten visible on the stage; controls stay plain; links, tunes and exports still work; weak
devices keep the flat flower; gate green.

## Outline

One WebGL 2 renderer that paints onto the stage's own canvas, with the flat painter as the fallback.

## Operate

- Core: `flowerMoment` (the pose both painters share) and a `garden` painter for the greeting card.
- Web: `viz/depth/` (renderer, shaders, computed maps, loader), the "3D flower" choice, and the video and pictures.

## Prove

- Seen on a real graphics chip in the garden, Diwali, New Year and Holi scenes. That showed five faults, all
  fixed: a drifting heart letter, hard-ended marks, fog that hid the friends in Holi, white petals without
  detail, and lumpy petals in dense flowers.
- Codex reviewed the renderer and found eight faults, all fixed. The worst: no fallback when the chip has no room,
  loading stuck for good when the chip is lost while shaders compile, and a sky kept from one picture colouring the
  next. Its savings were taken too: fog at a quarter of the size, fewer reads in the last pass.
- `e2e/depth.spec.ts`: on and off, no room, lost while loading, saving beside the page, same words same picture, graphics chip lost and returned, no WebGL, and the
  fit and accessibility at three sizes.

## Seal

See CHANGELOG, Unreleased. Open: a check on a mid-range Android phone.
