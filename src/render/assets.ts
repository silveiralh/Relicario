import * as THREE from 'three';
import { animateWaterIn } from './waterfx';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

import { Theme, themeModelsOf } from '../progression';

const CORE = [
  'mage', 'skel_minion', 'skel_warrior', 'skel_rogue', 'skel_mage',
  'w_blade', 'w_axe', 'w_staff', 'w_shield_small_a',
  'floor_tile_small', 'floor_foundation_allsides', 'column', 'pillar', 'pillar_decorated', 'torch_lit', 'barrel_large',
  'chest', 'chest_gold', 'floor_tile_big_spikes', 'rubble_large', 'crates_stacked', 'banner_patternA_blue',
  'hw_floor_dirt', 'hw_grave_A', 'hw_gravestone', 'hw_tree_dead_large', 'hw_tree_dead_medium',
  'hw_pumpkin_orange_jackolantern', 'hw_lantern_standing', 'hw_post_skull', 'hw_shrine_candles',
  // objetos das relíquias da demo (Estrela Sombria, Cristal Glacial, Coração de Brasa)
  'rl_star_blue', 'rl_Gem_Large', 'rl_lantern_hanging',
];
const ANIM_PACKS = ['anim_m_general', 'anim_m_move', 'anim_m_melee', 'anim_m_ranged', 'anim_l_general', 'anim_l_move', 'anim_l_melee'];

export const models: Record<string, GLTF> = {};
const loading = new Map<string, Promise<void>>();

async function loadOne(loader: GLTFLoader, n: string) {
  if (!loading.has(n)) loading.set(n, (async () => {
    try {
      models[n] = await loader.loadAsync(import.meta.env.BASE_URL + 'assets/' + n + '.glb');
      animateWaterIn(models[n].scene);
      if (n.startsWith('cr_')) fitCreature(models[n].scene, CR_SIZE[n] ?? 2);
      models[n].scene.traverse(o => {
        const m = o as THREE.Mesh;
        if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
      });
    } catch (e) {
      console.warn('Falha ao carregar', n, e);
    }
  })());
  return loading.get(n);
}

/**
 * Criaturas da galeria (CC0, pacote CM-034 e outros): cada uma vem numa escala diferente.
 * Aqui fica o tamanho (maior medida, em unidades 3D) de cada uma; o herói tem cerca de 2,5 de altura.
 */
export const CR_SIZE: Record<string, number> = {
  cr_bat: 2.2, cr_skull: 1.1, cr_deer: 2.5, cr_tree: 3, cr_mushroom: 1.4, cr_bee: 1.5, cr_demon: 1.8, cr_ydragon: 2.6,
  cr_yeti: 2.9, cr_crab: 2, cr_cthulhu: 2, cr_cyclops: 2.8, cr_ghost: 2, cr_alien: 1.7, cr_alien_tall: 2.6, cr_greendemon: 1.7,
};
function fitCreature(scene: THREE.Object3D, size: number) {
  scene.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(scene), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const k = size / Math.max(sz.x, sz.y, sz.z, 0.001);
  scene.scale.multiplyScalar(k);
  scene.position.set(-c.x * k, -b.min.y * k, -c.z * k);
  scene.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.frustumCulled = false;
    // luz própria fraca vinda da textura: sem ela as criaturas somem nos mapas escuros
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.map && !mat.userData.lift) { mat.emissiveMap = mat.map; mat.emissive = new THREE.Color(0xffffff); mat.emissiveIntensity = 0.32; mat.userData.lift = 1; }
  });
}

/** Carrega uma lista de modelos (os que ainda não vieram). */
export async function loadNames(names: string[]) {
  const loader = new GLTFLoader();
  await Promise.all(names.filter(n => !models[n]).map(n => loadOne(loader, n)));
}

/** Carrega os modelos básicos e os da etapa indicada. Os de outras etapas vêm quando ela começa. */
export async function loadModels(onProgress: (done: number, total: number) => void, theme?: Theme, extra: string[] = []) {
  const loader = new GLTFLoader();
  const names = [...new Set([...CORE, ...ANIM_PACKS, ...extra, ...(theme ? themeModelsOf(theme) : [])])].filter(n => !models[n]);
  let done = 0;
  onProgress(0, names.length || 1);
  await Promise.all(names.map(async n => { await loadOne(loader, n); onProgress(++done, names.length); }));
}

const tintCache = new Map<string, THREE.Material>();

function tintMaterial(mat: THREE.Material, tint: number, emissive?: number): THREE.Material {
  if (mat.userData.water) return mat; // a água animada não é recolorida
  const k = `${mat.uuid}:${tint}:${emissive ?? ''}`;
  let m = tintCache.get(k);
  if (!m) {
    const c = mat.clone() as THREE.MeshStandardMaterial;
    c.color = c.color.clone().multiply(new THREE.Color(tint));
    if (emissive !== undefined) { c.emissive = new THREE.Color(emissive); c.emissiveIntensity = 0.18; }
    else if (c.userData.lift) c.emissive = c.emissive.clone().multiply(new THREE.Color(tint)); // criatura: a luz própria segue a tinta
    m = c;
    tintCache.set(k, m);
  }
  return m;
}

