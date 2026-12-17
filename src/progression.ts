import { Afflict, MonsterKind, VAGAS } from './config';
import type { Paint } from './render/monsterpaint';
import type { SchoolId } from './schools';

export type RelicId = 'tempo' | 'escudo' | 'passo' | 'brasa' | 'gelo' | 'ampulheta' | 'raizes' | 'fantasma' | 'ancora' | 'engrenagem' | 'estelar';

export interface RelicInfo { id: RelicId; name: string; key: string; desc: string; color: string; cooldown: number }

/** Só 3 relíquias ficam equipadas, nestas teclas. As passivas (Ampulheta) valem sempre. */
export const RELIC_KEYS = ['Q', 'E', 'R'];
export const RELIC_SLOTS = 3;
/** Nenhuma relíquia é só passiva agora: a Ampulheta virou poder (para o tempo), e o bônus na Relíquia do Tempo continua. */
export const isPassiveRelic = (_r: RelicId) => false;

export const RELICS: Record<RelicId, RelicInfo> = {
  tempo: { id: 'tempo', name: 'Relíquia do Tempo', key: 'Q', desc: 'Volta 5 segundos no tempo.', color: '#5fe8e0', cooldown: 22 },
  escudo: { id: 'escudo', name: 'Égide Dourada', key: 'E', desc: 'Cúpula dourada por 3,4 s: bloqueia o dano, rebate os projéteis e solta 3 pulsos que ferem todos em volta.', color: '#ffcf6e', cooldown: 12 },
  passo: { id: 'passo', name: 'Estrela Sombria', key: 'Z', desc: 'Some na fumaça e reaparece atrás de até 4 inimigos dando um corte em cada; sem inimigos perto, é um teleporte curto.', color: '#a866ff', cooldown: 7 },
  brasa: { id: 'brasa', name: 'Coração de Brasa', key: 'R', desc: 'Chuva de meteoros com aviso no chão e um meteoro gigante no fim que fere todo o grupo.', color: '#ff7a1e', cooldown: 10 },
  gelo: { id: 'gelo', name: 'Cristal Glacial', key: 'F', desc: 'Uma pedra de gelo cai sobre o grupo e prende todos; 2 s depois tudo estilhaça e fere.', color: '#8fe4ff', cooldown: 14 },
  raizes: { id: 'raizes', name: 'Semente do Luar', key: 'X', desc: 'A luz da lua cura 30 de vida e cipós correm até os inimigos, ferem e prendem.', color: '#9fe87a', cooldown: 11 },
  fantasma: { id: 'fantasma', name: 'Véu Espectral', key: 'Q', desc: 'Vira fantasma por 3,5 s: atravessa pilares, obstáculos e inimigos, sem sofrer dano.', color: '#b8f4e8', cooldown: 14 },
  ancora: { id: 'ancora', name: 'Âncora do Naufrágio', key: 'Q', desc: 'Correntes puxam os inimigos em volta até você, ferem e deixam todos lentos.', color: '#58c8e8', cooldown: 11 },
  engrenagem: { id: 'engrenagem', name: 'Engrenagem Mestra', key: 'Q', desc: 'Serras giram ao seu redor por 5 s: cortam quem chega perto e destroem projéteis.', color: '#ffb450', cooldown: 13 },
  estelar: { id: 'estelar', name: 'Núcleo Estelar', key: 'Q', desc: 'A Nova: uma explosão de luz estelar em volta que fere, empurra os inimigos e apaga os projéteis perto de você.', color: '#b9a6ff', cooldown: 6 },
  ampulheta: { id: 'ampulheta', name: 'Ampulheta Partida', key: '—', desc: 'Para o tempo dos inimigos em volta, guarda os golpes e solta tudo de uma vez quando o tempo volta. Também faz a Relíquia do Tempo recarregar na metade do tempo.', color: '#ffcf6e', cooldown: 15 },
};

import data from './data/etapas.json';

export interface PieceSpec { modelo: string; dx: number; dy: number; escala: number }
export interface Placed { modelo: string; escala: number; rot: number; hide?: boolean; at?: { x: number; y: number }; altura?: number; estatua?: boolean; alto?: number }
export interface StructSpec { modelo: string; w: number; h: number; escala: number; cx: number; cz: number; altura: number; alto?: number }

