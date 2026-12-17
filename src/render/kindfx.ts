// Visual dos golpes com mecânica própria (portados da demo de classes):
// Muralha que avança (onda da escola), Chuva da escola, Prisão em grupo (cada escola com a sua prisão) e Chão consagrado.
import * as THREE from 'three';
import { SchoolId } from '../schools';
import { FxTex, rnd, SpellFx, V3 } from './spellfx';
import { leafCut, soulFlame, soulWisp } from './schoolfx';
import { arcPrism, boltCol, pulseWave, runeMote, smokeBig, vEmbers, voidDome, fxCols } from './schoolvis';
import { splash } from './waterfx';

type V = THREE.Vector3;
const cols = (s: SchoolId) => fxCols(s);
const at = (fx: SpellFx, t: number, fn: () => void) => (t <= 0 ? fn() : fx.task(t, undefined, fn));

/** Uma partícula da escola num ponto, com velocidade (base de rastros e paredes). */
function mote(fx: SpellFx, k: SchoolId, p: V, v: V, big = 1) {
  const [c1, c2] = cols(k), c = Math.random() < 0.5 ? c1 : c2;
  switch (k) {
    case 'fogo': fx.P({ tex: 'flame_03', p, v: v.clone().add(V3(0, rnd(1, 2), 0)), c, s0: 0.55 * big, s1: 0.1, a0: 1, a1: 0, life: rnd(0.4, 0.7) }); if (Math.random() < 0.3) fx.P({ tex: 'spark_05', p, v: V3(rnd(-1, 1), rnd(1.5, 3), rnd(-1, 1)), c: 0xffd070, s0: 0.12, s1: 0, life: 0.8, g: 2 }, true); break;
    case 'gelo': fx.P({ tex: 'star_04', p, v, c: Math.random() < 0.5 ? 0xdff4ff : c, s0: 0.35 * big, s1: 0.1, a0: 1, a1: 0, life: rnd(0.5, 0.8), vr: rnd(-3, 3) }); break;
    case 'raio': fx.P({ tex: 'spark_06', p, v, c: Math.random() < 0.6 ? boltCol() : c, s0: 0.4 * big, s1: 0.05, a0: 1, a1: 0, life: rnd(0.15, 0.3), vr: rnd(-8, 8) }); break;
    case 'sombra': fx.P({ tex: 'smoke_04', norm: true, p, v: v.clone().add(V3(0, 0.4, 0)), c: Math.random() < 0.5 ? 0x3a0a80 : 0x14061e, s0: 0.6 * big, s1: 1.4 * big, a0: 0.6, a1: 0, life: rnd(0.7, 1.1), drag: 1 }); if (Math.random() < 0.3) vEmbers(fx, p, 1, 0.2, 0.6); break;
    case 'tempo': fx.P({ tex: Math.random() < 0.4 ? 'symbol_02' : 'spark_05', p, v, c, s0: 0.3 * big, s1: 0.08, a0: 0.9, a1: 0, life: rnd(0.5, 0.9), vr: rnd(-2, 2) }); break;
    case 'agua': fx.P({ tex: 'drop', norm: true, p, v: v.clone().add(V3(0, rnd(1, 2.4), 0)), c, s0: 0.2 * big, s1: 0.08, a0: 0.95, a1: 0, life: rnd(0.4, 0.7), g: 5 }); break;
    case 'natureza': fx.P({ tex: 'leaf', norm: true, p, v: v.clone().add(V3(0, rnd(0.3, 0.9), 0)), c: Math.random() < 0.6 ? c1 : c2, s0: 0.24 * big, s1: 0.14, a0: 1, a1: 0, life: rnd(0.7, 1.1), vr: rnd(-4, 4) }); break;
    case 'almas': fx.P({ tex: 'flame_03', norm: true, p, v: v.clone().add(V3(0, rnd(0.8, 1.4), 0)), c: Math.random() < 0.5 ? 0x1fd04a : 0x6ad81e, s0: 0.5 * big, s1: 0.08, a0: 0.55, a1: 0, life: rnd(0.4, 0.7) }); break;
    default: if (Math.random() < 0.25) runeMote(fx, p.clone().add(V3(0, 0.3, 0)), c); else fx.P({ tex: 'magic_02', p, v, c, s0: 0.3 * big, s1: 0.06, a0: 0.8, a1: 0, life: rnd(0.4, 0.7), vr: rnd(-3, 3) });
  }
}

