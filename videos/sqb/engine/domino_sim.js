// « Course contre les Dominos » : une vague de dominos géants accélère derrière 8 coureurs ; le dernier debout saute sur le podium.
import {mulberry, evalTrack} from './track.js';
const CFG = (typeof process !== 'undefined' && process.env.CFG) ? JSON.parse(process.env.CFG) : {};
export const N = 8, PIT = -12, G = 14, HALF = 4.2, Z_START = 24, ZR0 = (CFG.zr0 ?? 32), DZ = 3.4, NR = 36, PODZ = (CFG.pod ?? -90), PODY = 0.5, DOM_H = 7.0, FALLD = 0.42;
export const ENDT = 24.0;
// instants de chute de chaque rangée (accélération)
export const T0 = 2.8;
export const rowT = []; export const rowZ = [];
{ let t = T0; for (let r = 0; r < NR; r++) { rowT.push(t); rowZ.push(ZR0 - DZ * r); t += Math.max(CFG.dmin ?? 0.5, (CFG.d0 ?? 0.64) - (CFG.k ?? 0.0023) * r); } }
export function frontZ(t) { // z continu du front de la vague (rangée en train de tomber)
  if (t < rowT[0]) return ZR0 + 1; for (let r = 0; r < NR - 1; r++) if (t < rowT[r + 1]) return rowZ[r] - DZ * (t - rowT[r]) / (rowT[r + 1] - rowT[r]); return rowZ[NR - 1] - 3 * (t - rowT[NR - 1]); }
