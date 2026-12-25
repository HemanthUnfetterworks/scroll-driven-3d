# Scroll-driven 3D

**Make a 3D model turn, fly or come apart as people scroll.**

A free, open source skill for Claude Code, Codex, Gemini CLI and other AI coding tools. It teaches them to plan, build and debug web pages where the scroll position drives a three.js scene, and gives them a small starter to build on.

![A phone turns, comes apart and goes back together as the page scrolls](docs/preview.jpg)

These pictures are the example in [`examples/phone`](examples/phone), built with the skill's own scroll code. [See it live](https://unfetterworks.com/skills#scroll-3d), or read [more about it](https://unfetterworks.com/skills/scroll-driven-3d).

## Install

**Claude Code**, as a plugin:

```
/plugin marketplace add HemanthUnfetterworks/scroll-driven-3d
/plugin install scroll-driven-3d@scroll-driven-3d
```

**Any tool that reads skills** (`SKILL.md`): copy the folder.

```
git clone https://github.com/HemanthUnfetterworks/scroll-driven-3d
mkdir -p ~/.claude/skills ~/.agents/skills
cp -r scroll-driven-3d/skills/scroll-driven-3d ~/.claude/skills/      # Claude Code
cp -r scroll-driven-3d/skills/scroll-driven-3d ~/.agents/skills/      # Codex, Gemini CLI, Copilot CLI and others
```

**Any other model:** give it the folder and say "Read `skills/scroll-driven-3d/SKILL.md` and follow it."

## Use

Ask in your own words:

> Make my 3D model turn and come apart as people scroll.

> Add a section where the camera flies around `chair.glb`, with four stops and a line of text at each.

> The camera on my scroll page jerks with a mouse wheel. Find out why.

## The idea

Scroll is a playhead, not a trigger. The scroll position picks a moment in a timeline you wrote, and every frame draws that moment. So scrolling back plays it backwards, and reloading halfway shows the right picture.

## What is in the box

- **`SKILL.md`**: what to move, how to write a shot list, the rules that keep it smooth, phones, reduced motion, speed, and a table of what usually goes wrong
- **`assets/starter`**: a page that works as it is, with no build step. Put in your GLB file and edit two lists of shots
- **`references/recipes.md`**: doors and portals, long journeys, follow cameras, exploded views, React Three Fiber, GSAP

## Run the example

```
npx serve .
```

Then open `/examples/phone/` or `/skills/scroll-driven-3d/assets/starter/`. Both load three.js 0.170 from a CDN, so you need to be online.

## Want a whole site instead?

[Storyworld](https://github.com/HemanthUnfetterworks/storyworld) reads your project, finds its story and builds the full 3D page for you.

## Licence

MIT. three.js is by the three.js authors, also MIT.
