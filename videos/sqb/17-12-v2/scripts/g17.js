// Cadre commun du lot du 17/12 : un jeu = sim (fonctions pures) + décor + script + caméras ; ce fichier fait le reste
// (monde, avatars, numéros, champion, mascotte, voix/bannières/SFX par défaut, plans, rendu, META pour overlay_sqb4.py).
import {THREE, world, Episode, num, shakeAt, groupCam, finalizeMeta, FPS, HOOK, TAIL, buildShots, lerp, smooth, Bursts, timeMap2, director, poseOf, applyPose, fitTags, SC, TORSO, SHIRTS, rgb, label} from './core16.js';
export * from './core16.js';
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
import {clamp, ss, mix, seg, keyf, ballis, aimV, arcP, walkP, fcount} from './simlib.js';
export * from './simlib.js';

export async function runGame(C) {
  const QS = new URLSearchParams(location.search);
  const CHAMP = +(QS.get('champ') ?? C.champ), W = +(QS.get('w') ?? C.w), SEED = +(QS.get('data') || C.seed), N = C.N || 8;
  const S = C.sim(SEED, W, CHAMP); const outs = S.outs.slice().sort((a, b) => a.t - b.t); const fo = i => outs.find(f => f.i === i).t;
  const TM = timeMap2(C.slowWins(S)), {vidT: V, simT} = TM, END = V(S.END0), TOTAL = END + TAIL, NF = Math.round(TOTAL * FPS);
  const tsOf = v => v < END ? simT(Math.max(0, v)) : S.END0;
  const Wd = await world({...C.world, champ: CHAMP, N});
  const {scene, cam, grab, grade, std, L, avs, CH, ST} = Wd; if (C.world.keyI) L.key.intensity = C.world.keyI;
  const fx = new Bursts(scene, 9000);
  // ---- pseudos des abonnés (paramètre ?nicks=a,b,c,d,e) : jusqu'à 5 joueurs, priorité gagnant, champion puis derniers éliminés ; les autres gardent le seul numéro ----
  const NICKS = (QS.get('nicks') || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 5);
  const nickOf = {};
  { const order = []; const push = i => { if (!order.includes(i)) order.push(i); }; push(W); push(CHAMP); outs.slice().reverse().forEach(f => push(f.i)); for (let i = 0; i < N; i++) push(i);
    NICKS.forEach((nk, k) => { const i = order[k]; nickOf[i] = nk; const a = avs[i]; scene.remove(a.tag); a.tag = label('#' + (i + 1), '#' + rgb(SHIRTS[i]).getHexString(), '#ffffff', 0.5, nk); scene.add(a.tag); }); }
  const env = (await C.build({Wd, fx, S, V, END, CHAMP, W, outs, fo, TM})) || {};
  const ptOf = (i, ts) => { const p = S.pose(i, ts); return V3(p.x, p.y, p.z); };
  // ---------- scénario ----------
  const id1 = i => `#${i + 1}`; const E = Episode(); E.counter.push([0, `${N}`]);
  E.say(0.2, `Choisis ton numéro 1-${N} !`); E.fx(0, 'whoosh_intro'); for (const d of [1.2, 0.6, 0.3]) E.fx(HOOK - d, 'countdown_beep'); E.fx(HOOK, 'countdown_beep', {hi: true});
  E.ban(HOOK, 1.6, `${id1(CHAMP)} REMET SON TITRE !`, 'champ'); E.say(HOOK + 0.1, `Le ${id1(CHAMP)} remet son titre !`);
  for (const f of outs) { if (f.sfx === false) continue; E.fx(V(f.t), 'bell'); E.fx(V(f.t) + 0.05, 'fall'); E.flashes.push(V(f.t)); E.fx(V(f.t), 'explosion_heavy'); E.fx(V(f.t) - 0.15, 'whoosh'); }
  { let k = 0; for (const f of outs) { k++; E.counter.push([V(f.t) + 0.25, `${N - k}`]); } }
  for (const f of outs) if (!f.noLaugh) E.reactions.push({t: V(f.t) - 0.2, mode: 'laugh', dur: 1.0}); E.reactions.sort((a, b) => a.t - b.t);
  E.ban(END - 0.45, 1.05, `LE ${id1(W)} GAGNE !`, 'win'); E.say(END - 0.55, `Le ${id1(W)} gagne !`); E.fx(END - 0.3, 'fanfare');
  for (let q = 0; q < 10; q++) E.fx(END - 5 + q * 0.5, 'countdown_beep', {hi: q > 6});
  C.script({E, V, END, S, num, id1, CHAMP, W, fx, TM, TOTAL, outs, fo, N});
  // ---------- plans ----------
  const raw = C.shots({V, S, END, TOTAL, CHAMP, W, outs, fo, HOOK});
  if (C.trim) for (const r of raw) { const m = C.trim[r.cam]; if (m === undefined) continue; const h = outs.map(f => V(f.t)).find(t => t > r.t0 && t < r.t1); if (h !== undefined) r.t1 = Math.min(r.t1, h + m); }  // coupe les plans où la victime quitte le cadre (images vides)
  raw.sort((a, b) => a.t0 - b.t0); for (let k = 1; k < raw.length; k++) { const p = raw[k - 1], c = raw[k]; if (c.t0 < p.t1) { if (c.t0 - p.t0 >= 0.6) p.t1 = c.t0; else c.t0 = p.t1; } } for (let k = raw.length - 1; k >= 0; k--) if (raw[k].t1 - raw[k].t0 < 0.3) raw.splice(k, 1);
  for (let k = 1; k < raw.length; k++) if (raw[k].t0 - raw[k - 1].t1 > 0 && raw[k].t0 - raw[k - 1].t1 < 0.5) raw[k - 1].t1 = raw[k].t0;
  const base = buildShots(raw, TOTAL, v => TM.slowAt(simT(Math.max(0, Math.min(v, END))))).map(s => ({...s, phase: s.t0 >= TOTAL - 0.5 ? 'LOOP_CUT' : s.phase}));
  // montage : plans longs (>2,3 s) coupés sur l'action (impact) puis changement d'angle/serrage (alt) ; jamais pendant hook, duel, victoire
  const NOSPLIT = /HOOK|WIN|DUEL|LOOP/; const shots = []; let altk = 0;
  for (const s of base) {
    if (NOSPLIT.test(s.phase) || s.t1 - s.t0 <= 2.3) { shots.push({...s, alt: 0}); continue; }
    const hit = outs.map(f => V(f.t)).find(t => t > s.t0 + 0.9 && t < s.t1 - 0.6); const cuts = [s.t0];
    if (hit !== undefined) cuts.push(hit - 0.12); cuts.push(s.t1);
    for (let k = 0; k + 1 < cuts.length; k++) { const a = cuts[k], b = cuts[k + 1], m = Math.max(1, Math.round((b - a) / 2.2)); for (let q = 0; q < m; q++) shots.push({...s, t0: a + (b - a) * q / m, t1: a + (b - a) * (q + 1) / m, alt: (k > 0 || q > 0) ? (altk++ % 2 ? -1 : 1) : 0}); }
  }
  for (const s of shots) if (s.t0 > HOOK + 0.1 && s.t0 < TOTAL - 0.5) E.fx(s.t0 - 0.04, 'whoosh', {g: 0.16});  // whoosh de transition sur chaque coupe
  const camShot = v => shots.find(s => v >= s.t0 && v < s.t1) || shots.at(-1);
  console.log('SH', JSON.stringify(shots.map(q => [q.cam, +q.t0.toFixed(2), +q.t1.toFixed(2)])));
  const ctx = {ts: 0, tv: 0, shot: shots[0], S, V, END, CHAMP, W, ptOf, V3, shake: 0, THREE, smooth, lerp, TM, outs, fo, scene, cam, env};
  const cams = C.cams(ctx);
  const altCam = (c0, sh, tv) => { if (!sh.alt) return c0; const k = smooth(Math.min(1, (tv - sh.t0) / 0.5)); const l = c0.look.clone(), d = c0.pos.clone().sub(l); const ang = sh.alt * 0.42; const cs = Math.cos(ang), sn = Math.sin(ang);
    const p = V3(d.x * cs + d.z * sn, d.y * 0.9, -d.x * sn + d.z * cs).multiplyScalar(0.8 - 0.05 * k); return {pos: l.clone().add(p), look: l}; };
  const at = v => { let k = 0; for (let i = 0; i < shots.length; i++) if (shots[i].t0 <= v) k = i; return k; };
  const cut = (i, v) => altCam(cams[shots[i].cam](v, shots[i]), shots[i], v);
  const direct = v => { const i = at(v), sh = shots[i], cur = cut(i, v), same = i > 0 && shots[i - 1].cam === sh.cam && sh.alt === 0; const u = (v - sh.t0) / (i === 1 ? 0.45 : 0.1);
    if (i > 0 && u < 1 && (same || i === 1)) { const pr = cut(i - 1, v), k = smooth(u); return {pos: pr.pos.clone().lerp(cur.pos, k), look: pr.look.clone().lerp(cur.look, k)}; } return cur; };
  window.META = finalizeMeta({FPS, NF, TOTAL, END, E, extra: {outs: outs.map(f => [f.i + 1, +V(f.t).toFixed(1)]), seed: SEED, n: N, game: C.id, title: C.title, winner: W + 1, champion: CHAMP + 1, counterLabel: 'EN VIE', shots, musicGaps: [],
    streak: [], music: C.music}});
  console.log('EV', JSON.stringify(outs.map(f => [f.i + 1, +V(f.t).toFixed(1)])), 'END', END.toFixed(1), 'TOTAL', TOTAL.toFixed(1));
  window.NF = NF;
  const shakeT = outs.map(f => f.t);
  window.renderFrame = i => {
    const tv = i / FPS, ts = tsOf(Math.min(tv, TOTAL)); const shot = camShot(tv); std.update(tv);
    ctx.ts = ts; ctx.tv = tv; ctx.shot = shot; ctx.shake = shakeAt(ts, shakeT, 0.35, 0.6);
    avs.forEach((a, k) => {
      const p = S.pose(k, ts); if (p.u === undefined) p.u = 0; if (p.dt === undefined) p.dt = 0; const o = poseOf(p, tv, k); if (p.o) Object.assign(o, p.o);
      const sy = p.sy ?? 1, sx = p.sx ?? 1; a.group.scale.set(SC * sx, SC * sy, SC * (p.sz ?? sx));
      o.x = p.x; o.y = p.y + TORSO * sy + (p.dy || 0); o.z = p.z; o.ry = p.ry ?? o.ry; if (p.rx !== undefined) o.rx = p.rx; if (p.rz !== undefined) o.rz = p.rz;
      o.vis = p.vis !== false && p.y > C.world.floorY - 0.4; applyPose(a, o); a.group.visible = o.vis;
      a.tag.visible = o.vis && !p.notag; a.tag.position.set(p.x, p.y + (TORSO + 1.15) * Math.max(0.5, sy), p.z);
    });
    const g0 = avs[CHAMP].group.position; CH.update({x: g0.x, y: g0.y, z: g0.z}, tv, avs[CHAMP].group.visible && g0.y > C.world.floorY, 0.04); fx.update(ts);
    if (env.update) env.update(ts, tv, ctx);
    const cc = direct(tv); cc.pos.x += Math.sin(tv * 90) * ctx.shake * 0.14; cc.pos.y += Math.cos(tv * 77) * ctx.shake * 0.14;
    if (ST) ST.update(tv, E.reactions, END);
    cam.fov = ((C.fov && C.fov[shot.cam]) || C.fovDefault || 56) - (shot.alt ? 4 : 0); cam.updateProjectionMatrix(); cam.position.copy(cc.pos); cam.lookAt(cc.look); CH.fit(cam); fitTags(avs, cam, 0.5);
    grade.uniforms.warm.value = C.warm ?? 0; window.CAMPOS = [shot.cam, cam.position.toArray().map(v => +v.toFixed(1))]; return grab(tv);
  };
  window.READY = true;
}