export interface Theme {
  name: string;
  subtitle: string;
  tile: string;
  tileTint: number;
  tileVariants: { modelo: string; chance: number }[];
  path: { modelo: string | null; cor: number } | null;
  foundationTint: number;
  stairTint: number;
  borders: { modelos: string[]; cor: number; escala: number; canto: string | null; meia: string | null; ponta: string | null };
  structures: StructSpec[];
  rooms: Record<string, number>; // peso de cada tipo de cômodo
  rowItems: StructSpec[]; rowGap: number; centerItems: StructSpec[]; cornerDecor: { modelo: string; escala: number }[];
  statues: { modelos: string[]; cor: number };
  torchScale: number;
  monsterScale: Record<string, number>;
  column: { modelo: string | null; escala: number; alto: number };
  groups: PieceSpec[][];
  decor: { modelo: string; escala: number; chance: number }[];
  torch: string;
  fog: number;
  sky: [string, string];
  hemiSky: number;
  hemiGround: number;
  sun: number;
  lightColor: number;
  sunIntensity: number; hemiIntensity: number; bloom: number; fogNear: number; fogFar: number; water: { color: number; y: number; lava: boolean } | null;
  monsterTint: number | null;
  monsterModels: Record<string, string>;
  monsterTints: Record<string, number>; monsterGlow: number | null;
  /** Vagas do mapa (perto, longe, investida, saltador...): cor, tamanho e efeito valem só para a vaga, neste mapa. */
  slots: Partial<Record<MonsterKind, { tint?: number; scale?: number; fx?: Afflict; glow?: { color: number; parts: string[] }; eyes?: number; paint?: Paint }>>;
  emissiveProp?: number;
  boss: { name: string; relic: RelicId; model: string; tint: number; scale: number; title: string; paint?: Paint; aura?: SchoolId; auraColor?: number; auraColor2?: number };
  hidden?: boolean; // pronta, mas fora da versão lançada (só aparece na prévia)
}

const hex = (c: string | null | undefined, d = 0xffffff) => (c ? parseInt(c.replace('#', ''), 16) : d);

interface RawStage {
  nome: string; subtitulo: string;
  piso: { modelo: string; cor: string; variacoes?: { modelo: string; chance: number }[]; caminho?: { modelo: string | null; cor?: string } | null };
  base: { cor: string }; escada: { cor: string };
  bordas?: { modelos: string[]; cor?: string; escala?: number; canto?: string | null; meia?: string | null; ponta?: string | null };
  estruturas?: StructSpec[]; salas?: Record<string, number>; fileiras?: StructSpec[]; fileirasEspaco?: number; centro?: StructSpec[]; cantos?: { modelo: string; escala?: number }[]; estatuas?: { modelos: string[]; cor?: string }; tochaEscala?: number;
  colunas?: { modelo: string | null; escala?: number; alto?: number };
  grupos: PieceSpec[][];
  decoracao?: { modelo: string; escala?: number; chance?: number }[];
  tocha: string; brilhoDosObjetos?: string | null;
  ambiente: { fog: string; ceu: string[]; luzCeu: string; luzChao: string; sol: string; tochas: string; forcaSol?: number; forcaCeu?: number; brilho?: number; neblina?: number[]; agua?: string; lava?: string; aguaAltura?: number };
  inimigos: { cor: string | null; modelos: Record<string, string>; escalas?: Record<string, number>; cores?: Record<string, string>; brilho?: string | null;
    vagas?: Record<string, { modelo?: string; cor?: string; escala?: number; efeito?: Afflict; brilho?: { cor: string; em: string[] }; olhos?: string; pintura?: Paint }> };
  chefao: { nome: string; titulo: string; modelo: string; cor: string; escala: number; reliquia: string; pintura?: Paint; aura?: string; auraCor?: string; auraCor2?: string };
  oculta?: boolean; // true = fase pronta, mas ainda não lançada
}

