// Visual dos golpes das classes: carga na mão, rastro da arma, efeito de chão em camadas de cada escola,
// meia-lua dos cortes, canalização, chuva de flechas e a cura (pilar, faíscas e números verdes).
import * as THREE from 'three';
import { end as endQ, splash, spray, wave, whirl, WATER } from './waterfx';
import { MoveType } from '../classes';
import { SchoolId } from '../schools';
import { propClone } from './assets';
import { FxTex, rnd, SpellFx, V3 } from './spellfx';
import { leafCut, soulFlame, soulWisp } from './schoolfx';
import { clockGround, natureGround, necroSkulls, shadowGround, soulGround } from './groundfx';
import { embers, fireGround, fireHand, flames, sparks } from './firefx';
import { ConeEmitter } from './particulas';
import { arcPrism, runeRing, vEmbers, voidPool, fxCols, fxState } from './schoolvis';

type V = THREE.Vector3;
const TEX: Record<SchoolId, FxTex> = { arcano: 'magic_02', fogo: 'fire_01', gelo: 'star_04', raio: 'spark_06', sombra: 'twirl_02', tempo: 'symbol_02', agua: 'drop', natureza: 'leaf', almas: 'flame_03' };
const at = (fx: SpellFx, t: number, fn: () => void) => (t <= 0 ? fn() : fx.task(t, undefined, fn));
/** Repete fn durante dur segundos, começando em t0. */
const during = (fx: SpellFx, t0: number, dur: number, fn: (lt: number) => void) => at(fx, t0, () => fx.task(dur, lt => fn(lt)));

export interface MoveCtx {
  fx: SpellFx; scene: THREE.Scene; school: SchoolId;
  hand: (side?: 'r' | 'l') => V; body: () => V;
  shake: (k: number) => void;
  pulse?: (t: number) => void;
}

const cols = (s: SchoolId) => fxCols(s);

/** Carga da escola na mão enquanto o golpe se prepara. */
export function chargeFx(c: MoveCtx, T: number, side: 'r' | 'l' = 'r') {
  const { fx, school: k } = c;
  const [c1, c2] = cols(k);
  fx.flash(c1, 6, c.hand(side), T, 5);
  if (k === 'fogo') fireHand(fx, () => c.hand(side), T);
  fx.task(T, lt => {
    const h = c.hand(side);
    if (k === 'agua') {
      const a = lt * 9 + Math.random();
      fx.P({ tex: 'drop', norm: true, p: h.clone().add(V3(Math.cos(a) * 0.45, rnd(-0.2, 0.3), Math.sin(a) * 0.45)), v: V3(-Math.cos(a) * 1.2, rnd(0.2, 0.9), -Math.sin(a) * 1.2), c: Math.random() < 0.5 ? c1 : WATER.c2, s0: 0.24, s1: 0.06, life: 0.4 }, true);
      if (Math.random() < 0.25) fx.P({ tex: 'bubble', norm: true, p: h.clone().add(V3(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3))), v: V3(0, rnd(0.5, 1), 0), c: WATER.c2, s0: 0.14, s1: 0.26, a0: 1, a1: 0, life: 0.6 }, true);
    } else if (k === 'arcano') {
      for (let i = 0; i < 2; i++) { const a = lt * 5 + i * 3.14 + Math.random(); fx.P({ tex: 'symbol_02', p: h.clone().add(V3(Math.cos(a) * 0.5, Math.sin(lt * 3 + i) * 0.15, Math.sin(a) * 0.5)), c: i ? c1 : c2, s0: 0.3, s1: 0.1, life: 0.2 }); }
      if (Math.random() < 0.5) fx.P({ tex: 'magic_02', p: h, v: V3(rnd(-0.5, 0.5), rnd(0.2, 0.8), rnd(-0.5, 0.5)), c: c1, s0: 0.25, s1: 0, life: 0.5 });
    } else if (k === 'fogo') {
      // labaredas e brasas na mão vêm do fireHand (three.quarks)
    } else if (k === 'gelo') {
      const a = rnd(0, 6.28), r = 0.8;
      fx.P({ tex: 'star_04', p: h.clone().add(V3(Math.cos(a) * r, rnd(-0.3, 0.5), Math.sin(a) * r)), v: V3(-Math.cos(a) * r * 2, 0, -Math.sin(a) * r * 2), c: c2, s0: 0.3, s1: 0.05, life: 0.45 });
    } else if (k === 'raio') {
      if (Math.random() < 0.6) fx.P({ tex: 'spark_06', p: h.clone().add(V3(rnd(-0.2, 0.2), rnd(-0.2, 0.2), rnd(-0.2, 0.2))), c: c2, s0: rnd(0.3, 0.5), s1: 0, life: 0.12 });
      if (Math.random() < 0.12) fx.bolt(h, h.clone().add(V3(rnd(-0.7, 0.7), rnd(-0.2, 0.8), rnd(-0.7, 0.7))), c1, 0.025, 0.08, 0.2);
      if (Math.random() < 0.3) fx.P({ tex: 'spark_06', p: c.body().add(V3(rnd(-0.4, 0.4), rnd(1.8, 2.4), rnd(-0.4, 0.4))), c: c1, s0: 0.35, s1: 0, life: 0.12 });
    } else if (k === 'sombra') {
      fx.P({ tex: 'smoke_04', p: c.body().add(V3(rnd(-0.4, 0.4), rnd(0.4, 1.4), rnd(-0.4, 0.4))), v: V3(0, rnd(0.3, 0.8), 0), c: Math.random() < 0.5 ? 0x1a0830 : c1, norm: true, s0: 0.5, s1: 1.2, a0: 0.7, a1: 0, life: 0.8 });
      if (Math.random() < 0.4) vEmbers(fx, h, 1, 0.25);
    } else if (k === 'natureza') {
      if (Math.random() < 0.5) leafCut(fx, h, 1, 0.8);
    } else if (k === 'almas') {
      soulFlame(fx, h.clone().add(V3(rnd(-0.1, 0.1), 0, rnd(-0.1, 0.1))), 0.35, 0.4, 1.2);
      if (Math.random() < 0.05) soulWisp(fx, h, 0.45, 0.8);
    } else {
      if (Math.random() < 0.3) fx.P({ tex: 'symbol_02', p: c.body().add(V3(0, 2.6, 0)), c: c1, s0: 1.1, s1: 1.2, a0: 0.8, a1: 0, life: 0.25, vr: 3 });
      if (Math.random() < 0.6) fx.P({ tex: 'star_06', p: h, v: V3(rnd(-0.3, 0.3), rnd(0.5, 1), rnd(-0.3, 0.3)), c: c2, s0: 0.22, s1: 0, life: 0.7 });
    }
  });
}

