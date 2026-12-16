// Kit du lot du 15/12 : poses d'avatars pilotées par les pistes (track.js), utilitaires de rendu communs.
import {THREE, setup13, studio, champion, loadGLB, buildShots, stagePodium, avatar, label, rgb, lerp, smooth, SHIRTS, PANTS, SKINS, dark} from './kit13.js';
import {Bursts} from './common3d.js';
import {HOOK, CTA, WINHOLD, timeMap2, stage, director, orbitCam} from './sqb2.js';
export {THREE, setup13, studio, champion, loadGLB, buildShots, stagePodium, avatar, label, rgb, lerp, smooth, SHIRTS, PANTS, SKINS, dark, Bursts, HOOK, CTA, WINHOLD, timeMap2, stage, director, orbitCam};
export {evalTrack, mulberry} from './track.js';

export const SC = 0.8, TORSO = 1.2 * SC;
const sat = (v, a = 1) => Math.max(-a, Math.min(a, v));
// p : sortie de evalTrack ; renvoie transformation + angles de membres
export function poseOf(p, tv, k) {
  const o = {x: p.x, y: TORSO + p.y, z: p.z, rx: 0, ry: p.ry, rz: 0, aLx: 0, aRx: 0, aLz: -0.35, aRz: 0.35, lL: 0, lR: 0, vis: true};
  const kind = p.kind, s = Math.sin(tv * 9 + k);
  switch (kind) {
    case 'idle': o.aLz = -0.3 - 0.06 * Math.sin(tv * 3 + k); o.aRz = 0.3 + 0.06 * Math.sin(tv * 3 + k + 1); o.y += Math.abs(Math.sin(tv * 3 + k)) * 0.02; break;
    case 'walk': o.lL = s * 0.7; o.lR = -s * 0.7; o.aLx = -s * 0.5; o.aRx = s * 0.5; o.y += Math.abs(s) * 0.03; break;
    case 'run': { const q = Math.sin(tv * 16 + k); o.lL = q * 1.0; o.lR = -q * 1.0; o.aLx = -q * 1.1; o.aRx = q * 1.1; o.rx = 0.22; o.y += Math.abs(q) * 0.09; break; }
    case 'sneak': { const q = Math.sin(tv * 5 + k); o.lL = q * 0.5; o.lR = -q * 0.5; o.rx = 0.38; o.y -= 0.1; o.aLz = -0.15; o.aRz = 0.15; o.aLx = -0.4; o.aRx = -0.4; break; }
    case 'push': o.rx = 0.5; o.aLx = -1.55; o.aRx = -1.55; o.aLz = -0.1; o.aRz = 0.1; o.lL = 0.5; o.lR = -0.4; break;
    case 'dodge': { const q = Math.sin(Math.PI * Math.min(1, p.u)); o.rz = -0.6 * q; o.aLz = -1.8; o.aRz = 1.8; o.lL = 0.6 * q; o.lR = -0.6 * q; break; }
    case 'stumble': { const q = Math.sin(tv * 20 + k); o.rx = 0.95 + 0.1 * q; o.rz = Math.sin(tv * 9) * 0.2; o.aLx = q * 2.4; o.aRx = -q * 2.4; o.aLz = -0.9; o.aRz = 0.9; o.lL = 0.7; o.lR = -0.5; break; }
    case 'fall': { const d = p.dt; o.rx = d * 5; o.rz = d * 2.2; o.aLz = -2.8; o.aRz = 2.8; o.lL = 0.7; o.lR = -0.5; break; }
    case 'cheer': { const q = Math.abs(Math.sin(tv * 7 + k)); o.aLz = -2.7 - 0.2 * Math.sin(tv * 14); o.aRz = 2.7 + 0.2 * Math.sin(tv * 14); o.y += q * 0.3; o.lL = 0.2; o.lR = -0.2; break; }
    case 'jump': o.aLz = -2.4; o.aRz = 2.4; o.lL = 0.5; o.lR = -0.3; break;
    case 'gasp': o.aLz = -2.2; o.aRz = 2.2; o.aLx = -0.5; o.aRx = -0.5; o.rx = -0.15; break;
    case 'skate': { const q = Math.sin(tv * 3 + k); o.rx = -0.2; o.aLz = -1.1; o.aRz = 1.1; o.lL = 0.3 * q; o.lR = 0.3 - 0.3 * q; o.rz = 0.15 * q; break; }
    case 'brace': o.aLz = -1.3; o.aRz = 1.3; o.rx = 0.2; o.lL = 0.4; o.lR = -0.4; o.rz = Math.sin(tv * 12 + k) * 0.08; o.y -= 0.06; break;
    case 'hang': o.aLz = -3.0; o.aRz = 3.0; o.lL = Math.sin(tv * 10) * 0.4; o.lR = -Math.sin(tv * 10) * 0.4; break;
    case 'slide': o.rx = -0.5; o.aLz = -1.4; o.aRz = 1.4; o.lL = 0.9; o.lR = 0.4; break;
    case 'hit': o.rx = -0.8; o.aLz = -2.5; o.aRz = 2.5; o.lL = 0.5; o.lR = -0.5; break;
  }
  return o;
}
export function applyPose(a, o) {
  a.group.position.set(o.x, o.y, o.z); a.group.rotation.set(o.rx, o.ry, o.rz);
  a.armL.rotation.set(o.aLx, 0, o.aLz); a.armR.rotation.set(o.aRx, 0, o.aRz); a.legL.rotation.x = o.lL; a.legR.rotation.x = o.lR;
}
export const wrapA = d => { d = (d + Math.PI) % (2 * Math.PI); if (d < 0) d += 2 * Math.PI; return d - Math.PI; };
export function stdLights(scene, {key = [-8, 34, 14], rimA = 0xff2bd6, rimB = 0x00e5ff} = {}) {
  scene.fog = new THREE.Fog(0x0a0820, 60, 150);
  scene.add(new THREE.HemisphereLight(0xc8c0ff, 0x402018, 0.5));
  const k = new THREE.SpotLight(0xfff0dc, 380, 90, 0.5, 0.6, 1.2); k.position.set(...key); k.target.position.set(0, 0, 0); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.03; scene.add(k, k.target);
  const a = new THREE.PointLight(rimA, 130, 45, 1.6); a.position.set(11, 6, -8); const b = new THREE.PointLight(rimB, 130, 45, 1.6); b.position.set(-11, 6, -8); scene.add(a, b);
  return {key: k, a, b};
}

// étiquettes de numéro : taille proportionnelle à la distance (pas énormes en gros plan)
export function fitTags(avs, camera, base = 0.45) { for (const a of avs) { if (!a.tag.visible) continue; const d = a.tag.position.distanceTo(camera.position); if (d < 3.2) { a.tag.visible = false; continue; } const f = Math.max(0.45, Math.min(1.8, d / 10)); const wr = a.tag.userData.wr || 1; a.tag.scale.set(base * 1.6 * wr * f, base * f * (a.tag.userData.ar || 1), 1); } }
export function brighten(obj, name, o) { obj.traverse(m => { if (m.isMesh && m.material && m.material.name === name) Object.assign(m.material, o); }); }
