// Fogo da demo de classes no jogo: labaredas, fagulhas de brasa e faíscas com o motor
// three.quarks (MIT), em vez de sprites soltos. Mesmos degradês e formas da demo.
import * as THREE from 'three';
import { ConeEmitter, ParticleSystem, SphereEmitter } from './particulas';
import { rnd, SpellFx, V3 } from './spellfx';
import { end, QS } from './waterfx';

type V = THREE.Vector3;
const UP = new THREE.Euler(-Math.PI / 2, 0, 0);
/** Degradês da brasa (FG) e da labareda (FL): branco-amarelo → laranja → vermelho escuro. */
const FG: [number, number][] = [[0xfff2b0, 0], [0xffb030, 0.25], [0xff5a10, 0.6], [0x7a1400, 1]];
const FL: [number, number][] = [[0xffe9a0, 0], [0xff8a1e, 0.3], [0xff3a08, 0.7], [0x401000, 1]];

interface EOpts { n?: number; rate?: number; dur?: number; loop?: boolean; r?: number; up?: number; sp?: [number, number]; life?: [number, number]; size?: [number, number] }
/** Fagulhas que sobem devagar e tremem, como as que se soltam do carvão. */
export function embers(p: V, { n = 0, rate = 0, dur = 0.3, loop = false, r = 0.4, up = 2.2, sp = [0.4, 1.6], life = [0.9, 1.8], size = [0.09, 0.18] }: EOpts = {}) {
  return QS({ p, rot: UP, n, rate, dur, loop, shape: new ConeEmitter({ radius: r, angle: 0.5, thickness: 1 }), life, speed: sp, size, grav: -up, stretch: true, sf: 0.03, lf: 0.6, tex: 'ember', grad: FG, c1: 0xffffff, add: true, sz: [1, 1, 0.9, 0.3], wob: 1.6 });
}
/** Faíscas rápidas que estouram e caem. */
export function sparks(p: V, n = 24, sp = 7, to?: V) {
  return QS({ p, rot: to ? undefined : UP, at: to, n, shape: new ConeEmitter({ radius: 0.1, angle: to ? 0.5 : 1.1, thickness: 1 }), life: [0.25, 0.6], speed: [sp * 0.4, sp], size: [0.05, 0.1], grav: 13, stretch: true, sf: 0.045, lf: 1.2, tex: 'ember', grad: FG, c1: 0xffffff, add: true });
}
interface FOpts { n?: number; rate?: number; dur?: number; loop?: boolean; r?: number; th?: number; sp?: [number, number]; life?: [number, number]; size?: [number, number]; shape?: unknown; to?: V }
/** Labaredas: línguas de fogo que sobem e somem. */
export function flames(p: V, { n = 0, rate = 0, dur = 0.3, loop = false, r = 0.3, th = 1, sp = [1.5, 3.2], life = [0.35, 0.7], size = [0.5, 1], shape, to }: FOpts = {}) {
  return QS({ p, rot: to ? undefined : UP, at: to, n, rate, dur, loop, shape: shape ?? new ConeEmitter({ radius: r, angle: 0.18, thickness: th }), life, speed: sp, size, tex: 'flame_03', grad: FL, c1: 0xffffff, add: true, sz: [0.5, 1, 0.9, 0.2] });
}
const smoke = (fx: SpellFx, p: V, n: number) => { for (let i = 0; i < n; i++) fx.P({ tex: 'smoke_04', p: p.clone(), v: V3(rnd(-0.3, 0.3), 1, rnd(-0.3, 0.3)), c: 0x2a2020, norm: true, s0: 0.8, s1: 2, a0: 0.6, a1: 0, life: 1.3 }); };