/** Rastro da arma (golpes corpo a corpo e esquivas). */
export function swingFx(c: MoveCtx, t0: number, dur: number, sides: ('r' | 'l')[] = ['r']) {
  const { fx, school: k } = c;
  const [c1, c2] = cols(k);
  during(fx, t0, dur, () => {
    for (const sd of sides) {
      const h = c.hand(sd);
      fx.P({ tex: k === 'fogo' ? 'flame_03' : k === 'sombra' ? 'smoke_04' : TEX[k], p: h.clone().add(V3(rnd(-0.08, 0.08), rnd(0.05, 0.4), rnd(-0.08, 0.08))), c: k === 'sombra' ? 0x2a0a44 : Math.random() < 0.5 ? c1 : c2, norm: k === 'sombra', s0: 0.45, s1: 0.05, a0: 0.9, a1: 0, life: 0.3, vr: 3 });
      fx.P({ tex: 'trace_03', p: h, c: c1, s0: 0.35, s1: 0, a0: 0.6, life: 0.18 });
      if (k === 'raio' && Math.random() < 0.25) fx.bolt(h, h.clone().add(V3(rnd(-0.5, 0.5), rnd(0, 0.6), rnd(-0.5, 0.5))), c2, 0.02, 0.07, 0.2);
    }
  });
}

