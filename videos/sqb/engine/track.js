// Pistes de joueurs déterministes (aucune dépendance THREE, testables sous node).
// clé : {t, x, y, z, ry, kind, mode, apex, vx, vy, vz, g, fill, frame}
//  mode (segment qui SUIT la clé) : 'hold' | 'walk' (linéaire) | 'ease' (lissé) | 'jump' (parabole apex) | 'fall' (balistique, dernière clé)
export function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const sstep = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const angDiff = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
export function evalTrack(keys, ts) {
  let i = 0; if (ts >= keys[0].t) { i = keys.length - 1; for (let j = 0; j < keys.length - 1; j++) if (keys[j + 1].t > ts) { i = j; break; } }
  const k = keys[i], n = keys[i + 1], dt = Math.max(0, ts - k.t); let x = k.x, y = k.y || 0, z = k.z, u = 0, ry = k.ry, speed = 0;
  const mode = k.mode || 'hold';
  if (mode === 'fall') { const g = k.g || 14; x = k.x + (k.vx || 0) * dt; z = k.z + (k.vz || 0) * dt; y = (k.y || 0) + (k.vy || 0) * dt - 0.5 * g * dt * dt; u = dt; ry = k.ry; }
  else if (n && mode !== 'hold') {
    const D = Math.max(1e-6, n.t - k.t); u = Math.min(1, dt / D); const e = mode === 'ease' ? sstep(u) : u;
    x = k.x + (n.x - k.x) * e; z = k.z + (n.z - k.z) * e; y = (k.y || 0) + ((n.y || 0) - (k.y || 0)) * e;
    if (mode === 'jump') y += 4 * (k.apex ?? 0.7) * u * (1 - u);
    const dx = n.x - k.x, dz = n.z - k.z, dist = Math.hypot(dx, dz); speed = dist / D;
    if (ry === undefined && dist > 0.05) ry = Math.atan2(dx, dz);
    if (ry !== undefined && n.ry !== undefined && dist < 0.05) ry = k.ry + angDiff(k.ry, n.ry) * sstep(u * 3);
  }
  return {x, y, z, ry: ry ?? 0, kind: k.kind || 'idle', u, dt, speed, key: k, i};
}
// remplit les trous entre clés marquées fill: hops de flânerie autour de `home`
export function fillTrack(keys, home, rnd, {hop = 1.7, spread = 1.0} = {}) {
  keys = keys.slice().sort((a, b) => a.t - b.t); const out = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i], n = keys[i + 1]; out.push(k);
    if (!n || !k.fill) continue;
    const gap = n.t - k.t, nh = gap < 0.9 ? 1 : Math.max(1, Math.round(gap / hop)); const pts = [k];
    for (let h = 1; h < nh; h++) pts.push({t: k.t + gap * h / nh, x: home[0] + (rnd() - 0.5) * 2 * spread, z: home[1] + (rnd() - 0.5) * 2 * spread, y: 0});
    for (let j = 0; j < pts.length; j++) {
      const a = pts[j], b = pts[j + 1] || n, sp = Math.hypot(b.x - a.x, b.z - a.z) / Math.max(0.01, b.t - a.t);
      a.mode = 'walk'; a.kind = sp > 1.7 ? 'run' : sp > 0.3 ? 'walk' : 'idle'; delete a.ry; if (j > 0) out.push(a);
    }
  }
  return out;
}