/** Muralha que avança: parede curva de partículas da escola que corre para a frente e arrasta os inimigos. */
export function tidewaveFx(fx: SpellFx, k: SchoolId, from: V, to: V, W: number) {
  const dir = to.clone().sub(from).setY(0), L = dir.length(); dir.normalize();
  const side = V3(-dir.z, 0, dir.x), T = 0.6, [c1] = cols(k);
  let acc = 0;
  fx.task(T, (lt, dt) => {
    acc += dt; if (acc < 0.03) return; acc = 0;
    const d = 0.6 + (L - 0.6) * (lt / T), fade = 1 - lt / T * 0.5;
    for (let i = 0; i <= 8; i++) {
      const u = i / 8 * 2 - 1, curve = (1 - u * u) * 0.7; // meio da parede à frente das pontas
      const p = from.clone().addScaledVector(dir, d + curve).addScaledVector(side, u * W).add(V3(0, rnd(0.1, 1.3), 0));
      mote(fx, k, p, dir.clone().multiplyScalar(rnd(2, 4)), fade * (k === 'agua' ? 1.3 : 1));
    }
    if (k === 'raio' && Math.random() < 0.5) { const a = from.clone().addScaledVector(dir, d).addScaledVector(side, rnd(-W, W)); fx.bolt(a.clone().add(V3(0, 1.6, 0)), a.clone().add(V3(0, 0.1, 0)), boltCol(), 0.03, 0.12, 0.3); }
  });
  fx.D({ tex: k === 'sombra' ? 'smoke_04' : 'circle_05', p: from.clone().addScaledVector(dir, L * 0.5), c: c1, norm: k === 'sombra' || k === 'almas' || k === 'natureza', s0: 1, s1: L, a0: 0.35, a1: 0, life: 0.8 });
  fx.flash(c1, 8, from.clone().addScaledVector(dir, L * 0.5).add(V3(0, 1, 0)), 0.5, 8);
}

/** Chuva da escola: cada ponto recebe duas quedas do céu (o impacto vem do sim, com o hitFx da escola). */
export function schoolRainFx(fx: SpellFx, k: SchoolId, pts: V[]) {
  const [c1, c2] = cols(k);
  const tex: Record<SchoolId, FxTex> = { arcano: 'magic_02', fogo: 'fire_01', gelo: 'star_04', raio: 'spark_06', sombra: 'smoke_04', tempo: 'symbol_02', agua: 'drop', natureza: 'leaf', almas: 'flame_03' };
  const norm = k === 'sombra' || k === 'agua' || k === 'natureza' || k === 'almas';
  pts.forEach((g, i) => {
    fx.D({ tex: 'circle_05', p: g, c: c1, norm, s0: 0.4, s1: 1.8, a0: 0.5, a1: 0, life: 0.7 });
    for (let j = 0; j < 2; j++) {
      const land = 0.45 + (i * 2 + j) * 0.12, fall = 0.35, q = g.clone().add(V3(rnd(-0.3, 0.3), 0.2, rnd(-0.3, 0.3)));
      if (k === 'raio') { at(fx, land - 0.02, () => fx.bolt(q.clone().add(V3(rnd(-0.6, 0.6), 7, rnd(-0.6, 0.6))), q, boltCol(), 0.03, 0.18, 0.6)); continue; }
      at(fx, land - fall, () => {
        const top = q.clone().add(V3(rnd(-1, 1), 6, rnd(-1, 1))), v = q.clone().sub(top).divideScalar(fall);
        const c = k === 'almas' ? 0x1fd04a : k === 'sombra' ? 0x3a0a80 : j ? c2 : c1, s = j ? 0.6 : 0.85;
        fx.P({ tex: tex[k], norm, p: top, v, c, s0: s, s1: s * 0.8, a0: 1, a1: 0.8, life: fall, vr: k === 'gelo' || k === 'tempo' ? 4 : 0 }, true);
        for (let n = 1; n <= 3; n++) fx.P({ tex: k === 'sombra' ? 'smoke_04' : 'spark_05', norm: k === 'sombra', p: top.clone().addScaledVector(v, -0.04 * n), v, c: k === 'sombra' ? 0x14061e : c, s0: s * (0.5 - n * 0.1), s1: 0.05, a0: 0.6, a1: 0, life: fall }, true);
        if (k === 'sombra') at(fx, fall, () => vEmbers(fx, q, 4, 0.4, 1));
      });
    }
  });
}

