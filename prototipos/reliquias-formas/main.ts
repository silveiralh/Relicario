import * as THREE from 'three';
import { RELIC_FORMS, RELIC_FORMS_2 } from '../../src/render/relicforms';
import { relicMesh } from '../../src/render/relics';
import { loadModels } from '../../src/render/assets';
import { RELICS, RelicId } from '../../src/progression';

const q = new URLSearchParams(location.search), ghost = q.has('abertura');
const cv = document.getElementById('cv') as HTMLCanvasElement, lab = document.getElementById('lab')!;
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
R.setPixelRatio(devicePixelRatio); R.setSize(innerWidth, innerHeight, false);
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = ghost ? 0.9 : 1.1; R.setScissorTest(true); R.autoClear = false;

const GHOST_VS = `varying vec3 vN; varying vec3 vV;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const GHOST_FS = `uniform vec3 uColor; varying vec3 vN; varying vec3 vV;
void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
  vec3 col = uColor * (0.55 + 1.1 * f) + vec3(1.0) * f * f * 0.35;
  gl_FragColor = vec4(col, 0.32 + 0.68 * f); }`;
function ghostify(m: THREE.Object3D, color: string) {
  const c = new THREE.Color(color), h = { h: 0, s: 0, l: 0 }; c.getHSL(h); c.setHSL(h.h, 1, 0.56);
  m.traverse(o => { const me = o as THREE.Mesh; if (!me.isMesh) return; me.material = new THREE.ShaderMaterial({ uniforms: { uColor: { value: c } }, vertexShader: GHOST_VS, fragmentShader: GHOST_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide }); });
}

type Cell = { scene: THREE.Scene; obj: THREE.Object3D; cam: THREE.PerspectiveCamera };
const cells: Cell[][] = [];
const ALL: Record<string, { name: string; color: string; opts: readonly (readonly [string, () => THREE.Group])[] }> = { ...RELIC_FORMS, ...RELIC_FORMS_2 };
const r2 = q.has('ids'), ids = r2 ? q.get('ids')!.split(',') : Object.keys(RELIC_FORMS);
const NC = r2 ? 4 : 5;

function mkScene(obj: THREE.Object3D, color: string): Cell {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xcfc8ff, 0x1a1420, 1.1));
  const k = new THREE.DirectionalLight(0xfff0d8, 2.4); k.position.set(3, 5, 6); scene.add(k);
  const rim = new THREE.DirectionalLight(new THREE.Color(color), 2); rim.position.set(-5, 2, -4); scene.add(rim);
  if (ghost) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(.35, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(color), transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending }));
    orb.scale.setScalar(3.2); orb.position.z = -1; scene.add(orb);
    ghostify(obj, color);
  }
  const spin = new THREE.Group(); spin.add(obj); spin.rotation.z = 0.18; scene.add(spin);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 0.25, 4.2); cam.lookAt(0, 0, 0);
  return { scene, obj, cam };
}
function fallback(id: RelicId) { const g = relicMesh(id); const r = g.getObjectByName('ring'); if (r) g.remove(r); return g; }

async function build() {
  const cur: THREE.Group[] = ids.map(id => fallback(id as RelicId)); // modelos ainda não carregados = o losango
  await loadModels(() => {}, undefined, ['rl_star_blue', 'rl_Gem_Large', 'rl_lantern_hanging']);
  ids.forEach((id, i) => {
    const f = ALL[id], row: Cell[] = [];
    if (!r2) { const a = cur[i]; a.scale.multiplyScalar(0.55); row.push(mkScene(a, f.color)); }
    const b = fallback(id as RelicId); b.scale.multiplyScalar(0.55); row.push(mkScene(b, f.color));
    for (const [, fn] of f.opts) { const o = fn(); o.scale.multiplyScalar(1.1); row.push(mkScene(o, f.color)); }
    cells.push(row);
  });
  labels();
  (window as any).ready = true;
}
function geom() { const W = innerWidth, H = innerHeight, x0 = 50, y0 = 34, cw = (W - x0) / NC, ch = (H - y0) / ids.length; return { W, H, x0, y0, cw, ch }; }
function labels() {
  const { x0, y0, cw, ch } = geom(); let h = `<div class="h">${ghost ? 'Como aparecem na abertura (brilho fantasma)' : 'Como aparecem no jogo (sobre o chefão, no chão, no menu)'} · colunas A, B e C são as propostas</div>`;
  ids.forEach((id, r) => {
    const f = ALL[id];
    h += `<div class="r" style="top:${y0 + r * ch}px;height:${ch}px;text-align:center;color:${f.color}">${f.name}</div>`;
    const names = [...(r2 ? ['Hoje'] : ['Hoje na abertura', 'Hoje no jogo']), ...f.opts.map(o => o[0])];
    names.forEach((n, c) => { h += `<div class="c" style="left:${x0 + c * cw}px;width:${cw}px;top:${y0 + (r + 1) * ch - 26}px;color:${c < NC - 3 ? '#9a90b0' : f.color}">${n}</div>`; });
  });
  lab.innerHTML = h;
}
const t0 = performance.now();
function loop() {
  requestAnimationFrame(loop);
  const t = q.has('t') ? +q.get('t')! : (performance.now() - t0) / 1000;
  const { H, x0, y0, cw, ch } = geom();
  R.setViewport(0, 0, innerWidth, innerHeight); R.setScissor(0, 0, innerWidth, innerHeight); R.setClearColor(0x0d0a16); R.clear();
  cells.forEach((row, r) => row.forEach((c, k) => {
    c.obj.rotation.y = q.has('t') ? 0.45 : t * 0.9 + r + k * 0.4;
    c.obj.traverse(o => { if (o.name === 'spin') o.rotation.y = t * 1.6; });
    const x = x0 + k * cw, y = H - (y0 + (r + 1) * ch);
    c.cam.aspect = cw / ch; c.cam.updateProjectionMatrix();
    R.setViewport(x, y + 14, cw, ch - 14); R.setScissor(x, y, cw, ch);
    R.setClearColor(k < NC - 3 ? 0x15111f : 0x1b1530); R.clear(); R.render(c.scene, c.cam);
  }));
}
build(); loop();
