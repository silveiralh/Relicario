// Efeito de chão de cada escola, portado da demo de classes (shadowGround, clockGround,
// natureGround, soulGround) e as caveiras do Necromante em qualquer magia.
import * as THREE from 'three';
import { ConeEmitter } from './particulas';
import { SchoolId } from '../schools';
import { fxTex, rnd, SpellFx, V3 } from './spellfx';
import { leafCut, soulFlame, soulWisp } from './schoolfx';
import { fxCols, smokeBig, voidDome, voidPool } from './schoolvis';
import { end, QS } from './waterfx';

type V = THREE.Vector3;
const UP = new THREE.Euler(-Math.PI / 2, 0, 0);
const at = (fx: SpellFx, t: number, fn: () => void) => (t <= 0 ? fn() : fx.task(t, undefined, fn));

function canvasTex(n: number, draw: (x: CanvasRenderingContext2D, n: number) => void) {
  const cv = document.createElement('canvas'); cv.width = cv.height = n; draw(cv.getContext('2d')!, n);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Mostrador de relógio com algarismos romanos (Tempo). */
const clockTex = canvasTex(256, (x, n) => {
  x.translate(n / 2, n / 2); x.strokeStyle = '#fff'; x.fillStyle = '#fff';
  x.lineWidth = 5; x.beginPath(); x.arc(0, 0, n * 0.47, 0, 7); x.stroke();
  x.lineWidth = 2; x.beginPath(); x.arc(0, 0, n * 0.38, 0, 7); x.stroke();
  x.font = '700 24px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 60; i++) { x.save(); x.rotate((i / 60) * 6.283); x.fillRect(-1, -n * 0.47, i % 5 ? 2 : 4, i % 5 ? 8 : 16); x.restore(); }
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = (i / 12) * 6.283; x.fillText(t, Math.sin(a) * n * 0.31, -Math.cos(a) * n * 0.31); });
  x.beginPath(); x.arc(0, 0, 6, 0, 7); x.fill();
});
function decal(fx: SpellFx, map: THREE.Texture, p: V, c: number, s: number, life: number, vr: number, add = true) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, color: c, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
  m.rotation.x = -Math.PI / 2; m.position.copy(p); m.scale.setScalar(s); m.renderOrder = 1; fx.scene.add(m);
  fx.task(life, lt => { (m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, lt / 0.15) * (1 - lt / life) * fx.dimK; m.rotation.z += vr * 0.016; }, () => { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
}
/** Anéis de astrolábio girando em eixos diferentes. */
function astro(fx: SpellFx, p: V, R: number, dur: number, c1: number, c2: number) {
  const g = new THREE.Group(); g.position.copy(p);
  const ms = [0, 1, 2].map(i => { const col = i === 2 ? c2 : c1; const m = new THREE.Mesh(new THREE.TorusGeometry(R * (1 - i * 0.16), 0.035, 8, 48), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.6, transparent: true })); g.add(m); return m; });
  fx.scene.add(g);
  fx.task(dur, lt => {
    const k = Math.min(lt / 0.2, 1) * (lt > dur - 0.3 ? Math.max(0, (dur - lt) / 0.3) : 1); g.scale.setScalar(Math.max(k, 0.01));
    ms[0].rotation.set(lt * 3, lt * 1.3, 0); ms[1].rotation.set(1.2, -lt * 4, lt * 2); ms[2].rotation.set(-lt * 2.4, 0.6, lt * 3.4);
  }, () => { g.removeFromParent(); ms.forEach(m => { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }); });
}

