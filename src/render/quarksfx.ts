// Partículas three.quarks (MIT) das escolas que ainda usavam só sprites no jogo:
// neve do Gelo, folhas ao vento da Natureza e fogo verde das Almas. Mesmas formas,
// degradês e quantidades da demo de classes (snow, leaves, gflames, fly e hit).
import * as THREE from 'three';
import { ConeEmitter, ParticleSystem, SphereEmitter } from './particulas';
import { SchoolId } from '../schools';
import { fireShot } from './firefx';
import { QS, WATER } from './waterfx';

type V = THREE.Vector3;
const UP = new THREE.Euler(-Math.PI / 2, 0, 0);
/** Folhas: verde claro → verde → amarelo. Fogo verde das Almas: claro → verde → quase preto. */
const LG: [number, number][] = [[0xa8f07a, 0], [0x5fc84a, 0.5], [0xd8c040, 1]];
const FLG: [number, number][] = [[0x8dff6a, 0], [0x1fe04a, 0.35], [0x0a9a2c, 0.75], [0x02300e, 1]];
const ICE = 0x8fe4ff;

type Range = [number, number];
interface SOpts { p: V; n?: number; rate?: number; loop?: boolean; life?: Range; speed?: Range; size?: Range; grav?: number; at?: V; rot?: THREE.Euler; shape?: unknown }

/** Flocos de neve que giram e tremem (Gelo). */
export function snow(o: SOpts, c = ICE) {
  return QS({ life: [0.6, 1.1], speed: [0.3, 1.2], size: [0.12, 0.26], grav: 1.2, wob: 1.4, ...o, shape: o.shape ?? new SphereEmitter({ radius: 0.25, thickness: 1 }), tex: 'flake', c1: 0xffffff, c2: c, add: true, sz: [0.6, 1, 1, 0.5] });
}
/** Folhas ao vento (Natureza), em mistura normal para não estourar em branco. */
export function leaves(p: V, { n = 0, rate = 0, loop = false, r = 0.4, sp = [1, 3] as Range, life = [0.8, 1.5] as Range, size = [0.18, 0.34] as Range, shape = undefined as unknown, grav = 1.5 } = {}) {
  return QS({ p, rot: UP, n, rate, loop, shape: shape ?? new ConeEmitter({ radius: r, angle: 0.7, thickness: 1 }), life, speed: sp, size, tex: 'leaf', add: false, grad: LG, c1: 0xffffff, grav, wob: 2.2, sz: [0.6, 1, 1, 0.7] });
}
/** Labaredas de fogo verde (Almas). */
export function gflames(p: V, { n = 0, rate = 0, dur = 0.3, loop = false, r = 0.3, th = 1, sp = [1.5, 3.2] as Range, life = [0.35, 0.7] as Range, size = [0.5, 1] as Range, shape = undefined as unknown } = {}) {
  return QS({ p, rot: UP, n, rate, dur, loop, shape: shape ?? new ConeEmitter({ radius: r, angle: 0.18, thickness: th }), life, speed: sp, size, tex: 'flame_03', grad: FLG, c1: 0xffffff, add: false, a: 0.62, sz: [0.5, 1, 0.9, 0.2] });
}
/** Gotas que espirram e caem (Água). */
export function drops(p: V, n = 20, sp: Range = [2, 5]) {
  return QS({ p, n, shape: new SphereEmitter({ radius: 0.25, thickness: 1 }), life: [0.4, 0.7], speed: sp, size: [0.07, 0.15], grav: 11, stretch: true, sf: 0.018, lf: 0.12, tex: 'drop', c1: WATER.c1, c2: WATER.c2 });
}

/**
 * Marca do acerto com partículas quarks para as escolas que não têm módulo próprio.
 * at = peito do alvo, ground = chão. strong = acerto forte (mais partículas).
 */
export function schoolHitQs(school: SchoolId, at: V, ground: V, strong = false, k = 1) {
  const m = (a: number, b: number) => Math.max(1, Math.round((strong ? a : b) * k));
  if (school === 'gelo') snow({ p: at.clone(), n: m(34, 22), speed: [2, 5.5], life: [0.5, 1], grav: 3 });
  else if (school === 'natureza') leaves(at.clone(), { n: m(34, 18), r: 0.3, sp: [2, 5] });
  else if (school === 'almas') gflames(ground.clone().setY(ground.y + 0.15), { n: m(26, 12), r: 0.5, size: [0.6, 1.2] });
  else if (school === 'agua') drops(at.clone(), m(36, 20));
}

/** Rastro quarks que segue um projétil (ou poção) da escola. Mover com shotQsMove; parar com end(). */
export function schoolShotQs(school: SchoolId, from: V, size = 1): ParticleSystem[] {
  const out: (ParticleSystem | null)[] = [];
  if (school === 'fogo') return fireShot(from, size);
  if (school === 'gelo') {
    out.push(snow({ p: from.clone(), loop: true, rate: 110, shape: new SphereEmitter({ radius: 0.22 * size, thickness: 1 }) }));
    out.push(QS({ p: from.clone(), loop: true, rate: 26, shape: new SphereEmitter({ radius: 0.15, thickness: 1 }), life: [0.4, 0.7], speed: [0.1, 0.4], size: [0.5, 0.9], tex: 'smoke_04', add: false, c1: 0xe6f6ff, c2: 0xbfe4ff, a: 0.3, sz: [0.5, 1, 1.2, 1.4] }));
  } else if (school === 'natureza') {
    out.push(leaves(from.clone(), { loop: true, rate: 60, shape: new SphereEmitter({ radius: 0.15, thickness: 1 }), sp: [0.3, 1.2], life: [0.5, 0.9], size: [0.16, 0.28] }));
  } else if (school === 'almas') {
    out.push(gflames(from.clone(), { loop: true, rate: 70, shape: new SphereEmitter({ radius: 0.14 * size, thickness: 1 }), sp: [0.2, 0.8], life: [0.2, 0.4], size: [0.4 * size, 0.75 * size] }));
  } else if (school === 'agua') {
    out.push(QS({ p: from.clone(), loop: true, rate: 150, shape: new SphereEmitter({ radius: 0.18 * size, thickness: 1 }), life: [0.35, 0.6], speed: [0.4, 1.6], size: [0.07, 0.15], grav: 8, stretch: true, sf: 0.018, lf: 0.12, tex: 'drop', c1: WATER.c1, c2: WATER.c2 }));
  }
  return out.filter((x): x is ParticleSystem => !!x);
}
export function shotQsMove(qs: ParticleSystem[], p: V) { for (const q of qs) q.emitter.position.copy(p); }
