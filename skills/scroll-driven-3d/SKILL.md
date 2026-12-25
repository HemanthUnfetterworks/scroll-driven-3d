---
name: scroll-driven-3d
description: Plan, build and debug web pages where scrolling drives a 3D scene - a camera flying through sets, a product model that turns, moves or comes apart, or a GLB animation scrubbed by scroll. Use whenever someone wants a 3D model to move, rotate, zoom or change angle on scroll, an Apple-style product page, scrollytelling or an immersive three.js / React Three Fiber landing page, or asks how a site like that was made, even if they only say "make the 3D thing move when I scroll". Not for plain fade-in or parallax effects with no 3D, or for games with free camera control.
---

# Scroll-driven 3D

The whole technique is one idea: **scroll is a playhead, not a trigger.** Scroll position picks a
moment in a timeline you authored, and every frame draws that moment. Scrolling back plays it backwards.

```
scroll pixels → progress 0..1 → smoothing → fractional shot number (e.g. 3.4) → sample keyframes → render
```

Most of the quality comes from the shot list, lighting and pacing. The scroll code is about 60 lines.

## 1. Choose what moves

| The person wants | Move | Notes |
|---|---|---|
| To show one product from several angles | **The model**, or the camera around it | Moving the camera keeps light and shadow fixed to the object. Turning the model makes highlights slide over it, which suits glossy products. |
| To travel through places or chapters | **The camera** | One continuous world, several sets. |
| Parts opening, exploding, a character acting | **The model's own animation clip** | Animate in Blender, then scrub it with scroll. |
| A photoreal object nobody needs to interact with | **An image sequence or video**, no live 3D | Often looks better and is easier than real-time, but heavy to download. Say so if it fits. |

These combine: the starter moves the camera, turns the model and scrubs a clip on one timeline.

If the request leaves it open, ask at most: what is the subject, is there a model file (GLB), and what
should each stop tell the visitor? Otherwise choose and say what you chose.

## 2. Write the shot list before any code

List the stops in plain words first. Each needs a reason to exist:

```
0 Wide, whole product          "Meet it"
1 Low and close on the hinge   "Built to last"
2 Top-down, lid opens          "What's inside"
3 Pull back, three-quarter     Call to action
```

- 4-8 stops suit a product page. Long journeys can use 20 or more.
- Vary distance, height **and** lens. Shots that differ only by angle feel like a turntable.
- Lens (vertical field of view): 25-35° for product and calm shots, 40-50° for general use, 60-80° close and low for drama.
- Roll of 2-5° adds energy while travelling. Return to 0 at stops people read.
- Leave empty space in the frame where the words go, and plan that for phones too.
- Give each shot about 60-100vh of scroll. Less feels frantic, more feels broken.

## 3. Build it

Copy `assets/starter/` (`index.html`, `scroll3d.js`, `main.js`) and edit it. It needs no build step, runs from any
static server (not `file://`), and works in a section of an ordinary page. With a bundler, install
`three` from npm and drop the import map. Adapt to the project's existing stack instead of adding a second one.

Order of work, so mistakes surface while they are cheap:

1. Plain boxes, the shot list and scrolling. Get the movement right here.
2. The real model, scaled and centred.
3. Light, background, fog.
4. Words.
5. Effects (bloom, grain, depth of field), only if they still add something.

### Rules behind the starter

- **Real page scroll.** A tall section holds a `position: sticky` stage. Do not intercept the wheel: that breaks
  trackpads, keyboards, screen readers and scrollbars.
- **Smooth with time, not frames:** `value += (target - value) * (1 - Math.exp(-rate * dt))`. A fixed
  `* 0.1` per frame runs twice as fast on a 120 Hz screen. A rate of 2.5-5 feels heavy to snappy. Clamp `dt` to about 0.05 so a
  background tab does not jump on return.
- **Smooth once.** Adding Lenis or GSAP `scrub: 1` on top of this makes scrolling feel laggy.
- **Two curves for a camera:** one for position, one for the point it looks at. Interpolating rotation directly
  lets the subject drift out of frame.
- **Centripetal Catmull-Rom** (`new CatmullRomCurve3(points, false, 'centripetal')`). Other types can overshoot and
  loop when shots are unevenly spaced.
