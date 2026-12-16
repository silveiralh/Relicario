// Constantes de jogo. Ajuste aqui para balancear.

/** Nome do jogo: trocar aqui muda o logo, o título da aba e os textos. */
export const GAME_NAME = 'Relicário';
/** Logo em duas linhas: a de cima pequena (pode ficar vazia) e a de baixo grande. */
export const GAME_LOGO = { small: '', big: 'Relicário' };
export const GAME_TAGLINE = 'Suba a torre, vença os chefões, domine as relíquias';

export const CELL = 2; // 1 célula = 2 unidades 3D (tamanho do piso KayKit)
export const RISE = 2; // altura (unidades) ganha a cada andar
export const STAIR_GAP = 2; // escada curta: andares bem conectados
export const STAIR_WIDTH = 5;

export const PLAYER = {
  maxHp: 100,
  speed: 4.4, // células por segundo (ligeiro)
  radius: 0.3,
  boltCooldown: 0.24,
  boltSpeed: 13,
  boltDamage: 20,
  boltLife: 0.75,
  novaCooldown: 5,
  novaRadius: 2.3,
  novaDamage: 38,
  invulnAfterHit: 0.5,
  castTime: 0.35,
  magnet: 1.8,
};

export const RELIC_TIME = {
  seconds: 5,
  snapshotHz: 20,
  cooldown: 22,
  rewindDuration: 1.1,
  lastChanceWindow: 3,
};

export type MonsterKind = 'minion' | 'warrior' | 'rogue' | 'mage' | 'charger' | 'leaper' | 'bomber' | 'brute' | 'healer' | 'flyer' | 'boss';

/** Efeito que um inimigo deixa no herói ao acertar (vem da vaga no etapas.json). */
/**
 * Efeito que o golpe de um inimigo deixa no herói. Cada mapa tem o seu:
 * escuro (bordas da tela escurecem), dreno (o inimigo recupera vida), marca (o próximo golpe dói mais),
 * encharcado (lento e arrastado), choque (trava curta), atraso (recargas correm devagar).
 * 'lento' três vezes seguidas congela por meio segundo.
 */
export type Afflict = 'lento' | 'veneno' | 'queimar' | 'empurrao' | 'escuro' | 'dreno' | 'marca' | 'encharcado' | 'choque' | 'atraso';

/** Nome da vaga no etapas.json → tipo de inimigo no código. */
export const VAGAS: Record<string, Exclude<MonsterKind, 'boss'>> = {
  perto: 'minion', longe: 'mage', guerreiro: 'warrior', ladino: 'rogue',
  investida: 'charger', saltador: 'leaper', explosivo: 'bomber', pesado: 'brute', suporte: 'healer', voador: 'flyer',
};

export interface MonsterDef {
  hp: number; speed: number; damage: number; radius: number; attackCd: number;
  windup: number; range: number; gems: number; score: number; model: string; scale: number;
}

export const MONSTERS: Record<Exclude<MonsterKind, 'boss'>, MonsterDef> = {
  minion: { hp: 40, speed: 3.0, damage: 10, radius: 0.32, attackCd: 1.0, windup: 0.38, range: 1.0, gems: 1, score: 10, model: 'skel_minion', scale: 1 },
  warrior: { hp: 110, speed: 2.1, damage: 18, radius: 0.4, attackCd: 1.4, windup: 0.5, range: 1.15, gems: 3, score: 25, model: 'skel_warrior', scale: 1.08 },
  rogue: { hp: 55, speed: 3.5, damage: 14, radius: 0.32, attackCd: 2.2, windup: 0.3, range: 1.0, gems: 2, score: 20, model: 'skel_rogue', scale: 1 },
  mage: { hp: 45, speed: 2.4, damage: 11, radius: 0.32, attackCd: 2.2, windup: 0.45, range: 6.5, gems: 2, score: 20, model: 'skel_mage', scale: 1 },
  // investida longa: mira com faixa no chão, corre em linha reta; se bate na parede fica tonto
  charger: { hp: 70, speed: 2.6, damage: 20, radius: 0.36, attackCd: 3.2, windup: 0.7, range: 8, gems: 2, score: 25, model: 'skel_rogue', scale: 1.05 },
  // saltador: marca um círculo onde o herói está, pula e cai fazendo área
  leaper: { hp: 50, speed: 2.8, damage: 16, radius: 0.32, attackCd: 3, windup: 0.85, range: 6.5, gems: 2, score: 20, model: 'skel_minion', scale: 0.9 },
  // explosivo: corre até o herói, pisca e explode (fere inimigos também)
  bomber: { hp: 26, speed: 3.7, damage: 26, radius: 0.3, attackCd: 0, windup: 0.8, range: 1.4, gems: 1, score: 15, model: 'skel_minion', scale: 0.8 },
  // pesado: lento, muita vida, golpe em área que empurra
  brute: { hp: 230, speed: 1.7, damage: 26, radius: 0.5, attackCd: 2.6, windup: 0.95, range: 2.1, gems: 5, score: 45, model: 'skel_warrior', scale: 1.3 },
  // suporte: fica atrás e cura o aliado mais ferido; sem ninguém ferido, atira fraco
  // voador rasante: circula no alto (passa sobre buracos e lava) e mergulha em linha até o herói
  flyer: { hp: 42, speed: 3.4, damage: 14, radius: 0.34, attackCd: 3, windup: 0.6, range: 6.5, gems: 2, score: 25, model: 'skel_minion', scale: 1 },
  healer: { hp: 60, speed: 2.4, damage: 7, radius: 0.32, attackCd: 3.2, windup: 0.6, range: 7, gems: 3, score: 30, model: 'skel_mage', scale: 1 },
};

/** Raio das áreas dos inimigos novos. */
export const ENEMY_AREA = { leap: 1.5, blast: 1.9, slam: 2.2, laneW: 0.55, laneLen: 7.5, dash: 12 };

export const SCORE = { levelClear: 100, puzzle: 50, gem: 5, bossBase: 1000 };
