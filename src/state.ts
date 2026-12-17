import { Afflict, MonsterKind, PLAYER } from './config';
import { getFloor, setStage } from './level';
import { isPassiveRelic, PuzzleKind, RELIC_SLOTS, RelicId } from './progression';
import { SchoolId } from './schools';
import type { ClassId } from './classes';

export interface Stats {
  dmgMul: number; rateMul: number; multi: number; pierce: number; novaMul: number;
  speedMul: number; leech: number; magnetMul: number; gemScoreMul: number; timeCdMul: number;
  relicCdMul: Partial<Record<RelicId, number>>;
}

export interface Player {
  x: number; y: number; floor: number; hp: number; maxHp: number; face: number;
  boltCd: number; novaCd: number; castT: number; castId: number; invT: number; hurtT: number;
  shieldT: number; slowT: number; dashT: number; moving: boolean; dead: boolean;
  /** Véu Espectral: tempo que resta como fantasma (atravessa obstáculos, não sofre dano). */
  ghostT?: number;
  /** Esquiva: cargas do Ladino (e o tempo da próxima), próxima flecha carregada do Patrulheiro. */
  dgCh?: number; dgRe?: number; dgPowT?: number;
  /** Engrenagem Mestra: tempo que resta com as serras girando. */
  gearT?: number;
  /** Golpes das relíquias marcados no tempo (seguem o ritmo do efeito da demo). */
  rq?: RelHit[];
  /** Estrela Sombria: some e reaparece atrás de cada inimigo (pts), depois volta a (x0, y0). */
  shade?: { t: number; ids: number[]; pts: { x: number; y: number }[]; x0: number; y0: number };
  cds: Partial<Record<RelicId, number>>;
  stats: Stats;
  school: SchoolId;
  up: Record<string, number>; // nível de cada aprimoramento
  crystals: number; // cristais para gastar no Grimório
  castN: number;
  name?: string; // nome do mago (co-op)
  reviveT?: number; // co-op: tempo do parceiro ao lado para reerguer
  basic: string; // ataque básico equipado
  basicLv: number; // nível do ataque básico (vem da maestria salva)
  cls?: ClassId; // classe do herói (sem valor = Mago, jogos salvos antigos)
  kitSlots?: number[]; // golpes escolhidos para as teclas 1, 2 e 3
  chi?: number; // Monge: orbes de chi (0 a 5)
  fury?: number; // Licantropo: Fúria (0 a 100)
  wolf?: boolean; // Licantropo em forma de lobo
  reflectT?: number; // Espelho que rebate: devolve os projéteis
  mcd?: number[]; // recarga dos golpes 1 a 4
  /** Corpo a corpo: passo do combo (0..), tempo que resta para emendar e arma do combo. */
  combo?: { step: number; t: number; k: string };
  /** Clipe e velocidade do último golpe básico do melee (a tela toca este). */
  mclip?: string; mts?: number;
  /** Espada cravada no chão depois do arremesso: o herói pega passando por cima. */
  wDrop?: { x: number; y: number; floor: number };
  /** Arma no ar (arremesso que volta): tempo até voltar para a mão. */
  wOut?: number;
  /** Passiva do escudo: ataques seguidos que passaram sem bloqueio. */
  blockMiss?: number;
  /** Redemoinho de lâminas em andamento: centro do giro, ângulo inicial e dano por tique. */
  whirl?: { t: number; tick: number; cx: number; cy: number; a0: number; dmg: number };
  /** Bruxa no Voo na vassoura: circula o alvo (cx, cy) no ar por T segundos, soltando poções. */
  broom?: { cx: number; cy: number; r: number; a0: number; t: number; T: number; n: number; dmg: number; ox: number; oy: number };
  act?: { i: number; t: number; dur: number; hit: number; done: boolean; ax: number; ay: number }; // golpe em andamento
  /** Efeitos deixados pelos inimigos: veneno e queimadura (dano por tique), empurrão (velocidade). */
  poisonT?: number; burnT?: number; dotTick?: number; pushT?: number; pvx?: number; pvy?: number;
  /** efeitos próprios dos mapas: escuridão, marca, trava (choque/gelo), atraso das recargas, acertos de frio seguidos */
  /** velocidade guardada: no gelo do Abismo o herói desliza */
  ivx?: number; ivy?: number;
  darkT?: number; markT?: number; stunT?: number; stunCd?: number; holdT?: number; hasteT?: number; lagT?: number; chillN?: number; chillT?: number; iceT?: number;
}