/** Rastro que corre pelo chão do herói até o alvo (a prisão só fecha quando ele chega). */
function groundTrail(fx: SpellFx, k: SchoolId, from: V, to: V, T: number) {
  let acc = 0;
  const a = from.clone().setY(to.y + 0.1);
  fx.task(T, (lt, dt) => {
    acc += dt; if (acc < 0.03) return; acc = 0;
    const p = a.clone().lerp(to.clone().setY(to.y + 0.1), Math.min(1, lt / T)).add(V3(rnd(-0.15, 0.15), 0, rnd(-0.15, 0.15)));
    mote(fx, k, p, V3(0, 0.3, 0), 0.7);
    if (k === 'natureza' && Math.random() < 0.5) leafCut(fx, p, 1, 0.6);
  });
}

const tmp: THREE.Object3D[] = [];
function keep(fx: SpellFx, o: THREE.Object3D, dur: number, fn: (lt: number, k: number) => void) {
  fx.scene.add(o); tmp.push(o);
  fx.task(dur, lt => fn(lt, Math.min(1, lt / 0.15) * Math.min(1, (dur - lt) / 0.3)), () => {
    o.removeFromParent();
    o.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh || (m as unknown as THREE.Line).isLine) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  });
}
const mat = (c: number, o: number, add = false) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });

