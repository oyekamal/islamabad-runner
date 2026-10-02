import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const FILES = ['biker', 'ranger', 'props', 'pickups', 'scenery'];

/** Convert every PBR material into a cheap, bright Lambert material (mobile friendly, flat cartoon look). */
function simplifyMaterials(root) {
  const cache = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const out = mats.map((m) => {
      const ck = m.uuid + (o.geometry.attributes.color ? ':vc' : '');
      if (cache.has(ck)) return cache.get(ck);
      const hasVC = !!o.geometry.attributes.color;
      const baked = (m.name || '').startsWith('vc_');   // colour lives in the vertex colours
      const lm = new THREE.MeshLambertMaterial({
        vertexColors: hasVC,
        color: baked ? new THREE.Color(0xffffff) : (m.color ? m.color.clone() : new THREE.Color(0xffffff)),
        map: m.map || null,
        emissive: m.emissive ? m.emissive.clone().multiplyScalar(Math.min(1, m.emissiveIntensity || 1) * 0.6) : new THREE.Color(0),
        transparent: m.transparent,
        opacity: m.opacity,
        side: THREE.FrontSide,
      });
      lm.name = m.name;
      cache.set(ck, lm);
      return lm;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
}

export class Assets {
  constructor() {
    this.gltf = {};
    this.props = {};     // name -> template Object3D
  }

  async load(onProgress) {
    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    if (window.__DRACO_JS) {
      // single-file build: the JS decoder is inlined, hand it to the loader directly
      draco.setDecoderConfig({ type: 'js' });
      draco._loadLibrary = () => Promise.resolve(window.__DRACO_JS);
    } else {
      draco.setDecoderPath((window.__DRACO_PATH) || './draco/');
    }
    loader.setDRACOLoader(draco);
    let done = 0;
    await Promise.all(FILES.map((f) => new Promise((res, rej) => {
      loader.load((window.__MODEL_URLS && window.__MODEL_URLS[f]) || `models/${f}.glb`, (g) => {
        simplifyMaterials(g.scene);
        this.gltf[f] = g;
        done++;
        onProgress && onProgress(done / FILES.length);
        res();
      }, undefined, rej);
    })));
    // Billboard ad faces: GLTFLoader de-duplicates node names (billboard_screen, billboard_screen_1, ...),
    // so restore the exact name on every one. Each is a flat 8 x 3 m quad with 0..1 UVs (see README).
    this.gltf.scenery.scene.traverse((o) => {
      if (!o.isMesh || !/^billboard_screen/.test(o.name)) return;
      o.name = 'billboard_screen';
      const m = o.material.clone();
      m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.35;   // reads as a lit hoarding
      o.material = m;
    });
    // vista landmark drawn without fog (it is meant to be read from 300+ m down Jinnah Avenue)
    const ct = this.gltf.scenery.scene.getObjectByName('landmark_centaurus');
    if (ct) ct.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.fog = false; } });
    // The news boards are scaled 2.4x (Track.BILLBOARD), so the dark steel backing, frame and mast fill 2% of the frame and read
    // near-black (tools/qa/dark-probe.mjs, limit 1.5%). Lift them with a cloned material (the cache above shares materials).
    this.gltf.scenery.scene.traverse((b) => {
      if (!/^billboard_[0-9]$/.test(b.name)) return;
      b.traverse((o) => {
        if (!o.isMesh || o.name === 'billboard_screen') return;
        o.material = o.material.clone();
        if (o.material.emissive) o.material.emissive.setRGB(0.20, 0.21, 0.24);
      });
    });
    for (const f of ['props', 'pickups', 'scenery']) {
      for (const child of this.gltf[f].scene.children) {
        child.position.set(0, 0, 0);
        child.rotation.set(0, 0, 0);
        child.updateMatrix();
        this.props[child.name] = child;
      }
    }
  }

  /** Clone a static prop by name. */
  prop(name) {
    const t = this.props[name];
    if (!t) throw new Error('no prop ' + name);
    const c = t.clone(true);
    c.position.set(0, 0, 0);
    return c;
  }

  /** Instantiate a skinned character with its own mixer. */
  character(name) {
    const g = this.gltf[name];
    const root = skeletonClone(g.scene);
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const clip of g.animations) actions[clip.name] = mixer.clipAction(clip);
    return { root, mixer, actions, clips: g.animations };
  }
}
