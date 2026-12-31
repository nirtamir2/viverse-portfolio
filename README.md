# The Atrium

An interactive portfolio for Nir Tamir. Three glass paths lead across a mountain lake to About, Projects and Contact. The index also includes the toolkit, experience, writing and talks.

## Run locally

Use Node 22.13+ and pnpm 10.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm test
pnpm build
pnpm preview
```

## Explore

Choose a landmark to travel to it and open its page. Click or tap the water to walk, drag to orbit, or use WASD and the arrow keys. Shift runs, Space jumps and E reads the nearby page. Touch devices have a joystick and jump button. Steering interrupts automatic travel. R or the compass returns to the atrium. Press I for the index, ? for help and Escape to dismiss a page or cancel a trip.

Tap Nir or press G to reveal a prism. Cross through the ring to change the sky and gravity. Both effects toggle and reset at home.

## Design and performance

- React handles navigation and the native reading dialog. The Three.js world loads separately. The full index works even if WebGL or the model fails to load.
- The avatar is baked from `public/avatar.vrm` and Viverse's animation clips. Open `/tools/bake.html` on the dev server and save its download over `public/traveler.glb` to regenerate it. Animation attribution is in `public/traveler-animation-LICENSE.txt`.
- World geometry and collision surfaces share the same coordinates. The controller substeps movement, limits catch-up after stalls and stops the renderer while hidden or reading.
- Glass steps use instancing. The lake, decks and steps share one reduced-resolution reflection pass. Resolution scales down during sustained slow frames, and idle rendering is capped near 30 fps.
- Reduced motion freezes the scenery at rest and opens landmark pages without automatic travel. Keyboard activation of a landmark also opens it immediately.