const ALL_THEMES: Theme[] = (data.etapas as unknown as RawStage[]).map(e => ({
  hidden: !!e.oculta,
  name: e.nome,
  subtitle: e.subtitulo,
  tile: e.piso.modelo,
  tileTint: hex(e.piso.cor),
  tileVariants: e.piso.variacoes ?? [],
  path: e.piso.caminho ? { modelo: e.piso.caminho.modelo, cor: hex(e.piso.caminho.cor) } : null,
  foundationTint: hex(e.base.cor),
  stairTint: hex(e.escada.cor),
  borders: { modelos: e.bordas?.modelos ?? [], cor: hex(e.bordas?.cor), escala: e.bordas?.escala ?? 1, canto: e.bordas?.canto ?? null, meia: e.bordas?.meia ?? null, ponta: e.bordas?.ponta ?? null },
  structures: e.estruturas ?? [],
  rooms: e.salas ?? { centro: 1, nave: 1, deposito: 1, arena: 1 },
  rowItems: e.fileiras ?? [], rowGap: e.fileirasEspaco ?? 0, centerItems: e.centro ?? [],
  cornerDecor: (e.cantos ?? []).map(d => ({ modelo: d.modelo, escala: d.escala ?? 1 })),
  statues: { modelos: e.estatuas?.modelos ?? [], cor: hex(e.estatuas?.cor, 0xa0a0a0) },
  torchScale: e.tochaEscala ?? 1.4,
  monsterScale: e.inimigos.escalas ?? {},
  column: { modelo: e.colunas?.modelo ?? null, escala: e.colunas?.escala ?? 1, alto: e.colunas?.alto ?? 3 },
  groups: e.grupos,
  decor: (e.decoracao ?? []).map(d => ({ modelo: d.modelo, escala: d.escala ?? 1, chance: d.chance ?? 0.05 })),
  torch: e.tocha,
  fog: hex(e.ambiente.fog), sky: [e.ambiente.ceu[0], e.ambiente.ceu[1]],
  hemiSky: hex(e.ambiente.luzCeu), hemiGround: hex(e.ambiente.luzChao), sun: hex(e.ambiente.sol), lightColor: hex(e.ambiente.tochas),
  sunIntensity: e.ambiente.forcaSol ?? 2.3, hemiIntensity: e.ambiente.forcaCeu ?? 1, bloom: e.ambiente.brilho ?? 0.55,
  water: e.ambiente.agua || e.ambiente.lava ? { color: hex(e.ambiente.agua ?? e.ambiente.lava), y: e.ambiente.aguaAltura ?? -1.3, lava: !e.ambiente.agua } : null,
  fogNear: e.ambiente.neblina?.[0] ?? 48, fogFar: e.ambiente.neblina?.[1] ?? 95,
  monsterTint: e.inimigos.cor ? hex(e.inimigos.cor) : null,
  monsterModels: { ...e.inimigos.modelos, ...Object.fromEntries(Object.entries(e.inimigos.vagas ?? {}).filter(([k, v]) => VAGAS[k] && v.modelo).map(([k, v]) => [VAGAS[k], v.modelo!])) },
  slots: Object.fromEntries(Object.entries(e.inimigos.vagas ?? {}).filter(([k]) => VAGAS[k]).map(([k, v]) => [VAGAS[k], { tint: v.cor ? hex(v.cor) : undefined, scale: v.escala, fx: v.efeito, glow: v.brilho ? { color: hex(v.brilho.cor), parts: v.brilho.em } : undefined, eyes: v.olhos ? hex(v.olhos) : undefined, paint: v.pintura }])),
  monsterTints: Object.fromEntries(Object.entries(e.inimigos.cores ?? {}).map(([k, v]) => [k, hex(v)])),
  monsterGlow: e.inimigos.brilho ? hex(e.inimigos.brilho) : null,
  emissiveProp: e.brilhoDosObjetos ? hex(e.brilhoDosObjetos) : undefined,
  boss: { name: e.chefao.nome, title: e.chefao.titulo, model: e.chefao.modelo, tint: hex(e.chefao.cor), scale: e.chefao.escala, relic: e.chefao.reliquia as RelicId, paint: e.chefao.pintura, aura: e.chefao.aura as SchoolId | undefined, auraColor: e.chefao.auraCor ? hex(e.chefao.auraCor) : undefined, auraColor2: e.chefao.auraCor2 ? hex(e.chefao.auraCor2) : undefined },
}));

/**
 * Prévia: mostra o que ainda está guardado de propósito (classes com `secret`; hoje nenhuma, a Bruxa foi lançada).
 * As fases, classes e escolas marcadas como ocultas foram lançadas no link principal.
 * Liga com ?previa=1 no endereço (fica salvo no navegador) e desliga com ?previa=0.
 */
export const PREVIEW = (() => {
  try {
    const q = new URLSearchParams(location.search).get('previa');
    if (q === '1') localStorage.setItem('magoquest.previa', '1');
    if (q === '0') localStorage.removeItem('magoquest.previa');
    return localStorage.getItem('magoquest.previa') === '1';
  } catch { return false; }
})();

/** Fases em jogo: todas. As que eram ocultas (fases novas) continuam no fim do ciclo. */
export const THEMES: Theme[] = [...ALL_THEMES.filter(t => !t.hidden), ...ALL_THEMES.filter(t => t.hidden)];

