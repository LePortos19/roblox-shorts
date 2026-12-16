// Kit commun du lot du 13/12 : plateau télé (studio néon), post-traitement ciné, champion couronné, utilitaires.
import {THREE, W, H, rgb, rng, lerp, smooth, label, avatar, SHIRTS, PANTS, SKINS, dark, skyTexture} from './common3d.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {loadGLB} from './mascot3d.js';
export {THREE, loadGLB};

const GRADE = {uniforms: {tDiffuse: {value: null}, time: {value: 0}, aberr: {value: 0.0025}, vig: {value: 0.55}, sat: {value: 1.12}, warm: {value: 0.0}},
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, aberr, vig, sat, warm; varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453);}
  void main(){ vec2 c=vUv-0.5; float d=dot(c,c);
    vec2 o=c*aberr*(0.5+4.0*d);
    vec3 col=vec3(texture2D(tDiffuse,vUv+o).r, texture2D(tDiffuse,vUv).g, texture2D(tDiffuse,vUv-o).b);
    float l=dot(col,vec3(0.2126,0.7152,0.0722)); col=mix(vec3(l),col,sat);
    col=(col-0.5)*1.07+0.5; col+=vec3(warm,0.0,-warm)*0.05;
    col*=1.0-vig*smoothstep(0.12,0.75,d*1.9);
    col+=(h(vUv*1000.0)-0.5)*0.02;
    gl_FragColor=vec4(col,1.0);} `};

export function setup13({bloom = 0.75, radius = 0.6, threshold = 0.85, bg = 0x05060f, env = 0.35} = {}) {
  const r = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
  r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.9; document.body.appendChild(r.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = env;
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 400);
  const comp = new EffectComposer(r); comp.addPass(new RenderPass(scene, cam));
  comp.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), bloom, radius, threshold));
  const grade = new ShaderPass(GRADE); comp.addPass(grade); comp.addPass(new OutputPass());
  return {r, scene, cam, comp, grade, grab: (tv = 0) => { grade.uniforms.time.value = (tv * 7.3) % 5; comp.render(); return r.domElement.toDataURL('image/jpeg', 0.94); }};
}

// ---- plateau télé : sol sombre réfléchissant, anneau LED, projecteurs avec faisceaux, fosse néon, rampe de spots ----
export function studio(scene, {floorY = -6, accent = 0xff2bd6, accent2 = 0x00e5ff, radius = 7.5, seed = 7} = {}) {
  const R = rng(seed), g = new THREE.Group(); scene.add(g);
  // fosse : plan néon très bas + grille
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshBasicMaterial({color: 0x1a0830})); pit.rotation.x = -Math.PI / 2; pit.position.y = floorY; g.add(pit);
  const grid = new THREE.GridHelper(160, 80, accent, 0x3a1060); grid.position.y = floorY + 0.02; grid.material.transparent = true; grid.material.opacity = 0.5; g.add(grid);
  for (let k = 0; k < 4; k++) { const ring = new THREE.Mesh(new THREE.RingGeometry(10 + k * 7, 10.35 + k * 7, 96), new THREE.MeshBasicMaterial({color: k % 2 ? accent2 : accent, toneMapped: false, transparent: true, opacity: 0.8 - k * 0.15, side: THREE.DoubleSide}));
    ring.rotation.x = -Math.PI / 2; ring.position.y = floorY + 0.05; g.add(ring); }
  // tours de projecteurs autour (colonnes sombres + têtes + faisceaux additifs)
  const beams = [];
  const bm = (col) => new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: 0.02, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false});
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2 + 0.3, rr = 24 + R() * 6, x = Math.sin(a) * rr, z = -Math.cos(a) * rr - 6;
    const col = [accent, accent2, 0xffd040][k % 3];
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.2, 30, 1.2), new THREE.MeshStandardMaterial({color: 0x0c0c18, roughness: 0.4, metalness: 0.7})); tower.position.set(x, floorY + 14, z); g.add(tower);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshBasicMaterial({color: col, toneMapped: false})); lamp.position.set(x, floorY + 28.5, z); g.add(lamp);
    const L = 34, cone = new THREE.Mesh(new THREE.ConeGeometry(3.2, L, 28, 1, true), bm(col)); cone.geometry.translate(0, -L / 2, 0); cone.position.copy(lamp.position); g.add(cone);
    beams.push({cone, base: new THREE.Vector3(x, 0, z), k, a});
  }
  const down = new THREE.Vector3(0, -1, 0), tmp = new THREE.Vector3(), q = new THREE.Quaternion();
  const api = {group: g, beams, update(t) { for (const b of beams) { tmp.set(Math.sin(t * 0.6 + b.k) * 7, 0, Math.cos(t * 0.5 + b.k * 1.7) * 7 - 3).sub(b.cone.position).normalize();
    b.cone.quaternion.copy(q.setFromUnitVectors(down, tmp)); } }};
  return api;
}

// ---- champion : couronne d'or (Blender) qui flotte, pilier de lumière, anneau au sol, étiquette dorée ----
export async function makeCrown() { const c = await loadGLB('assets/crown.glb'); c.rotation.x = -Math.PI / 2 * 0; return c; }
function bannerSprite(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#ffcc22'; g.strokeStyle = '#3a1a00'; g.lineWidth = 12; g.beginPath(); g.roundRect(10, 10, 492, 108, 36); g.fill(); g.stroke();
  g.fillStyle = '#3a1a00'; g.font = '900 64px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, depthTest: false})); s.scale.set(1.6, 0.4, 1); s.renderOrder = 11; return s;
}
export async function champion(scene, av, scaleAv) {
  const crown = await makeCrown(); crown.scale.setScalar(0.95); av.group.add(crown); crown.position.set(0, 1.14, 0);
  // Blender: couronne Z-up -> glTF Y-up automatiquement; rien à faire
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 40, 24, 1, true), new THREE.MeshBasicMaterial({color: 0xffc830, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false}));
  scene.add(halo);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 48), new THREE.MeshBasicMaterial({color: 0xffd040, toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.9})); ring.rotation.x = -Math.PI / 2; scene.add(ring);
  const tag = bannerSprite('CHAMPION'); scene.add(tag);
  return {crown, halo, ring, tag, fit(camera) { const d = tag.position.distanceTo(camera.position); const f = Math.max(0.45, Math.min(1, d / 11)); tag.scale.set(1.6 * f, 0.4 * f, 1); }, update(p, t, vis = true, groundY = 0.04) {
    crown.rotation.y = t * 2.2; crown.position.y = 1.14 + 0.06 * Math.sin(t * 4);
    halo.visible = ring.visible = tag.visible = vis; halo.position.set(p.x, p.y + 18, p.z); halo.material.opacity = 0.12 + 0.05 * Math.sin(t * 5);
    ring.position.set(p.x, groundY, p.z); ring.scale.setScalar(1 + 0.12 * Math.sin(t * 6)); tag.position.set(p.x, p.y + 2.0 * scaleAv + 0.55, p.z);
  }};
}
export {SHIRTS, PANTS, SKINS, dark, label, avatar, rgb, rng, lerp, smooth, skyTexture};

// fusionne une liste de plans bruts (temps vidéo) en une chaîne continue sans trou
export function buildShots(raw, TOTAL, slowAt = () => 1) {
  raw = raw.slice().sort((a, b) => a.t0 - b.t0); const shots = []; let cur = 0;
  for (const s of raw) { if (s.t0 < cur - 0.01) continue; if (s.t0 > cur + 0.05) shots.push({t0: cur, t1: s.t0, cam: 'wide', phase: 'ACTION', push: 0}); shots.push(s); cur = s.t1; }
  if (cur < TOTAL) shots.push({t0: cur, t1: TOTAL, cam: 'wide', phase: 'ACTION', push: 0});
  shots.forEach(s => { s.slow = slowAt((s.t0 + s.t1) / 2); }); return shots;
}
export function stagePodium(scene, x, y, z, r = 3.2) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, 6, 40), new THREE.MeshStandardMaterial({color: 0x15152a, roughness: 0.3, metalness: 0.8})); m.position.set(x, y - 3, z); scene.add(m);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.08, 12, 80), new THREE.MeshBasicMaterial({color: 0x00e5ff, toneMapped: false})); ring.rotation.x = Math.PI / 2; ring.position.set(x, y - 0.05, z); scene.add(ring);
  const ring2 = ring.clone(); ring2.material = new THREE.MeshBasicMaterial({color: 0xff2bd6, toneMapped: false}); ring2.position.y = y - 1.2; scene.add(ring2); return m;
}
