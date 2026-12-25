# Recipes

Read the part you need: [Fly through a door](#fly-through-a-door-or-portal) ·
[Many chapters](#a-world-with-many-chapters) · [Moods](#colour-moods) ·
[Follow camera](#follow-camera) · [Exploded view](#exploded-view) · [Mouse parallax](#mouse-parallax) ·
[Debug map](#debug-map) · [Effects](#effects) · [React Three Fiber](#react-three-fiber) · [GSAP](#gsap-scrolltrigger)

## Fly through a door or portal

Place at least three shots in a straight line: in front, in the opening, behind. With fewer, the curve bends
and clips the frame. Reduce mouse parallax to nearly zero there. Then check by numbers: sample the
path every 0.05 shots and print the distance from the centre of the opening. After passing through, give the
camera something to look at, or the reward is an empty horizon.

## A world with many chapters

- Put each set in its own group, about 100 units apart, along a gentle descending spiral. Fog hides the gaps.
- Write shots in the set's **local** coordinates and convert with `group.localToWorld()` after
  `updateMatrixWorld(true)`. You can then move a set without rewriting its shots.
- Turn each set to face the one before it, so +z always means "where you arrive from".
- Add one high, wide travelling shot between sets, looking at the next one.
- Store a `scene` number on every shot (travelling shots get 0.5, 1.5 and so on). It drives moods and
  visibility: show set `i` only while `Math.abs(scene - i) < 1.3`.

## Colour moods

Keep one settings object per set (sky colours, fog, light colour and power, exposure, bloom, text colour) and blend every
field using the fractional `scene` number. Match fog colour to the horizon, or distant objects show as cut-outs.
Blend colours as `THREE.Color`, never as hex numbers. Text colour should switch at the midpoint, not blend, because the
halfway colour has no contrast against anything.

## Follow camera

To chase something along a curve, store **distance along the track** in each shot:

1. Precompute a few thousand points, tangents and up vectors along the track. Carry the up vector forward from one sample to
   the next; Frenet frames flip suddenly on curves.
2. Rider = track position at distance L. Camera = rider - forward * back + up * lift + side * offset.
   Look at rider + forward * ahead.
3. Interpolate L monotonically, or the rider slides backwards between shots.
4. Blend from the authored camera to the follow camera over one shot with a 0-1 weight.

## Exploded view

Store each part's rest position and a direction, then set
`part.position = rest + direction * amount * smooth(start, end, s)`. Stagger `start` by part so they leave in order.
Pull the camera back at the same time, because the object gets bigger.

## Mouse parallax

Move the camera sideways along its own right and up axes, then `lookAt` the target again, so the subject stays centred.
Scale by distance to the target (about 3%) and ease it. Only for `pointerType === 'mouse'`, and
not with reduced motion.

## Debug map

Worth building for more than about eight shots. Render the scene a second time into a corner
(`setViewport`, `setScissor`, `setScissorTest`) with an orthographic camera, plus a tube along the path, a dot for each shot and
a cone for the camera. Put those guides on layer 1 and enable that layer only on the map camera.

## Effects

Order: render, bloom, `OutputPass` (tone mapping and colour conversion), then grain and vignette. Use a HalfFloat target with
`samples: 4`, since the canvas `antialias` option does nothing once a composer is used. For bloom, set the threshold
at 1 and make glowing materials brighter than 1, so white objects do not glow by accident. Keep grain under about 0.02.

## React Three Fiber

- Keep the same engine. Create `Track` and `ScrollProgress` once in `useMemo` / `useEffect`, call `dispose()` on unmount, and
  sample inside `useFrame((state, dt) => ...)`.
- Change objects through refs. Calling `setState` every frame re-renders React and will stutter.
- drei's `<ScrollControls>` and `useScroll()` are quick for a full-page piece, but they create their own scroll
  container, which gets in the way of an ordinary page and its anchor links.
- For a clip: `const { actions, mixer } = useAnimations(...)`, play it, set `action.paused = true`, then set
  `action.time` each frame.

## GSAP ScrollTrigger

Reasonable if the project already uses it, especially when DOM and 3D share a timeline. Animate **one** number and
sample the tracks from it:

```js
const play = { s: 0 };
gsap.to(play, { s: track.last, ease: 'none',
  scrollTrigger: { trigger: '#story', start: 'top top', end: 'bottom bottom', scrub: 1 } });
// each frame: pose(play.s)
```

`ease: 'none'` matters: an ease here distorts the pacing of the whole piece. Drop `ScrollProgress` in this case, so
smoothing happens once.