/** Efeito de chão em camadas, próprio de cada escola. */
export function groundFx(c: MoveCtx, p: V, R = 1.5, dur = 1.2, big = 1) {
  const { fx, school: k } = c;
  const [c1, c2] = cols(k);
  if (k === 'agua') { whirl(fx, p, R, dur, big); return; }
  if (k === 'fogo') { fireGround(fx, p, R, dur, big); return; }
  if (fxState.necro) necroSkulls(fx, k, p, R, dur);
  if (k === 'sombra') { shadowGround(fx, p, R, dur, big); return; }
  if (k === 'tempo') { clockGround(fx, p, R, dur, big); return; }
  if (k === 'natureza') { natureGround(fx, p, R, dur, big); return; }
  if (k === 'almas') { soulGround(fx, p, R, dur, big); return; }
  fx.D({ tex: 'circle_05', p, c: c1, s0: R * 0.6, s1: R * 2.4, a0: 0.7, a1: 0, life: dur * 0.7 });
  fx.D({ tex: 'circle_03', p, c: c2, s0: R * 2.2, s1: R * 1.6, a0: 0.9, a1: 0, life: dur, vr: -1.6, y: 0.085 });
  fx.D({ tex: 'light_02', p, c: c1, s0: R * 1.2, s1: R * 2.2, a0: 0.35, a1: 0, life: dur * 0.5, y: 0.09 });
  fx.D({ tex: 'symbol_02', p, c: c2, s0: R * 0.8, s1: R * 1.9, a0: 1, a1: 0, life: dur, vr: 2.2, y: 0.095 });
  fx.flash(c1, 10 * big, p.clone().add(V3(0, 1, 0)), dur * 0.6, 7);
  const ring = (n: number, fn: (q: V, i: number) => void) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; fn(p.clone().add(V3(Math.cos(a) * R, 0, Math.sin(a) * R)), i); } };
  if (k === 'gelo') {
    ring(9, (q, i) => at(fx, i * 0.04, () => fx.spike(q, rnd(0.9, 1.8) * big, 0.26, dur + 0.3)));
    at(fx, 0.2, () => fx.spike(p.clone(), 2.2 * big, 0.4, dur + 0.2));
    fx.task(dur + 0.6, () => {
      if (Math.random() < 0.5) fx.P({ tex: 'star_04', p: p.clone().add(V3(rnd(-R, R), rnd(2, 3), rnd(-R, R))), v: V3(0, -1.2, 0), c: c2, s0: 0.25, s1: 0.1, life: 1.4 });
      if (Math.random() < 0.25) fx.P({ tex: 'smoke_04', p: p.clone().add(V3(rnd(-R, R), 0.3, rnd(-R, R))), c: 0xcfefff, norm: true, s0: 1, s1: 2.2, a0: 0.35, a1: 0, life: 1.4 });
    });
  } else if (k === 'raio') {
    for (let i = 0; i < 5; i++) at(fx, (i * dur) / 5, () => {
      const q = p.clone().add(V3(rnd(-R, R), 0, rnd(-R, R)));
      fx.bolt(q.clone().add(V3(rnd(-1, 1), 7, rnd(-1, 1))), q.clone().add(V3(0, 0.1, 0)), i % 2 ? c2 : c1, 0.07 * big, 0.25, 0.6);
      fx.burst(q.clone().add(V3(0, 0.2, 0)), 8, c1, 'spark_06', 4, 0.4, 0.4, 0.05, 6);
      c.shake(0.06);
    });
  } else if (k === 'arcano') {
    runeRing(fx, p, R * 1.2, R * 2.3, dur + 0.5);
    arcPrism(fx, p.clone().add(V3(0, 1, 0)), 0.55 * big, dur);
  } else {
    for (let r = 0; r < 6; r++) {
      const a0 = (r / 6) * 6.283;
      fx.task(dur, lt => { const a = a0 + lt * 3; fx.P({ tex: 'symbol_02', p: V3(p.x + Math.cos(a) * R * 0.9, p.y + 0.3 + lt * 2.2, p.z + Math.sin(a) * R * 0.9), c: r % 2 ? c1 : c2, s0: 0.5, s1: 0.3, a0: 1 - lt / dur, a1: 0, life: 0.12 }); });
    }
    fx.task(dur, () => { if (Math.random() < 0.7) fx.P({ tex: 'magic_02', p: p.clone().add(V3(rnd(-R, R) * 0.7, 0.1, rnd(-R, R) * 0.7)), v: V3(0, rnd(2, 4), 0), c: Math.random() < 0.5 ? c1 : c2, s0: 0.5, s1: 0, life: 0.8, vr: 2 }); });
  }
}