/** Prisão de cada escola sobre o inimigo preso (dur = tempo preso). */
export function prisonFx(fx: SpellFx, k: SchoolId, g: V, dur = 2.2) {
  const [c1, c2] = cols(k);
  const p = g.clone();
  switch (k) {
    case 'agua': {
      const b = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshPhysicalMaterial({ color: c1, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0, depthWrite: false, clearcoat: 1 }));
      b.position.copy(p).add(V3(0, 0.9, 0));
      keep(fx, b, dur, (lt, e) => { b.scale.setScalar(Math.max(0.01, e) * (0.95 + 0.05 * Math.sin(lt * 6))); });
      splash(fx, p, 0.8); at(fx, dur, () => splash(fx, p, 0.9));
      break;
    }
    case 'gelo': {
      const ice = new THREE.Mesh(new THREE.OctahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: c1, emissiveIntensity: 0.25, transparent: true, opacity: 0.6, roughness: 0.1, flatShading: true, depthWrite: false }));
      ice.position.copy(p).add(V3(0, 0.95, 0)); ice.scale.set(0.9, 1.25, 0.9);
      keep(fx, ice, dur, (_, e) => { ice.scale.set(0.9 * e, 1.25 * Math.max(0.01, e), 0.9 * e); });
      at(fx, dur - 0.05, () => fx.burst(p.clone().add(V3(0, 1, 0)), 16, 0xdff4ff, 'star_04', 5, 0.6, 0.4, 0.05, 6));
      break;
    }
    case 'fogo':
      fx.task(dur, () => { for (let i = 0; i < 2; i++) { const a = rnd(0, 6.28); fx.P({ tex: 'flame_03', p: p.clone().add(V3(Math.cos(a) * 0.8, 0.1, Math.sin(a) * 0.8)), v: V3(0, rnd(1.2, 2), 0), c: Math.random() < 0.5 ? c1 : c2, s0: 0.6, s1: 0.1, a0: 1, a1: 0, life: rnd(0.4, 0.6) }); } });
      fx.D({ tex: 'scorch_02', p, c: 0x000000, norm: true, s0: 1.8, s1: 2, a0: 0.5, a1: 0, life: dur, y: 0.07 });
      break;
    case 'raio': {
      const cage = new THREE.Group(); cage.position.copy(p);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.1, 5), mat(boltCol(), 0.9, true)); bar.position.set(Math.cos(a) * 0.75, 1.05, Math.sin(a) * 0.75); cage.add(bar); }
      for (const y of [0.05, 2.1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.03, 5, 32), mat(c1, 0.9, true)); r.rotation.x = Math.PI / 2; r.position.y = y; cage.add(r); }
      keep(fx, cage, dur, (lt, e) => { cage.scale.set(1, Math.max(0.01, e), 1); cage.rotation.y = lt * 0.8; });
      fx.bolt(p.clone().add(V3(0, 7, 0)), p.clone().add(V3(0, 0.2, 0)), boltCol(), 0.04, 0.2, 0.5);
      fx.task(dur, () => { if (Math.random() < 0.15) { const a = rnd(0, 6.28); fx.bolt(p.clone().add(V3(Math.cos(a) * 0.75, rnd(0.3, 1.8), Math.sin(a) * 0.75)), p.clone().add(V3(Math.cos(a + 0.8) * 0.75, rnd(0.3, 1.8), Math.sin(a + 0.8) * 0.75)), boltCol(), 0.012, 0.08, 0.15); } });
      break;
    }
    case 'tempo': {
      fx.D({ tex: 'symbol_02', p, c: c1, s0: 1.8, s1: 2, a0: 0.8, a1: 0, life: dur, vr: 1.2, y: 0.09 });
      const g2 = new THREE.Group(); g2.position.copy(p).add(V3(0, 1, 0));
      const rs = [0, 1, 2].map(i => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.8 + i * 0.12, 0.025, 5, 40), mat(i % 2 ? c2 : c1, 0.85, true)); g2.add(r); return r; });
      keep(fx, g2, dur, (lt, e) => { g2.scale.setScalar(Math.max(0.01, e)); rs[0].rotation.set(lt * 1.3, 0, 0); rs[1].rotation.set(Math.PI / 2, lt * 1.7, 0); rs[2].rotation.set(0.7, 0, lt * 2.1); });
      break;
    }
    case 'arcano': arcPrism(fx, p.clone().add(V3(0, 1, 0)), 0.85, dur); break;
    case 'sombra': voidDome(fx, p, 1.1, dur); vEmbers(fx, p, 6, 0.6, 1); at(fx, dur * 0.5, () => smokeBig(fx, p, 3, 0.8, 1)); break;
    case 'natureza': {
      // cipós que saem do chão e se enrolam no alvo
      const g2 = new THREE.Group(); g2.position.copy(p);
      for (let i = 0; i < 5; i++) {
        const a0 = (i / 5) * 6.283, pts: V[] = [];
        for (let s = 0; s <= 10; s++) { const t = s / 10, a = a0 + t * 4.5, r = 0.85 - t * 0.35; pts.push(V3(Math.cos(a) * r, t * 1.9, Math.sin(a) * r)); }
        g2.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.05, 5), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x3f8a2a : 0x2e6b1f, roughness: 0.8 })));
      }
      keep(fx, g2, dur, (_, e) => { g2.scale.set(1, Math.max(0.01, e), 1); });
      fx.task(dur, () => { if (Math.random() < 0.12) leafCut(fx, p.clone().add(V3(rnd(-0.6, 0.6), rnd(0.3, 1.8), rnd(-0.6, 0.6))), 1, 0.6); });
      break;
    }
    case 'almas':
      fx.task(dur, () => { if (Math.random() < 0.5) { const a = rnd(0, 6.28); soulFlame(fx, p.clone().add(V3(Math.cos(a) * 0.75, 0.1, Math.sin(a) * 0.75)), 0.45, 0.6, 1.2); } if (Math.random() < 0.03) soulWisp(fx, p.clone().add(V3(0, 1, 0)), 0.5, 1); });
      break;
  }
}

/** Prisão em grupo: o rastro corre até cada inimigo, no tempo em que o sim fecha a prisão. */
export function groupPrisonFx(fx: SpellFx, k: SchoolId, from: V, pts: V[]) {
  for (const q of pts) groundTrail(fx, k, from, q, 0.15 + from.clone().setY(0).distanceTo(q.clone().setY(0)) / 9);
}

