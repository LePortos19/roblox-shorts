// Habillage 3D « Sauve Qui Brique ! » v2 (règles Gemini) : Maître Brique visible dès t=0 (jamais masqué), pas de coupure,
// ralentis multiples (timeMap2), réalisateur de caméra (wide_arena / follow_danger / close_up_reaction / duel_orbit_slowmo).
import {THREE, lerp, smooth, Bursts} from './common3d.js';
import {loadMascot, mascotMode} from './mascot3d.js';

export const HOOK = 3.0, CTA = 3.0, WINHOLD = 2.0;

// fenêtres de ralenti [{s0, s1, slow}] triées, non chevauchantes (temps de simulation)
export function timeMap2(wins) {
  wins = wins.slice().sort((a, b) => a.s0 - b.s0);
  const vidT = s => { let v = s, add = 0; for (const w of wins) { if (s <= w.s0) break; const e = Math.min(s, w.s1); add += (e - w.s0) * (1 / w.slow - 1); } return s + add; };
  const simT = v => { let off = 0; for (const w of wins) { const v0 = w.s0 + off, len = (w.s1 - w.s0) / w.slow; if (v < v0) return v - off; if (v < v0 + len) return w.s0 + (v - v0) * w.slow; off += len - (w.s1 - w.s0); } return v - off; };
  const slowAt = s => { for (const w of wins) if (s >= w.s0 && s < w.s1) return w.slow; return 1; };
  return {vidT, simT, slowAt, wins};
}

export async function stage(scene, {pos, s = 3.4, lavaY}) {
  const M = await loadMascot(s); scene.add(M.group); M.group.position.set(pos[0], lavaY, pos[2]);
  const base = new THREE.Vector3(...pos);
  const light = new THREE.PointLight(0xffc060, 25 * (s / 2.6) ** 2, 30 * s / 2.6, 1.6); light.position.set(base.x, lavaY + 4 * s, base.z + 3 * s); scene.add(light);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.3 * s, 0.07 * s, 16, 160), new THREE.MeshBasicMaterial({color: 0x00e5ff, toneMapped: false}));
  ring.position.set(base.x, lavaY + 1.9 * s, base.z - 2.2 * s); scene.add(ring);
  return {M, base, s, update(tv, reactions, endT) {
    let [mode, k] = mascotMode(reactions, tv);
    if (tv < HOOK) { mode = 'present'; k = 0.5 + 0.5 * Math.sin(tv * 3) ** 2; }
    if (tv > endT) { mode = 'wave'; k = Math.min(1, (tv - endT) / 0.4); }
    M.setPose(tv, mode, k);
  }};
}

// ---- caméra ----
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function director(shots, cams) {
  // shots: [{t0, t1, cam, ...}] en temps VIDÉO ; cams[name](v, shot) -> {pos, look}
  const at = v => { let k = 0; for (let i = 0; i < shots.length; i++) if (shots[i].t0 <= v) k = i; return k; };
  return v => {
    const i = at(v), sh = shots[i], cur = cams[sh.cam](v, sh);
    const bl = 0.45, u = (v - sh.t0) / bl;
    if (i > 0 && u < 1) { const pr = shots[i - 1], p = cams[pr.cam](v, pr), k = smooth(u); return {pos: p.pos.clone().lerp(cur.pos, k), look: p.look.clone().lerp(cur.look, k)}; }
    return cur;
  };
}
export const wideCam = (v, {push = 0, az = 0.1, R = 17.5, h = 10.5, look = V(0, 2.3, -2)} = {}) => {
  const a = az * Math.sin(v * 0.18); return {pos: V(Math.sin(a) * (R - push), h - push * 0.2, Math.cos(a) * (R - push)), look};
};
export const followCam = (target, R = 11, h = 7.5, lk = 0.6) => { const t = target; return {pos: V(t.x * 0.5, Math.max(h, t.y + 3.5), t.z * 0.5 + R), look: V(t.x * lk, t.y * 0.5 + 1.0, t.z * lk)}; };
export const closeCam = (t, off = V(0, 2.2, 5.6)) => ({pos: V(t.x, t.y, t.z).add(off), look: V(t.x, t.y + 0.9, t.z)});
export const orbitCam = (a, b, ang, R = 7.5, h = 4.8) => { const m = V((a.x + b.x) / 2, 0.9, (a.z + b.z) / 2); return {pos: V(m.x + Math.sin(ang) * R, h, m.z + Math.cos(ang) * R), look: m}; };