const Wpath = (pts, t) => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 0; i < pts.length - 1; i++) if (t < pts[i + 1][0]) { const a = pts[i], b = pts[i + 1]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return pts.at(-1)[1]; };
export function build(seed, W) {
  const rnd = mulberry(seed), ids = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => i !== W); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const [A, B, C, D, E, F, Gg] = ids; const R = {A, B, C, D, E, F, G: Gg, W};
  // voies : B et C voisins (collision), W au centre-droit
  const laneOrder = [A, E, B, C, D, W, Gg, F]; const lane = {}; laneOrder.forEach((id, k) => lane[id] = -3.5 + k);
  const lanes = laneOrder;
  // chaque joueur a SA mécanique d'élimination (end) ; trips = [t0, dur, kind?, ry?]
  const SP = {[A]: {v: 5.30, trips: [[5.4, 1.7, 'stumble']], end: 'flat'},
    [C]: {v: 5.32, trips: [[7.75, 1.7, 'stumble']], end: 'catapult'},          // poussé par B
    [B]: {v: 5.34, trips: [[9.55, 1.7, 'cheer', 0]], end: 'squeeze', vis: [[7.45, 7.9, 'push', 2.6]]},          // pousse C, se retourne pour rire, pris en sandwich
    [E]: {v: 5.38, trips: [[11.7, 1.7, 'stumble']], end: 'surf'},
    [D]: {v: 5.36, trips: [[14.0, 1.5, 'stumble'], [15.55, 2.0, 'cheer', 0]], jump: true, end: 'fling'},  // saute, puis nargue la vague
    [F]: {v: 5.40, trips: [[17.55, 1.7, 'brace']], end: 'bury'},
    [Gg]: {v: 5.44, trips: [], end: 'grab'}, [W]: {v: 5.62, trips: []}};
  const tracks = [], falls = [], info = {}; const sideOf = id => (lane[id] < 0 ? -1 : 1); let jump = null; const DT = 0.02; const ZS = {};
  const order = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => i !== Gg).concat([Gg]);   // G après W (il s'accroche à lui)
  for (const id of order) {
    const sp = SP[id], x = lane[id], ts = 3.0 + (id % 3) * 0.04; info[id] = {};
    const tripAt = t => sp.trips.find(([t0, d]) => t >= t0 && t < t0 + d); const trip = t => !!tripAt(t);
    const zs = []; let z = Z_START, jw = null; const catchT = (skipA, skipB, from = 0) => { for (let k = 0; k < zs.length; k++) { const t = k * DT; if (t < Math.max(ts, from)) continue; if (skipA != null && t >= skipA && t <= skipB) continue; if (frontZ(t) - zs[k] <= 0.35) return t; } return 99; };
    for (let k = 0; k < 2500; k++) { const t = k * DT; zs.push(z); if (t >= ts) z -= sp.v * (trip(t) ? (tripAt(t)[2] === 'stumble' ? 0.22 : 0) : 1) * DT; }
    // G : s'accroche à la jambe de W (19.0-19.7) puis reste au sol
    const GR0 = 18.95, GR1 = 19.65;
    if (sp.end === 'grab') { const zw = ZS[W]; for (let k = 0; k < zs.length; k++) { const t = k * DT; if (t >= GR0 && t < GR1) zs[k] = zw(t) + 1.15; else if (t >= GR1) zs[k] = zw(GR1) + 1.15; } info[id].grab = [GR0, GR1]; }
    let tc = catchT(null, null, sp.end === 'grab' ? GR1 : 0);
    if (sp.jump) { const tj = tc - 0.42; jw = [tj, tj + 0.85]; jump = {i: id, t0: tj, t1: tj + 0.85};
      for (let k = 0; k < zs.length; k++) { const t = k * DT; if (t >= tj) zs[k] -= 5.0 * Math.min(1, (t - tj) / 0.85); } tc = catchT(tj, tj + 0.85); }
    const zf = t => zs[Math.max(0, Math.min(zs.length - 1, Math.round(t / DT)))]; ZS[id] = zf;
    const keys = []; const push = (t, o) => keys.push({t, x, y: 0, z: zf(t), ry: Math.PI, ...o});
    push(0, {kind: 'idle', mode: 'hold'}); push(ts - 0.15, {kind: 'idle', mode: 'hold'});
    let tw = null; if (id === W) { tw = ts; while (zf(tw) > PODZ + 6.2) tw += DT; }
    const tEnd = id === W ? tw : tc, stp = 0.1;
    for (let t = ts; t < tEnd - 0.01; t += stp) { const tr = tripAt(t); let kind = tr ? tr[2] : 'run', ry = tr && tr[3] !== undefined ? tr[3] : Math.PI;
      if (jw && t >= jw[0] - 0.01 && t < jw[1]) kind = 'jump';
      const vv = (sp.vis || []).find(q => t >= q[0] && t < q[1]); if (vv) { kind = vv[2]; ry = vv[3]; }
      if (sp.end === 'grab' && t >= GR0) { kind = 'grab'; ry = Math.PI; }
      if (id === W && t >= 19.3 && t < 19.65) kind = 'kick';
      push(t, {kind, ry, mode: kind === 'jump' ? 'jump' : 'walk', apex: 1.5, x: sp.end === 'grab' && t >= GR0 ? lane[W] + 0.45 : x}); }
    if (id === W) { keys.push({t: tw, x, y: 0, z: zf(tw), ry: Math.PI, kind: 'jump', mode: 'jump', apex: 1.8}); keys.push({t: tw + 0.8, x: 0.6, y: PODY, z: PODZ - 0.2, ry: Math.PI, kind: 'cheer', mode: 'hold'}); info[id].tw = tw; }
    else { const xc = sp.end === 'grab' ? lane[W] + 0.45 : x, zc = zf(tc), side = sideOf(id), e = sp.end;
      if (e === 'flat' || e === 'squeeze') keys.push({t: tc, x: xc, y: 0, z: zc, ry: Math.PI, kind: e, mode: 'hold'});
      else if (e === 'bury') { keys.push({t: tc, x: xc, y: 0, z: zc, ry: Math.PI, kind: 'hang', mode: 'ease'}); keys.push({t: tc + 0.9, x: xc, y: -2.6, z: zc, ry: Math.PI, kind: 'hang', mode: 'hold'}); }
      else if (e === 'surf') { const z1 = zc - 7.5, x1 = side * 3.6; keys.push({t: tc, x: xc, y: 0, z: zc, ry: Math.PI, kind: 'surf', mode: 'ease'}); keys.push({t: tc + 1.3, x: x1, y: 3.4, z: z1, ry: Math.PI - side * 0.9, kind: 'surf', mode: 'hold'});
        keys.push({t: tc + 1.3, x: x1, y: 3.4, z: z1, ry: Math.PI, kind: 'fall', mode: 'fall', vx: side * 5.5, vy: 3, vz: -2, g: G}); info[id].surfEnd = tc + 1.3; }
      else if (e === 'catapult') keys.push({t: tc, x: xc, y: 0, z: zc, ry: Math.PI, kind: 'fall', mode: 'fall', vx: side * 3.2, vy: 21, vz: -9, g: G});
      else keys.push({t: tc, x: xc, y: 0, z: zc, ry: Math.PI, kind: 'fall', mode: 'fall', vx: side * (5.0 + (id % 3) * 0.4), vy: 15.0 + (id % 2), vz: -3.0, g: G});
      falls.push({i: id, t: tc, wx: xc, wy: 0, wz: zc, end: e}); }
    keys.sort((p, q) => p.t - q.t); tracks[id] = keys; info[id].tc = tc;
  }
  return {tracks, roles: R, W, falls, jump, info, lane, zOf: null};
}
if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('domino_sim.js')) {
  const S = build(+(process.argv[2] || 1), 7); console.log(JSON.stringify(S.roles), 'wave end', rowT.at(-1).toFixed(1));
  for (const f of S.falls.sort((a, b) => a.t - b.t)) console.log('out', f.i + 1, f.t.toFixed(2), 'z', f.wz.toFixed(1), 'front', frontZ(f.t).toFixed(1));
  console.log('jump', JSON.stringify(S.jump)); const wk = S.tracks[7]; console.log('W keys', wk.length, JSON.stringify(wk.at(-2)), JSON.stringify(wk.at(-1)), 'tw', S.info[7].tw, 'frontZ(tw)', frontZ(S.info[7].tw));
}