/** Chão consagrado: marca da escola no chão e três pulsos que se espalham. */
export function consecrateFx(fx: SpellFx, k: SchoolId, g: V, R: number) {
  const [c1, c2] = cols(k), norm = k === 'sombra' || k === 'almas' || k === 'natureza';
  fx.D({ tex: 'circle_03', p: g, c: c1, norm, s0: R * 1.6, s1: R * 2, a0: 0.6, a1: 0, life: 1.7, vr: 0.6, y: 0.085 });
  for (let i = 0; i < 3; i++) at(fx, 0.3 + i * 0.5, () => {
    pulseWave(fx, k, g, R, 1, 0.5);
    for (let n = 0; n < 10; n++) { const a = rnd(0, 6.28), d = rnd(0, R); mote(fx, k, g.clone().add(V3(Math.cos(a) * d, 0.15, Math.sin(a) * d)), V3(0, 0.8, 0), 0.8); }
    fx.flash(i % 2 ? c2 : c1, 6, g.clone().add(V3(0, 1, 0)), 0.3, 7);
  });
}

// ---------- golpes próprios das classes (visual) ----------
/** Cacos de vidro que voam (Ilusionista): placas pequenas transparentes que giram e somem. */
export function glassShards(fx: SpellFx, k: SchoolId, p: V, n = 10, sp = 4) {
  const [c1] = cols(k);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rnd(0.12, 0.28), rnd(0.2, 0.42)), new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, emissive: c1, emissiveIntensity: 0.3, transparent: true, opacity: 0.7, roughness: 0.05, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
    m.position.copy(p); fx.scene.add(m);
    const v = V3(rnd(-1, 1), rnd(0.3, 1.4), rnd(-1, 1)).normalize().multiplyScalar(rnd(sp * 0.4, sp)), w = V3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), life = rnd(0.5, 0.9);
    fx.task(life, (lt, dt) => { v.y -= 9 * dt; m.position.addScaledVector(v, dt); m.rotation.x += w.x * dt; m.rotation.y += w.y * dt; (m.material as THREE.Material).opacity = 0.7 * (1 - lt / life); },
      () => { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
  }
  for (let i = 0; i < 4; i++) mote(fx, k, p.clone(), V3(rnd(-2, 2), rnd(0.5, 2), rnd(-2, 2)), 0.8);
}
/** Martelo gigante fantasma da escola que cai do céu (Martelo do julgamento). */
function judgmentFx(fx: SpellFx, k: SchoolId, g: V, R: number) {
  const [c1, c2] = cols(k);
  const mk = (c: number, o: number) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, transparent: true, opacity: o, depthWrite: false, roughness: 0.4, metalness: 0.5 });
  const h = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 8), mk(c2, 0.55)); handle.position.y = 1.9;
  const head = new THREE.Mesh(new THREE.BoxGeometry(2, 1.1, 1.1), mk(c1, 0.65));
  h.add(handle, head); h.position.copy(g).add(V3(0, 8, 0)); h.rotation.z = 0.4; fx.scene.add(h);
  fx.D({ tex: 'circle_03', p: g, c: c1, s0: R * 2.4, s1: R * 1.8, a0: 0.2, a1: 0.8, life: 0.75, vr: 1.5, y: 0.09 });
  fx.task(0.75, lt => { const t = Math.min(1, lt / 0.75); h.position.y = g.y + 0.55 + 7.5 * (1 - t * t); h.rotation.z = 0.4 * (1 - t); if (Math.random() < 0.6) mote(fx, k, h.position.clone(), V3(0, 2, 0), 0.6); }, () => {
    pulseWave(fx, k, g, R * 1.6, 2, 0.6);
    for (let n = 0; n < 14; n++) { const a = rnd(0, 6.28), d = rnd(0, R); mote(fx, k, g.clone().add(V3(Math.cos(a) * d, 0.15, Math.sin(a) * d)), V3(Math.cos(a) * 2, 1.5, Math.sin(a) * 2), 1); }
    fx.flash(c1, 14, g.clone().add(V3(0, 1, 0)), 0.4, 9);
    fx.task(0.45, lt => h.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.opacity = 0.6 * (1 - lt / 0.45); }), () => { h.removeFromParent(); h.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); });
  });
}
/** Corrente de elos de ferro do herói ao inimigo, que volta puxando. */
function chainFx(fx: SpellFx, k: SchoolId, hand: V, from: V, to: V) {
  const [c1] = cols(k), n = 14;
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a8a92, metalness: 0.9, roughness: 0.35, emissive: c1, emissiveIntensity: 0.35 });
  const geo = new THREE.TorusGeometry(0.09, 0.025, 6, 12);
  const links = Array.from({ length: n }, (_, i) => { const m = new THREE.Mesh(geo, mat); m.rotation.y = i % 2 ? Math.PI / 2 : 0; fx.scene.add(m); return m; });
  const a = from.clone().add(V3(0, 1, 0)), b = to.clone().add(V3(0, 1, 0));
  fx.task(0.5, lt => {
    const t = lt < 0.2 ? lt / 0.2 : 1, end = lt < 0.2 ? hand.clone().lerp(a, t) : a.clone().lerp(b, (lt - 0.2) / 0.3);
    links.forEach((m, i) => { const q = hand.clone().lerp(end, i / (n - 1)); q.y += Math.sin((i / (n - 1)) * Math.PI) * 0.25; m.position.copy(q); m.lookAt(end); });
  }, () => { links.forEach(m => m.removeFromParent()); geo.dispose(); mat.dispose(); });
}
/** Espelhos em volta do herói (Sala de espelhos) que giram e estilhaçam. */
function mirrorRingFx(fx: SpellFx, k: SchoolId, g: V, R: number, pane: (c: number, w: number, h: number) => THREE.Object3D) {
  const [c1] = cols(k), grp = new THREE.Group(); grp.position.copy(g); fx.scene.add(grp);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, m = pane(c1, 0.9, 1.6); m.position.set(Math.cos(a) * R * 0.6, 0.9, Math.sin(a) * R * 0.6); m.lookAt(g.clone().setY(g.y + 0.9)); m.position.add(g.clone().multiplyScalar(0)); grp.add(m); }
  fx.task(0.7, lt => { grp.rotation.y = lt * 3; grp.scale.setScalar(Math.min(1, lt / 0.15)); }, () => {
    grp.children.forEach(m => glassShards(fx, k, m.getWorldPosition(new THREE.Vector3()), 5, 5));
    grp.removeFromParent();
  });
}

