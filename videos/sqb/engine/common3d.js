// Outils 3D communs (Three.js): avatars blocky, briques à plots, étiquettes, particules déterministes, post-effets.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
export {THREE};

export const W = 1080, H = 1920;
export function rgb(c) { return new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace); }

// PRNG déterministe
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

export function setup({bloom = 0.9, radius = 0.5, threshold = 0.8, bg = 0x6aa8ff, fog = null} = {}) {
  const r = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
  r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
  document.body.appendChild(r.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
  if (fog) scene.fog = new THREE.Fog(fog[0], fog[1], fog[2]);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 400);
  const comp = new EffectComposer(r); comp.addPass(new RenderPass(scene, cam));
  comp.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), bloom, radius, threshold)); comp.addPass(new OutputPass());
  return {r, scene, cam, comp, grab: () => { comp.render(); return r.domElement.toDataURL('image/jpeg', 0.93); }};
}

// ciel en dégradé
export function skyTexture(top = '#3b7bff', bot = '#bfe3ff') {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const studGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.12, 16);
// brique à plots: w x h x d, plots sur la face +Y (ou +Z si face='front')
export function brick(w, h, d, color, {studs = true, face = 'top', emissive = 0x000000, ei = 0, rough = 0.45, step = 0.5} = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({color, roughness: rough, metalness: 0.0, emissive, emissiveIntensity: ei});
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.castShadow = b.receiveShadow = true; g.add(b);
  if (studs) {
    const [A, B] = face === 'top' ? [w, d] : [w, h];
    const na = Math.max(1, Math.round(A / step)), nb = Math.max(1, Math.round(B / step));
    const inst = new THREE.InstancedMesh(studGeo, mat, na * nb); const m = new THREE.Matrix4(); let k = 0;
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
      const a = -A / 2 + (i + 0.5) * A / na, bb = -B / 2 + (j + 0.5) * B / nb;
      if (face === 'top') m.makeTranslation(a, h / 2 + 0.06, bb);
      else { m.makeRotationX(Math.PI / 2); m.setPosition(a, bb, d / 2 + 0.06); }
      inst.setMatrixAt(k++, m);
    }
    inst.castShadow = true; g.add(inst);
  }
  g.userData.mat = mat; return g;
}

function faceTexture(skin) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = skin; g.fillRect(0, 0, 128, 128); g.fillStyle = '#141428';
  g.fillRect(36, 40, 14, 24); g.fillRect(78, 40, 14, 24);
  g.lineWidth = 9; g.strokeStyle = '#141428'; g.beginPath(); g.arc(64, 70, 26, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// avatar blocky: hauteur ~2 unités, origine au centre du torse. Renvoie {group, armL, armR, legL, legR}
export function avatar(shirt, pants, skin = [245, 205, 48]) {
  const g = new THREE.Group();
  const M = c => new THREE.MeshStandardMaterial({color: rgb(c), roughness: 0.5});
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };
  const ms = M(skin), msh = M(shirt), mp = M(pants);
  g.add(box(0.8, 0.8, 0.4, msh, 0, 0, 0));
  const pivot = (x, y, mesh) => { const p = new THREE.Group(); p.position.set(x, y, 0); mesh.position.y -= y; mesh.position.x -= x; p.add(mesh); g.add(p); return p; };
  const armL = pivot(-0.6, 0.35, box(0.38, 0.8, 0.4, ms, -0.6, 0, 0));
  const armR = pivot(0.6, 0.35, box(0.38, 0.8, 0.4, ms, 0.6, 0, 0));
  const legL = pivot(-0.2, -0.4, box(0.39, 0.8, 0.4, mp, -0.2, -0.8, 0));
  const legR = pivot(0.2, -0.4, box(0.39, 0.8, 0.4, mp, 0.2, -0.8, 0));
  const ft = faceTexture('#' + rgb(skin).getHexString());
  const hm = [ms, ms, ms, ms, new THREE.MeshStandardMaterial({map: ft, roughness: 0.5}), ms];
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.56), hm); head.position.y = 0.72; head.castShadow = true; g.add(head);
  const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 16), ms); stud.position.y = 1.08; g.add(stud);
  return {group: g, armL, armR, legL, legR, head};
}

