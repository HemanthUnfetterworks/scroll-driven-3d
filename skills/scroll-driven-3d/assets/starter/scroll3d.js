// Reusable scroll engine: progress, smoothing and keyframe sampling.
import * as THREE from 'three';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

// How far the page has scrolled through `section`, from 0 to 1.
// Works for a whole page or for one tall section between ordinary content.
export class ScrollProgress {
  constructor(section, rate = 4) {
    this.section = section;
    this.rate = rate;
    this.read = () => { this.target = this.measure(); };
    addEventListener('scroll', this.read, { passive: true });
    addEventListener('resize', this.read);
    this.value = this.target = this.measure();
  }
  // The section is one viewport taller than the distance you can scroll through it.
  distance() { return Math.max(1, this.section.offsetHeight - this.section.firstElementChild.offsetHeight); }
  measure() { return clamp(-this.section.getBoundingClientRect().top / this.distance()); }
  update(dt) { return (this.value = damp(this.value, this.target, this.rate, dt)); }
  scrollTo(p, behavior = 'auto') {
    scrollTo({ top: scrollY + this.section.getBoundingClientRect().top + p * this.distance(), behavior });
  }
  dispose() {
    removeEventListener('scroll', this.read);
    removeEventListener('resize', this.read);
  }
}

// A list of keyframes, evenly spaced in scroll. [x, y, z] values follow a smooth
// curve that never stops; plain numbers ease in and out between keyframes.
export class Track {
  constructor(keys) {
    if (keys.length < 2) throw new Error('A track needs at least two keyframes');
    this.keys = keys;
    this.last = keys.length - 1;
    this.names = Object.keys(keys[0]);
    this.curves = {};
    this.out = {};
    for (const name of this.names) {
      const missing = keys.findIndex(k => k[name] === undefined);
      if (missing >= 0) throw new Error(`Keyframe ${missing} has no "${name}"`);
      if (!Array.isArray(keys[0][name])) continue;
      this.curves[name] = new THREE.CatmullRomCurve3(keys.map(k => new THREE.Vector3(...k[name])), false, 'centripetal');
      this.out[name] = new THREE.Vector3();
    }
  }
  // s is a fractional keyframe number: 2.5 is halfway between 2 and 3.
  sample(s) {
    s = clamp(s, 0, this.last);
    const i = Math.min(Math.floor(s), this.last - 1), t = smooth(0, 1, s - i);
    for (const name of this.names) {
      if (this.curves[name]) this.curves[name].getPoint(s / this.last, this.out[name]);
      else this.out[name] = lerp(this.keys[i][name], this.keys[i + 1][name], t);
    }
    return this.out;
  }
}

// Widen the vertical field of view on narrow screens so the subject still fits.
export function fitFov(fov, aspect, designedFor = 1.4) {
  const widen = Math.max(1, designedFor / aspect) ** .75;
  return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * widen));
}

// Centre a loaded model on the origin and scale its longest side to `size`.
export function fit(object, size = 2) {
  const wrapper = new THREE.Group();
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const longest = Math.max(...box.getSize(new THREE.Vector3()).toArray());
  object.position.sub(box.getCenter(new THREE.Vector3()));
  wrapper.add(object);
  wrapper.scale.setScalar(longest > 0 ? size / longest : 1);
  return new THREE.Group().add(wrapper);
}
