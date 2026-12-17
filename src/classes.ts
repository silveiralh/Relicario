// Classes jogáveis: cada uma tem modelo, armas, escola sugerida, golpes (teclas 1, 2 e 3) e uma cura (tecla 4).
// Cada classe tem as suas escolas (schools); a escola dá a cor, o dano base e o visual dos golpes.
// Fonte do design: demo de classes (artifact "Mago Quest classes e ataques").
import { SCHOOL_LIST, SchoolId } from './schools';
import { PREVIEW } from './progression';

export type ClassId = 'mago' | 'cavaleiro' | 'barbaro' | 'patrulheiro' | 'ladino' | 'druida' | 'necromante' | 'bruxa' | 'guardiao'
  | 'ilusionista' | 'monge' | 'licantropo' | 'vampiro' | 'engenheiro';
export type MoveType = 'proj' | 'beam' | 'summon' | 'nova' | 'slash' | 'slam' | 'spin' | 'arrow' | 'rain' | 'throw' | 'shield' | 'dodge' | 'dash' | 'heal' | 'turret' | 'bomb';

/** type = regra que o jogo usa hoje; kind = golpe próprio da demo (mecânica especial, chega aos poucos). */
export interface Move { name: string; clips: string[]; type: MoveType; icon: string; kind?: string }
export interface HeroClass {
  id: ClassId; name: string; short?: string; desc: string; icon: string;
  model: string; weapons: [string, 'r' | 'l'][];
  school: SchoolId; schools: SchoolId[]; range: 'near' | 'far';
  moves: Move[]; slots: [number, number, number]; heal: Move;
  packs?: string[]; // clipes extras só desta classe
  formModel?: string; // segunda forma (Licantropo: lobisomem)
  basic?: string[]; // melee: golpes da arma no ataque básico (clique), alternando; ranged lança a magia da escola
  hidden?: boolean; // era da prévia; já lançada no link principal
  secret?: boolean; // guardada de propósito: só aparece na prévia (?previa=1)
}

/** Regras de cada tipo de golpe: recarga, quando acerta (fração da animação), duração em jogo e dano. */
export const MOVE_INFO: Record<MoveType, { cd: number; dur: number; hit: number; mul: number; root: number }> = {
  // ranged: alcance seguro, menos dano por segundo
  proj: { cd: 2.2, dur: 0.55, hit: 0.45, mul: 2.4, root: 0.5 },
  arrow: { cd: 1.6, dur: 0.6, hit: 0.55, mul: 2.0, root: 0.5 },
  beam: { cd: 4.5, dur: 1.0, hit: 0.15, mul: 1.2, root: 0.25 },
  summon: { cd: 5, dur: 0.8, hit: 0.5, mul: 3.0, root: 0.3 },
  rain: { cd: 7, dur: 0.8, hit: 0.6, mul: 1.0, root: 0.3 },
  bomb: { cd: 4.5, dur: 0.6, hit: 0.5, mul: 2.4, root: 0.4 },
  turret: { cd: 10, dur: 0.7, hit: 0.6, mul: 0.55, root: 0.2 },
  // melee: perto do perigo, mais dano e golpes mais rápidos; o arremesso da arma é a única saída de longe e bate menos
  slash: { cd: 1.0, dur: 0.45, hit: 0.45, mul: 2.2, root: 0.5 },
  slam: { cd: 2.5, dur: 0.7, hit: 0.55, mul: 3.6, root: 0.2 },
  spin: { cd: 3.5, dur: 0.8, hit: 0.3, mul: 2.0, root: 0.7 },
  dash: { cd: 3, dur: 0.3, hit: 0, mul: 2.2, root: 0 },
  throw: { cd: 3, dur: 0.55, hit: 0.45, mul: 2.4, root: 0.5 },
  // de todos
  nova: { cd: 6, dur: 0.7, hit: 0.55, mul: 2.6, root: 0.2 },
  shield: { cd: 8, dur: 0.5, hit: 0.1, mul: 0, root: 0.6 },
  dodge: { cd: 1.5, dur: 0.18, hit: 0, mul: 0, root: 1 }, // esquiva do Espaço (todos os heróis): desliza e já segue andando, sem ficar preso
  heal: { cd: 12, dur: 0.9, hit: 0.5, mul: 0, root: 0.6 },
};