// étiquette texte (sprite toujours face caméra)
export function label(text, bg = '#ffffff', fg = '#141428', scale = 0.9) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = bg; g.strokeStyle = '#141428'; g.lineWidth = 12;
  const r = 40; g.beginPath(); g.roundRect(10, 10, 236, 140, r); g.fill(); g.stroke();
  g.fillStyle = fg; g.font = '900 104px Inter, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = '#141428'; if (fg !== '#141428') g.strokeText(text, 128, 86); g.fillText(text, 128, 86);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, depthTest: false})); s.scale.set(scale * 1.6, scale, 1); s.renderOrder = 10; return s;
}
export function textPlane(text, color = '#ffffff', w = 2, h = 1, font = 120) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.font = `900 ${font}px Inter, Arial Black, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 18; g.strokeStyle = '#141428'; g.strokeText(text, 256, 132); g.fillStyle = color; g.fillText(text, 256, 132);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: t, transparent: true, toneMapped: false}));
}

// Particules déterministes: chaque "burst" = {t0, pos, n, speed, up, colors, life, size, gravity, seed, spin}
// Les positions sont calculées analytiquement à chaque image (aucun état), donc rendu reproductible.
export class Bursts {
  constructor(scene, cap = 4000, emissive = true) {
    this.list = []; this.cap = cap;
    const mat = new THREE.MeshStandardMaterial({roughness: 0.4, emissive: 0xffffff, emissiveIntensity: emissive ? 0.0 : 0});
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({toneMapped: false}), cap);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  add(b) {
    const R = rng(b.seed || 1); b.parts = [];
    for (let i = 0; i < b.n; i++) {
      const th = R() * Math.PI * 2, ph = (b.cone ?? 1) * Math.acos(2 * R() - 1);
      const sp = b.speed * (0.4 + 0.6 * R());
      const dir = new THREE.Vector3(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
      dir.y = dir.y * 0.5 + (b.up ?? 0.6);
      const col = new THREE.Color(b.colors[Math.floor(R() * b.colors.length)]).multiplyScalar(b.glow ?? 1);
      b.parts.push({v: dir.multiplyScalar(sp), col, s: b.size * (0.5 + R()), rs: (R() - 0.5) * 20, life: b.life * (0.6 + 0.4 * R())});
    }
    this.list.push(b);
  }
  update(t) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); let k = 0;
    for (const b of this.list) {
      const dt = t - b.t0; if (dt < 0 || dt > b.life + 0.1) continue;
      for (const p of b.parts) {
        if (k >= this.cap) break; if (dt > p.life) continue;
        const drag = b.drag ?? 0.6, f = (1 - Math.exp(-drag * dt)) / drag;
        const x = b.pos[0] + p.v.x * f, y = b.pos[1] + p.v.y * f - 0.5 * (b.gravity ?? 9) * dt * dt, z = b.pos[2] + p.v.z * f;
        const sc = p.s * (b.shrink ? (1 - dt / p.life) : 1);
        e.set(p.rs * dt, p.rs * 0.7 * dt, 0); q.setFromEuler(e);
        m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sc, sc, sc));
        this.mesh.setMatrixAt(k, m); this.mesh.setColorAt(k, p.col); k++;
      }
    }
    for (let i = k; i < this.cap; i++) { m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, m); }
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

// texture de lave procédurale (défilement via offset)
export function lavaTexture(seed = 5, rep = 6) {
  const lc = document.createElement('canvas'); lc.width = lc.height = 256; const lg = lc.getContext('2d');
  const RL = rng(seed); lg.fillStyle = '#c02000'; lg.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 160; k++) { const x = RL() * 256, y = RL() * 256, r = 8 + RL() * 30; const g = lg.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, RL() < 0.5 ? '#ffd040' : '#ff8a10'); g.addColorStop(1, 'rgba(255,80,0,0)'); lg.fillStyle = g; lg.fillRect(x - r, y - r, 2 * r, 2 * r); }
  const t = new THREE.CanvasTexture(lc); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const SHIRTS = [[230, 50, 50], [40, 110, 255], [60, 190, 80], [255, 170, 0], [160, 70, 230], [255, 100, 180],
  [30, 200, 210], [250, 250, 250], [40, 40, 50], [255, 230, 60], [255, 120, 40], [120, 80, 50]];
export const PANTS = [[40, 60, 140], [60, 160, 60], [40, 40, 60], [90, 90, 100]];
export const SKINS = [[245, 205, 48], [234, 184, 146], [204, 142, 105], [124, 92, 70]];
export const dark = c => (c[0] + c[1] + c[2]) > 600 || (c[0] > 200 && c[1] > 200);
export function seedFromURL(def = 1) { const s = new URLSearchParams(location.search).get('seed'); return s ? +s : def; }
