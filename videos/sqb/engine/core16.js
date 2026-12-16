// Cœur du lot du 16/12 : applique l'audit Gemini (bloom -65 %, badges contour épais, plans serrés, scénario court, boucle).
import * as K from './kit15.js';
import {THREE, setup13, studio, champion, buildShots, avatar, rgb, lerp, smooth, SHIRTS, PANTS, SKINS, dark, Bursts, timeMap2, stage, director, evalTrack, poseOf, applyPose, stdLights, SC, TORSO, loadGLB} from './kit15.js';
export * from './kit15.js';
export const FPS = 30, HOOK = 2.6, TAIL = 0.6;

// badge de numéro : fond opaque, contour noir très épais, gros chiffres
export function label(text, bg = '#ffffff', fg = '#141428', scale = 0.9, sub = '') {
  const H = sub ? 250 : 160, oy = sub ? 90 : 0;
  const c = document.createElement('canvas'); c.width = 256; c.height = H; const g = c.getContext('2d');
  if (sub) { g.fillStyle = '#000'; g.beginPath(); g.roundRect(0, 2, 256, 80, 26); g.fill(); g.fillStyle = '#ffd21a'; g.font = '900 46px Inter, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sub, 128, 44, 244); }
  g.fillStyle = '#000'; g.beginPath(); g.roundRect(2, oy + 2, 252, 156, 44); g.fill();
  g.fillStyle = bg; g.beginPath(); g.roundRect(22, oy + 22, 212, 116, 30); g.fill();
  g.font = '900 108px Inter, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 16; g.strokeStyle = '#000'; g.lineJoin = 'round'; g.strokeText(text, 128, oy + 84); g.fillStyle = fg === '#141428' ? '#ffffff' : fg; g.fillText(text, 128, oy + 84);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, depthTest: false})); const ar = H / 160; s.userData.ar = ar; s.scale.set(scale * 1.6, scale * ar, 1); s.center.set(0.5, (H - oy - 80) / H); s.renderOrder = 10; return s;
}

// Monde commun : rendu (bloom réduit), plateau télé, lumières, 8 avatars + badges, champion couronné, mascotte
export async function world({floorY, accent = 0x00e5ff, accent2 = 0xffc400, key = [-8, 22, 24], seed = 91, N = 8, champ, mascot, mascotS = 1.35, mascotY = -6, bg, studioR}) {
  const R = setup13({env: 0.3, bloom: 0.17, radius: 0.35, threshold: 0.96, bg}); R.cam.fov = 56; R.cam.updateProjectionMatrix();
  const L = stdLights(R.scene, {key, rimA: accent, rimB: accent2}); L.key.intensity = 120;
  const std = studio(R.scene, {floorY, accent, accent2, seed});
  const avs = SHIRTS.slice(0, N).map((c, i) => { const a = avatar(c, PANTS[i % 4], SKINS[i % 4]); a.group.scale.setScalar(SC); a.group.rotation.order = 'YXZ'; R.scene.add(a.group);
    a.tag = label(String(i + 1), '#' + rgb(c).getHexString(), dark(c) ? '#ffffff' : '#ffffff', 0.5, 'TON PSEUDO ?'); R.scene.add(a.tag); return a; });
  const CH = await champion(R.scene, avs[champ], SC);
  let ST = null;
  if (mascot) { const before = new Set(); R.scene.traverse(o => { if (o.isPointLight) before.add(o); });
    ST = await stage(R.scene, {pos: mascot, s: mascotS, lavaY: mascotY}); R.scene.traverse(o => { if (o.isPointLight && !before.has(o)) o.intensity *= 0.1; }); }
  return {...R, L, std, avs, CH, ST};
}

// scénario : voix, bannières, SFX, compteur, flashs, réactions
export function Episode() {
  const e = {voice: [], banners: [], sfx: [], flashes: [], reactions: [], counter: []};
  e.say = (t, text, o = {}) => e.voice.push({t, text, ...o});
  e.ban = (t, dur, text, kind = 'title') => e.banners.push({t, dur, text, kind});
  e.fx = (t, k, o = {}) => e.sfx.push({t, k, ...o});
  return e;
}
export const num = n => ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit'][n];
// camera shake utilitaire
export function shakeAt(ts, list, dur = 0.35, amp = 0.6) { let s = 0; for (const t of list) { const d = ts - t; if (d >= 0 && d < dur) s = Math.max(s, amp * (1 - d / dur)); } return s; }
// caméra serrée sur un petit groupe de survivants (demande de l'audit)
export const groupCam = (pts, off, up = 1.2, dist = 5.2) => { const m = new THREE.Vector3(); pts.forEach(p => m.add(p)); m.multiplyScalar(1 / pts.length); let r = 0; pts.forEach(p => { r = Math.max(r, p.distanceTo(m)); });
  return {pos: m.clone().add(new THREE.Vector3(off.x, 0, off.z).normalize().multiplyScalar(dist + r * 1.6)).add(new THREE.Vector3(0, up + r * 0.4, 0)), look: m.clone().add(new THREE.Vector3(0, 0.8, 0))}; };
export function finalizeMeta({FPS, NF, TOTAL, END, E, extra}) {
  return {fps: FPS, nf: NF, hook: HOOK, end: END, total: TOTAL, cta: 0, ...extra, counter: E.counter, banners: E.banners, voice: E.voice, sfx: E.sfx, flashes: E.flashes, reactions: E.reactions};
}