/** Golpe de relíquia que acontece daqui a t segundos: num inimigo (id) ou numa área (x, y, r). */
export interface RelHit {
  t: number; dmg: number; floor: number; id?: number; x?: number; y?: number; r?: number;
  /** root = cipós prendem; freeze = gelo prende; stop = tempo parado (sem bloco de gelo) */
  fx?: 'root' | 'freeze' | 'stop'; dur?: number; own?: 1;
}

export interface Boss {
  /** Chefão do Véu: tempo que resta como fantasma. */
  ghostT?: number;
  /** Chefão da Âncora: tempo puxando o jogador. Chefão da Engrenagem: tempo girando e disparando. */
  pullT?: number; spinT?: number;
  /** Arauto da Supernova: carregando a Supernova (s) e quantas Novas já soltou. */
  chargeT?: number; novas?: number;
  relic: RelicId; name: string; t: number; shieldT: number; cdA: number; cdB: number; rewound: boolean; intro: number;
}

export interface Monster {
  id: number; kind: MonsterKind; model: string; x: number; y: number; floor: number;
  hp: number; maxHp: number; dmgMul: number; atkCd: number; atkT: number; hurtT: number;
  deadT: number; spawnT: number; frozenT: number; rootT?: number; stunT?: number;
  confT?: number; // Confusão (Ilusionista): anda à toa e não ataca
  face: number; phase: number;
  lure?: { x: number; y: number; t: number }; // atraído pela Isca de espelho
  lungeT: number; lvx: number; lvy: number; moving: boolean; scale: number; boss?: Boss;
  /** Puxado pela Âncora: tempo e velocidade do arrasto. */
  pull?: { t: number; vx: number; vy: number };
  aggro?: boolean; // já viu o jogador (persegue pelos corredores)
  loot?: 1; // mímico: deixa o baú de verdade ao morrer
  /** Grupo da horda: quando um do grupo vê o herói, todos acordam. */
  grp?: number;
  /** Patrulha: anda em roda no cômodo enquanto não vê o herói. */
  patrol?: { cx: number; cy: number; r: number; a: number };
  /** Ninho: parado, solta pequenos a cada poucos segundos até ser quebrado. */
  nest?: { t: number };
  /** Pequeno saído de um ninho (id do ninho): morre com um golpe e não deixa cristais. */
  mini?: number;
  /** Elite: maior, com um poder (veloz, blindado, explosivo); solta baú ao morrer. */
  elite?: 'veloz' | 'blindado' | 'explosivo';
  /** Onda de emboscada a que pertence (id da emboscada). */
  amb?: number;
  /** Vaga cuja pintura e efeito este monstro usa, quando não é a do próprio tipo. */
  pk?: MonsterKind;
  slowT?: number; slowK?: number; orbCd?: number;
  /** Queimando (golpe de classe de Fogo): tempo, dano por segundo e relógio do próximo tique. */
  burnT?: number; burnDps?: number; burnTick?: number; burnLeaf?: boolean;
  /** Efeito que deixa no herói ao acertar (vaga do mapa). */
  fx?: Afflict;
  /** Investida longa: mirando (run=0) ou correndo (run=1) na direção (vx, vy). */
  chg?: { t: number; vx: number; vy: number; run: 0 | 1; hit?: 1; len?: number };
  /** Saltador no ar: de (x0, y0) até (x1, y1). */
  leap?: { x0: number; y0: number; x1: number; y1: number; t: number; T: number };
  /** Explosivo: pavio aceso (segundos até explodir). */
  fuse?: number;
}

export interface Shot {
  id: number; x: number; y: number; vx: number; vy: number; h: number; life: number;
  dmg: number; enemy: boolean; pierce: number; hits: number[]; floor: number; kind: 'bolt' | 'orb';
  mv?: number;
  school?: SchoolId; size?: number; bm?: number; tier?: number; small?: boolean; ox?: number; oy?: number; age?: number;
  own?: 1; // 1 = lançado pelo segundo mago (co-op)
  fx?: Afflict; // tiro de inimigo que deixa efeito no herói
  vis?: 1; // só visual (o martelo arremessado voando até o alvo): não acerta nada
  look?: 'arrow' | 'dagger' | 'potion' | 'bolt' | 'trident' | 'axe' | 'hammer' | 'mirror' | 'sword' | 'axe2'; // projéteis dos golpes das classes
  boomer?: 1; back?: 1; // machado bumerangue: volta para o herói
  /** arma do herói arremessada: 'crava' fica no chão onde parar; quake = dano em área no primeiro acerto */
  wpn?: 'crava' | 'volta'; quake?: number; qr?: number;
  bounce?: number; // disparo ricochete: pula para o próximo inimigo
}

