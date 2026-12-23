# The Sundered Orb

An interactive globe of an original patchwork planet: 41 clashing regions, drawn
in an inked, painted comic-book style. Built with Next.js, TypeScript and
three.js (through React Three Fiber).

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # checks the generated map
npm run lint
npm run build
```

## Using it

Drag to spin, scroll or pinch to zoom, and hover to see a region's name. Click a
region, or pick one from the list, to fly there and read about it. Every region
can also be reached by keyboard through the list, and Escape closes the details.

## Changing it

- `src/world/domains.ts`: names, rulers, terrain, colours and text for each region.
- `src/world/geometry.ts`: where regions sit and how borders bend. Change `SEED`
  for a new map, then run the tests to confirm every region is still usable.
- `src/world/shaders.ts`: the ink, halftone, hatching and terrain drawing.
  Its `warp` function must match the one in `geometry.ts`, or clicks near borders
  will pick the wrong region.
- `src/components/`: the globe, list and detail panel.
