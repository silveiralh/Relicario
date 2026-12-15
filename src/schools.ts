// Escolas de magia: cada uma muda o ataque principal, a Nova e os aprimoramentos próprios.


export type SchoolId = 'arcano' | 'fogo' | 'gelo' | 'raio' | 'sombra' | 'tempo' | 'agua' | 'natureza' | 'almas';

export interface School {
  id: SchoolId; name: string; color: number; css: string; icon: string; tagline: string;
  cd: number; speed: number; dmg: number; life: number; pierce: number;
  /** Era da prévia; já lançada no link principal. */
  hidden?: boolean;
}

export const SCHOOLS: Record<SchoolId, School> = {
  arcano: { id: 'arcano', name: 'Arcano', color: 0x3fe0d0, css: '#3fe0d0', icon: 'sparkles', tagline: 'Orbes rápidos e precisos', cd: 0.24, speed: 13, dmg: 20, life: 0.75, pierce: 0 },
  fogo: { id: 'fogo', name: 'Fogo', color: 0xff7a1e, css: '#ff8a3c', icon: 'flame', tagline: 'Bolas de fogo que explodem', cd: 0.42, speed: 10, dmg: 24, life: 0.85, pierce: 0 },
  gelo: { id: 'gelo', name: 'Gelo', color: 0x8fe4ff, css: '#9fdcff', icon: 'snowflake', tagline: 'Estilhaços que deixam lento', cd: 0.3, speed: 15, dmg: 16, life: 0.7, pierce: 1 },
  raio: { id: 'raio', name: 'Raio', color: 0xbfe6ff, css: '#cfe9ff', icon: 'zap', tagline: 'Descargas que saltam entre alvos', cd: 0.22, speed: 42, dmg: 13, life: 0.2, pierce: 0 },
  sombra: { id: 'sombra', name: 'Sombra', color: 0xa866ff, css: '#b98aff', icon: 'moon', tagline: 'Tentáculos e vórtices que puxam', cd: 0.55, speed: 7.5, dmg: 14, life: 0.85, pierce: 99 },
  tempo: { id: 'tempo', name: 'Tempo', color: 0xffcf6e, css: '#ffcf6e', icon: 'hourglass', tagline: 'Orbes que atrasam o inimigo', cd: 0.3, speed: 11, dmg: 17, life: 0.8, pierce: 0 },
  agua: { id: 'agua', name: 'Água', color: 0x3ab8ff, css: '#5cc4ff', icon: 'water-drop', tagline: 'Jatos que empurram e encharcam', cd: 0.3, speed: 13, dmg: 17, life: 0.75, pierce: 0, hidden: true },
  natureza: { id: 'natureza', name: 'Natureza', color: 0x6fdc5a, css: '#7fe06a', icon: 'linden-leaf', tagline: 'Folhas cortantes que ferem aos poucos', cd: 0.32, speed: 12, dmg: 16, life: 0.8, pierce: 0, hidden: true },
  almas: { id: 'almas', name: 'Almas', color: 0x2cff5e, css: '#5cff84', icon: 'skull', tagline: 'Caveiras e fogo verde que roubam vida', cd: 0.36, speed: 10, dmg: 17, life: 0.85, pierce: 0, hidden: true },
};

export const SCHOOL_LIST = Object.values(SCHOOLS);

export interface Upgrade { id: string; name: string; desc: string; icon: string; school?: SchoolId }

/** Aprimoramentos de todas as escolas (sem limite de nível). */
export const UPGRADES: Upgrade[] = [
  { id: 'dmg', name: 'Poder', desc: '+25% de dano, projétil maior', icon: 'wand-sparkles' },
  { id: 'rate', name: 'Conjuração Rápida', desc: 'Ataque 15% mais rápido', icon: 'zap' },
  { id: 'multi', name: 'Leque', desc: '+1 projétil por disparo', icon: 'split' },
  { id: 'pierce', name: 'Perfurar', desc: 'Atravessa +1 inimigo', icon: 'arrow-right-to-line' },
  { id: 'vigor', name: 'Vigor', desc: '+25 de vida máxima e cura total', icon: 'heart-plus' },
  { id: 'nova', name: 'Nova Ampliada', desc: 'Nova 30% maior e mais forte', icon: 'circle-dot' },
  { id: 'speed', name: 'Passos Ligeiros', desc: '+10% de velocidade', icon: 'footprints' },
  { id: 'leech', name: 'Sifão de Almas', desc: 'Cura 3 de vida a cada abate', icon: 'droplets' },
  { id: 'magnet', name: 'Ímã de Cristais', desc: 'Atrai cristais de mais longe', icon: 'magnet' },
];

