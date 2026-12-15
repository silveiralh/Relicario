// Efeitos dos golpes iguais à demo de classes: roda o próprio código da demo
// (src/demofx/engine.js, gerado por tools/demofx/build_engine.py) dentro do jogo.
// O jogo continua calculando dano, alcance e posição; a demo só desenha.
//
// A demo foi feita com o chão em y = 0. Aqui tudo dela fica num grupo erguido até a altura
// do andar do herói, e o herói e o alvo da demo são "procuradores" que copiam os bonecos do jogo.
import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createDemoFx } from '../demofx/engine.js';
import { ClassId, CLASSES } from '../classes';
import { SchoolId } from '../schools';
import { models } from './assets';
import { SpellFx } from './spellfx';

const KENNEY = ['magic_02', 'magic_04', 'symbol_02', 'circle_05', 'circle_03', 'twirl_02', 'flame_03', 'fire_01', 'smoke_04', 'spark_05', 'spark_06', 'star_04', 'star_06', 'scorch_02', 'light_02', 'trace_03'];
/** Pacotes de clipes (os mesmos nomes de clipe da demo). */
const CLIP_PACKS = ['anim_h_general', 'anim_h_movementbasic', 'anim_h_movementadvanced', 'anim_h_combatmelee', 'anim_h_combatranged', 'anim_h_broom', 'anim_m_general', 'anim_m_melee'];
/** Golpes que o jogo desenha por conta própria (invocações que ficam no mapa, voo da vassoura). */
const OWN = new Set(['broom', 'minions', 'turret', 'mortar', 'mines', 'drone', 'decoy']);

export interface DemoFoe { root: THREE.Object3D; pos: THREE.Vector3 }
export interface DemoMove {
  type: string; cls: ClassId; school: SchoolId; wolf: boolean; total: number; d0: number;
  /** boneco do herói no jogo */
  hero: THREE.Object3D;
  /** mão do herói (posição no mundo) */
  hand: (side: 'r' | 'l') => THREE.Vector3;
  /** chão do herói (altura do andar) */
  ground: number;
  /** ponto no chão do alvo, no mundo */
  target: THREE.Vector3;
  /** boneco do inimigo atacado (o efeito o acompanha) */
  follow?: THREE.Object3D | null;
  /** outros inimigos perto do alvo */
  foes: DemoFoe[];
  chi: number;
  /** onde o herói estava quando o golpe começou (o jogo pode já tê-lo movido) */
  start?: THREE.Vector3;
  /** onde o jogo vai pôr o herói no fim do golpe (o caminho da demo termina ali) */
  end?: THREE.Vector3;
  /** ponto que dá a direção do herói em relação ao alvo nas contas da demo (spot) */
  home?: THREE.Vector3;
  /** prévia no menu do herói: a demo desenha também as invocações e faz o caminho inteiro (ida e volta) */
  preview?: boolean;
}

interface Engine {
  run(o: { type: string; cls: ClassId; school: SchoolId; hero: THREE.Object3D; target: THREE.Vector3; home?: THREE.Vector3; wolf: boolean; total: number; d0: number }): boolean;
  relic(o: { id: string; cls: ClassId; hero: THREE.Object3D; target: THREE.Vector3 }): boolean;
  shot(o: { cls: ClassId; school: SchoolId; from: THREE.Vector3; to: THREE.Vector3; dur: number; size: number; follow: () => THREE.Vector3 | null }): boolean;
  update(dt: number): void;
  setLite(on: boolean): void;
  target: { o: THREE.Object3D; m: { update(dt: number): void; timeScale?: number }; acts: Record<string, unknown>; cur: unknown; proxy: boolean; ry?: number | null };
  types(): string[];
}

export class DemoFx {
  private eng: Engine;
  private types: Set<string>;
  /** tudo da demo fica aqui dentro, na altura do andar */
  private root = new THREE.Group();
  /** herói da demo: copia posição e giro do boneco do jogo */
  private proxy = new THREE.Object3D();
  private cur: DemoMove | null = null;
  private clips: Record<string, THREE.AnimationClip> = {};
  /** golpes em que a demo move o herói (investida, salto, bote...): o boneco segue o caminho da demo */
  private drive = { t: 0, total: 0, hold: false, full: false, moved: false, end: null as THREE.Vector3 | null, still: 0, last: new THREE.Vector3(), home: new THREE.Vector3() };
  /** ao fim do caminho da demo, o boneco volta suave para a posição do jogo */
  private blend = { t: 0, from: new THREE.Vector3(), rot: 0 };