/** Meia-lua do corte, na frente do herói. */
function arcFx(c: MoveCtx, p: V, face: number, R: number) {
  const [c1, c2] = cols(c.school);
  for (let i = 0; i < 22; i++) {
    const a = -1.2 + (i / 21) * 2.4 + face;
    for (const rr of [0.45, 0.62]) {
      const q = p.clone().add(V3(Math.cos(a) * R * rr, rnd(-0.1, 0.2) + (i - 11) * 0.03, Math.sin(a) * R * rr));
      at(c.fx, i * 0.007, () => {
        c.fx.P({ tex: 'trace_03', p: q, c: rr > 0.5 ? c1 : c2, s0: 1.1, s1: 0.15, life: 0.32, rot: a });
        c.fx.P({ tex: TEX[c.school], p: q, c: i % 2 ? c1 : c2, s0: 0.7, s1: 0.05, life: 0.4, v: V3(Math.cos(a) * 2.5, 0.4, Math.sin(a) * 2.5) });
      });
    }
  }
  c.fx.D({ tex: 'circle_03', p: p.clone().setY(p.y - 1.1), c: c1, s0: R * 0.6, s1: R * 1.3, a0: 0.7, a1: 0, life: 0.35, y: 0.1 });
}

let txtCache: THREE.Texture[] = [];
/** Número verde de cura subindo. */
function floatTxt(c: MoveCtx, text: string, p: V) {
  const cv = document.createElement('canvas'); cv.width = 160; cv.height = 64;
  const x = cv.getContext('2d')!;
  x.font = '800 44px Inter, sans-serif'; x.textAlign = 'center'; x.lineWidth = 7;
  x.strokeStyle = '#0b2a14'; x.strokeText(text, 80, 48); x.fillStyle = '#7dff9a'; x.fillText(text, 80, 48);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, depthTest: false });
  const sp = new THREE.Sprite(m); sp.scale.set(2.4, 0.96, 1); sp.position.copy(p); sp.renderOrder = 20;
  c.scene.add(sp);
  txtCache.push(tx);
  c.fx.task(1.1, lt => { sp.position.y = p.y + lt * 1.6; m.opacity = 1 - Math.max(0, lt - 0.6) / 0.5; }, () => { sp.removeFromParent(); tx.dispose(); m.dispose(); txtCache = txtCache.filter(t => t !== tx); });
}

/** Começo do golpe: carga na mão e rastro da arma. */
export function moveStartFx(c: MoveCtx, type: MoveType, dur: number, sides: ('r' | 'l')[]) {
  const ranged = ['proj', 'beam', 'summon', 'nova', 'heal', 'throw', 'arrow', 'rain', 'shield'].includes(type);
  if (ranged) chargeFx(c, Math.max(0.25, Math.min(dur * 0.6, 1)), sides[0]);
  if (type === 'slash' || type === 'slam' || type === 'spin') swingFx(c, 0, dur * 0.8, sides);
  if (type === 'dodge' || type === 'dash') swingFx(c, 0, dur * 0.6, sides);
  if (type === 'beam') {
    // canalização: brilho contínuo na mão durante o golpe
    during(c.fx, 0, dur, () => { if (Math.random() < 0.5) c.fx.P({ tex: TEX[c.school], p: c.hand(sides[0]), c: cols(c.school)[0], s0: 0.5, s1: 0, life: 0.3 }); });
  }
}