export function shadowGround(fx: SpellFx, p: V, R: number, dur: number, big = 1) {
  const [c1] = fxCols('sombra');
  voidPool(fx, p, R * 1.25, dur + 0.6);
  fx.D({ tex: 'twirl_02', p, c: 0x0a0214, norm: true, s0: R * 1.2, s1: R * 2.8, a0: 0.45, a1: 0, life: dur + 0.8, vr: -2.5, y: 0.07 });
  voidDome(fx, p.clone().setY(p.y + 0.1), R * 1.45 * big, dur + 0.5);
  smokeBig(fx, p.clone().setY(p.y + 0.2), Math.round(8 * big), R, 1.6);
  fx.task(dur, () => { if (Math.random() < 0.7) fx.P({ tex: 'smoke_04', p: p.clone().add(V3(rnd(-R, R), 0.2, rnd(-R, R))), v: V3(0, rnd(0.4, 1.1), 0), c: 0x1a0830, norm: true, s0: 0.8, s1: 1.8, a0: 0.6, a1: 0, life: 1.2 }); });
  fx.flash(c1, 7 * big, p.clone().add(V3(0, 1, 0)), dur * 0.6, 6);
}

export function clockGround(fx: SpellFx, p: V, R: number, dur: number, big = 1) {
  const [c1, c2] = fxCols('tempo'), L = dur + 0.4, g = p.clone().setY(p.y + 0.09);
  decal(fx, clockTex, g, c1, R * 2.6, L, 0.25);
  fx.D({ tex: 'light_02', p, c: c1, s0: R * 2, s1: R * 2.4, a0: 0.25, a1: 0, life: L, y: 0.07 });
  const hands = ([[R * 0.95, 0.07, 9], [R * 0.6, 0.1, -1.6]] as const).map(([len, w, sp], i) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, len), new THREE.MeshBasicMaterial({ color: i ? c2 : c1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    h.geometry.translate(0, 0, -len / 2); h.position.copy(p).setY(p.y + 0.13 + i * 0.01); fx.scene.add(h); return [h, sp] as const;
  });
  fx.task(L, lt => hands.forEach(([h, sp]) => { h.rotation.y = -sp * lt * (1 + lt * 1.2); (h.material as THREE.MeshBasicMaterial).opacity = Math.min(1, (L - lt) * 3); }),
    () => hands.forEach(([h]) => { h.removeFromParent(); h.geometry.dispose(); (h.material as THREE.Material).dispose(); }));
  for (let i = 0; i < Math.ceil(L / 0.35); i++) at(fx, i * 0.35, () => fx.D({ tex: 'circle_03', p, c: i % 2 ? c1 : c2, s0: R * 2.8, s1: 0.3, a0: 0, a1: 1, life: 0.6, vr: -3, y: 0.1 }));
  astro(fx, p.clone().setY(p.y + 1.1), R * 0.75, L, c1, c2);
  const sand = QS({ p: p.clone().setY(p.y + 0.15), rot: UP, loop: true, rate: 60 * big, shape: new ConeEmitter({ radius: R, angle: 0.1, thickness: 1 }), life: [1, 1.8], speed: [0.6, 1.6], size: [0.07, 0.14], tex: 'ember', add: true, grad: [[0xfff6c8, 0], [0xffcf6e, 0.5], [0xb87a10, 1]], c1: 0xffffff, wob: 1.2, stretch: true, sf: 0.03, lf: 0.5 });
  at(fx, dur, () => end(sand));
  fx.flash(c1, 7 * big, p.clone().add(V3(0, 1, 0)), dur * 0.6, 6);
}