/** Aprimoramentos próprios de cada escola: mudam o jeito do poder. */
export const SCHOOL_UPGRADES: Upgrade[] = [
  { id: 'ar_orb', school: 'arcano', name: 'Orbes Orbitais', desc: '+1 orbe girando à sua volta', icon: 'orbit' },
  { id: 'ar_rune', school: 'arcano', name: 'Runa de Impacto', desc: 'O impacto vira um anel de runas que fere em volta', icon: 'target' },
  { id: 'ar_seek', school: 'arcano', name: 'Orbe Teleguiado', desc: 'O orbe persegue o inimigo mais perto', icon: 'crosshair' },
  { id: 'fo_big', school: 'fogo', name: 'Bola Maior', desc: 'Bola de fogo e explosão 30% maiores', icon: 'bomb' },
  { id: 'fo_burn', school: 'fogo', name: 'Chão em Brasa', desc: 'A explosão deixa fogo no chão', icon: 'flame-kindling' },
  { id: 'fo_ember', school: 'fogo', name: 'Chuva de Brasas', desc: '+2 brasas caem em volta da explosão', icon: 'sparkle' },
  { id: 'ge_freeze', school: 'gelo', name: 'Congelamento', desc: '+20% de chance de congelar o alvo', icon: 'snowflake' },
  { id: 'ge_split', school: 'gelo', name: 'Estilhaços', desc: 'Ao acertar, solta +2 lascas de gelo', icon: 'git-fork' },
  { id: 'ge_spread', school: 'gelo', name: 'Geada', desc: 'O frio se espalha para inimigos perto', icon: 'wind' },
  { id: 'ra_chain', school: 'raio', name: 'Mais Saltos', desc: 'O raio salta para +1 inimigo', icon: 'git-fork' },
  { id: 'ra_stun', school: 'raio', name: 'Sobrecarga', desc: '+25% de chance de atordoar', icon: 'zap' },
  { id: 'ra_storm', school: 'raio', name: 'Tempestade', desc: 'Raios caem do céu sobre os inimigos', icon: 'cloud-lightning' },
  { id: 'so_tent', school: 'sombra', name: 'Mais Tentáculos', desc: '+1 tentáculo por disparo', icon: 'split' },
  { id: 'so_vortex', school: 'sombra', name: 'Vórtice Maior', desc: 'O vórtice fica maior e dura mais', icon: 'tornado' },
  { id: 'so_drain', school: 'sombra', name: 'Dreno', desc: 'Cada acerto cura 1 de vida', icon: 'heart-pulse' },
  { id: 'te_echo', school: 'tempo', name: 'Eco', desc: 'Um eco repete o disparo logo depois', icon: 'rotate-ccw' },
  { id: 'te_slow', school: 'tempo', name: 'Lentidão Profunda', desc: 'Inimigos atingidos ficam mais lentos', icon: 'clock' },
  { id: 'te_rewind', school: 'tempo', name: 'Ampulheta Afinada', desc: 'Relíquia do Tempo recarrega 20% mais rápido', icon: 'timer-reset' },
  { id: 'ag_push', school: 'agua', name: 'Correnteza', desc: 'O jato empurra o inimigo para mais longe', icon: 'wave-strike' },
  { id: 'ag_splash', school: 'agua', name: 'Respingo', desc: 'O impacto fere quem estiver em volta', icon: 'water-splash' },
  { id: 'ag_pool', school: 'agua', name: 'Poça Funda', desc: 'O impacto deixa uma poça que fere e deixa lento', icon: 'whirlpool-shuriken' },
  { id: 'na_thorn', school: 'natureza', name: 'Espinhos', desc: 'As folhas ferem por mais tempo', icon: 'thorny-vine' },
  { id: 'na_spread', school: 'natureza', name: 'Esporos', desc: 'O ferimento passa para +1 inimigo perto', icon: 'mushrooms' },
  { id: 'na_heal', school: 'natureza', name: 'Seiva', desc: 'Cada abate cura 2 de vida', icon: 'sprout' },
  { id: 'al_drain', school: 'almas', name: 'Fome de Almas', desc: 'Cada acerto rouba +1 de vida', icon: 'heart-drop' },
  { id: 'al_wisp', school: 'almas', name: 'Caveira Errante', desc: 'Ao acertar, uma caveira pula para +1 inimigo', icon: 'floating-ghost' },
  { id: 'al_flame', school: 'almas', name: 'Fogo Verde', desc: 'O impacto deixa fogo verde no chão', icon: 'small-fire' },
];