/** Áreas que ficam no chão: fogo, vórtice de sombra, geada. */
export interface Zone { id: number; x: number; y: number; r: number; t: number; total: number; dmg: number; floor: number; kind: 'burn' | 'vortex' | 'frost' | 'turret' | 'pool' | 'soulfire' | 'minion' | 'mortar' | 'mine' | 'drone' | 'decoy'; tick: number; own?: 1; school?: SchoolId; cd?: number;
  /** lacaio: aparência (esqueleto ou lobo) e para onde olha; drone: ângulo em volta do herói; morteiro: tiros que faltam */
  look?: 'skel' | 'wolf'; face?: number; hit?: number; ang?: number; left?: number }
export interface Echo { t: number; x: number; y: number; ang: number; floor: number; left: number; own?: 1 }
export interface Chest { id: number; x: number; y: number; floor: number; open: boolean; mimic?: 1 }

/** Perigo ou interação própria do mapa (ver hazards.ts). t = relógio do tipo; x0..y1 = área do gelo ou trilho do carrinho. */
export interface Haz { id: number; floor: number; kind: 'vent' | 'barrel' | 'ice' | 'thin' | 'fall' | 'cart' | 'pend' | 'sarc' | 'fog' | 'grass' | 'bell' | 'root' | 'flower' | 'beam' | 'rune' | 'portal' | 'tide' | 'cannon' | 'dark' | 'star' | 'shard'; x: number; y: number; t: number; x0?: number; y0?: number; x1?: number; y1?: number; dir?: number; k?: number; dead?: 1 }

/** Emboscada: cômodo vazio que fecha quando o herói pisa no meio e solta ondas curtas. st: 0 armada, 1 lutando, 2 vencida. */
export interface Ambush { id: number; floor: number; x0: number; y0: number; x1: number; y1: number; cx: number; cy: number; st: 0 | 1 | 2; wave: number; waves: number; t: number }

export interface Tele {
  id: number; x: number; y: number; r: number; t: number; total: number; dmg: number; floor: number;
  kind: 'meteor' | 'slam' | 'frost' | 'playerMeteor' | 'ember' | 'storm' | 'roots' | 'playerRoots' | 'playerRune' | 'lane' | 'leap' | 'blast' | 'nova';
  /** Inimigos novos: efeito no herói, faixa da investida (ângulo e comprimento), só aviso (sem dano), explosão que fere todos. */
  fx?: Afflict; ang?: number; len?: number; warn?: 1; boom?: 1; cx?: number; cy?: number;
  /** criado por um golpe de classe: castId*2 + dono (a tela pode desenhar com o efeito da demo) */
  mv?: number;
  school?: SchoolId; drain?: 1; arrow?: 1; quiet?: 1; bomb?: 1; jail?: 1; drop?: 1; // golpes das classes
}

export interface Gem { id: number; x: number; y: number; floor: number; phase: number }

export interface PuzzleState {
  kind: PuzzleKind; active: boolean[]; progress: number; solved: boolean; timer: number; showT: number; lastCell: string; lastCellB?: string;
  /** Bloco de empurrar: casa onde está, tempo empurrando e tempo parado. Parede rachada: quem carrega o barril (0 ou 1). */
  bx?: number; by?: number; pushT?: number; idleT?: number; who?: 0 | 1;
}

export interface GameState {
  /** Sala de treinamento: nível dos bots (0 desligado, 1 fácil, 2 médio, 3 difícil) e tempo até o próximo. */
  training?: { level: number; t: number };
  /** Relíquias equipadas (até 3, nas teclas Q, E, R). Sem isso, valem as 3 primeiras ganhas. */
  equip?: RelicId[];
  t: number;
  stage: number;
  seed: number;
  player: Player;
  /** Segundo mago (co-op). No anfitrião é o convidado; no convidado é o anfitrião. */
  ally: Player | null;
  monsters: Monster[];
  shots: Shot[];
  teles: Tele[];
  gems: Gem[];
  zones: Zone[];
  echoes: Echo[];
  chests: Chest[];
  ambush?: Ambush[];
  haz?: Haz[];
  nextId: number;
  floorsSpawned: number;
  openStairs: number; // escadas abertas (escada i abre quando o andar i é concluído)
  puzzles: Record<number, PuzzleState>;
  relicDrop: { x: number; y: number; id: RelicId } | null;
  relics: RelicId[];
  score: number;
  kills: number;
  gems_: number;
  bossesDefeated: number;
  /** Vidas da jornada (incluindo a atual). Cair com mais de uma refaz o andar; sem nenhuma, a jornada acaba. */
  lives?: number;
}