/** Quarta escola das classes que tinham só 3, já lançada no link principal. */
const novo = (s: SchoolId): SchoolId[] => [s];

/**
 * Melee (range 'near'): o clique é um golpe da arma em arco na frente, não um projétil.
 * dmg e cd multiplicam o ataque básico da escola: o golpe sai mais devagar, mas bate mais e acerta todos no arco
 * (por segundo, uns 30% acima do tiro, para pagar o risco de estar colado). armor = fração do dano que o melee recebe.
 * cleave = fração do dano nos outros inimigos do arco (o mais perto leva cheio).
 * reach = até onde o arco alcança; um nível de Perfurar soma 0,3; cada tiro extra (Multi) abre o arco.
 */
export const MELEE = { dmg: 2.35, cd: 1.8, minCd: 0.32, reach: 2.3, arc: 1.05, armor: 0.75, cleave: 0.6 };
export const isMelee = (cls: ClassId | undefined) => CLASSES[cls ?? 'mago'].range === 'near';

const M = (name: string, clips: string | string[], type: MoveType, icon: string, kind?: string): Move => ({ name, clips: ([] as string[]).concat(clips), type, icon, ...(kind ? { kind } : {}) });

export const CLASSES: Record<ClassId, HeroClass> = {
  mago: {
    id: 'mago', name: 'Mago', desc: 'Conjurador de longe. Combina com todas as escolas.', icon: 'hat',
    model: 'ka000_Mage_M', weapons: [['cw_staff', 'r']], school: 'arcano', schools: ['arcano', 'fogo', 'gelo', 'raio', 'sombra', 'tempo', 'agua', 'natureza', 'almas'], range: 'far', slots: [0, 1, 3],
    moves: [
      M('Projétil mágico', 'Ranged_Magic_Shoot', 'proj', 'fireball'),
      M('Canalizar', ['Ranged_Magic_Spellcasting', 'Ranged_Magic_Spellcasting', 'Ranged_Magic_Spellcasting'], 'beam', 'sinusoidal-beam'),
      M('Marca no chão', 'Ranged_Magic_Summon', 'summon', 'magic-swirl'),
      M('Explosão ao redor', 'Ranged_Magic_Raise', 'nova', 'bright-explosion'),
      M('Confusão', 'Ranged_Magic_Spellcasting', 'nova', 'divided-spiral', 'confuse'),
      M('Prisão em grupo', 'Ranged_Magic_Raise', 'summon', 'circle-cage', 'bubbles'),
      M('Muralha que avança', 'Ranged_Magic_Raise', 'nova', 'big-wave', 'tidewave'),
      M('Chuva da escola', 'Ranged_Magic_Raise', 'rain', 'meteor-impact', 'schoolrain'),
      M('Círculo do mago', 'Ranged_Magic_Summon', 'summon', 'magic-portal', 'consecrate'),
    ],
    heal: M('Luz restauradora', 'Ranged_Magic_Spellcasting_Long', 'heal', 'healing'),
  },
  cavaleiro: {
    id: 'cavaleiro', name: 'Cavaleiro', desc: 'Espada e escudo na linha de frente.', icon: 'visored-helm',
    model: 'ka005_Knight', weapons: [['cw_sword_1handed', 'r'], ['cw_shield_badge_color', 'l']], school: 'fogo', schools: ['fogo', 'raio', 'gelo', ...novo('arcano')], range: 'near', slots: [0, 2, 5], basic: ['Melee_1H_Attack_Slice_Diagonal', 'Melee_1H_Attack_Slice_Horizontal'],
    moves: [
      M('Corte diagonal', 'Melee_1H_Attack_Slice_Diagonal', 'slash', 'broadsword'),
      M('Corte horizontal', 'Melee_1H_Attack_Slice_Horizontal', 'slash', 'sword-slice'),
      M('Golpe com salto', 'Melee_1H_Attack_Jump_Chop', 'slam', 'sword-smithing'),
      M('Estocada', 'Melee_1H_Attack_Stab', 'slash', 'stiletto'),
      M('Ataque com escudo', 'Melee_Block_Attack', 'slash', 'shield-bash'),
      M('Defesa com escudo', 'Melee_Blocking', 'shield', 'shield'),
      M('Bênção', 'Ranged_Magic_Raise', 'nova', 'sun-priest'),
      M('Arremessar espada', 'Throw', 'throw', 'thrown-spear', 'tthrow'),
    ],
    heal: M('Oração', 'Ranged_Magic_Raise', 'heal', 'healing'),
  },
  barbaro: {
    id: 'barbaro', name: 'Bárbaro', desc: 'Machado pesado e golpes giratórios.', icon: 'barbarian',
    model: 'ka001_Barbarian', weapons: [['cw_axe_2handed', 'r']], school: 'fogo', schools: ['fogo', 'gelo', 'raio', ...novo('natureza')], range: 'near', slots: [0, 2, 3], basic: ['Melee_2H_Attack_Slice', 'Melee_2H_Attack_Chop'],
    moves: [
      M('Machadada', 'Melee_2H_Attack_Chop', 'slam', 'battle-axe'),
      M('Corte largo', 'Melee_2H_Attack_Slice', 'slash', 'axe-swing'),
      M('Giro do machado', 'Melee_2H_Attack_Spin', 'spin', 'spinning-blades'),
      M('Redemoinho de lâminas', Array(5).fill('Melee_2H_Attack_Spinning'), 'spin', 'tornado-discs', 'whirl'),
      M('Golpe com o cabo', 'Melee_2H_Attack_Stab', 'slash', 'stiletto'),
      M('Chute', 'Melee_Unarmed_Attack_Kick', 'slash', 'boot-kick'),
    ],
    heal: M('Fôlego de guerra', 'Use_Item', 'heal', 'healing'),
  },
  patrulheiro: {
    id: 'patrulheiro', name: 'Patrulheiro', desc: 'Arco de longe e esquivas rápidas.', icon: 'bowman',
    model: 'ka007_Ranger', weapons: [['cw_bow_withString', 'l']], school: 'gelo', schools: ['gelo', 'natureza', 'raio', ...novo('fogo')], range: 'far', slots: [0, 5, 1], packs: ['anim_h_aim'],
    moves: [
      M('Flecha', ['Ranged_Bow_Draw', 'Ranged_Bow_Release'], 'arrow', 'arrowhead'),
      M('Chuva de flechas', ['Ranged_Bow_Draw_Up', 'Ranged_Bow_Release_Up'], 'rain', 'arrow-cluster'),
      M('Flecha ricochete', ['Ranged_Bow_Draw', 'Ranged_Bow_Release'], 'arrow', 'ricochet', 'ricochet'),
      M('Armadilha', 'Interact', 'bomb', 'wolf-trap', 'mines'),
      M('Tiro triplo', ['Ranged_Bow_Draw', 'Ranged_Bow_Release'], 'arrow', 'striking-arrows', 'multi'),
      M('Flecha carregada', ['Ranged_Bow_Draw', 'Ranged_Bow_Aiming_Idle', 'Ranged_Bow_Release'], 'arrow', 'bow-arrow', 'power'),
    ],
    heal: M('Ervas', 'Use_Item', 'heal', 'healing'),
  },
  ladino: {
    id: 'ladino', name: 'Ladino', desc: 'Duas adagas, saltos e arremessos.', icon: 'hood',
    model: 'ka009_Rogue_Hooded', weapons: [['cw_dagger', 'r'], ['cw_dagger', 'l']], school: 'sombra', schools: ['sombra', 'tempo', 'raio', ...novo('natureza')], range: 'near', slots: [0, 5, 6], basic: ['Melee_Dualwield_Attack_Slice', 'Melee_Dualwield_Attack_Stab'],
    moves: [
      M('Corte duplo', 'Melee_Dualwield_Attack_Slice', 'slash', 'crossed-swords'),
      M('Estocada dupla', 'Melee_Dualwield_Attack_Stab', 'slash', 'daggers'),
      M('Golpe cruzado', 'Melee_Dualwield_Attack_Chop', 'slam', 'crossed-slashes'),
      M('Arremessar adaga', 'Throw', 'throw', 'thrown-daggers'),
      M('Avanço', 'Dodge_Forward', 'dash', 'run'),
      M('Salto com adagas', 'Melee_1H_Attack_Jump_Chop', 'slam', 'jump-across', 'leap'),
      M('Investida cortante', ['Dodge_Forward', 'Melee_Dualwield_Attack_Slice'], 'dash', 'quick-slash', 'through'),
      M('Leque de adagas', ['Dodge_Backward', 'Throw'], 'throw', 'flying-dagger', 'backthrow'),
    ],
    heal: M('Poção escondida', 'Use_Item', 'heal', 'healing'),
  },
  druida: {
    id: 'druida', name: 'Druida', desc: 'Raízes, cipós e cajado da natureza.', icon: 'oak-leaf',
    model: 'ka003_Druid', weapons: [['cw_druid_staff', 'r']], school: 'natureza', schools: ['natureza', 'agua', 'raio', 'gelo'], range: 'far', slots: [0, 1, 3],
    moves: [
      M('Raízes no inimigo', 'Ranged_Magic_Summon', 'summon', 'tree-roots'),
      M('Canalizar', ['Ranged_Magic_Spellcasting', 'Ranged_Magic_Spellcasting', 'Ranged_Magic_Spellcasting'], 'beam', 'sinusoidal-beam'),
      M('Golpe de cajado', 'Melee_1H_Attack_Chop', 'slash', 'wizard-staff'),
      M('Onda ao redor', 'Ranged_Magic_Raise', 'nova', 'circle-sparks'),
      M('Prisão em grupo', 'Ranged_Magic_Raise', 'summon', 'circle-cage', 'bubbles'),
      M('Raízes rastejantes', 'Ranged_Magic_Summon', 'summon', 'curling-vines', 'creep'),
    ],
    heal: M('Rejuvenescer', 'Ranged_Magic_Summon', 'heal', 'healing'),
  },
  necromante: {
    id: 'necromante', name: 'Necromante', desc: 'Drena a vida e ergue os mortos.', icon: 'grim-reaper',
    model: 'ke020_Necromancer', weapons: [['cw_wand_B', 'r']], school: 'sombra', schools: ['almas', 'sombra', 'gelo', 'tempo'], range: 'far', slots: [0, 4, 2],
    moves: [
      M('Projétil da morte', 'Ranged_Magic_Shoot', 'proj', 'burning-skull'),
      M('Drenar vida', 'Ranged_Magic_Spellcasting_Long', 'beam', 'heart-drop'),
      M('Erguer mortos', 'Ranged_Magic_Raise', 'summon', 'raise-skeleton'),
      M('Chão profano', 'Ranged_Magic_Summon', 'summon', 'pentacle', 'consecrate'),
      M('Invocar lacaios', 'Ranged_Magic_Raise', 'summon', 'skeleton', 'minions'),
      M('Prisão em grupo', 'Ranged_Magic_Raise', 'summon', 'circle-cage', 'bubbles'),
    ],
    heal: M('Sifão de almas', 'Ranged_Magic_Spellcasting_Long', 'heal', 'healing'),
  },
  bruxa: {
    id: 'bruxa', name: 'Bruxa', desc: 'Varinha, poções e maldições no chão.', icon: 'witch-flight',
    model: 'ka006_Mage', weapons: [['cw_wand', 'r']], school: 'sombra', schools: ['arcano', 'fogo', 'gelo', 'raio', 'sombra', 'tempo', 'agua', 'natureza', 'almas'], range: 'far', slots: [0, 1, 2], hidden: true, packs: ['anim_h_broom', 'ky106_Broom'], // vassoura e pose do Voo na vassoura
    moves: [
      M('Projétil de feitiço', 'Ranged_Magic_Shoot', 'proj', 'potion-ball'),
      M('Maldição no chão', 'Ranged_Magic_Summon', 'summon', 'pentacle'),
      M('Poção arremessada', 'Throw', 'throw', 'fire-bomb'),
      M('Canalizar', 'Ranged_Magic_Spellcasting_Long', 'beam', 'sinusoidal-beam'),
      M('Prisão em grupo', 'Ranged_Magic_Raise', 'summon', 'circle-cage', 'bubbles'),
      M('Voo na vassoura', 'Ranged_Magic_Raise', 'nova', 'magic-broom', 'broom'),
      M('Onda de feitiço', 'Ranged_Magic_Raise', 'nova', 'psychic-waves', 'tidewave'),
      M('Círculo de bruxaria', 'Ranged_Magic_Summon', 'summon', 'pentagram-rose', 'consecrate'),
      M('Chuva da escola', 'Ranged_Magic_Raise', 'rain', 'meteor-impact', 'schoolrain'),
    ],
    heal: M('Poção borbulhante', 'Use_Item', 'heal', 'healing'),
  },
  guardiao: {
    id: 'guardiao', name: 'Guardião', desc: 'Guerreiro sagrado de martelo e escudo. Segura a linha de frente.', icon: 'checked-shield',
    model: 'ky012_Paladin', weapons: [['cw_paladin_hammer', 'r'], ['cw_paladin_shield', 'l']], school: 'raio', schools: ['raio', 'sombra', 'tempo', 'almas'], range: 'near', slots: [0, 1, 2], hidden: true, basic: ['Melee_1H_Attack_Chop', 'Melee_1H_Attack_Slice_Horizontal'],
    moves: [
      M('Golpe de martelo', 'Melee_1H_Attack_Chop', 'slash', 'flat-hammer'),
      M('Investida com escudo', 'Melee_Block_Attack', 'dash', 'shield-bash', 'shieldbash'),
      M('Martelo do julgamento', 'Throw', 'summon', 'hammer-drop', 'judgment'),
      M('Onda do martelo', 'Melee_1H_Attack_Chop', 'nova', 'big-wave', 'tidewave'),
      M('Chão consagrado', 'Ranged_Magic_Summon', 'summon', 'holy-symbol', 'consecrate'),
      M('Giro do martelo', 'Melee_2H_Attack_Spinning', 'spin', 'spinning-sword'),
      M('Corrente de ferro', ['Throw', 'Melee_2H_Attack_Chop'], 'slam', 'andromeda-chain', 'chain'),
      M('Bastião', 'Melee_Blocking', 'shield', 'checked-shield'),
      M('Prisão em grupo', 'Ranged_Magic_Raise', 'summon', 'circle-cage', 'bubbles'),
    ],
    heal: M('Bênção do guardião', 'Ranged_Magic_Spellcasting_Long', 'heal', 'healing'),
  },
  ilusionista: {
    id: 'ilusionista', name: 'Ilusionista', desc: 'Clones de vidro que repetem os golpes e estouram em cacos.', icon: 'mirror-mirror',
    model: 'ka008_Rogue', weapons: [], school: 'arcano', schools: ['arcano', 'tempo', 'sombra', 'agua'], range: 'far', slots: [0, 1, 3], hidden: true,
    moves: [
      M('Espelhos gêmeos', 'Ranged_Magic_Shoot', 'proj', 'mirror-mirror', 'mirror'),
      M('Troca de lugar', 'Ranged_Magic_Spellcasting', 'dash', 'swap-bag', 'swap'),
      M('Isca de espelho', 'Ranged_Magic_Summon', 'summon', 'person', 'decoy'),
      M('Sala de espelhos', 'Ranged_Magic_Raise', 'nova', 'shinto-shrine-mirror', 'mirrorRing'),
      M('Projétil ilusório', 'Ranged_Magic_Shoot', 'proj', 'crystal-ball'),
      M('Espelho que rebate', 'Ranged_Magic_Spellcasting', 'shield', 'shield-reflect', 'reflect'),
      M('Dança dos clones', 'Ranged_Magic_Raise', 'dash', 'two-shadows', 'clonedash'),
      M('Chuva de cacos', 'Ranged_Magic_Raise', 'rain', 'cracked-glass', 'shardrain'),
      M('Confusão', 'Ranged_Magic_Spellcasting', 'nova', 'divided-spiral', 'confuse'),
      M('Clone explosivo', 'Ranged_Magic_Summon', 'bomb', 'mine-explosion', 'clonebomb'),
      M('Prisão em grupo', 'Ranged_Magic_Raise', 'summon', 'circle-cage', 'bubbles'),
    ],
    heal: M('Reflexo restaurador', 'Ranged_Magic_Spellcasting_Long', 'heal', 'healing'),
  },
  monge: {
    id: 'monge', name: 'Monge', desc: 'Mãos vazias: o clique solta a rajada de socos e chute. Cada acerto junta 1 orbe de chi; a Palma do dragão gasta todos.', icon: 'meditation',
    model: 'ky069_Ninja', weapons: [], school: 'fogo', schools: ['fogo', 'raio', 'agua', ...novo('tempo')], range: 'near', slots: [0, 1, 2], packs: ['anim_h_unarmed'], hidden: true, basic: ['Melee_Unarmed_Attack_Punch_A', 'Melee_Unarmed_Attack_Kick'],
    moves: [
      M('Chute ascendente', 'Melee_Unarmed_Attack_Kick', 'slam', 'high-kick', 'kickup'),
      M('Passo do vento', 'Dodge_Forward', 'dash', 'wind-slap', 'windstep'),
      M('Palma do dragão', 'Melee_Unarmed_Attack_Punch_A', 'slam', 'dragon-breath', 'palm'),
      M('Cem palmas', ['Melee_Unarmed_Attack_Punch_A', 'Melee_Unarmed_Attack_Punch_A'], 'slash', 'fist', 'flurry'),
      M('Onda de chi', 'Melee_Unarmed_Attack_Punch_A', 'slam', 'aura', 'chiwave'),
      M('Postura de ferro', 'Melee_Blocking', 'shield', 'meditation', 'iron'),
      M('Chute giratório', 'Melee_Unarmed_Attack_Kick', 'spin', 'tornado-discs', 'spinkick'),
      M('Salto do tigre', 'Melee_1H_Attack_Jump_Chop', 'slam', 'tiger', 'tiger'),
      M('Palmas do vento', ['Melee_Unarmed_Attack_Punch_A', 'Melee_Unarmed_Attack_Punch_A', 'Melee_Unarmed_Attack_Punch_A'], 'slash', 'punch-blast', 'palmshot'),
    ],
    heal: M('Meditação', 'Ranged_Magic_Spellcasting_Long', 'heal', 'meditation', 'meditate'),
  },
  licantropo: {
    id: 'licantropo', name: 'Licantropo', desc: 'Machado como humano; com a Fúria, vira lobisomem.', icon: 'werewolf',
    model: 'ky047_Werewolf_Man', formModel: 'ky048_Werewolf_Wolf', weapons: [['cw_ww_axe', 'r']], school: 'sombra', schools: ['sombra', 'natureza', 'gelo', ...novo('almas')], range: 'near', slots: [0, 2, 3], hidden: true, basic: ['Melee_1H_Attack_Chop', 'Melee_1H_Attack_Slice_Diagonal'],
    moves: [
      M('Machadada', 'Melee_1H_Attack_Chop', 'slash', 'battle-axe', 'wslash'),
      M('Arremessar machado', 'Throw', 'throw', 'thrown-charcoal', 'wthrow'),
      M('Transformar', 'Ranged_Magic_Raise', 'nova', 'werewolf', 'shift'),
      M('Garras', 'Melee_Dualwield_Attack_Slice', 'slash', 'claw-slashes', 'claws'),
      M('Uivo do medo', 'Ranged_Magic_Raise', 'nova', 'wolf-howl', 'howl'),
      M('Bote', 'Melee_1H_Attack_Jump_Chop', 'dash', 'wolf-trap', 'pounce'),
      M('Rasgo giratório', 'Melee_2H_Attack_Spin', 'spin', 'circle-claws', 'wspin'),
      M('Mordida que cura', 'Melee_1H_Attack_Stab', 'slash', 'fangs', 'wbite'),
      M('Chamar a matilha', 'Ranged_Magic_Raise', 'summon', 'direwolf', 'pack'),
      M('Machado bumerangue', 'Throw', 'throw', 'boomerang', 'boomer'),
      M('Frenesi', 'Melee_Dualwield_Attack_Slice', 'slash', 'claws', 'frenzy'),
      M('Salto entre presas', 'Melee_1H_Attack_Jump_Chop', 'dash', 'jump-across', 'hop'),
    ],
    heal: M('Luz da lua', 'Ranged_Magic_Spellcasting_Long', 'heal', 'healing'),
  },
  vampiro: {
    id: 'vampiro', name: 'Vampiro', desc: 'Sangue, morcegos e névoa. Rouba vida.', icon: 'vampire-dracula',
    model: 'ky103_Vampire', weapons: [], school: 'sombra', schools: ['sombra', 'arcano', 'almas', 'raio'], range: 'far', slots: [0, 1, 2], hidden: true,
    moves: [
      M('Mordida', 'Melee_1H_Attack_Stab', 'slash', 'neck-bite', 'bite'),
      M('Enxame de morcegos', 'Ranged_Magic_Raise', 'summon', 'bat', 'bats'),
      M('Forma de névoa', 'Dodge_Forward', 'dash', 'fog', 'mist'),
      M('Projétil de sangue', 'Ranged_Magic_Shoot', 'proj', 'drop'),
      M('Canalizar', 'Ranged_Magic_Spellcasting_Long', 'beam', 'sinusoidal-beam'),
      M('Prisão em grupo', 'Ranged_Magic_Raise', 'summon', 'circle-cage', 'bubbles'),
      M('Explosão ao redor', 'Ranged_Magic_Raise', 'nova', 'bright-explosion'),
    ],
    heal: M('Banquete de sangue', 'Ranged_Magic_Spellcasting_Long', 'heal', 'healing'),
  },
  engenheiro: {
    id: 'engenheiro', name: 'Engenheiro', desc: 'Luta de perto com a chave inglesa; a besta, as torretas, as minas e o drone fazem o resto.', icon: 'auto-repair',
    model: 'ka004_Engineer', weapons: [['cw_crossbow_2handed', 'r'], ['cw_engineer_Wrench', 'l']], school: 'raio', schools: ['raio', 'fogo', 'tempo', ...novo('gelo')], range: 'near', slots: [0, 1, 2], packs: ['anim_h_extra', 'anim_h_interact'], hidden: true,
    moves: [
      M('Virote', 'Ranged_2H_Shoot', 'arrow', 'crossbow', 'bolt'),
      M('Torreta automática', 'Use_Item', 'turret', 'turret'),
      M('Torreta morteiro', 'Use_Item', 'bomb', 'cannon', 'mortar'),
      M('Bomba de fumaça', 'Throw', 'bomb', 'smoke-bomb', 'smokebomb'),
      M('Granada', 'Throw', 'bomb', 'fire-bomb'),
      M('Disparo ricochete', 'Ranged_2H_Shoot', 'arrow', 'ricochet', 'ricochet'),
      M('Campo minado', 'Interact', 'bomb', 'land-mine', 'mines'),
      M('Drone de combate', 'Use_Item', 'turret', 'delivery-drone', 'drone'),
    ],
    heal: M('Tônico de oficina', 'Use_Item', 'heal', 'healing'),
  },
};