/** Esquiva de cada herói (Espaço): rastro da escola de onde saiu até onde chegou + o toque da classe. */
function dodgeFx(c: KindCtx, cls: string, from: V, to: V) {
  const { fx, school: k } = c, [c1, c2] = cols(k);
  const up = (p: V, y = 0.9) => p.clone().setY(p.y + y);
  const dir = to.clone().sub(from).setY(0), L = dir.length() || 0.01;
  // rastro curto: poucas partículas, a leitura do herói vem primeiro
  for (let i = 0; i < 7; i++) { const q = from.clone().lerp(to, i / 6); mote(fx, k, up(q, rnd(0.4, 1.2)), dir.clone().multiplyScalar(-rnd(0.3, 0.8) / L), 0.7); }
  switch (cls) {
    case 'mago': runeMote(fx, up(from, 1), c1); runeMote(fx, up(to, 1), c2); arcPrism(fx, up(to, 1), 0.45, 0.3, 4); fx.flash(c1, 4, up(to, 1), 0.2, 5); break;
    case 'cavaleiro': for (let i = 0; i < 10; i++) fx.P({ tex: 'spark_05', p: up(to, 1), v: V3(rnd(-3, 3), rnd(1, 3), rnd(-3, 3)), c: i % 2 ? 0xffe6a0 : c1, s0: 0.14, s1: 0, life: rnd(0.3, 0.5), g: 4 }, true); fx.flash(0xffe6a0, 4, up(to, 1), 0.2, 4); break;
    case 'barbaro': for (let i = 0; i < 8; i++) { const q = from.clone().lerp(to, i / 7); fx.P({ tex: 'smoke_04', norm: true, p: up(q, 0.2), v: V3(rnd(-0.6, 0.6), rnd(0.3, 0.8), rnd(-0.6, 0.6)), c: 0x8a7a60, s0: 0.5, s1: 1.2, a0: 0.5, a1: 0, life: rnd(0.5, 0.8), drag: 1 }); } break;
    case 'patrulheiro': fx.flash(c1, 3, up(to, 1.2), 0.25, 4); for (let i = 0; i < 6; i++) fx.P({ tex: 'spark_05', p: up(to, 1.3), v: V3(rnd(-1, 1), rnd(0.5, 1.5), rnd(-1, 1)), c: c2, s0: 0.12, s1: 0, life: 0.5 }, true); break;
    case 'ladino': smokeBig(fx, up(from, 0.6), 3, 0.5, 1); break;
    case 'druida': for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; fx.P({ tex: 'leaf', norm: true, p: up(from, 0.3).add(V3(Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2)), v: V3(0, rnd(0.6, 1.4), 0), c: i % 2 ? 0x8a5a30 : c1, s0: 0.24, s1: 0.1, a0: 1, a1: 0, life: rnd(0.6, 0.9), vr: rnd(-4, 4) }); } break;
    case 'necromante': for (let i = 0; i < 5; i++) mote(fx, k, up(from, rnd(0.1, 0.4)), V3(rnd(-0.4, 0.4), rnd(0.6, 1.2), rnd(-0.4, 0.4)), 0.8); break;
    case 'bruxa': for (let i = 0; i < 6; i++) { const q = from.clone().lerp(to, i / 5); fx.P({ tex: 'star_04', p: up(q, 1.4), v: V3(0, -0.6, 0), c: i % 2 ? c1 : c2, s0: 0.2, s1: 0.05, life: 0.6, vr: 4 }); } break;
    case 'guardiao': pulseWave(fx, k, to, 1.6, 1, 0.4); fx.flash(c1, 4, up(to, 1.8), 0.25, 4); break;
    case 'ilusionista': glassShards(fx, k, up(from, 1), 8, 3); break;
    case 'monge': for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; fx.P({ tex: 'twirl_02', p: up(to, 0.8).add(V3(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5)), v: V3(Math.cos(a) * 2, 0.3, Math.sin(a) * 2), c: i % 2 ? c1 : 0xffffff, s0: 0.4, s1: 0.1, a0: 0.7, a1: 0, life: 0.45, vr: 8 }); } break;
    case 'licantropo_lobo': smokeBig(fx, up(to, 0.3), 3, 0.6, 1.5); break;
    case 'vampiro': for (let i = 0; i < 9; i++) { const q = from.clone().lerp(to, i / 8); fx.P({ tex: 'smoke_04', norm: true, p: up(q, rnd(0.4, 1.2)), v: V3(rnd(-0.4, 0.4), 0.3, rnd(-0.4, 0.4)), c: i % 2 ? 0x8a0a1e : 0x2a0610, s0: 0.6, s1: 1.3, a0: 0.55, a1: 0, life: rnd(0.6, 0.9), drag: 1 }); } break;
    case 'engenheiro': smokeBig(fx, up(from, 0.4), 5, 1.1, 1); for (let i = 0; i < 6; i++) fx.P({ tex: 'spark_05', p: up(from, 0.6), v: V3(rnd(-2, 2), rnd(1, 2.5), rnd(-2, 2)), c: 0xffc070, s0: 0.1, s1: 0, life: 0.4, g: 5 }, true); break;
    default: break;
  }
}