/** Momento do acerto. p = herói, t = alvo (no chão). */
export function moveHitFx(c: MoveCtx, type: MoveType, p: V, t: V, r: number, face: number, sides: ('r' | 'l')[]) {
  const { fx } = c;
  const [c1, c2] = cols(c.school);
  // face no mundo: célula (x, y) vira (x, z)
  switch (type) {
    case 'beam': beamFx(c, t, sides[0]); groundFx(c, t, 0.9, 0.9, 0.6); break;
    case 'summon': {
      fx.D({ tex: 'symbol_02', p: t, c: c1, s0: 0.5, s1: r * 2, a0: 1, a1: 0.9, life: 0.6, vr: 1.5, y: 0.11 });
      fx.task(0.45, () => { if (Math.random() < 0.6) fx.P({ tex: TEX[c.school], p: t.clone().add(V3(rnd(-1, 1), 0.1, rnd(-1, 1))), v: V3(0, rnd(1.5, 3), 0), c: c1, s0: 0.4, s1: 0, life: 0.8 }); });
      at(fx, 0.4, () => { groundFx(c, t, r * 0.42, 0.9, 1); for (let i = 0; i < 18; i++) fx.P({ tex: TEX[c.school], p: t.clone().add(V3(0, 0.2, 0)), v: V3(rnd(-0.4, 0.4), rnd(3, 6), rnd(-0.4, 0.4)), c: c1, s0: 0.7, s1: 0.1, life: 0.7 }); c.shake(0.15); });
      break;
    }
    case 'nova': {
      if (c.school === 'agua') { wave(fx, p, r); splash(fx, p, 1.4); c.shake(0.25); break; }
      groundFx(c, p, 2.2, 1.2, 1.3);
      fx.D({ tex: 'circle_05', p, c: c1, s0: 0.5, s1: r * 2.1, a0: 0.7, a1: 0, life: 0.7, y: 0.12 });
      fx.D({ tex: 'circle_03', p, c: c2, s0: r * 0.4, s1: r * 1.9, a0: 0.9, a1: 0, life: 0.6, vr: 3, y: 0.13 });
      fx.burst(p.clone().add(V3(0, 1, 0)), 24, c1, TEX[c.school], 5);
      fx.flash(c1, 16, p.clone().add(V3(0, 1.5, 0)), 0.5);
      c.shake(0.25);
      break;
    }
    case 'slash': arcFx(c, p.clone().add(V3(0, 1.1, 0)), face, r); fx.flash(c1, 8, t.clone().add(V3(0, 1, 0)), 0.25, 6); c.shake(0.08); break;
    case 'slam': {
      groundFx(c, t, 1.1, 0.9, 0.8);
      fx.D({ tex: 'circle_03', p: t, c: c1, s0: 0.5, s1: r * 2.2, a0: 1, a1: 0, life: 0.6, y: 0.12 });
      fx.burst(t.clone().add(V3(0, 0.2, 0)), 20, c1, TEX[c.school], 4.5);
      c.shake(0.3);
      break;
    }
    case 'spin': {
      groundFx(c, p, r * 0.45, 0.8, 0.9);
      fx.task(0.55, lt => { const a = lt * 16; for (const k of [0, 2.1, 4.2]) { const q = c.body().add(V3(Math.sin(a + k) * r * 0.5, 1, Math.cos(a + k) * r * 0.5)); fx.P({ tex: 'trace_03', p: q, c: c1, s0: 1.1, s1: 0.1, life: 0.3 }); fx.P({ tex: TEX[c.school], p: q, c: c2, s0: 0.7, s1: 0.1, life: 0.3 }); } });
      c.shake(0.12);
      break;
    }
    case 'rain': groundFx(c, t, r * 0.45, 1.1, 0.8); break;
    case 'shield': {
      groundFx(c, p, 1.2, 1.5, 0.7);
      fx.task(2.4, () => { if (Math.random() < 0.3) fx.P({ tex: TEX[c.school], p: c.body().add(V3(rnd(-1, 1), rnd(0.3, 2), rnd(-1, 1))), c: c1, s0: 0.3, s1: 0, life: 0.5 }); });
      break;
    }
    case 'dodge': case 'dash': {
      for (let i = 0; i <= 6; i++) { const q = p.clone().lerp(t, i / 6).add(V3(0, 0.9, 0)); fx.P({ tex: 'smoke_04', p: q, c: c1, norm: false, s0: 0.9, s1: 1.4, a0: 0.45, a1: 0, life: 0.45 }); fx.P({ tex: TEX[c.school], p: q, c: c2, s0: 0.5, s1: 0, life: 0.4 }); }
      if (type === 'dash') fx.flash(c1, 8, t.clone().add(V3(0, 1, 0)), 0.3, 6);
      break;
    }
    case 'turret': {
      groundFx(c, t, 0.9, 0.8, 0.6);
      fx.burst(t.clone().add(V3(0, 0.5, 0)), 16, c1, 'spark_05', 3.5, 0.5, 0.4, 0.05, 6);
      fx.P({ tex: 'smoke_04', p: t.clone().add(V3(0, 0.3, 0)), v: V3(0, 0.6, 0), c: 0x8a8a8a, norm: true, s0: 1, s1: 2.2, a0: 0.5, a1: 0, life: 0.9 });
      break;
    }
    case 'bomb': {
      // a bomba voa em arco até o alvo
      const b = propClone('cw_smokebomb'); b.scale.setScalar(1.6);
      const a = c.hand(sides[0]);
      c.scene.add(b);
      fx.task(0.42, lt => { const k = Math.min(1, lt / 0.42); b.position.copy(a).lerp(t, k); b.position.y += Math.sin(k * Math.PI) * 2.2 + (1 - k) * 0.2; b.rotation.x = lt * 14; fx.P({ tex: 'smoke_04', p: b.position.clone(), c: 0x9a9a9a, norm: true, s0: 0.35, s1: 0.8, a0: 0.5, a1: 0, life: 0.5 }); },
        () => b.removeFromParent());
      break;
    }
    default: break;
  }
}