export const CLASS_LIST = Object.values(CLASSES).filter(c => PREVIEW || !c.secret);
export const isClass = (id: unknown): id is ClassId => typeof id === 'string' && id in CLASSES;

/**
 * Esquiva do Espaço (LT no controle, botão Esquiva no toque): todos os heróis têm, fora do kit.
 * Cada classe esquiva com a sua habilidade de movimento; o tempero de cada uma fica em moves.ts (dodgeHero).
 */
export const DODGE: Record<ClassId, Move> = {
  mago: M('Piscar arcano', 'Dodge_Backward', 'dodge', 'sparkles', 'dg_mago'),
  cavaleiro: M('Passo com escudo', 'Dodge_Backward', 'dodge', 'shield', 'dg_cavaleiro'),
  barbaro: M('Ombrada', 'Dodge_Forward', 'dodge', 'barbarian', 'dg_barbaro'),
  patrulheiro: M('Rolamento', 'Dodge_Backward', 'dodge', 'backward-time', 'dg_patrulheiro'),
  ladino: M('Passo sombrio', 'Dodge_Forward', 'dodge', 'dodging', 'dg_ladino'),
  druida: M('Brotar', 'Dodge_Forward', 'dodge', 'tree-roots', 'dg_druida'),
  necromante: M('Passo da cova', 'Dodge_Right', 'dodge', 'skull-crossed-bones', 'dg_necromante'),
  bruxa: M('Rasante de vassoura', 'Dodge_Forward', 'dodge', 'magic-broom', 'dg_bruxa'),
  guardiao: M('Investida curta', 'Melee_Block_Attack', 'dodge', 'shield-bash', 'dg_guardiao'),
  ilusionista: M('Troca com clone', 'Dodge_Left', 'dodge', 'two-shadows', 'dg_ilusionista'),
  monge: M('Passo do vento', 'Dodge_Forward', 'dodge', 'wind-slap', 'dg_monge'),
  licantropo: M('Rolamento / salto', 'Dodge_Forward', 'dodge', 'jump-across', 'dg_licantropo'),
  vampiro: M('Névoa curta', 'Dodge_Forward', 'dodge', 'fog', 'dg_vampiro'),
  engenheiro: M('Impulso do propulsor', 'Dodge_Right', 'dodge', 'smoke-bomb', 'dg_engenheiro'),
};

/** Golpe de cada tecla (1, 2, 3) e a cura (4). slots = índices escolhidos em moves. */
export function kit(cls: ClassId, slots?: number[]): Move[] {
  const c = CLASSES[cls];
  const s = (slots && slots.length === 3 && slots.every(i => i >= 0 && i < c.moves.length) ? slots : c.slots);
  return [...s.map(i => c.moves[i]), c.heal];
}

/** A escola vale para a classe? Se não, usa a escola padrão dela. */
export function schoolFor(cls: ClassId, school: SchoolId): SchoolId {
  const c = CLASSES[cls], ok = c.schools.filter(x => SCHOOL_LIST.some(s => s.id === x));
  if (ok.includes(school)) return school;
  return ok.includes(c.school) ? c.school : ok[0] ?? 'arcano';
}
