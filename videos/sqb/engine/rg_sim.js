// « Feu Rouge, Feu Vert » : Maître Brique tourne le dos (vert) puis se retourne (rouge) ; qui bouge au rouge est foudroyé.
import {mulberry} from './track.js';
export const N = 8, PIT = -9, G = 14, HALF = 5.4, Z0 = 18, ZF = -30, ZM = -35;
export const f = t => 2.8 + (t - 2.8) * 1.25;               // dilatation de la partie jeu
export const GREENS = [[2.8, 5.2], [6.6, 9.0], [10.6, 12.6], [14.0, 15.0], [17.0, 19.0]].map(([a, b]) => [f(a), f(b)]);
export const isGreen = t => GREENS.some(([a, b]) => t >= a && t < b);
export function build(seed, W, CH = -1) {
  const rnd = mulberry(seed), ids = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => i !== W && i !== CH); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const [A, B, C, D, E, F] = ids; const Gg = CH >= 0 && CH !== W ? CH : ids.pop(); const R = {A, B, C, D, E, F, G: Gg, W};
  const laneOrder = [A, E, B, C, D, Gg, W, F]; const lane = {}; laneOrder.forEach((id, k) => lane[id] = -3.7 + k * 1.06);
  const Tg = GREENS.reduce((s, [a, b]) => s + (b - a), 0); const vW = (Z0 - ZF + 0.4) / (Tg - 0.05);
  const redT = k => GREENS[k][1];
  // chaque joueur a SA propre élimination (aucune « double ») :
  // A patine sur la glace et ne freine pas ; B pousse C au rouge (C foudroyé) puis danse de joie (B foudroyé) ;
  // E ramasse la pièce d'or posée au rouge ; D croit au faux feu vert ; F passe à travers la glace qui craque ; G (champion) plonge vers la ligne et est foudroyé en plein vol.
  const R0 = redT(0), R1 = redT(1), R2 = redT(2), R3 = redT(3), R4 = redT(4);
  const PUSH = R1 + 0.35, CT = R1 + 0.75, BT = R1 + 1.95, COIN = R2 + 0.25, ET = R2 + 1.05, DT3 = R3 + 0.5, CRACK = GREENS[4][0] + 0.45, FT = GREENS[4][0] + 0.95, DIVE = R4 + 0.05, GT = R4 + 0.38;
  const SP = {
    [A]: {v: 0.95, over: [{t0: R0, dur: 1.05, kind: 'skate', f: t => 1.05 - 0.5 * t}], end: {t: R0 + 1.05, how: 'laser'}},
    [B]: {v: 0.95, over: [], poses: [{t0: PUSH - 0.2, t1: PUSH + 0.3, kind: 'push'}, {t0: BT - 1.0, t1: BT, kind: 'dance'}], end: {t: BT, how: 'laser'}},
    [C]: {v: 0.95, over: [{t0: PUSH, dur: CT - PUSH, kind: 'stumble', f: t => 1.5 - 1.2 * t, dx: 0.35}], end: {t: CT, how: 'laser'}},
    [E]: {v: 0.97, over: [], poses: [{t0: COIN + 0.35, t1: ET, kind: 'pick'}], creep: {t0: COIN + 0.05, t1: COIN + 0.35, d: 0.0}, end: {t: ET, how: 'laser'}},
    [D]: {v: 0.96, over: [{t0: R3, dur: DT3 - R3, kind: 'run', f: () => 1}], end: {t: DT3, how: 'laser'}},
    [F]: {v: 0.975, over: [], end: {t: FT, how: 'ice'}},
    [Gg]: {v: 0.915, over: [], end: {t: GT, how: 'dive', t0: DIVE}},
    [W]: {v: 1.0, over: [], stopAtFinish: true}};
  const DT = 0.02, tracks = [], falls = [], info = {}; let tW = null;
  for (let id = 0; id < N; id++) {
    const sp = SP[id]; let x = lane[id]; const v = vW * sp.v; let z = Z0; const keys = []; const push = (t, o) => keys.push({t, x, y: 0, z, ry: Math.PI, ...o}); let last = null;
    const ov = t => sp.over.find(o => t >= o.t0 && t < o.t0 + o.dur); const pz = t => (sp.poses || []).find(o => t >= o.t0 && t < o.t1);
    push(0, {kind: 'idle', mode: 'hold'}); let tFin = null; const tStop = sp.end ? (sp.end.how === 'dive' ? sp.end.t0 : sp.end.t) : 99;
    for (let t = 0; t < 40; t += DT) {
      if (t >= tStop - 1e-6) break;
      const o = ov(t), g = isGreen(t); let s = g ? v : (o ? v * o.f((t - o.t0) / o.dur) : 0);
      if (o && o.dx) x += o.dx * DT / o.dur;
      if (id === W && z <= ZF) { s = 0; if (tFin === null) tFin = t; }
      z -= s * DT; const pp = pz(t); const kind = pp ? pp.kind : s > 0.3 ? (o && o.kind ? o.kind : 'run') : (t < GREENS[0][0] - 0.1 ? 'idle' : 'brace');
      if (Math.round(t / DT) % 8 === 0 || kind !== last) { push(t, {kind, z, x, mode: 'walk'}); last = kind; }
    }
    if (id === W) { keys.push({t: tFin, x, y: 0, z: ZF, ry: Math.PI, kind: 'jump', mode: 'jump', apex: 1.6}); keys.push({t: tFin + 0.7, x: x * 0.5, y: 0, z: ZF - 2.2, ry: Math.PI, kind: 'cheer', mode: 'hold'}); tW = tFin; info[id] = {tFin}; }
    else { const e = sp.end, side = x < 0 ? -1 : 1;
      if (e.how === 'ice') { keys.push({t: e.t, x, y: 0, z, ry: Math.PI, kind: 'gasp', mode: 'fall', vx: 0, vy: 2.5, vz: -1.2, g: G}); falls.push({i: id, t: e.t, wx: x, wy: 0, wz: z, how: 'ice'}); }
      else if (e.how === 'dive') { const u = (e.t - e.t0) / 0.75; keys.push({t: e.t0, x, y: 0, z, ry: Math.PI, kind: 'dive', mode: 'jump', apex: 1.5}); const zz = z - 4.2 * u, yy = 4 * 1.5 * u * (1 - u); keys.push({t: e.t0 + 0.75, x, y: 0, z: z - 4.2, ry: Math.PI, kind: 'dive', mode: 'hold'}); keys.splice(keys.length - 1, 1); keys.push({t: e.t, x, y: yy, z: zz, ry: Math.PI, kind: 'fall', mode: 'fall', vx: side * 6.4, vy: 10, vz: 2, g: G}); falls.push({i: id, t: e.t, wx: x, wy: yy, wz: zz, how: 'laser'}); }
      else { keys.push({t: e.t, x, y: 0, z, ry: Math.PI, kind: 'fall', mode: 'fall', vx: side * (6.2 + (id % 3) * 0.4), vy: 11 + (id % 2), vz: 4, g: G}); falls.push({i: id, t: e.t, wx: x, wy: 0, wz: z, how: 'laser'}); }
      info[id] = {t: e.t}; }
    keys.sort((a, b) => a.t - b.t); tracks[id] = keys;
  }
  const EVT = {PUSH, CT, BT, COIN, ET, DT3, CRACK, FT, DIVE, GT};
  const END0 = Math.max(...falls.map(q => q.t)) + 0.85;
  return {tracks, roles: R, W, falls, info, lane, tW, END0, EVT, vW, redT: GREENS.map(g => g[1]), greenT: GREENS.map(g => g[0])};
}
export function mascotAngle(t) { // 0 = regarde les joueurs (rouge), PI = de dos (vert) ; faux-vert : retournement à GREENS[3][1] avec lampe encore verte
  let a = 0; for (const [g0, g1] of GREENS) { const u0 = Math.min(1, Math.max(0, (t - (g0 - 0.35)) / 0.3)), u1 = Math.min(1, Math.max(0, (t - g1) / 0.28)); a = Math.max(a * 0, 0); if (t >= g0 - 0.35 && t < g1 + 0.28) return Math.PI * (u0 * (1 - u1)); }
  return 0; }
export const lampGreen = t => GREENS.some(([a, b], k) => t >= a - 0.1 && t < b + (k === 3 ? 0.65 : 0));
if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('rg_sim.js')) { const S = build(4, 1, 3); console.log(JSON.stringify(S.roles), 'vW', S.vW.toFixed(2), 'tW', S.tW.toFixed(2), 'END0', S.END0.toFixed(2)); for (const q of S.falls.sort((a, b) => a.t - b.t)) console.log('out', q.i + 1, q.t.toFixed(2), 'z', q.wz.toFixed(1)); console.log('greens', JSON.stringify(GREENS.map(g => g.map(v => +v.toFixed(2))))); }