  constructor(scene: THREE.Scene, camera: THREE.Camera, fx: SpellFx, shake: (k: number) => void) {
    scene.add(this.root);
    this.root.add(this.proxy);
    const clips = this.clips;
    const gl = new Proxy({} as Record<string, GLTF | undefined>, { get: (_, k: string) => glOf(k, this.cur?.cls ?? 'mago') });
    const fake = () => ({ position: new THREE.Vector3(), intensity: 0, color: new THREE.Color(), distance: 0, userData: {} });
    const local = (p: THREE.Vector3) => p.clone().sub(this.root.position);
    this.eng = createDemoFx({
      scene: this.root, world: scene, camera, GL: gl, CLIPS: clips, kenney: KENNEY,
      texUrl: (k: string) => import.meta.env.BASE_URL + 'assets/fx/' + k + '.png',
      flash: (c: number, i: number, p: THREE.Vector3, life: number, dist: number) => fx.flash(c, i, p.clone().add(this.root.position), life, dist),
      light: fake, freeLight: () => {},
      shake: (k: number) => shake(Math.min(0.5, k)),
      hand: (side: 'r' | 'l') => this.cur ? local(this.cur.hand(side)) : this.proxy.position.clone().setY(1.2),
      foes: (n: number) => (this.cur?.foes ?? []).slice(0, n).map(f => ({ a: { o: f.root, m: { update() {} }, acts: {}, cur: null, proxy: true }, p: local(f.pos).setY(0), own: false })),
      chi: () => this.cur?.chi ?? 0,
    }) as Engine;
    this.types = new Set(this.eng.types());
    if (matchMedia('(pointer: coarse)').matches) this.eng.setLite(true); // celular: metade das partículas quarks, sem halos
  }

  /** A demo desenha este golpe? (tipo da demo = kind do golpe, ou o tipo). */
  handles(type: string, preview = false) { return this.types.has(type) && (preview || !OWN.has(type)); }

  run(m: DemoMove) {
    if (!this.handles(m.type, m.preview)) return false;
    this.cur = m;
    // clipes carregados depois do início (classes em prévia carregam sob demanda)
    for (const p of CLIP_PACKS) for (const c of models[p]?.animations ?? []) this.clips[c.name] ??= c;
    if (this.clips.Spawn_Ground_Skeletons) this.clips.Spawn_Ground ??= this.clips.Spawn_Ground_Skeletons;
    this.root.position.set(0, m.ground, 0);
    this.endDrive();
    this.syncHero();
    if (m.start) this.proxy.position.copy(m.start).sub(this.root.position);
    const d = this.drive;
    d.t = 0; d.total = m.total; d.hold = !!m.start; d.full = !!m.preview; d.moved = false; d.end = m.end ? m.end.clone().sub(this.root.position) : null; d.still = 0; d.home.copy(this.proxy.position); d.last.copy(this.proxy.position);
    return this.eng.run({ type: m.type, cls: m.cls, school: m.school, hero: this.proxy, target: m.target.clone().sub(this.root.position), home: m.home?.clone().sub(this.root.position), wolf: m.wolf, total: m.total, d0: m.d0 });
  }

  /**
   * Relíquia como na demo de relíquias: o objeto aparece sobre a cabeça e o poder pega o grupo
   * (alvo = m.follow / m.target, mais até 3 inimigos em m.foes). O jogo calcula dano e posição.
   */
  relic(id: string, m: DemoMove) {
    this.cur = m;
    this.root.position.set(0, m.ground, 0);
    this.syncHero();
    return this.eng.relic({ id, cls: m.cls, hero: this.proxy, target: m.target.clone().sub(this.root.position) });
  }

  /**
   * Prévia do menu: um boneco de verdade no lugar do alvo da demo. A demo o move (puxões, empurrões)
   * e toca nele as reações (Hit_A, Idle_A...). null devolve o alvo invisível do jogo.
   */
  puppet(a: { root: THREE.Object3D; rig: { mixer: THREE.AnimationMixer; actions: Record<string, THREE.AnimationAction> } } | null, at?: THREE.Vector3, face = 0) {
    const t = this.eng.target as Engine['target'] & { done?: ((e: unknown) => void) | null };
    if (this.pupMixer) { this.pupMixer.removeEventListener('finished', this.pupDone); this.pupMixer = null; }
    for (const c of [...t.o.children]) t.o.remove(c);
    t.o.position.set(0, 0, 0); t.o.rotation.set(0, 0, 0); t.ry = null;
    if (!a) { t.proxy = true; t.m = { update() {} }; t.acts = {}; t.cur = null; return; }
    this.root.position.set(0, 0, 0);
    t.o.add(a.root);
    a.root.position.set(0, 0, 0);
    if (at) t.o.position.copy(at);
    t.o.rotation.y = face;
    t.proxy = false; t.m = a.rig.mixer; t.acts = {}; t.cur = a.rig.actions.Idle_A ?? null; t.done = null;
    // a demo volta o boneco para Idle_A quando a reação acaba (o mesmo aviso que ela liga nos bonecos dela)
    this.pupDone = (e: unknown) => t.done?.(e);
    this.pupMixer = a.rig.mixer;
    a.rig.mixer.addEventListener('finished', this.pupDone);
  }
  private pupMixer: THREE.AnimationMixer | null = null;
  private pupDone: (e: unknown) => void = () => {};