/** Vidas no começo da jornada (e o máximo que dá para ter). */
export const LIVES = 3;
export const livesOf = (s: GameState) => s.lives ?? LIVES;

export function freshStats(): Stats {
  return { dmgMul: 1, rateMul: 1, multi: 1, pierce: 0, novaMul: 1, speedMul: 1, leech: 0, magnetMul: 1, gemScoreMul: 1, timeCdMul: 1, relicCdMul: {} };
}

export function createRun(seed: number, school: SchoolId = 'arcano', basic = '', basicLv = 0, cls?: ClassId, kitSlots?: number[]): GameState {
  const s: GameState = {
    t: 0, stage: 0, seed,
    player: newPlayer(school, basic, basicLv, cls, kitSlots),
    ally: null,
    monsters: [], shots: [], teles: [], gems: [], zones: [], echoes: [], chests: [], nextId: 1, floorsSpawned: 0, openStairs: 0,
    puzzles: {}, relicDrop: null, relics: ['tempo'], score: 0, kills: 0, gems_: 0, bossesDefeated: 0, lives: LIVES,
  };
  startStage(s, 0);
  return s;
}

export function newPlayer(school: SchoolId, basic = '', basicLv = 0, cls?: ClassId, kitSlots?: number[]): Player {
  return {
    x: 0, y: 0, floor: 0, hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, face: Math.PI * 1.25,
    boltCd: 0, novaCd: 0, castT: 0, castId: 0, invT: 0, hurtT: 0, shieldT: 0, slowT: 0, dashT: 0,
    moving: false, dead: false, cds: {}, stats: freshStats(), school, up: {}, crystals: 0, castN: 0, basic, basicLv,
    cls, kitSlots, mcd: [0, 0, 0, 0],
  };
}

/** Coloca o segundo mago ao lado do primeiro (entrada do andar). */
export function placeAlly(s: GameState) {
  const a = s.ally;
  if (!a) return;
  const p = s.player;
  a.floor = p.floor; a.x = p.x; a.y = p.y; a.dead = false;
  const f = getFloor(p.floor);
  const free = new Set(f.cells.map(c => `${c.x},${c.y}`));
  for (const [dx, dy] of [[1, 0], [0, -1], [0, 1], [-1, 0], [1, -1], [1, 1], [2, 0], [0, -2]]) {
    if (free.has(`${Math.floor(p.x) + dx},${Math.floor(p.y) + dy}`)) { a.x = Math.floor(p.x) + dx + 0.5; a.y = Math.floor(p.y) + dy + 0.5; break; }
  }
}

/** Começa uma etapa: novo mundo, mantém mago, relíquias e pontuação. */
export function startStage(s: GameState, stage: number) {
  s.stage = stage;
  setStage(stage, s.seed, !!s.training);
  const f = getFloor(0);
  s.player.x = f.entry.x; s.player.y = f.entry.y; s.player.floor = 0;
  for (const p of [s.player, s.ally]) if (p && p.dead) { p.dead = false; p.hp = p.maxHp; p.reviveT = 0; }
  placeAlly(s);
  s.monsters = []; s.shots = []; s.teles = []; s.gems = []; s.zones = []; s.echoes = []; s.chests = []; s.ambush = []; s.haz = [];
  s.floorsSpawned = 0; s.openStairs = 0; s.puzzles = {}; s.relicDrop = null;
}

export function cloneState(s: GameState): GameState { return structuredClone(s); }

/** Relíquias ativas agora: as equipadas (até 3) entre as que o jogador tem. */
export function equippedRelics(s: GameState): RelicId[] {
  return (s.equip ?? s.relics).filter(r => !isPassiveRelic(r) && s.relics.includes(r)).slice(0, RELIC_SLOTS);
}