/** Modelos que uma etapa usa (carregados ao entrar nela). */
export function themeModelsOf(t: Theme): string[] {
  const set = new Set<string>();
  set.add(t.tile); set.add(t.torch); set.add(t.boss.model);
  t.tileVariants.forEach(v => set.add(v.modelo));
  if (t.path?.modelo) set.add(t.path.modelo);
  t.borders.modelos.forEach(m => set.add(m));
  for (const m of [t.borders.canto, t.borders.meia, t.borders.ponta]) if (m) set.add(m);
  if (t.column.modelo) set.add(t.column.modelo);
  (t.groups ?? []).flat().forEach(p => set.add(p.modelo));
  t.decor.forEach(d => set.add(d.modelo));
  t.structures.forEach(d => set.add(d.modelo));
  [...t.rowItems, ...t.centerItems, ...t.cornerDecor].forEach(d => set.add(d.modelo));
  t.statues.modelos.forEach(m => set.add(m));
  Object.values(t.monsterModels).forEach(m => set.add(m));
  return [...set];
}

export function themeOf(stage: number): Theme { return THEMES[stage % THEMES.length]; }
export function cycleOf(stage: number): number { return Math.floor(stage / THEMES.length); }

/** Quantos andares normais cada etapa tem (o último andar é a arena do chefão). */
export function levelsInStage(stage: number): number { return 3 + Math.min(stage, 3); }

/**
 * Dificuldade de um andar. Cada etapa começa um pouco abaixo do andar mais difícil
 * da etapa anterior e sobe a cada andar.
 */
export function difficulty(stage: number, level: number): number {
  let start = 0;
  for (let s = 0; s < stage; s++) {
    const max = start + (levelsInStage(s) - 1) * 0.85 + 0.6; // o chefão conta como o pico
    start = max - 0.7;
  }
  return start + level * 0.85;
}

export interface LevelParams {
  size: number; monsters: number; kinds: MonsterKind[]; hpMul: number; dmgMul: number;
  spikes: number; puzzle: PuzzleKind | null; obstacles: number; chip: number;
}

/** Peso de cada tipo no sorteio do andar e quantos podem existir no mesmo andar. */
export const KIND_WEIGHT: Partial<Record<MonsterKind, number>> = { minion: 3, mage: 2, warrior: 1.4, rogue: 1.3, charger: 1.2, leaper: 1.2, bomber: 1, brute: 0.7, healer: 0.6, flyer: 1 };
export const KIND_CAP: Partial<Record<MonsterKind, number>> = { brute: 3, healer: 2, bomber: 4, flyer: 5 };

export type PuzzleKind = 'plates' | 'targets' | 'sequence' | 'timed' | 'alavanca' | 'braseiros' | 'bloco' | 'dupla' | 'parede';

export function levelParams(stage: number, level: number, rand: () => number): LevelParams {
  const d = difficulty(stage, level);
  const size = Math.min(48, 32 + 4 * Math.floor(d / 1.3)); // sempre par, para os andares se alinharem
  const kinds: MonsterKind[] = ['minion'];
  if (d >= 1.2) kinds.push('mage');
  if (d >= 1.4) kinds.push('flyer');
  if (d >= 1.6) kinds.push('leaper');
  if (d >= 2.0) kinds.push('charger');
  if (d >= 2.4) kinds.push('warrior');
  if (d >= 2.8) kinds.push('bomber');
  if (d >= 3.1) kinds.push('brute');
  if (d >= 3.4) kinds.push('rogue');
  if (d >= 3.8) kinds.push('healer');
  const puzzles: PuzzleKind[] = [];
  if (d >= 0.8) puzzles.push('plates');
  if (d >= 1.5) puzzles.push('targets');
  if (d >= 2.4) puzzles.push('sequence');
  if (d >= 4) puzzles.push('timed');
  if (d >= 1) puzzles.push('alavanca');
  if (d >= 1.2) puzzles.push('dupla');
  if (d >= 1.6) puzzles.push('bloco');
  if (d >= 1.8) puzzles.push('braseiros');
  if (d >= 2) puzzles.push('parede');
  const puzzle = level === 0 && stage === 0 ? null : puzzles.length ? puzzles[Math.floor(rand() * puzzles.length)] : null;
  return {
    size,
    monsters: Math.min(24, 7 + Math.floor(d * 1.5)),
    kinds,
    hpMul: 1 + d * 0.13,
    dmgMul: 1 + d * 0.07,
    spikes: d >= 2 ? Math.min(16, Math.floor(d * 1.8)) : 0,
    puzzle,
    obstacles: 2 + Math.floor(size * size / 32),
    chip: 2 + Math.floor(size / 7),
  };
}

export type { Upgrade } from './schools';