/** Canalizar: cada escola tem uma forma própria, não só outra cor. */
function beamFx(c: MoveCtx, t: V, side: 'r' | 'l') {
  const { fx, school: k } = c;
  const [c1, c2] = cols(k);
  const L = 0.9;
  const H = () => c.hand(side), T = () => t.clone().add(V3(0, 1, 0));
  const side0 = () => { const d = T().sub(H()).normalize(); return V3(-d.z, 0, d.x); };
  if (k === 'agua') {
    // jato d'água: gotas esticadas até o alvo, névoa e respingo na ponta
    let n = 0;
    fx.task(L, () => {
      const a = H(), b = T();
      spray(a, b, 9, a.distanceTo(b) / 0.32, 0.05);
      if (Math.random() < 0.5) fx.P({ tex: 'foam', norm: true, p: b.clone().add(V3(rnd(-0.3, 0.3), rnd(-0.2, 0.4), rnd(-0.3, 0.3))), v: V3(rnd(-0.6, 0.6), rnd(0.4, 1.2), rnd(-0.6, 0.6)), c: WATER.foam1, s0: 0.5, s1: 1.1, a0: 0.5, a1: 0, life: 0.6 }, true);
      if (++n % 9 === 1) splash(fx, t.clone(), 0.6);
    });
  } else if (k === 'raio') {
    fx.task(L, () => { if (Math.random() < 0.5) fx.bolt(H(), T(), c1, 0.05, 0.12, 0.5); if (Math.random() < 0.4) fx.P({ tex: 'spark_06', p: T(), c: c2, s0: 0.5, s1: 0, life: 0.15 }); });
  } else if (k === 'fogo') {
    // lança-chamas da demo: labaredas em cone, fagulhas no caminho e chão em chamas no alvo
    const dist = H().distanceTo(T()), sp = dist / 0.42;
    const fl = flames(H(), { loop: true, rate: 170, to: T(), shape: new ConeEmitter({ radius: 0.06, angle: 0.13, thickness: 1 }), sp: [sp * 0.85, sp * 1.1], life: [0.36, 0.46], size: [0.5, 1.1] });
    const em = embers(H(), { loop: true, rate: 90, r: 0.08, up: 1.5, sp: [sp * 0.4, sp * 0.9], life: [0.5, 1] });
    const bf = flames(T().setY(T().y - 0.8), { loop: true, rate: 40, r: 0.45 });
    fx.task(L, () => {
      const a = H(), b = T();
      for (const q of [fl, em]) if (q) { q.emitter.position.copy(a); q.emitter.lookAt(b); }
      if (Math.random() < 0.1) sparks(b.clone(), 8, 5);
      if (Math.random() < 0.35) fx.P({ tex: 'smoke_04', p: b.clone().add(V3(0, 0.3, 0)), v: V3(0, 1.2, 0), c: 0x2a2020, norm: true, s0: 0.8, s1: 2, a0: 0.5, a1: 0, life: 1 });
    }, () => { endQ(fl, em, bf); embers(T(), { n: 20, r: 0.5 }); });
  } else if (k === 'gelo') {
    // raio congelante: estilhaços em fila e gelo crescendo no alvo
    let n = 0;
    fx.task(L, () => {
      if (Math.random() < 0.55) {
        const a = H(), b = T();
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), fx.iceMat); m.scale.set(1, 1, 2.5); c.scene.add(m);
        fx.task(0.3, lt => { m.position.lerpVectors(a, b, lt / 0.3); m.lookAt(b); m.rotateZ(lt * 20); }, () => { m.removeFromParent(); m.geometry.dispose(); });
      }
      fx.P({ tex: 'smoke_04', p: H().lerp(T(), Math.random()), c: 0xe0f6ff, norm: true, s0: 0.3, s1: 0.7, a0: 0.35, a1: 0, life: 0.4 });
      if (Math.random() < 0.08 && n < 7) { n++; fx.spike(t.clone().add(V3(rnd(-0.9, 0.9), 0, rnd(-0.9, 0.9))), rnd(0.6, 1.2), 0.18, L); }
    });
  } else if (k === 'sombra') {
    // tentáculos de sombra pelo chão até o alvo
    for (let tt = 0; tt < 3; tt++) {
      const ph = tt * 2.1;
      during(fx, tt * 0.12, L, lt => {
        for (let q = 0; q < 2; q++) {
          const f = (lt * 1.6 + q * 0.5) % 1;
          const a = c.body(), p = a.clone().lerp(t, f);
          const sd = V3(-(t.z - a.z), 0, t.x - a.x).normalize();
          p.addScaledVector(sd, Math.sin(f * 9 + ph + lt * 6) * 0.5);
          p.y = t.y + 0.15 + Math.sin(f * Math.PI) * (0.3 + tt * 0.25);
          fx.P({ tex: 'smoke_04', p, c: q ? c1 : 0x1a0830, norm: !q, s0: 0.6, s1: 0.15, a0: 0.9, a1: 0, life: 0.4 });
        }
      });
    }
    voidPool(fx, t, 1.1, L + 0.4);
    fx.task(L, () => { if (Math.random() < 0.4) vEmbers(fx, t, 1, 0.6); });
  } else if (k === 'tempo') {
    // corrente de areia dourada em espiral e relógios no alvo
    fx.task(L, lt => {
      for (let j = 0; j < 3; j++) {
        const f = Math.random(), a = H(), b = T(), p = a.clone().lerp(b, f), sd = side0();
        const an = f * 14 - lt * 10 + j * 2.1;
        p.addScaledVector(sd, Math.cos(an) * 0.3); p.y += Math.sin(an) * 0.3;
        fx.P({ tex: 'star_06', p, c: j ? c1 : c2, s0: 0.22, s1: 0, life: 0.35 });
      }
    });
    for (let i = 0; i < 3; i++) at(fx, (i * L) / 3, () => fx.D({ tex: 'circle_03', p: t, c: c1, s0: 0.6, s1: 3, a0: 1, a1: 0, life: 0.9, vr: i % 2 ? 2 : -2, y: 0.08 + i * 0.005 }));
  } else {
    // arcano: fluxo de runas e orbes em espiral dupla
    fx.task(L, lt => {
      const a = H(), b = T(), sd = side0();
      for (let j = 0; j < 2; j++) {
        const f = (lt * 2 + j * 0.5) % 1, p = a.clone().lerp(b, f), an = f * 12 + j * 3.14;
        p.addScaledVector(sd, Math.cos(an) * 0.35); p.y += Math.sin(an) * 0.35;
        fx.P({ tex: 'magic_02', p, c: j ? c1 : c2, s0: 0.4, s1: 0, life: 0.35 });
      }
      if (Math.random() < 0.12) fx.P({ tex: 'symbol_02', p: a.clone().lerp(b, Math.random()), c: c2, s0: 0.5, s1: 0.3, life: 0.4, vr: 5 });
    });
  }
}