/** Acerto de Fogo no inimigo: faíscas, labaredas no chão, brasas e fumaça. */
export function fireHit(fx: SpellFx, at: V, ground: V, strong = false) {
  sparks(at, strong ? 40 : 22, 8);
  flames(ground.clone().setY(ground.y + 0.2), { n: strong ? 16 : 8, r: 0.4 });
  embers(at, { n: strong ? 30 : 16, r: 0.5 });
  smoke(fx, at, 4);
}
/** Chão em chamas por dur segundos (golpes de área do Fogo). */
export function fireGround(fx: SpellFx, p: V, R: number, dur: number, big = 1) {
  const g = p.clone();
  fx.D({ tex: 'scorch_02', p: g, c: 0x000000, norm: true, s0: R * 2.2, s1: R * 2.2, a0: 0.85, a1: 0, life: dur + 2.5, y: 0.065 });
  fx.D({ tex: 'light_02', p: g, c: 0xff5a10, s0: R * 1.6, s1: R * 2.4, a0: 0.3, a1: 0, life: dur, y: 0.08 });
  const b0 = g.clone().setY(g.y + 0.1);
  const a = flames(b0, { loop: true, rate: 130 * big, r: R, th: 0.12, size: [0.6 * big, 1.2 * big] }), b = flames(b0, { loop: true, rate: 30 * big, r: R * 0.6, size: [0.5, 0.9] }), c = embers(g.clone().setY(g.y + 0.2), { loop: true, rate: 80 * big, r: R, up: 2.6 });
  fx.task(dur, () => {
    if (Math.random() < 0.12) { const q = g.clone().add(V3(rnd(-R, R), 0.15, rnd(-R, R))); sparks(q, 10, 5); fx.flash(0xff8a1e, 5, q.clone().setY(q.y + 0.6), 0.2, 4); }
    if (Math.random() < 0.4) fx.P({ tex: 'smoke_04', p: g.clone().add(V3(rnd(-1, 1), 1.6, rnd(-1, 1))), v: V3(0, 1.2, 0), c: 0x2a2020, norm: true, s0: 1, s1: 2.6, a0: 0.45, a1: 0, life: 1.4 });
  }, () => { end(a, b, c); embers(g.clone().setY(g.y + 0.2), { n: 40, r: R, life: [1.2, 2.2] }); });
  sparks(g.clone().setY(g.y + 0.2), Math.round(30 * big), 7);
  fx.flash(0xff7a1e, 9 * big, g.clone().add(V3(0, 1, 0)), dur * 0.6, 7);
}
/** Bola de fogo em voo: labaredas e brasas que seguem o projétil (mover com fireShotMove, parar com fireShotEnd). */
export function fireShot(from: V, size = 1): ParticleSystem[] {
  return [
    flames(from.clone(), { loop: true, rate: 110, shape: new SphereEmitter({ radius: 0.14 * size, thickness: 1 }), sp: [0.2, 0.9], life: [0.16, 0.3], size: [0.45 * size, 0.85 * size] }),
    embers(from.clone(), { loop: true, rate: 70, r: 0.15, up: 1.2, sp: [0.3, 1.4], life: [0.5, 1] }),
    QS({ p: from.clone(), loop: true, rate: 50, shape: new SphereEmitter({ radius: 0.1, thickness: 1 }), life: [0.2, 0.45], speed: [1.5, 4], size: [0.05, 0.09], grav: 9, stretch: true, sf: 0.045, lf: 1.2, tex: 'ember', grad: FG, c1: 0xffffff, add: true }),
  ].filter((x): x is ParticleSystem => !!x);
}
export function fireShotMove(qs: ParticleSystem[], p: V) { for (const q of qs) q.emitter.position.copy(p); }
export function fireShotEnd(qs: ParticleSystem[]) { end(...qs); }
/** Fogo na mão enquanto o golpe carrega. */
export function fireHand(fx: SpellFx, hand: () => V, T: number) {
  const h = hand();
  const qs = [flames(h, { loop: true, rate: 45, r: 0.08, sp: [0.6, 1.5], life: [0.25, 0.45], size: [0.3, 0.6] }), embers(h, { loop: true, rate: 35, r: 0.12, up: 2 })].filter((x): x is ParticleSystem => !!x);
  fx.task(T, () => { const p = hand(); fireShotMove(qs, p); if (Math.random() < 0.06) sparks(p.clone(), 6, 4); }, () => end(...qs));
}
