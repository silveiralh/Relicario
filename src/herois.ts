// Heróis liberados por progresso.
// A jornada começa com 8 heróis de estilos bem diferentes (magia de longe, bruxa, espada e escudo,
// machado, arco, adagas, natureza e paladino). Os 6 com mecânica própria (chi, invocações, forma de lobo,
// torres, sangue e clones) ficam guardados: cada um é o prêmio de um chefão, no mapa que combina com ele.
import type { ClassId } from './classes';
import { THEMES } from './progression';

/** Herói guardado → índice da fase (THEMES) cujo chefão libera. */
export const HERO_UNLOCK: Partial<Record<ClassId, number>> = {
  monge: 0, // Cripta Esquecida
  necromante: 1, // Cemitério Assombrado
  licantropo: 2, // Bosque do Luar
  engenheiro: 3, // Forja Vulcânica
  vampiro: 4, // Abismo Glacial
  ilusionista: 5, // Cidadela Astral
};

/** Chave do chefão vencido: o nome do lugar (não muda se a ordem das fases ou o modelo do chefão mudar). */
export const bossKey = (stage: number) => THEMES[((stage % THEMES.length) + THEMES.length) % THEMES.length].name;

/** Fase que libera o herói (undefined = aberto desde o começo). */
export const unlockStage = (c: ClassId) => HERO_UNLOCK[c];

/** Texto curto da condição, no estilo dos avisos do jogo (lugar + chefão). */
export function unlockText(c: ClassId): string {
  const i = HERO_UNLOCK[c];
  if (i == null) return '';
  const t = THEMES[i];
  return `Vença ${t.boss.name} em ${t.name}`;
}

/** Heróis que um chefão libera. */
export const heroesOfBoss = (key: string): ClassId[] =>
  (Object.entries(HERO_UNLOCK) as [ClassId, number][]).filter(([, i]) => THEMES[i]?.name === key).map(([c]) => c);