export interface KindCtx { fx: SpellFx; school: SchoolId; hand: () => V; pane: (c: number, w: number, h: number) => THREE.Object3D; shake: (k: number) => void }
/** Visual extra de cada golpe próprio. Devolve true quando substitui o visual comum do tipo do golpe. */
export function kindHitFx(c: KindCtx, kind: string, from: V, g: V, r: number, pts: V[]): boolean {
  const { fx, school: k } = c, [c1, c2] = cols(k);
  if (kind.startsWith('dg_')) { dodgeFx(c, kind.slice(3), from, g); return true; }
  switch (kind) {
    case 'tidewave': tidewaveFx(fx, k, from, g, r); return true;
    case 'schoolrain': schoolRainFx(fx, k, pts); return true;
    case 'shardrain': pts.forEach((q, i) => [0, 1].forEach(j => at(fx, 0.45 + (i * 2 + j) * 0.12 - 0.3, () => { const top = q.clone().add(V3(rnd(-0.6, 0.6), 5, rnd(-0.6, 0.6))), pane = c.pane(c1, 0.5, 0.8); pane.position.copy(top); fx.scene.add(pane); fx.task(0.3, lt => pane.position.lerpVectors(top, q.clone().setY(q.y + 0.3), lt / 0.3), () => { pane.removeFromParent(); glassShards(fx, k, q.clone().setY(q.y + 0.4), 8, 4); }); }))); return true;
    case 'bubbles': groupPrisonFx(fx, k, from, pts); return true;
    case 'consecrate': consecrateFx(fx, k, g, r); return true;
    case 'judgment': judgmentFx(fx, k, g, r); return true;
    case 'chain': if (pts[0]) chainFx(fx, k, c.hand(), pts[0], g); at(fx, 0.5, () => { pulseWave(fx, k, g, r * 1.5, 1, 0.5); c.shake(0.15); }); return true;
    case 'mirrorRing': mirrorRingFx(fx, k, g, r, c.pane); pulseWave(fx, k, g, r, 1, 0.6); return true;
    case 'swap': if (pts[0]) { glassShards(fx, k, pts[0].clone().setY(pts[0].y + 1), 10, 3); glassShards(fx, k, g.clone().setY(g.y + 1), 10, 3); } return true;
    case 'clonedash': pts.forEach((q, i) => at(fx, 0.45 + i * 0.15, () => { glassShards(fx, k, q.clone().setY(q.y + 1), 9, 4); fx.flash(c1, 5, q.clone().setY(q.y + 1), 0.2, 5); })); return true;
    case 'clonebomb': { const pane = c.pane(c1, 0.8, 1.8); pane.position.copy(g).setY(g.y + 0.9); fx.scene.add(pane); fx.task(0.8, lt => { pane.rotation.y = lt * 6; pane.scale.setScalar(1 + lt * 0.3); }, () => { pane.removeFromParent(); glassShards(fx, k, g.clone().setY(g.y + 1), 16, 6); pulseWave(fx, k, g, r, 1, 0.5); c.shake(0.12); }); return true; }
    case 'confuse': for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.28; fx.P({ tex: 'twirl_02', p: g.clone().add(V3(Math.cos(a) * r * 0.5, 1.4, Math.sin(a) * r * 0.5)), v: V3(Math.cos(a) * 3, 0.4, Math.sin(a) * 3), c: i % 2 ? c1 : c2, s0: 0.6, s1: 0.2, a0: 0.8, a1: 0, life: 0.7, vr: 6 }); } pulseWave(fx, k, g, r, 1, 0.6); return true;
    case 'howl': pulseWave(fx, k, g, r, 3, 0.8); smokeBig(fx, g, 6, 1.2, 3); c.shake(0.15); return true;
    case 'hop': pts.forEach((q, i) => at(fx, i * 0.08, () => { for (let n = 0; n < 6; n++) mote(fx, k, q.clone().setY(q.y + 0.8), V3(rnd(-2, 2), rnd(0, 2), rnd(-2, 2)), 0.8); fx.flash(c1, 4, q.clone().setY(q.y + 1), 0.15, 4); })); return false;
    case 'palm': pulseWave(fx, k, g, r * 1.4, 1, 0.5); for (let n = 0; n < 16; n++) mote(fx, k, g.clone().setY(g.y + 1), V3(rnd(-4, 4), rnd(0, 3), rnd(-4, 4)), 1.1); c.shake(0.2); return false;
    case 'broom': for (const q of pts) mote(fx, k, q.clone().setY(q.y + 1.5), V3(0, -2, 0), 1); return false;
    case 'mines': for (const q of pts) fx.D({ tex: 'circle_03', p: q, c: c1, s0: 0.3, s1: 1, a0: 0.9, a1: 0, life: 0.5, y: 0.09 }); return true;
  }
  return false;
}
