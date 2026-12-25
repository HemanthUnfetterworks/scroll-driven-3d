import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ScrollProgress, Track, clamp, smooth, fit, fitFov } from './scroll3d.js';

// ---------- Edit this part ----------

const MODEL_URL = '';        // e.g. 'product.glb'. Empty shows a placeholder box.
const VH_PER_SHOT = 90;      // scroll distance for each shot
const BACKGROUND = '#cfe0dd';

// Both lists need the same length: line 2 of each describes the same moment.
// The model is centred on 0,0,0 and its longest side is 2 units, measured before its
// animation plays. If it grows when it opens, leave room in those shots.
const cameraShots = [
  { pos: [0, 1.2, 7],      look: [0, 0, 0],    fov: 32 },
  { pos: [2.6, -.6, 2.9],  look: [0, .1, 0],   fov: 58 },
  { pos: [-1.6, 4, 4],     look: [0, .6, 0],   fov: 44 },
  { pos: [-3.4, 2.6, 6.4], look: [0, .8, 0],   fov: 36 },
];
// turn is in degrees. clip is how far through the model's animation to be, 0 to 1.
const modelShots = [
  { place: [0, 0, 0],  turn: 0,   clip: 0 },
  { place: [0, 0, 0],  turn: 60,  clip: 0 },
  { place: [0, 0, 0],  turn: 0,   clip: 1 },
  { place: [.6, 0, 0], turn: -30, clip: 1 },
];

// ---------- Engine ----------

const section = document.getElementById('story');
const stage = document.getElementById('stage');
const canvas = stage.querySelector('canvas');
const message = document.getElementById('message');
const captions = [...stage.querySelectorAll('.caption')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

async function loadModel() {
  if (!MODEL_URL) return placeholder();
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene, animations } = await loader.loadAsync(MODEL_URL);
  return { object: scene, clips: animations };
}

async function start() {
  const camera = new Track(cameraShots), motion = new Track(modelShots);
  if (camera.last !== motion.last) throw new Error('cameraShots and modelShots must have the same length');
  section.style.height = `calc(${camera.last * VH_PER_SHOT}vh + 100svh)`;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACKGROUND);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .6;
  const sun = new THREE.DirectionalLight('#fff1dc', 2.5);
  sun.position.set(3, 6, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(1024);
  sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
  scene.add(sun);
  const view = new THREE.PerspectiveCamera(35, 1, .05, 100);

  message.textContent = 'Loading the 3D model';
  const { object, clips } = await loadModel();
  object.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  const model = fit(object);
  scene.add(model);
  const mixer = clips.length ? new THREE.AnimationMixer(object) : null;
  if (mixer) mixer.clipAction(clips[0]).play();
  const clipLength = clips[0]?.duration ?? 0;

  let ratio = Math.min(devicePixelRatio, innerWidth < 700 ? 1.5 : 2);
  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    view.aspect = w / h;
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  const scroll = new ScrollProgress(section, 4);

  // The whole picture depends only on s, so any moment can be drawn in any order.
  function pose(s) {
    const c = camera.sample(s), m = motion.sample(s);
    view.position.copy(c.pos);
    view.lookAt(c.look);
    view.fov = fitFov(c.fov, view.aspect);
    view.updateProjectionMatrix();
    model.position.copy(m.place);
    model.rotation.y = THREE.MathUtils.degToRad(m.turn);
    // Just short of the end: a looping clip jumps back to its first frame there.
    mixer?.setTime(clamp(m.clip, 0, .9999) * clipLength);
    for (const el of captions) {
      const from = +el.dataset.from, to = +el.dataset.to;
      const o = (from <= 0 ? 1 : smooth(from - .3, from, s)) * (to >= camera.last ? 1 : 1 - smooth(to - .3, to, s));
      el.style.opacity = o;
      el.style.visibility = o > .01 ? 'visible' : 'hidden';
    }
  }

  let before = 0, slow = 0, count = 0;
  function frame(now) {
    const raw = (now - before) / 1000;
    before = now;
    scroll.update(clamp(raw, 0, .05));
    // Reduced motion: cut between finished shots instead of flying.
    pose(calm.matches ? Math.round(scroll.target * camera.last) : scroll.value * camera.last);
    renderer.render(scene, view);
    if (raw < .25) { slow += raw; count++; }
    if (slow > 1.5) { // one-way drop in resolution on slow devices
      if (slow / count > 1 / 40 && ratio > .75) { ratio = Math.max(.75, ratio - .25); resize(); }
      slow = count = 0;
    }
  }

  pose(scroll.value * camera.last);
  await renderer.compileAsync(scene, view);
  renderer.render(scene, view);
  message.textContent = '';
  // Render only while the section is on screen.
  new IntersectionObserver(([e]) => {
    before = performance.now();
    renderer.setAnimationLoop(e.isIntersecting ? frame : null);
  }).observe(section);

  // For checking shots from the console: story.go(1.5)
  window.story = {
    camera, motion, scroll, view, model, renderer,
    go(s) { scroll.scrollTo(s / camera.last); scroll.read(); scroll.value = scroll.target; },
  };
}

// A box whose lid opens and a ball rises, so clip scrubbing can be seen without a file.
function placeholder() {
  const object = new THREE.Group();
  const card = new THREE.MeshStandardMaterial({ color: '#1f6f78', roughness: .5 });
  const add = (w, h, d, x, y, z, parent = object) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), card);
    m.position.set(x, y, z);
    parent.add(m);
  };
  add(2, .1, 2, 0, 0, 0);
  add(2, 1.2, .1, 0, .6, .95); add(2, 1.2, .1, 0, .6, -.95);
  add(.1, 1.2, 1.8, .95, .6, 0); add(.1, 1.2, 1.8, -.95, .6, 0);
  const lid = new THREE.Group();
  lid.name = 'lid';
  lid.position.set(0, 1.25, -1);
  add(2.1, .12, 2.1, 0, 0, 1, lid);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.5, 48, 32), new THREE.MeshStandardMaterial({ color: '#f2b63c', metalness: 1, roughness: .2 }));
  ball.name = 'ball';
  ball.position.y = .6;
  object.add(lid, ball);
  const turn = a => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a).toArray();
  const clip = new THREE.AnimationClip('open', 2, [
    new THREE.QuaternionKeyframeTrack('lid.quaternion', [0, 1.2, 2], [...turn(0), ...turn(-1.9), ...turn(-1.9)]),
    new THREE.VectorKeyframeTrack('ball.position', [0, .8, 2], [0, .6, 0, 0, .6, 0, 0, 1.75, 0]),
  ]);
  return { object, clips: [clip] };
}

start().catch(error => {
  console.error(error);
  message.textContent = 'The 3D view could not load. The rest of the page still works.';
  section.style.height = 'auto';
  // Without 3D, show the words as an ordinary list.
  stage.style.cssText = 'position: static; height: auto; padding: 2rem;';
  canvas.hidden = true;
  canvas.style.display = 'none';
  for (const el of captions) el.style.cssText = 'position: static; opacity: 1; visibility: visible; margin: 2rem 0;';
});
