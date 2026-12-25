import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ScrollProgress, Track, clamp, smooth, damp, fitFov } from '../../skills/scroll-driven-3d/assets/starter/scroll3d.js';

// The shot list. Line 2 of each list describes the same moment.
const cameraShots = [
  { pos: [0, .1, 6.4],    look: [0, 0, 0],    fov: 22 }, // whole phone, calm
  { pos: [1.2, -1.1, 4.4], look: [0, .15, 0],  fov: 31 }, // low and close, at its back
  { pos: [0, .5, 7.6],    look: [0, 0, 0],    fov: 24 }, // apart, seen from the side
  { pos: [.5, 1.3, 3.5],  look: [0, .05, 0],  fov: 40 }, // in among the layers
  { pos: [0, 0, 6.2],     look: [0, 0, 0],    fov: 22 }, // whole again
];
const phoneShots = [
  { tilt: -4, turn: -26, roll: 6,  apart: 0 },
  { tilt: 6,  turn: 152, roll: -8, apart: 0 },
  { tilt: 14, turn: 62,  roll: 4,  apart: 1 },
  { tilt: 24, turn: 38,  roll: 0,  apart: 1.15 },
  { tilt: 0,  turn: 14,  roll: -3, apart: 0 },
];
const VH_PER_SHOT = 85;

function rounded(w, h, r, Kind = THREE.Shape) {
  const s = new Kind(), x = w / 2, y = h / 2;
  s.moveTo(0, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); s.lineTo(0, -y);
  return s;
}

/** A flat part with rounded corners and soft edges, centred on its own thickness. */
function slab(w, h, r, d, material, { hole, soft = .012 } = {}) {
  const shape = rounded(w - soft * 2, h - soft * 2, r - soft);
  if (hole) shape.holes.push(rounded(hole[0], hole[1], hole[2], THREE.Path));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(.001, d - soft * 2), bevelThickness: soft, bevelSize: soft, bevelSegments: 4, curveSegments: 20 });
  g.center();
  return new THREE.Mesh(g, material);
}

function buildPhone() {
  const make = (color, roughness, metalness = 0, more = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...more });
  const shell = make('#ff6b45', .42, .1, { clearcoat: .6, clearcoatRoughness: .3 });
  const steel = make('#ffc9b4', .24, 1), dark = make('#14161f', .5, .2), black = make('#07080c', .18, .3, { clearcoat: 1 });
  const board = make('#2f62d8', .5, .1), gold = make('#f3b843', .28, 1), cell = make('#2a2f45', .6, .1), chip = make('#0e1118', .35, .4);
  const phone = new THREE.Group(), layers = [];
  const layer = (rest, away, ...parts) => { const g = new THREE.Group(); g.add(...parts); phone.add(g); layers.push({ g, rest, away }); return g; };
  const at = (m, x, y, z = 0) => { m.position.set(x, y, z); return m; };
  const tube = (r, d, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, 48), m); c.rotation.x = Math.PI / 2; return c; };

  // The screen shows how far the page has been scrolled.
  const pic = document.createElement('canvas'); pic.width = 512; pic.height = 1060;
  const x = pic.getContext('2d'), map = new THREE.CanvasTexture(pic);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  let shown = -1;
  const draw = (p) => {
    const n = Math.round(p * 100); if (n === shown) return; shown = n;
    const g = x.createLinearGradient(0, 0, 200, 1060);
    g.addColorStop(0, '#1b1440'); g.addColorStop(.55, '#7a2f7c'); g.addColorStop(1, '#ff7a4d');
    x.fillStyle = g; x.fillRect(0, 0, 512, 1060);
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '700 190px "Bricolage Grotesque", system-ui, sans-serif'; x.fillText(n, 256, 560);
    x.font = '600 34px "Bricolage Grotesque", system-ui, sans-serif'; x.globalAlpha = .8; x.fillText('percent scrolled', 256, 625); x.globalAlpha = 1;
    x.lineCap = 'round'; x.lineWidth = 16; x.strokeStyle = '#ffffff33'; x.beginPath(); x.moveTo(96, 900); x.lineTo(416, 900); x.stroke();
    x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(96, 900); x.lineTo(96 + 320 * p, 900); x.stroke();
    map.needsUpdate = true;
  };
  const face = new THREE.ShapeGeometry(rounded(.9, 1.86, .125), 20), uv = face.attributes.uv, pt = face.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pt.getX(i) / .9 + .5, pt.getY(i) / 1.86 + .5);
  const picture = at(new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map, toneMapped: false })), 0, 0, .014);

  const glass = new THREE.MeshPhysicalMaterial({ color: '#dff3ff', roughness: .04, transparent: true, opacity: .26, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false });
  layer(.062, 1.05, slab(.95, 1.94, .15, .014, glass, { soft: .005 }));
  layer(.042, .68, slab(.93, 1.9, .14, .02, black, { soft: .006 }), picture);
  layer(0, .22, slab(1, 2, .17, .1, steel, { hole: [.94, 1.94, .145], soft: .016 }),
    at(slab(.022, .2, .01, .04, steel, { soft: .004 }), .506, .32), at(slab(.022, .13, .01, .04, steel, { soft: .004 }), -.506, .42));
  const chips = [[-.2, .1, .26, .26], [.14, .16, .2, .14], [.16, -.06, .15, .2], [-.24, -.15, .16, .1]].map(([a, b, w, h]) => at(slab(w, h, .02, .03, chip, { soft: .005 }), a, b + .5, .022));
  const pins = Array.from({ length: 9 }, (_, i) => at(slab(.024, .06, .005, .012, gold, { soft: .002 }), -.32 + i * .08, .235, .014));
  layer(.012, -.16, at(slab(.84, .8, .07, .02, board, { soft: .005 }), 0, .5), ...chips, ...pins);
  const coil = [.27, .235, .2, .165].map((r) => at(new THREE.Mesh(new THREE.TorusGeometry(r, .008, 10, 72), gold), 0, -.42, -.03));
  layer(-.006, -.55, at(slab(.78, .92, .06, .045, cell, { soft: .012 }), 0, -.42), ...coil);
  const lens = (a, b) => [at(tube(.125, .05, steel), a, b, -.035), at(tube(.103, .056, black), a, b, -.036), at(tube(.045, .06, make('#28305e', .08, .6, { clearcoat: 1 })), a, b, -.037)];
  layer(-.052, -1.02, slab(.985, 1.985, .165, .03, shell), at(slab(.38, .7, .17, .03, shell), .25, .56, -.022), ...lens(.25, .73), ...lens(.25, .41));
  dark.dispose();

  return { phone, draw, apart(k) { for (const l of layers) l.g.position.z = l.rest + l.away * k; } };
}

