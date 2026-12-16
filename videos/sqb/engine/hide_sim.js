// « Cache-cache de Props » : 8 joueurs se transforment en objets parmi des leurres ; le marteau géant de Maître Brique les cherche.
import {mulberry} from './track.js';
export const N = 8, PIT = -9, G = 14, R_ARENA = 10;
export const T_HIDE0 = 2.7;
export const TYPES = ['crate', 'barrel', 'cone', 'plant', 'trash', 'ball'];
export function build(seed, W, CH = -1) {
  const rnd = mulberry(seed), ids = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => i !== W); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  if (CH >= 0 && CH !== W) { const k = ids.indexOf(CH); [ids[k], ids[4]] = [ids[4], ids[k]]; }
  const [A, B, C, D, E, F, Gg] = ids; const R = {A, B, C, D, E, F, G: Gg, W};
  // emplacements : anneaux de 6 / 10 / 6 + centre ; positions fixes (jitter déterministe)
  const spots = []; const ring = (n, r, a0) => { for (let k = 0; k < n; k++) { const a = a0 + k * Math.PI * 2 / n; spots.push([Math.sin(a) * r + (rnd() - 0.5) * 0.5, -Math.cos(a) * r * 0.9 + (rnd() - 0.5) * 0.5]); } };
  ring(6, 3.2, 0.3); ring(10, 6.0, 0.1); ring(6, 8.2, 0.6); spots.push([0.2, 0.2]);
  // rôles → emplacements (distances choisies pour la mise en scène)
  const S = {}; const take = (name, idx) => { S[name] = idx; };
  take('A', 3); take('B', 8); take('C', 9); take('D', 12); take('Dnew', 11); take('E', 5); take('F', 21); take('G', 17); take('W', 14); take('decoyW', 15); take('decoy1', 7);
  const pType = i => TYPES[(i * 5 + seed) % TYPES.length];
  const props = []; // {id, spot, type, owner (index joueur ou -1)}
  const owner = {}; for (const [k, v] of Object.entries(R)) owner[S[k]] = v; // joueur -> emplacement
  const typeBySpot = {}; for (let s = 0; s < spots.length; s++) typeBySpot[s] = TYPES[(s * 7 + seed * 3) % TYPES.length];
  typeBySpot[S.W] = 'barrel'; typeBySpot[S.decoyW] = 'barrel'; typeBySpot[S.G] = 'barrel'; typeBySpot[S.D] = 'barrel'; typeBySpot[S.decoy1] = 'crate'; typeBySpot[S.B] = 'crate'; typeBySpot[S.C] = 'trash';
  for (let s = 0; s < spots.length; s++) { if (s === S.Dnew) continue; props.push({id: props.length, spot: s, type: typeBySpot[s], owner: owner[s] ?? -1, role: Object.keys(S).find(k => S[k] === s) || ''}); }
  const spotOf = {}; for (const k of 'ABCDEFGW') spotOf[R[k]] = S[k];
  // événements : coups de marteau
  // une mécanique par joueur : atchoum, jambes visibles, aimant, double saut sous le marteau, couronne qui dépasse, fou rire, coup de golf
  S.X = 10; const H1 = [11.3, 11.9], H2 = [15.15, 15.65];
  const EV = [{k: 'decoy', t: 6.4, spot: S.decoy1}, {k: 'out', t: 8.1, ids: [R.A], how: 'sneeze', cue: 7.35}, {k: 'out', t: 9.8, ids: [R.B], how: 'legs'},
    {k: 'miss', t: 12.25, spot: S.D, hop: H1}, {k: 'magnet', t: 14.1, ids: [R.C], how: 'magnet', cue: 13.3}, {k: 'out', t: 15.75, ids: [R.D], how: 'hop2', spot: S.X},
    {k: 'out', t: 17.45, ids: [R.E], how: 'crown'}, {k: 'out', t: 19.05, ids: [R.F], how: 'laugh', cue: 18.1}, {k: 'golf', t: 20.6, ids: [R.G], how: 'golf'}, {k: 'final', t: 22.5, spot: S.decoyW}];
  S.H1 = H1; S.H2 = H2;
  const END0 = 24.3;
  // pistes avatars : course vers l'emplacement puis disparition (poof) ; réapparition au dévoilement
  const tracks = [], pop = {}, reveal = {}, falls = [];
  const posOf = (i, t) => { const s = i === R.D && t >= 12.95 ? S.Dnew : spotOf[i]; return spots[s]; };
  for (let i = 0; i < N; i++) {
    const x0 = -3.5 + i, z0 = 9.2, sp = spots[spotOf[i]], ts = T_HIDE0 + 0.05 * ((i * 3) % 8), dist = Math.hypot(sp[0] - x0, sp[1] - z0), ta = ts + dist / 7.5 + 0.1;
    const keys = [{t: 0, x: x0, y: 0, z: z0, ry: Math.PI, kind: 'idle', mode: 'hold'}, {t: ts - 0.1, x: x0, y: 0, z: z0, ry: Math.atan2(sp[0] - x0, sp[1] - z0), kind: 'idle', mode: 'hold'}, {t: ts, x: x0, y: 0, z: z0, kind: 'run', mode: 'walk'}, {t: ta, x: sp[0], y: 0, z: sp[1], kind: 'idle', mode: 'hold'}];
    pop[i] = ta; tracks[i] = keys;
  }
  const flingDir = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
  const MAG = [0.0, 7.2, -1.0];
  for (const e of EV) { if (!e.ids) continue; for (const i of e.ids) { reveal[i] = e.t; let [x, z] = spots[i === R.D ? S.X : spotOf[i]]; if (i === R.D) { const q = spots[S.Dnew]; x = q[0] + (x - q[0]) * 0.8; z = q[1] + (z - q[1]) * 0.8; }
      const [dx, dz] = flingDir(x, z); let k;
      if (e.how === 'magnet') k = {t: e.t, x: MAG[0] + 0.6, y: MAG[1] - 3.4, z: MAG[2], ry: 0, kind: 'fall', mode: 'fall', vx: -dx * 0 + 2.2, vy: 3, vz: 4.5, g: G};
      else if (e.how === 'golf') k = {t: e.t, x, y: 0.3, z, ry: 0, kind: 'fall', mode: 'fall', vx: dx * 9.5, vy: 9, vz: dz * 9.5, g: G};
      else k = {t: e.t, x, y: 0, z, ry: Math.atan2(dx, dz), kind: 'fall', mode: 'fall', vx: dx * 6.5, vy: 12, vz: dz * 6.5, g: G};
      tracks[i].push(k); falls.push({i, t: e.t, wx: k.x, wy: k.y, wz: k.z, how: e.how}); } }
  { const [x, z] = spots[S.W]; reveal[W] = 22.5; tracks[W].push({t: 22.5, x, y: 0, z, ry: 0, kind: 'cheer', mode: 'hold'}); }
  for (const t of tracks) t.sort((a, b) => a.t - b.t);
  return {spots, props, S, roles: R, W, EV, tracks, pop, reveal, falls, END0, spotOf, MAG};
}
// position d'un accessoire (D saute vers un nouvel emplacement libre)
export function propPos(P, ts, spots, S, R, EV) {
  const s = spots[P.spot];
  if (P.owner === R.D) { const hop = (a, b, t0, t1, ap) => { const u = Math.max(0, Math.min(1, (ts - t0) / (t1 - t0))); return {x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, y: 4 * ap * u * (1 - u)}; };
    const d0 = spots[S.D], d1 = spots[S.Dnew], x = spots[S.X], d2 = [d1[0] + (x[0] - d1[0]) * 0.8, d1[1] + (x[1] - d1[1]) * 0.8];
    return ts < S.H2[0] ? hop(d0, d1, S.H1[0], S.H1[1], 2.2) : hop(d1, d2, S.H2[0], S.H2[1], 1.6); }
  if (P.type === 'trash') { const mg = EV.find(e => e.k === 'magnet'); const t0 = mg.cue, t1 = mg.t - 0.3, t2 = mg.t + 0.9; const tgt = [0 + (s[0] * 0.25), 7.2 - 3.2, -1 + (s[1] + 1) * 0.25];
    if (ts >= t0 && ts < t2 + 0.6) { const u = Math.max(0, Math.min(1, (ts - t0) / (t1 - t0))) ** 2; let x = s[0] + (tgt[0] - s[0]) * u, y = (tgt[1]) * u, z = s[1] + (tgt[2] - s[1]) * u;
      if (ts >= t2 && P.owner < 0) { const d = ts - t2; y = Math.max(0, tgt[1] - 0.5 * 14 * d * d); const k = Math.min(1, d / 0.6); x = tgt[0] + (s[0] - tgt[0]) * k; z = tgt[2] + (s[1] - tgt[2]) * k; }
      if (P.owner >= 0 && ts >= t2) { y = tgt[1]; }
      return {x, y, z, rz: u * 0.6}; }
    if (P.owner >= 0 && ts >= t2) return {x: tgt[0], y: tgt[1], z: tgt[2]}; }
  const gf = EV.find(e => e.k === 'golf'); if (gf && P.owner === gf.ids[0] && ts >= gf.t) { const d = ts - gf.t, l = Math.hypot(s[0], s[1]) || 1; return {x: s[0] + s[0] / l * 9.5 * d, z: s[1] + s[1] / l * 9.5 * d, y: 0.3 + 9 * d - 7 * d * d, rz: d * 12}; }
  return {x: s[0], z: s[1], y: 0};
}
if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('hide_sim.js')) {
  const S = build(5, 7); console.log(JSON.stringify(S.roles), S.props.length, 'props'); for (const e of S.EV) console.log(JSON.stringify(e));
  const d = (a, b) => Math.hypot(S.spots[a][0] - S.spots[b][0], S.spots[a][1] - S.spots[b][1]); console.log('B-C', d(S.S.B, S.S.C).toFixed(2), 'D-Dnew', d(S.S.D, S.S.Dnew).toFixed(2), 'W-decoyW', d(S.S.W, S.S.decoyW).toFixed(2), 'W-G', d(S.S.W, S.S.G).toFixed(2));
}