export function upgradesFor(school: SchoolId): Upgrade[] {
  return [...SCHOOL_UPGRADES.filter(u => u.school === school), ...UPGRADES];
}

/** Custo em cristais do próximo nível no Grimório. */
export function upgradeCost(level: number) { return 10 + level * 8; }

// ---------- ataques básicos ----------
// Cada escola tem 3 ataques básicos. O primeiro vem liberado; os outros se liberam com a
// maestria da escola (pontos ganhos jogando com ela). O escolhido fica salvo no navegador.
export interface BasicAttack {
  id: string; school: SchoolId; name: string; desc: string; icon: string;
  unlock: number; // maestria da escola necessária
  cdMul: number; dmgMul: number; speedMul: number; lifeMul: number; sizeMul: number;
  shots: number; spread: number; pierce: number; chain?: number; slowMul?: number; freeze?: number;
}

const B = (o: Partial<BasicAttack> & Pick<BasicAttack, 'id' | 'school' | 'name' | 'desc' | 'icon'>): BasicAttack =>
  ({ unlock: 0, cdMul: 1, dmgMul: 1, speedMul: 1, lifeMul: 1, sizeMul: 1, shots: 1, spread: 0.16, pierce: 0, ...o });

export const BASICS: BasicAttack[] = [
  B({ id: 'ar_orbe', school: 'arcano', name: 'Orbe Arcano', desc: 'Orbe rápido e preciso', icon: 'sparkles' }),
  B({ id: 'ar_rajada', school: 'arcano', name: 'Rajada Estelar', desc: '3 orbes menores em leque', icon: 'star-swirl', unlock: 40, shots: 3, spread: 0.13, dmgMul: 0.5, cdMul: 1.15, sizeMul: 0.75 }),
  B({ id: 'ar_lanca', school: 'arcano', name: 'Lança Arcana', desc: 'Lenta, forte e atravessa tudo', icon: 'laser-blast', unlock: 150, cdMul: 2.2, dmgMul: 2.7, speedMul: 1.6, lifeMul: 1.1, sizeMul: 1.35, pierce: 4 }),
  B({ id: 'fo_bola', school: 'fogo', name: 'Bola de Fogo', desc: 'Explode ao acertar', icon: 'fireball' }),
  B({ id: 'fo_sopro', school: 'fogo', name: 'Sopro de Brasas', desc: 'Leque curto de brasas', icon: 'fire-breath', unlock: 40, shots: 4, spread: 0.22, dmgMul: 0.38, cdMul: 0.75, lifeMul: 0.5, sizeMul: 0.6, speedMul: 1.3 }),
  B({ id: 'fo_meteoro', school: 'fogo', name: 'Meteoro', desc: 'Bola enorme e explosão gigante', icon: 'meteor-impact', unlock: 150, cdMul: 2.4, dmgMul: 3, speedMul: 0.75, lifeMul: 1.25, sizeMul: 1.7 }),
  B({ id: 'ge_estilhaco', school: 'gelo', name: 'Estilhaço', desc: 'Deixa o inimigo lento', icon: 'ice-bolt' }),
  B({ id: 'ge_leque', school: 'gelo', name: 'Leque Glacial', desc: '3 estilhaços em leque', icon: 'icicles-aura', unlock: 40, shots: 3, spread: 0.3, dmgMul: 0.6, cdMul: 1.1, sizeMul: 0.85 }),
  B({ id: 'ge_lanca', school: 'gelo', name: 'Lança de Gelo', desc: 'Atravessa a fila e congela mais', icon: 'ice-spear', unlock: 150, cdMul: 1.9, dmgMul: 2.3, speedMul: 1.35, pierce: 4, sizeMul: 1.3, freeze: 0.25 }),
  B({ id: 'ra_descarga', school: 'raio', name: 'Descarga', desc: 'Salta entre alvos', icon: 'lightning-arc' }),
  B({ id: 'ra_faisca', school: 'raio', name: 'Faísca', desc: 'Muito rápida, sem saltos', icon: 'spark-spirit', unlock: 40, cdMul: 0.55, dmgMul: 0.55, lifeMul: 0.8, sizeMul: 0.7, chain: -1 }),
  B({ id: 'ra_trovao', school: 'raio', name: 'Trovão', desc: 'Pesado, salta +2 alvos', icon: 'lightning-frequency', unlock: 150, cdMul: 2.1, dmgMul: 2.5, sizeMul: 1.5, chain: 2 }),
  B({ id: 'so_tentaculo', school: 'sombra', name: 'Tentáculo', desc: 'Atravessa e puxa', icon: 'tentacle-strike' }),
  B({ id: 'so_laminas', school: 'sombra', name: 'Lâminas Sombrias', desc: 'Lâminas rápidas e finas', icon: 'thrown-daggers', unlock: 40, cdMul: 0.5, dmgMul: 0.55, speedMul: 1.8, lifeMul: 0.85, sizeMul: 0.7 }),
  B({ id: 'so_abraco', school: 'sombra', name: 'Abraço do Vazio', desc: 'Tentáculo largo e lento', icon: 'shadow-grasp', unlock: 150, cdMul: 1.7, dmgMul: 1.9, speedMul: 0.8, lifeMul: 1.3, sizeMul: 1.6 }),
  B({ id: 'te_orbe', school: 'tempo', name: 'Orbe Temporal', desc: 'Atrasa o inimigo', icon: 'stopwatch' }),
  B({ id: 'te_agulhas', school: 'tempo', name: 'Agulhas do Relógio', desc: '2 agulhas rápidas', icon: 'needle-drill', unlock: 40, shots: 2, spread: 0.09, cdMul: 0.75, dmgMul: 0.5, speedMul: 1.5, sizeMul: 0.6 }),
  B({ id: 'te_pendulo', school: 'tempo', name: 'Pêndulo', desc: 'Orbe pesado que quase para o alvo', icon: 'pendulum-swing', unlock: 150, cdMul: 1.9, dmgMul: 2.4, sizeMul: 1.5, slowMul: 2 }),
  B({ id: 'ag_jato', school: 'agua', name: 'Jato d\'Água', desc: 'Empurra e encharca o inimigo', icon: 'water-bolt' }),
  B({ id: 'ag_gotas', school: 'agua', name: 'Chuva de Gotas', desc: '3 gotas rápidas em leque', icon: 'droplet-splash', unlock: 40, shots: 3, spread: 0.16, dmgMul: 0.5, cdMul: 1.05, sizeMul: 0.7, speedMul: 1.2 }),
  B({ id: 'na_folha', school: 'natureza', name: 'Folha Cortante', desc: 'Fere aos poucos', icon: 'falling-leaf' }),
  B({ id: 'na_rajada', school: 'natureza', name: 'Rajada de Folhas', desc: '3 folhas em leque', icon: 'three-leaves', unlock: 40, shots: 3, spread: 0.2, dmgMul: 0.5, cdMul: 1.05, sizeMul: 0.75 }),
  B({ id: 'na_espinho', school: 'natureza', name: 'Espinho Gigante', desc: 'Lento, forte e atravessa', icon: 'thorn-helix', unlock: 150, cdMul: 2, dmgMul: 2.4, speedMul: 1.3, sizeMul: 1.5, pierce: 3 }),
  B({ id: 'al_caveira', school: 'almas', name: 'Caveira', desc: 'Rouba vida ao acertar', icon: 'skull-crossed-bones' }),
  B({ id: 'al_enxame', school: 'almas', name: 'Enxame de Almas', desc: '3 almas pequenas em leque', icon: 'ghost', unlock: 40, shots: 3, spread: 0.18, dmgMul: 0.5, cdMul: 1.1, sizeMul: 0.7 }),
  B({ id: 'al_ceifa', school: 'almas', name: 'Ceifa', desc: 'Caveira pesada que atravessa a fila', icon: 'scythe', unlock: 150, cdMul: 2.1, dmgMul: 2.5, speedMul: 0.9, sizeMul: 1.6, pierce: 3 }),
  B({ id: 'ag_onda', school: 'agua', name: 'Vagalhão', desc: 'Onda pesada que atravessa e arrasta', icon: 'big-wave', unlock: 150, cdMul: 2, dmgMul: 2.4, speedMul: 0.85, lifeMul: 1.15, sizeMul: 1.6, pierce: 3 }),
];

export const BASIC_BY_ID: Record<string, BasicAttack> = Object.fromEntries(BASICS.map(b => [b.id, b]));
export const basicsOf = (school: SchoolId) => BASICS.filter(b => b.school === school);
export const defaultBasic = (school: SchoolId) => basicsOf(school)[0].id;

/** Nível do ataque básico (0 a 5): sobe com os abates feitos com ele. */
export const BASIC_XP_STEP = 60;
export const basicLevel = (xp: number) => Math.min(5, Math.floor(xp / BASIC_XP_STEP));
/** Bônus de dano por nível do ataque básico. */
export const basicLevelMul = (lv: number) => 1 + 0.08 * lv;
