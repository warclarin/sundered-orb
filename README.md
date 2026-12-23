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

Drag to spin and scroll or pinch to zoom. Names and numbers are written on the
globe, and more names appear as you zoom in. Click a region, or pick one from the
numbered list, to fly there and read about it. "Show flat map" unrolls the globe. Every region
can also be reached by keyboard through the list, and Escape closes the details.

## Changing it

- `src/world/domains.ts`: names, rulers, terrain, colours and text for each region.
- `src/world/geometry.ts`: where regions sit and how borders bend. Change `SEED`
  for a new map, then run the tests to confirm every region is still usable.
- `src/world/shaders.ts`: the ink, halftone, hatching and terrain drawing.
  Its `warp` function must match the one in `geometry.ts`, or clicks near borders
  will pick the wrong region.
- `src/components/`: the globe, list and detail panel.

## Credits

Inspired by the patchwork-planet idea in Marvel's *Secret Wars* (2015). This is an
unofficial fan-made project with its own world, regions and artwork. It is not
affiliated with or endorsed by Marvel. To read about the original, visit
[Battleworld on the Marvel Database wiki](https://marvel.fandom.com/wiki/Battleworld_(Latverion)).