/** Cipó ou raiz que cresce do chão e se curva para o centro. */
function vine(fx: SpellFx, base: V, center: V, h: number, dur: number, root: boolean) {
  const dir = center.clone().sub(base).setY(0).normalize(), pts: V[] = [];
  for (let s = 0; s <= 8; s++) { const t = s / 8; pts.push(V3(dir.x * t * t * 0.8 + Math.sin(t * 5) * 0.12, t * h, dir.z * t * t * 0.8 + Math.cos(t * 5) * 0.12)); }
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.07, 6), new THREE.MeshStandardMaterial({ color: root ? 0x5a3a1c : 0x2c6a24, emissive: root ? 0x2a4a12 : 0x1c5a12, emissiveIntensity: 0.3, roughness: 0.8 }));
  m.position.copy(base); fx.scene.add(m);
  fx.task(dur, lt => { const k = Math.min(lt / 0.3, 1) * (lt > dur - 0.35 ? Math.max(0.01, (dur - lt) / 0.35) : 1); m.scale.set(1, Math.max(0.01, k), 1); }, () => { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
}
export function natureGround(fx: SpellFx, p: V, R: number, dur: number, big = 1) {
  const [c1] = fxCols('natureza');
  fx.D({ tex: 'circle_05', p, c: 0x2f7a2a, norm: true, s0: R * 1.2, s1: R * 2.6, a0: 0.55, a1: 0, life: dur + 1.2, vr: 0.2, y: 0.07 });
  const n = Math.round(5 * big) + 1;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; at(fx, i * 0.06, () => vine(fx, p.clone().add(V3(Math.cos(a) * R * 0.85, 0, Math.sin(a) * R * 0.85)), p, rnd(1.4, 2.2) * big, dur + 0.5, i % 2 === 1)); }
  const lv = QS({ p: p.clone().setY(p.y + 0.2), rot: UP, loop: true, rate: 50 * big, shape: new ConeEmitter({ radius: R, angle: 0.7, thickness: 1 }), life: [0.8, 1.5], speed: [1.5, 3.5], size: [0.18, 0.34], tex: 'leaf', add: false, grad: [[0xa8f07a, 0], [0x5fc84a, 0.5], [0xd8c040, 1]], c1: 0xffffff, grav: 1.5, wob: 2.2, sz: [0.6, 1, 1, 0.7] });
  at(fx, dur, () => end(lv));
  fx.task(dur, () => { if (Math.random() < 0.15) leafCut(fx, p.clone().add(V3(rnd(-R, R), 0.3, rnd(-R, R))), 1, 1.2); });
  fx.flash(c1, 5 * big, p.clone().add(V3(0, 1, 0)), dur * 0.6, 6);
}

export function soulGround(fx: SpellFx, p: V, R: number, dur: number, big = 1) {
  fx.D({ tex: 'scorch_02', p, c: 0x000000, norm: true, s0: R * 2, s1: R * 2, a0: 0.7, a1: 0, life: dur + 1.5, y: 0.065 });
  fx.D({ tex: 'circle_05', p, c: 0x1fd04a, norm: true, s0: R * 1.2, s1: R * 2.4, a0: 0.45, a1: 0, life: dur, y: 0.08 });
  fx.task(dur, () => { for (let j = 0; j < 2; j++) if (Math.random() < 0.8) { const a = rnd(0, 6.28), d = rnd(0, R); soulFlame(fx, p.clone().add(V3(Math.cos(a) * d, 0.1, Math.sin(a) * d)), rnd(0.5, 0.9) * big, 0.6, 1.8); } });
  const n = Math.round(5 * big) + 1;
  for (let i = 0; i < n; i++) at(fx, (i * dur / n) * 0.7, () => { const a = rnd(0, 6.28), r = rnd(0.25, R * 0.8); soulWisp(fx, p.clone().add(V3(Math.cos(a) * r, 0.15, Math.sin(a) * r)), 0.36 * big * 1.6, 1.2); });
}

/** Necromante: cinco caveiras na cor da escola girando e subindo em volta da área. */
export function necroSkulls(fx: SpellFx, school: SchoolId, p: V, R: number, dur: number) {
  const [c1, c2] = fxCols(school);
  const sk = [0, 1, 2, 3, 4].map(i => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex.skull, color: i % 2 ? c1 : c2, transparent: true, depthWrite: false })); s.scale.setScalar(0.42); fx.scene.add(s); return s; });
  fx.task(dur, lt => sk.forEach((q, i) => { const a = (i / 5) * 6.283 + lt * 2.5; q.position.set(p.x + Math.cos(a) * R * 0.9, p.y + 0.4 + lt * 1.2, p.z + Math.sin(a) * R * 0.9); q.material.opacity = 1 - lt / dur; }),
    () => sk.forEach(s => { s.removeFromParent(); s.material.dispose(); }));
}
