// Corpo a corpo (igual à demo de classes): o clique dos melee é um golpe da arma,
// nunca uma magia. Cada arma tem a sua sequência (combo), e o último golpe é o finalizador.
// Mesmos números da demo (bloco "corpo a corpo"): clipe, velocidade, fração do impacto, tipo de impacto e dano.
import type { ClassId } from './classes';
import type { Player } from './state';

/** Tipo de impacto: decide a área do golpe e o efeito na tela. */
export type HitK = 'arc' | 'chop' | 'cleave' | 'fissure' | 'thrust' | 'sweep' | 'lunge' | 'smash' | 'bash' | 'quake'
  | 'x2' | 'stab2' | 'punch' | 'kick' | 'wrench' | 'hthrow' | 'claw' | 'pounce';
export interface MeleeHit { c: string; ts: number; f: number; k: HitK; a?: number; d: number; side?: 'l' | 'r' }
export type KitId = 'espada' | 'machado2' | 'machado' | 'martelo' | 'adagas' | 'rajada' | 'punhos' | 'escudo' | 'chave' | 'garras';
export interface MeleeKit {
  id: KitId; n: string; reach: number; hits: MeleeHit[];
  /** arma arremessada: crava no chão (pega passando por cima) ou volta para a mão */
  thr?: 'crava' | 'volta';
  /** longe do alvo, o clique arremessa a arma (Bárbaro) */
  far?: boolean;
  /** sem combo: golpes iguais que só alternam */
  simple?: boolean;
  /** um clique solta a sequência em loop (Monge) */
  seq?: boolean;
}

const H = (c: string, ts: number, f: number, k: HitK, d: number, a?: number, side?: 'l' | 'r'): MeleeHit => ({ c, ts, f, k, d, ...(a !== undefined ? { a } : {}), ...(side ? { side } : {}) });

export const KITS: Record<KitId, MeleeKit> = {
  espada: { id: 'espada', n: 'Espada', reach: 1.7, thr: 'crava', hits: [
    H('Melee_1H_Attack_Slice_Diagonal', 1.5, 0.42, 'arc', 10, -0.7), H('Melee_1H_Attack_Slice_Horizontal', 1.35, 0.24, 'arc', 11, 0.08), H('Melee_1H_Attack_Jump_Chop', 1.15, 0.55, 'cleave', 24, 1.5)] },
  machado: { id: 'machado', n: 'Machado', reach: 1.7, thr: 'volta', hits: [
    H('Melee_1H_Attack_Chop', 1.4, 0.55, 'chop', 12, 1.4), H('Melee_1H_Attack_Slice_Horizontal', 1.35, 0.24, 'arc', 11, 0.1), H('Melee_1H_Attack_Jump_Chop', 1.1, 0.55, 'fissure', 26, 1.5)] },
  machado2: { id: 'machado2', n: 'Machado de duas mãos', reach: 1.8, thr: 'volta', far: true, hits: [
    H('Melee_2H_Attack_Chop', 1.45, 0.45, 'chop', 14, 1.4), H('Melee_2H_Attack_Slice', 1.35, 0.35, 'arc', 12, -0.2), H('Melee_2H_Attack_Chop', 1.05, 0.45, 'fissure', 30, 1.5)] },
  martelo: { id: 'martelo', n: 'Martelo', reach: 1.7, thr: 'volta', hits: [
    H('Melee_1H_Attack_Chop', 1.45, 0.55, 'smash', 11, 1.4), H('Melee_1H_Attack_Slice_Horizontal', 1.4, 0.24, 'arc', 10, 0.1), H('Melee_Block_Attack', 1.4, 0.35, 'bash', 9),
    H('Melee_1H_Attack_Chop', 1.5, 0.55, 'smash', 12, 1.4), H('Throw', 1.35, 0.47, 'hthrow', 26)] },
  adagas: { id: 'adagas', n: 'Duas adagas', reach: 1.4, thr: 'volta', simple: true, hits: [
    H('Melee_Dualwield_Attack_Slice', 1.8, 0.5, 'x2', 9, -0.5), H('Melee_Dualwield_Attack_Stab', 2, 0.25, 'stab2', 9)] },
  rajada: { id: 'rajada', n: 'Rajada de socos', reach: 1.3, seq: true, hits: [
    H('Melee_Unarmed_Attack_Punch_A', 2.2, 0.38, 'punch', 7), H('Melee_Unarmed_Attack_Punch_A', 2.4, 0.38, 'punch', 7, undefined, 'l'), H('Melee_Unarmed_Attack_Kick', 1.6, 0.42, 'kick', 14)] },
  punhos: { id: 'punhos', n: 'Punhos', reach: 1.3, simple: true, hits: [
    H('Melee_Unarmed_Attack_Punch_A', 1.9, 0.38, 'punch', 6), H('Melee_Unarmed_Attack_Punch_A', 2.1, 0.38, 'punch', 6, undefined, 'l')] },
  escudo: { id: 'escudo', n: 'Escudo', reach: 1.4, simple: true, hits: [
    H('Melee_Block_Attack', 1.6, 0.35, 'bash', 6), H('Melee_Block_Attack', 1.4, 0.35, 'bash', 6)] },
  chave: { id: 'chave', n: 'Chave inglesa', reach: 1.5, simple: true, hits: [
    H('Melee_Block_Attack', 1.5, 0.35, 'wrench', 9, undefined, 'l'), H('Melee_Dualwield_Attack_Chop', 1.5, 0.66, 'wrench', 9, undefined, 'l')] },
  garras: { id: 'garras', n: 'Garras do lobo', reach: 1.5, hits: [
    H('Melee_Dualwield_Attack_Slice', 1.8, 0.5, 'claw', 9, -0.6), H('Melee_Dualwield_Attack_Chop', 1.7, 0.45, 'claw', 10, 0.6), H('Melee_Dualwield_Attack_Stab', 1.5, 0.25, 'pounce', 22)] },
};

/** Arma de cada classe melee (na mão direita). */
const WEAPON_KIT: Partial<Record<ClassId, KitId>> = { cavaleiro: 'espada', barbaro: 'machado2', ladino: 'adagas', guardiao: 'martelo', monge: 'rajada', licantropo: 'machado', engenheiro: 'chave' };
/** Classes com escudo: passiva que bloqueia ataques ao acaso. */
export const SHIELD_CLASSES = new Set<ClassId>(['cavaleiro', 'guardiao']);
export const SHIELD_BLOCK = 0.4;

/** Kit do clique agora: lobo usa as garras; com a espada cravada no chão, luta com o escudo. */
export function kitFor(p: Player): MeleeKit {
  if (p.cls === 'licantropo' && p.wolf) return KITS.garras;
  const k = WEAPON_KIT[p.cls ?? 'mago'];
  if (!k) return KITS.punhos;
  if (p.wDrop || (p.wOut ?? 0) > 0) return SHIELD_CLASSES.has(p.cls!) ? KITS.escudo : KITS.punhos;
  return KITS[k];
}
export const isFinisher = (k: MeleeKit, step: number) => !k.simple && !k.seq && step === k.hits.length - 1;
/** Janela para emendar o próximo golpe do combo depois que o golpe termina. */
export const COMBO_WINDOW = 0.75;