/** Cópia estática de um modelo, com cor opcional. */
export function propClone(name: string, tint = 0xffffff, emissive?: number): THREE.Object3D {
  const g = models[name];
  if (!g) return new THREE.Group();
  const o = g.scene.clone(true);
  if (tint !== 0xffffff || emissive !== undefined) {
    o.traverse(c => {
      const m = c as THREE.Mesh;
      if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(x => tintMaterial(x, tint, emissive)) : tintMaterial(m.material, tint, emissive);
    });
  }
  return o;
}

/** Muitas cópias do mesmo modelo em uma só chamada de desenho (pisos, fundações). */
export function instanced(name: string, matrices: THREE.Matrix4[], tint = 0xffffff, shadows = { cast: false, receive: true }): THREE.Group {
  const group = new THREE.Group();
  const g = models[name];
  if (!g || !matrices.length) return group;
  g.scene.updateMatrixWorld(true);
  g.scene.traverse(c => {
    const mesh = c as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const im = new THREE.InstancedMesh(mesh.geometry, tint === 0xffffff ? mat : tintMaterial(mat, tint), matrices.length);
    const local = mesh.matrixWorld;
    const tmp = new THREE.Matrix4();
    matrices.forEach((m, i) => im.setMatrixAt(i, tmp.multiplyMatrices(m, local)));
    im.castShadow = shadows.cast; im.receiveShadow = shadows.receive;
    im.computeBoundingSphere();
    group.add(im);
  });
  return group;
}

export interface Rig {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
}

const largeCache = new Map<string, boolean>();
function isLarge(name: string) {
  if (!largeCache.has(name)) {
    const b = new THREE.Box3().setFromObject(models[name].scene);
    largeCache.set(name, b.max.y - b.min.y > 3.2);
  }
  return largeCache.get(name)!;
}
// nomes usados pelo jogo -> clipes equivalentes dos esqueletos KayKit (médio e grande)
const ALIAS_M: Record<string, string[]> = {
  Idle: ['Idle_A'], Idle_Combat: ['Melee_Unarmed_Idle', 'Idle_B'], Running_A: ['Running_A'], Death_C_Skeletons: ['Death_A'], Death_A: ['Death_A'],
  Spawn_Ground_Skeletons: ['Spawn_Ground'], Taunt: ['Interact', 'Idle_B'], Blocking: ['Melee_Blocking'], Spellcast_Summon: ['Ranged_Magic_Summon'],
  Spellcast_Shoot: ['Ranged_2H_Shoot', 'Ranged_Magic_Shoot'], '1H_Melee_Attack_Chop': ['Melee_1H_Attack_Chop'], '2H_Melee_Attack_Chop': ['Melee_2H_Attack_Chop'],
  '1H_Melee_Attack_Stab': ['Melee_1H_Attack_Stab'], Hit_A: ['Hit_A'], Dodge_Forward: ['Running_B', 'Running_A'], Cheer: ['Interact'],
};
const ALIAS_L: Record<string, string[]> = {
  Idle: ['Idle_A'], Idle_Combat: ['Melee_Unarmed_Idle', 'Idle_B'], Running_A: ['Running_A'], Death_C_Skeletons: ['Death_A'], Death_A: ['Death_A'],
  Spawn_Ground_Skeletons: ['Idle_B'], Taunt: ['Idle_B'], Blocking: ['Melee_Blocking'], Spellcast_Summon: ['Melee_Unarmed_Smash'],
  Spellcast_Shoot: ['Melee_Unarmed_Punch'], '1H_Melee_Attack_Chop': ['Melee_1H_Slash'], '2H_Melee_Attack_Chop': ['Melee_2H_Slam'],
  '1H_Melee_Attack_Stab': ['Melee_Unarmed_Punch'], Hit_A: ['Hit_A'], Dodge_Forward: ['Running_A'], Cheer: ['Idle_B'],
};

// criaturas da galeria (Idle, Walk, Bite_Front, Jump, HitRecieve, Death; voadoras têm Flying)
const ALIAS_C: Record<string, string[]> = {
  Idle: ['Idle', 'Flying'], Idle_Combat: ['Idle', 'Flying'], Running_A: ['Walk', 'Flying', 'Idle'], Death_C_Skeletons: ['Death', 'Idle'], Death_A: ['Death', 'Idle'],
  Spawn_Ground_Skeletons: ['Jump', 'Flying', 'Idle'], Taunt: ['Jump', 'Flying', 'Idle'], Blocking: ['Idle', 'Flying'], Spellcast_Summon: ['Bite_Front', 'Idle'],
  Spellcast_Shoot: ['Bite_Front', 'Idle'], '1H_Melee_Attack_Chop': ['Bite_Front', 'Idle'], '2H_Melee_Attack_Chop': ['Bite_Front', 'Idle'], '1H_Melee_Attack_Stab': ['Bite_Front', 'Idle'],
  Hit_A: ['HitRecieve', 'Idle', 'Flying'], Dodge_Forward: ['Jump', 'Flying', 'Walk'], Cheer: ['Jump', 'Flying', 'Idle'],
};