- **`getPoint(t)`, not `getPointAt(t)`.** `getPoint` gives each shot equal scroll however far apart shots are,
  which is what makes pacing feel edited. `getPointAt` gives constant speed and drags across long gaps.
- **Update the projection** (`camera.updateProjectionMatrix()`) whenever the field of view or aspect changes.
- **Never build state up from scroll events.** Compute everything from the current value, so jumping, reloading
  halfway and scrolling back all give the same picture.
- **Time-based motion is separate.** Wind, idle floating and spinning lights use a clock. Everything that tells the story uses scroll.

### Using a real model

- Use GLB. Compress it first:
  `npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp`
  (the starter already registers the meshopt decoder). Aim for under 2-3 MB and about 100k triangles for a hero object.
- Models arrive at any size and off-centre. The starter's `fit()` fixes both. Keep the model in a wrapper group and
  move the **wrapper**, so its own animation and the scroll movement do not fight.
- Metal looks black without an environment map. Set `scene.environment`.
- To scrub a clip: play the action, then call `mixer.setTime(p * clip.duration)` each frame. Keep `p` just under
  1, because a looping clip wraps to its first frame at exactly the end.
- Check the licence before using someone's model.

For fly-throughs, follow cameras, colour moods, many-chapter worlds, a debug map, React Three Fiber and GSAP,
read `references/recipes.md`.

## 4. Things to consider

**Is it worth it?** Live 3D costs load time, battery and accessibility work. If it only decorates, suggest something lighter.

**Words stay in HTML.** Canvas text cannot be selected, translated, searched or read aloud. Mark the canvas
`aria-hidden="true"` and make sure the page makes sense from the HTML alone.

**Reduced motion.** With `prefers-reduced-motion`, large camera moves can make people ill. The starter snaps
between finished shots instead of flying, and stops idle motion.

**Phones.**
- In portrait the same vertical field of view crops the sides. Widen it as the aspect drops (`fitFov` in the starter).
- Size the stage in `svh` so the address bar sliding away does not resize the canvas mid-scroll.
- Lower the pixel ratio cap, shadow size and particle count.

**Speed.**
- Cap the pixel ratio at 2 (1.5 on phones), and lower it when frames run long.
- Stop rendering while the section is off screen.
- Use `InstancedMesh` for anything repeated. Hide far-away sets.
- Compile before revealing (`renderer.compileAsync`), or the first scroll stutters.
- Each post-processing pass costs a full-screen draw. Transmission (real glass) and shadows are the usual culprits.

**Failure.** If WebGL or the model fails, show a still image or a clear message, never an endless loader.

**Originality.** When working from a reference site, take the technique and not its models, code, copy or look.

## 5. Check it by looking

Code that runs can still frame an empty sky. Expose a jump helper (the starter has `story.go(2.5)`) and
take a screenshot at **every shot and every midpoint**, on desktop and at about 375x812.

| You see | Likely cause |
|---|---|
| Subject hidden, or camera inside a wall | The curve between two good shots passes through something. Add a shot to steer it, or move the object. |
| Subject turns its back at the key moment | Camera and model both moved. Work out the angle between them at each stop. |
| Screen goes black at one angle | A shader produced NaN and bloom spread it. Clamp inputs to `pow`, `sqrt` and `normalize`. |
| Colours look grey or washed out | Tone mapping. ACES mutes colour; try `NeutralToneMapping` or `AgXToneMapping`. |
| Text unreadable in some shots | Put a soft tint behind it, or change ink colour per shot. Check every stop. |
| Black model | No environment map, or lights too weak. |
| Jerky with a mouse wheel, fine on trackpad | Smoothing missing or its rate too high. |
| Drifts long after scrolling stops | Smoothing rate too low, or applied twice. |
| Last shot never reached | Progress must divide by section height **minus one viewport**. |
| Sticky stage does not stick | An ancestor has `overflow: hidden` or `auto`. Use `overflow: clip`. |

Before calling it done:

- [ ] Every stop and midpoint looked at, on both sizes
- [ ] Fast scrolling, scrolling backwards, reloading halfway and resizing all behave
- [ ] Keyboard scrolling works and links are reachable
- [ ] Reduced motion checked
- [ ] No console errors, frame rate measured
- [ ] Told the person what was not tested, such as a real phone or Safari