/**
 * root: a tall element whose first child is the sticky stage, with a canvas and [data-from][data-to] captions inside.
 * Returns a function that stops everything.
 */
export function mountPhone(root) {
  const stage = root.firstElementChild, canvas = stage.querySelector('canvas'), captions = [...stage.querySelectorAll('[data-from]')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const camera = new Track(cameraShots), motion = new Track(phoneShots);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene(), room = new THREE.PMREMGenerator(renderer);
  scene.environment = room.fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .75;
  const sun = new THREE.DirectionalLight('#fff0dd', 2.4); sun.position.set(3, 5, 5);
  const rim = new THREE.DirectionalLight('#8fd8ff', 2); rim.position.set(-5, 1, -4);
  scene.add(sun, rim);
  const view = new THREE.PerspectiveCamera(30, 1, .05, 60);
  const { phone, draw, apart } = buildPhone();
  scene.add(phone);

  let ratio = Math.min(devicePixelRatio, innerWidth < 700 ? 1.5 : 2);
  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); view.aspect = w / h;
    // Leave room for the words: beside the phone on wide screens, above it on tall ones.
    if (w > h * .95) view.setViewOffset(w, h, -w * .17, 0, w, h); else view.setViewOffset(w, h, 0, -h * .13, w, h);
  };
  const sizes = new ResizeObserver(size); sizes.observe(stage); size();

  const scroll = new ScrollProgress(root, 4.5), mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const move = (e) => { if (e.pointerType === 'mouse' && !calm.matches) { mouse.tx = e.clientX / innerWidth - .5; mouse.ty = e.clientY / innerHeight - .5; } };
  addEventListener('pointermove', move, { passive: true });

  function pose(s) {
    const c = camera.sample(s), m = motion.sample(s), rad = THREE.MathUtils.degToRad;
    view.position.copy(c.pos); view.lookAt(c.look);
    view.fov = view.aspect > .95 ? fitFov(c.fov, view.aspect) : fitFov(c.fov * 1.24, view.aspect, .8); view.updateProjectionMatrix();
    phone.rotation.set(rad(m.tilt + mouse.y * 9), rad(m.turn + mouse.x * 14), rad(m.roll));
    apart(m.apart); draw(s / camera.last);
    for (const el of captions) {
      const from = +el.dataset.from, to = +el.dataset.to;
      const o = (from <= 0 ? 1 : smooth(from - .22, from, s)) * (to >= camera.last ? 1 : 1 - smooth(to - .22, to, s));
      el.style.opacity = o; el.style.visibility = o > .01 ? 'visible' : 'hidden';
      el.style.transform = calm.matches ? '' : `translateY(${(s < (from + to) / 2 ? 1 - o : o - 1) * 22}px)`;
    }
  }

  let before = 0, slow = 0, count = 0;
  const frame = (now) => {
    const raw = (now - before) / 1000, dt = clamp(raw, 0, .05); before = now;
    scroll.update(dt); mouse.x = damp(mouse.x, mouse.tx, 4, dt); mouse.y = damp(mouse.y, mouse.ty, 4, dt);
    pose(calm.matches ? Math.round(scroll.target * camera.last) : scroll.value * camera.last);
    renderer.render(scene, view);
    if (raw < .25) { slow += raw; count++; }
    if (slow > 1.5) { if (slow / count > 1 / 40 && ratio > .75) { ratio = Math.max(.75, ratio - .25); size(); } slow = count = 0; }
  };
  pose(scroll.value * camera.last); renderer.render(scene, view); root.classList.add('on');
  const seen = new IntersectionObserver(([e]) => { before = performance.now(); renderer.setAnimationLoop(e.isIntersecting ? frame : null); });
  seen.observe(root);

  return () => {
    seen.disconnect(); sizes.disconnect(); scroll.dispose(); removeEventListener('pointermove', move);
    renderer.setAnimationLoop(null); root.classList.remove('on');
    scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
    scene.environment.dispose(); room.dispose(); renderer.dispose();
  };
}

export const height = `calc(${(cameraShots.length - 1) * VH_PER_SHOT}vh + 100svh)`;