/** Cura: chão da escola menor, faíscas verdes subindo, pilar de luz e números. */
export function healFx(c: MoveCtx, amount: number, from?: V) {
  const { fx, scene } = c;
  const [c1, c2] = cols(c.school);
  const L = 1.4;
  const hp = c.body();
  groundFx(c, hp, 1.1, L, 0.35);
  if (from) fx.task(L * 0.8, () => {
    if (Math.random() < 0.5) {
      const s = from.clone().add(V3(rnd(-0.3, 0.3), 1 + rnd(-0.3, 0.3), rnd(-0.3, 0.3)));
      const e = c.body().add(V3(0, 1, 0));
      fx.task(0.5, lt => { const k = lt / 0.5; const q = s.clone().lerp(e, k); q.y += Math.sin(k * Math.PI) * 0.6; fx.P({ tex: 'magic_02', p: q, c: Math.random() < 0.5 ? c1 : 0x9dffb0, s0: 0.35, s1: 0, life: 0.3 }); });
    }
  });
  fx.task(L, () => {
    const a = rnd(0, 6.28), r = rnd(0.3, 0.9);
    fx.P({ tex: Math.random() < 0.5 ? 'star_06' : 'magic_02', p: c.body().add(V3(Math.cos(a) * r, rnd(0.1, 0.5), Math.sin(a) * r)), v: V3(0, rnd(1.2, 2.4), 0), c: Math.random() < 0.5 ? c1 : 0x9dffb0, s0: 0.32, s1: 0, life: 1, vr: 2 });
  });
  const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 3, 20, 1, true), new THREE.MeshBasicMaterial({ color: c2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  scene.add(pil);
  fx.task(L, lt => { const k = lt / L; pil.position.copy(c.body()).add(V3(0, 1.5, 0)); (pil.material as THREE.MeshBasicMaterial).opacity = 0.22 * Math.sin(k * Math.PI); pil.rotation.y += 0.05; },
    () => { pil.removeFromParent(); pil.geometry.dispose(); (pil.material as THREE.Material).dispose(); });
  c.pulse?.(L);
  const per = Math.max(1, Math.round(amount / 3));
  for (let i = 0; i < 3; i++) at(fx, L * (0.2 + i * 0.22), () => floatTxt(c, '+' + (i === 2 ? amount - per * 2 : per), c.body().add(V3(rnd(-0.3, 0.3), 2.1, rnd(-0.3, 0.3)))));
  fx.flash(0x9dffb0, 4, hp.clone().add(V3(0, 1.2, 0)), L, 5);
}

/** Pulso das áreas dos golpes (canalizar, círculo, giro, flechas da chuva). */
export function runeImpactFx(fx: SpellFx, school: SchoolId, g: V, r: number, arrow: boolean, quiet: boolean, bomb = false) {
  const [c1, c2] = cols(school);
  if (quiet) return;
  if (school === 'agua' && !arrow && !bomb) { splash(fx, g, Math.max(0.8, r * 0.45)); fx.flash(c1, 10, g.clone().add(V3(0, 1, 0)), 0.3, 8); return; }
  if (bomb) {
    // nuvem de fumaça que deixa os inimigos lentos, com faíscas da escola
    for (let i = 0; i < 16; i++) { const a = rnd(0, 6.28), d = rnd(0, r * 0.45); fx.P({ tex: 'smoke_04', p: g.clone().add(V3(Math.cos(a) * d, rnd(0.2, 1), Math.sin(a) * d)), v: V3(Math.cos(a) * 1.4, rnd(0.3, 1), Math.sin(a) * 1.4), c: i % 3 ? 0x8a8a92 : 0x5a5a66, norm: true, s0: 1.2, s1: 3, a0: 0.75, a1: 0, life: rnd(1.4, 2.2), drag: 1.2 }); }
    fx.burst(g.clone().add(V3(0, 0.4, 0)), 18, c1, TEX[school], 5, 0.5, 0.5, 0.05, 4);
    fx.D({ tex: 'scorch_02', p: g, c: 0x000000, norm: true, s0: r * 1.2, s1: r * 1.4, a0: 0.7, a1: 0, life: 2, y: 0.07 });
    fx.flash(c1, 14, g.clone().add(V3(0, 1, 0)), 0.3, 8);
    return;
  }
  if (arrow) {
    const top = g.clone().add(V3(rnd(-0.4, 0.4), 5, rnd(-0.4, 0.4)));
    fx.P({ tex: 'trace_03', p: top.clone().lerp(g, 0.6), c: c1, s0: 0.6, s1: 0.1, life: 0.15 });
    fx.burst(g.clone().add(V3(0, 0.15, 0)), 6, c1, TEX[school], 2.5, 0.35, 0.35, 0.05, 6);
    fx.D({ tex: 'circle_05', p: g, c: c2, s0: 0.3, s1: r * 1.6, a0: 0.8, a1: 0, life: 0.35, y: 0.1 });
    return;
  }
  fx.D({ tex: 'circle_05', p: g, c: c1, s0: 0.4, s1: r * 2, a0: 0.8, a1: 0, life: 0.4, y: 0.1 });
  fx.D({ tex: 'symbol_02', p: g, c: c2, s0: r * 0.6, s1: r * 1.6, a0: 0.9, a1: 0, life: 0.5, vr: 2, y: 0.11 });
  fx.burst(g.clone().add(V3(0, 0.6, 0)), 14, c1, TEX[school], 3.5, 0.45, 0.45, 0.05, 3);
  fx.flash(c2, 8, g.clone().add(V3(0, 1, 0)), 0.25, 6);
}
