// Maître Brique (mascotte « Sauve Qui Brique ! »), modélisé dans Blender (blender/assets.py -> assets/maitre.glb).
// await loadMascot(scale) -> {group, setPose(t, mode, k)} ; origine au bas du cube, face vers +Z.
import {THREE} from './common3d.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const loader = new GLTFLoader();
export const loadGLB = url => new Promise((ok, ko) => loader.load(url, g => { g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true;
  const m = o.material; if (m && m.emissiveIntensity !== undefined && m.name === 'verre') { m.transparent = true; m.opacity = 0.25; m.depthWrite = false; } } }); ok(g.scene); }, undefined, ko));

export async function loadMascot(scale = 1) {
  const root = new THREE.Group(); const sc = await loadGLB('assets/maitre.glb'); root.add(sc);
  const N = n => sc.getObjectByName(n);
  const body = N('Body'), hat = N('Hat'), armL = N('ArmL'), armR = N('ArmR'), grin = N('MouthGrin'), open = N('MouthOpen');
  const eyes = []; sc.traverse(o => { if (o.isMesh && o.material && o.material.name === 'oeil') eyes.push(o.material); });
  const H0 = hat.rotation.clone(), HP = hat.position.clone(), AL = armL.rotation.clone(), AR = armR.rotation.clone();
  root.scale.setScalar(scale);
  // mode: 'idle' | 'laugh' | 'gloup' | 'point' | 'wave' | 'present' ; k = intensité 0..1
  function setPose(t, mode = 'idle', k = 1) {
    const talk = mode !== 'idle' && mode !== 'point';
    const isOpen = talk && Math.sin(t * 20) > -0.3;
    grin.visible = !isOpen; open.visible = isOpen;
    for (const m of eyes) m.emissiveIntensity = 1.0 + 0.35 * Math.sin(t * 5) + (mode !== 'idle' ? 0.8 * k : 0);
    body.position.set(0, 0.12 * Math.sin(t * 2.0), 0); body.rotation.set(0, 0.12 * Math.sin(t * 0.9), 0.04 * Math.sin(t * 1.3)); body.scale.set(1, 1, 1);
    hat.position.copy(HP); hat.rotation.copy(H0);
    let al = 0.15 + 0.08 * Math.sin(t * 2), ar = 0.15 + 0.08 * Math.sin(t * 2 + 1), alx = 0, arx = 0;
    if (mode === 'laugh') { body.position.y += Math.abs(Math.sin(t * 16)) * 0.35 * k; body.rotation.z += 0.1 * Math.sin(t * 16) * k;
      hat.position.y += Math.abs(Math.sin(t * 16 + 1)) * 0.5 * k; al += (1.2 + 0.3 * Math.sin(t * 16)) * k; ar += (1.2 + 0.3 * Math.sin(t * 16 + 2)) * k; }
    if (mode === 'gloup') { body.scale.set(1 + 0.08 * k, 1 - 0.08 * k, 1 + 0.08 * k); hat.position.y += 0.7 * k; hat.rotation.z += 0.3 * k; al += 2.2 * k; ar += 2.2 * k; }
    if (mode === 'present') { al += 2.3 * k; ar += 2.3 * k; alx = -0.4 * k; arx = -0.4 * k; hat.position.y += 0.25 * k * Math.abs(Math.sin(t * 6)); }
    if (mode === 'point') { ar += 1.5 * k; arx = -1.1 * k; }
    if (mode === 'wave') { ar += (2.6 + 0.35 * Math.sin(t * 12)) * k; hat.rotation.z += 0.25 * k; hat.position.y += 0.4 * k; }
    armL.rotation.set(AL.x + alx, AL.y, AL.z - al); armR.rotation.set(AR.x + arx, AR.y, AR.z + ar);
  }
  setPose(0); return {group: root, setPose};
}
export function mascotMode(reactions, t) {
  for (const r of reactions) { const d = t - r.t, D = r.dur || 1.2; if (d >= 0 && d < D) return [r.mode, Math.sin(Math.PI * Math.min(1, d / D)) ** 0.5]; }
  return ['idle', 0];
}