  /** Esquece o golpe atual (o herói dele saiu de cena). */
  release() { this.endDrive(); this.blend.t = 0; this.cur = null; }

  private syncHero() {
    const h = this.cur?.hero;
    if (!h) return;
    this.proxy.position.copy(h.position).sub(this.root.position);
    this.proxy.rotation.y = h.rotation.y;
  }

  private driving() { return !!this.cur && this.drive.total > 0; }

  /** O caminho da demo acabou: o boneco desliza de volta para onde o jogo diz que o herói está. */
  private endDrive() {
    const h = this.cur?.hero;
    if (h && (this.drive.moved || this.drive.hold)) { this.blend.t = 0.22; this.blend.from.copy(this.proxy.position).add(this.root.position); this.blend.rot = this.proxy.rotation.y; }
    this.drive.total = 0; this.drive.moved = false; this.drive.hold = false;
  }

  /**
   * Tiro do clique com o projétil da escola da demo. pos() devolve a posição do tiro do jogo no mundo
   * (null quando ele acaba); o projétil da demo vai junto e some com ele.
   */
  shot(cls: ClassId, school: SchoolId, from: THREE.Vector3, to: THREE.Vector3, life: number, size: number, pos: () => THREE.Vector3 | null) {
    const loc = (p: THREE.Vector3) => p.clone().sub(this.root.position);
    return this.eng.shot({ cls, school, from: loc(from), to: loc(to), dur: life + 0.5, size, follow: () => { const p = pos(); return p ? loc(p) : null; } });
  }

  /** Antes de o jogo posicionar os bonecos: a demo anda e o herói/alvo acompanham. */
  update(dt: number) {
    if (this.driving()) {
      const d = this.drive;
      d.t += dt;
      const p = this.proxy.position;
      if (!d.moved && (p.distanceTo(d.home) > 0.05)) d.moved = true;
      if (!d.moved && !d.hold) this.syncHero();
      d.still = p.distanceTo(d.last) < 1e-3 ? d.still + dt : 0;
      d.last.copy(p);
      // acaba quando o boneco para depois de andar (a volta para casa da demo fica de fora: o jogo já o pôs no lugar)
      // na prévia o caminho vai até o fim (a demo leva o herói de volta ao pedestal)
      const arrived = d.full ? d.t > d.total + 0.3 && d.still > 0.4 : (d.end && p.distanceTo(d.end) < 0.12 && d.still > 0.1) || (d.moved && d.still > 0.2);
      if (d.t > d.total + 2.5 || arrived || (!d.moved && !d.hold && d.t > d.total + 0.3)) this.endDrive();
    } else if (this.cur) this.syncHero();
    if (this.cur) {
      const f = this.cur.follow;
      if (f?.parent) this.eng.target.o.position.copy(f.position).sub(this.root.position).setY(0);
    }
    const vis = this.proxy.visible;
    this.eng.update(dt);
    // a demo esconde o herói em alguns golpes (névoa, troca de lugar)
    if (this.cur?.hero && this.proxy.visible !== vis) this.cur.hero.visible = this.proxy.visible;
  }

  /** Depois de o jogo posicionar os bonecos: no golpe que anda, o herói fica onde a demo o pôs. */
  afterSync(dt: number) {
    const h = this.cur?.hero;
    if (!h) return;
    if (this.driving() && (this.drive.moved || this.drive.hold)) {
      h.position.copy(this.proxy.position).add(this.root.position);
      h.rotation.y = this.proxy.rotation.y;
    } else if (this.blend.t > 0) {
      this.blend.t = Math.max(0, this.blend.t - dt);
      const k = 1 - this.blend.t / 0.22, e = k * k * (3 - 2 * k);
      h.position.lerpVectors(this.blend.from, h.position, e);
    }
  }
}

/** Modelos que a demo pede pelo nome do arquivo → modelos do jogo. */
function glOf(k: string, cls: ClassId): GLTF | undefined {
  if (typeof k !== 'string') return undefined;
  if (k === '__hero') return models[CLASSES[cls].model];
  if (k === '__heroForm') return models[CLASSES[cls].formModel ?? CLASSES[cls].model];
  const base = k.replace(/\.(gltf|glb)$/, '');
  const alias: Record<string, string> = { Broom: 'ky106_Broom', Skeleton_Minion: 'skel_minion', star_blue: 'rl_star_blue', Gem_Large: 'rl_Gem_Large', lantern_hanging: 'rl_lantern_hanging' };
  return models[alias[base] ?? ''] ?? models['cw_' + base] ?? models[base];
}