// modelos com clipes próprios de outro padrão (Quaternius): nomes do jogo -> clipes deles
const ALIAS_Q: Record<string, string[]> = {
  Idle: ['Idle'], Idle_Combat: ['Idle'], Running_A: ['Run'], Death_C_Skeletons: ['Death'], Death_A: ['Death'], Spawn_Ground_Skeletons: ['Jump_Land', 'Idle'],
  Taunt: ['Wave', 'Yes'], Blocking: ['Duck'], Spellcast_Summon: ['Weapon', 'Punch'], Spellcast_Shoot: ['Punch'], '1H_Melee_Attack_Chop': ['Weapon', 'Punch'],
  '2H_Melee_Attack_Chop': ['Weapon'], '1H_Melee_Attack_Stab': ['Punch'], Hit_A: ['HitReact'], Dodge_Forward: ['Run'], Cheer: ['Yes', 'Wave'],
};

/** Personagem parado numa pose (estátua ou figurante), sem custo de animação por quadro. */
export function posedClone(name: string, tint: number, pose = 'Idle', t = 0.6): THREE.Object3D {
  const rig = rigClone(name, tint);
  const a = rig.actions[pose] ?? Object.values(rig.actions)[0];
  if (a) { a.play(); rig.mixer.update(t); }
  return rig.root;
}

export function rigClone(name: string, tint?: number, emissive?: number): Rig {
  const g = models[name];
  const root = g ? SkeletonUtils.clone(g.scene) : new THREE.Group();
  if (tint !== undefined) {
    root.traverse(c => {
      const m = c as THREE.Mesh;
      if (m.isMesh) m.material = tintMaterial(m.material as THREE.Material, tint, emissive);
    });
  }
  const mixer = new THREE.AnimationMixer(root);
  const actions: Record<string, THREE.AnimationAction> = {};
  for (const clip of g?.animations ?? []) actions[clip.name] = mixer.clipAction(clip);
  if (g && name.startsWith('cr_')) {
    for (const [want, options] of Object.entries(ALIAS_C)) {
      if (actions[want]) continue;
      const o = options.find(n => actions[n]);
      if (o) actions[want] = actions[o];
    }
  } else if (g && g.animations.length && !actions.Running_A && actions.Run) {
    for (const [want, options] of Object.entries(ALIAS_Q)) {
      if (actions[want]) continue;
      const o = options.find(n => actions[n]);
      if (o) actions[want] = actions[o];
    }
  }
  if (g && !g.animations.length) {
    // personagens KayKit 2.0 vêm sem animação: usa os clipes do esqueleto padrão (mesmos nomes de ossos)
    const large = isLarge(name);
    const clips = new Map<string, THREE.AnimationClip>();
    for (const p of ANIM_PACKS) if (p.startsWith(large ? 'anim_l' : 'anim_m')) for (const c of models[p]?.animations ?? []) clips.set(c.name, c);
    for (const [want, options] of Object.entries(large ? ALIAS_L : ALIAS_M)) {
      const c = options.map(o => clips.get(o)).find(Boolean);
      if (c) actions[want] = mixer.clipAction(c);
    }
  }
  return { root, mixer, actions };
}

export function attachWeapon(root: THREE.Object3D, weapon: string, hand: 'r' | 'l' = 'r') {
  let slot: THREE.Object3D | null = null;
  const re = hand === 'r' ? /handslot.?r/i : /handslot.?l/i;
  root.traverse(c => { if (!slot && re.test(c.name)) slot = c; });
  if (!slot || !models[weapon]) return;
  const o = propClone(weapon);
  // o arco do pacote vem com a corda para fora: gira meia volta para a corda ficar do lado do arqueiro
  if (/_bow_/.test(weapon)) o.rotation.y = Math.PI;
  // o escudo do paladino vinha com as costas para fora; a besta vinha deitada de lado (virote em pé)
  if (/paladin_shield/.test(weapon)) o.rotation.y = Math.PI;
  if (/crossbow_2handed/.test(weapon)) o.rotation.z = Math.PI / 2;
  (slot as THREE.Object3D).add(o);
}

/** Escala para um piso ocupar exatamente uma célula (2x2), seja qual for o modelo. */
const fitCache = new Map<string, number>();
export function fitScale(name: string): number {
  if (fitCache.has(name)) return fitCache.get(name)!;
  const g = models[name];
  let s = 1;
  if (g) {
    const b = new THREE.Box3().setFromObject(g.scene);
    const w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
    if (w > 2.6 || w < 1.5) s = 2 / w;
  }
  fitCache.set(name, s);
  return s;
}
