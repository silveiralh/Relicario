// Prévia das habilidades na tela do herói: o herói no pedestal solta o golpe, a cura, o ataque básico
// ou a relíquia num boneco de treino, com os mesmos efeitos do jogo (motor da demo de classes).
// Tudo o que é criado aqui (boneco, pedestal do boneco) sai de cena e é liberado ao fechar.
import * as THREE from 'three';
import { CLASSES, ClassId, isMelee, MOVE_INFO, Move } from '../classes';
import { kitFor, MeleeKit } from '../melee';
import { RelicId } from '../progression';
import { BASICS, SchoolId, SCHOOLS } from '../schools';
import type { Player } from '../state';
import { Actor } from './actors';
import { loadNames, models } from './assets';
import { DemoFx } from './demofx';
import type { Hero } from './heroes';
import { MeleeFx } from './meleefx';
import { healFx, moveHitFx, moveStartFx, MoveCtx } from './movefx';
import { castFx, echoFx, hitFx } from './schoolfx';
import { SpellFx } from './spellfx';

export type SkillRef =
  | { k: 'move'; cls: ClassId; school: SchoolId; i: number }
  | { k: 'heal'; cls: ClassId; school: SchoolId }
  | { k: 'basic'; cls: ClassId; school: SchoolId; id: string }
  | { k: 'relic'; cls: ClassId; school: SchoolId; id: RelicId };

/** Golpes que vão até o alvo ou passam por ele: o boneco fica um pouco mais longe. */
const TRAVEL = new Set(['dash', 'leap', 'tiger', 'pounce', 'shieldbash', 'through', 'windstep', 'backthrow', 'clonedash']);
const DUMMY = 'skel_warrior';
/** lado em que o boneco fica (à esquerda e um pouco atrás: os dois de perfil para a câmera do menu) */
const SIDE = new THREE.Vector3(-1, 0, -0.12).normalize();

export interface PreviewHost {
  scene: THREE.Scene;
  /** grupo do salão do menu (o pedestal do boneco entra nele) */
  hall: THREE.Object3D;
  demo: DemoFx;
  melee: MeleeFx;
  fx: SpellFx;
  shake: (k: number) => void;
  /** herói do pedestal agora (muda ao trocar de classe) */
  hero: () => Hero | null;
  /** véu da Relíquia do Tempo na tela (o mesmo do jogo) e o som dela */
  rewind: (on: boolean) => void;
  /** Licantropo: troca o herói do pedestal para a outra forma (lobo/humano), como no jogo; devolve o herói novo. */
  form?: (wolf: boolean) => Hero | null;
}

export class SkillPreview {
  ref: SkillRef | null = null;
  loop = true;
  private dummy: Actor | null = null;
  private stand: THREE.Mesh | null = null;
  private t = 0;
  private len = 0;
  private gap = 0;
  private seq: { at: number; fn: () => void }[] = [];
  private back = 0;
  private token = 0;
  private castN = 0; // cada lançamento: tarefas de um lançamento velho param de mexer no herói
  private dpos = new THREE.Vector3();
  /** centro do enquadramento (meio do caminho entre o herói e o boneco) e largura da cena */
  center = new THREE.Vector3();
  span = 0;

  constructor(private h: PreviewHost) {}

  get on() { return !!this.ref; }

  /** Mostra uma habilidade (troca a que estiver passando). */
  async play(ref: SkillRef) {
    const tok = ++this.token;
    this.ref = ref;
    if (!models[DUMMY]) await loadNames([DUMMY]);
    if (tok !== this.token) return;
    this.place(ref);
    this.cast();
  }

  /** Solta de novo agora. */
  again() { if (this.ref) this.cast(); }

  /** Fecha a prévia e libera o boneco. */
  stop() {
    this.token++;
    this.castN++;
    this.ref = null;
    this.seq = [];
    this.h.rewind(false);
    this.h.demo.release();
    this.h.demo.puppet(null);
    if (this.dummy) { this.dummy.dispose(); this.dummy = null; }
    if (this.stand) { this.stand.removeFromParent(); this.stand.geometry.dispose(); (this.stand.material as THREE.Material).dispose(); this.stand = null; }
    const hero = this.h.hero();
    if (hero) { hero.actor.root.position.set(0, 0, 0); hero.actor.root.visible = true; hero.actor.play('Idle', { fade: 0.2 }); }
  }

  /** Distância do boneco: perto para golpes de arma, longe para magias. */
  private reach(ref: SkillRef) {
    const near = isMelee(ref.cls);
    if (ref.k === 'basic') return near ? 1.9 : 4.6;
    if (ref.k === 'heal') return 3.2;
    if (ref.k === 'relic') return 3.6;
    const mv = CLASSES[ref.cls].moves[ref.i], type = mv.kind ?? mv.type;
    if (TRAVEL.has(type)) return 4.2;
    return near && !['arrow', 'throw', 'proj', 'turret', 'bomb'].includes(mv.type) ? 1.9 : 4.6;
  }

  private place(ref: SkillRef) {
    const d = this.reach(ref);
    this.dpos.copy(SIDE).multiplyScalar(d);
    if (!this.dummy) {
      this.dummy = new Actor(DUMMY);
      this.dummy.rig.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true; });
      this.dummy.play('Idle_A');
    }
    // o boneco mora dentro do alvo da demo: puxões e empurrões da demo o levam junto
    this.h.demo.puppet(this.dummy, this.dpos, Math.atan2(-this.dpos.x, -this.dpos.z));
    // pedestal baixo para o boneco (perto, ele encosta no pedestal do herói)
    if (!this.stand) {
      this.stand = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 0.66, 8), new THREE.MeshStandardMaterial({ color: 0x2a2433, roughness: 0.85, metalness: 0.05 }));
      this.stand.receiveShadow = this.stand.castShadow = true;
      this.h.hall.add(this.stand);
    }
    this.stand.position.copy(this.dpos).setY(-0.33);
    this.stand.scale.setScalar(d > 2.2 ? 1 : 0.8);
    this.center.copy(this.dpos).multiplyScalar(0.5);
    if (ref.k === 'relic') this.center.y = 0.9; // a relíquia aparece bem acima da cabeça
    this.span = d + (ref.k === 'relic' ? 4 : 3);
  }

  /** Herói virado para o boneco, no centro do pedestal. */
  private aim(hero: Hero) {
    const r = hero.actor.root;
    r.position.set(0, 0, 0);
    r.rotation.y = Math.atan2(this.dpos.x, this.dpos.z);
    r.visible = true;
  }

  private ctx(hero: Hero, school: SchoolId): MoveCtx {
    return {
      fx: this.h.fx, scene: this.h.scene, school,
      hand: side => hero.hand(side), body: () => hero.actor.root.position.clone(),
      shake: k => this.h.shake(k), pulse: t => hero.pulse(t),
    };
  }

  private cast(repeat = false) {
    const ref = this.ref;
    let hero = this.h.hero();
    if (!ref || !hero) return;
    // Transformar (Licantropo): tocar vira lobo; cada repetição do laço troca de forma (lobo/humano),
    // com o mesmo modelo e aura do jogo
    if (ref.k === 'move' && CLASSES[ref.cls].moves[ref.i]?.kind === 'shift' && this.h.form) {
      const wolf = repeat ? !hero.form : true;
      if (wolf !== hero.form) hero = this.h.form(wolf) ?? hero;
    }
    this.h.demo.release();
    this.h.rewind(false);
    this.castN++;
    this.seq = []; this.t = 0; this.back = 0;
    this.aim(hero);
    const a = hero.actor;
    const sides: ('r' | 'l')[] = ref.cls === 'ladino' ? ['r', 'l'] : ref.cls === 'patrulheiro' ? ['l'] : ['r'];
    const demoMove = (type: string, total: number, d0: number) => this.h.demo.run({
      type, cls: ref.cls, school: ref.school, wolf: false, total, d0, preview: true,
      hero: a.root, hand: side => hero.hand(side), ground: 0, target: this.dpos.clone(), follow: null, foes: [], chi: 3,
    });
    const clips = (mv: Move, dur: number) => {
      // mesma conta de velocidade do jogo (heroClip): a demo cronometra pelos clipes
      const names = mv.clips.filter(c => a.rig.actions[c]);
      const durs = names.map(c => a.rig.actions[c].getClip().duration);
      const total = durs.reduce((x, y) => x + y, 0) || dur;
      const speed = Math.min(3.2, Math.max(1, total / (dur * 1.5)));
      let at = 0;
      names.forEach((c, k) => { this.seq.push({ at, fn: () => a.play(c, { once: true, restart: true, speed, fade: 0.1 }) }); at += durs[k] / speed; });
      return { total: total / speed, d0: (durs[0] ?? dur) / speed };
    };

    if (ref.k === 'move' || ref.k === 'heal') {
      const mv = ref.k === 'heal' ? CLASSES[ref.cls].heal : CLASSES[ref.cls].moves[ref.i];
      const info = MOVE_INFO[mv.type], type = mv.kind ?? mv.type;
      const { total, d0 } = clips(mv, info.dur);
      const ok = demoMove(type, total, d0);
      if (!ok) {
        // golpe que a demo não tem: os efeitos do próprio jogo
        const c = this.ctx(hero, ref.school);
        if (mv.type === 'heal') this.seq.push({ at: info.dur * info.hit, fn: () => healFx(c, 30) });
        else {
          moveStartFx(c, mv.type, info.dur, sides);
          this.seq.push({ at: info.dur * info.hit, fn: () => { moveHitFx(c, mv.type, new THREE.Vector3(), this.dpos.clone(), 3, Math.atan2(this.dpos.z, this.dpos.x), sides); this.react(); } });
        }
      }
      this.len = Math.max(total, info.dur) + (TRAVEL.has(type) ? 2.6 : 1.8);
    } else if (ref.k === 'basic') {
      if (isMelee(ref.cls)) this.combo(hero, kitFor({ cls: ref.cls } as Player), ref.school);
      else this.shots(hero, ref);
    } else {
      const ok = this.h.demo.relic(ref.id, {
        type: 'relic', cls: ref.cls, school: ref.school, wolf: false, total: 4, d0: 0,
        hero: a.root, hand: side => hero.hand(side), ground: 0, target: this.dpos.clone(), follow: null, foes: [], chi: 0,
      });
      if (ok) { a.play('Spellcast_Raise', { once: true, restart: true, fade: 0.1 }); this.len = 4.6; }
      else this.rewind(hero);
    }
    this.gap = 0.7;
  }

  /**
   * Relíquia do Tempo (a demo não tem): o herói avança, o tempo volta e ele refaz o caminho de costas
   * até o ponto de partida, com o véu do tempo do jogo na tela.
   */
  private rewind(hero: Hero) {
    const a = hero.actor, r = a.root, dir = this.dpos.clone().normalize(), go = dir.clone().multiplyScalar(1.25), n = this.castN;
    this.seq.push({ at: 0, fn: () => a.play('Running_A', { fade: 0.1 }) });
    this.h.fx.task(0.9, lt => { if (n === this.castN) r.position.copy(go).multiplyScalar(Math.min(1, lt / 0.9)); });
    this.seq.push({ at: 0.9, fn: () => {
      a.play('Idle', { fade: 0.1 });
      this.h.rewind(true);
      castFx(this.h.fx, 'tempo', 2, hero.hand('r'), r.position.clone());
      hero.pulse(0.9);
    } });
    this.seq.push({ at: 1.15, fn: () => {
      a.play('Running_A', { fade: 0.08, speed: -1.2 });
      this.h.fx.task(0.85, lt => { if (n === this.castN) r.position.copy(go).multiplyScalar(1 - Math.min(1, lt / 0.85)); });
    } });
    this.seq.push({ at: 2.05, fn: () => { r.position.set(0, 0, 0); a.play('Idle', { fade: 0.2 }); this.h.rewind(false); echoFx(this.h.fx, new THREE.Vector3()); } });
    this.len = 3.4;
  }

  /** Ataque básico corpo a corpo: o combo inteiro da arma. */
  private combo(hero: Hero, k: MeleeKit, school: SchoolId) {
    const a = hero.actor, from = new THREE.Vector3(), face = Math.atan2(this.dpos.z, this.dpos.x);
    let at = 0;
    const hits = k.hits.filter(x => x.k !== 'hthrow');
    hits.forEach((h, step) => {
      const fin = !k.simple && !k.seq && step === hits.length - 1, dur = 1.05 / h.ts;
      this.seq.push({ at, fn: () => {
        a.play(h.c, { once: true, restart: true, speed: h.ts, fade: 0.08 });
        this.h.melee.hit({ kit: k.id, step, fin, hk: h.k, ts: h.ts, f: h.f, face, r: 1.7, n: 1 }, hero, school, from, this.dpos.clone());
      } });
      this.seq.push({ at: at + h.f * dur, fn: () => this.react(fin) });
      at += dur * 0.92;
    });
    this.len = at + 1.2;
  }

  /** Ataque básico à distância: três disparos da escola, como três cliques. */
  private shots(hero: Hero, ref: Extract<SkillRef, { k: 'basic' }>) {
    const a = hero.actor, C = CLASSES[ref.cls], sc = SCHOOLS[ref.school];
    const b = BASICS.find(x => x.id === ref.id) ?? BASICS.find(x => x.school === ref.school)!;
    const side = ref.cls === 'patrulheiro' ? 'l' : 'r';
    const gap = Math.max(0.45, sc.cd * b.cdMul * 1.6);
    for (let n = 0; n < 3; n++) {
      const t0 = n * gap;
      this.seq.push({ at: t0, fn: () => {
        const clip = C.basic ? C.basic[n % C.basic.length] : 'Spellcast_Shoot';
        a.play(clip, { once: true, restart: true, speed: 1.8, fade: 0.08 });
      } });
      this.seq.push({ at: t0 + 0.18, fn: () => {
        const from = hero.hand(side).add(new THREE.Vector3(0, 0.1, 0));
        for (let i = 0; i < b.shots; i++) {
          const off = (i - (b.shots - 1) / 2) * b.spread;
          const dir = this.dpos.clone().setY(1.1).sub(from);
          const dist = dir.length();
          dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), off);
          const to = from.clone().add(dir);
          const life = Math.min(0.8, dist / Math.max(6, sc.speed * 2 * b.speedMul));
          const born = performance.now();
          this.h.demo.shot(ref.cls, ref.school, from, to, life, 0.7 * b.sizeMul * (b.shots > 1 ? 0.6 : 1), () => {
            const k = (performance.now() - born) / 1000 / life;
            return k >= 1 ? null : from.clone().lerp(to, k);
          });
          this.h.fx.task(life, undefined, () => {
            hitFx(this.h.fx, ref.school, to, to.clone().setY(0), 1, b.sizeMul, { small: b.shots > 1 });
            if (i === 0) this.react();
          });
        }
      } });
    }
    this.len = 2 * gap + 1.6;
  }

  /** Boneco sente o golpe (quando quem desenha é o próprio jogo, não a demo). */
  private react(strong = false) {
    const d = this.dummy;
    if (!d) return;
    d.play(strong ? 'Hit_B' : 'Hit_A', { once: true, restart: true, fade: 0.06 });
    this.seq.push({ at: this.t + 0.6, fn: () => { if (this.dummy === d) d.play('Idle_A', { fade: 0.2 }); } });
    if (strong) this.h.shake(0.12);
  }

  update(dt: number) {
    if (!this.ref) return;
    const hero = this.h.hero();
    this.t += dt;
    for (let i = this.seq.length - 1; i >= 0; i--) if (this.seq[i].at <= this.t) { const s = this.seq[i]; this.seq.splice(i, 1); s.fn(); }
    this.h.demo.afterSync(dt);
    this.dummy?.rig.mixer.update(dt);
    if (hero) {
      const a = hero.actor;
      // acabou a animação do golpe: volta a ficar parado, olhando o boneco
      if (a.currentName !== 'Idle' && a.current && !a.current.isRunning()) a.play('Idle', { fade: 0.25 });
      if (this.t > this.len - this.gap) {
        // golpes que andam: desliza de volta ao centro do pedestal
        const r = a.root;
        r.position.lerp(new THREE.Vector3(), Math.min(1, dt * 8));
        r.rotation.y += (Math.atan2(this.dpos.x, this.dpos.z) - r.rotation.y) * Math.min(1, dt * 8);
        if (!r.visible) r.visible = true;
      }
    }
    if (this.t >= this.len + this.back) {
      if (this.loop) this.cast(true);
      else this.back = Infinity; // só uma vez: fica parado até "De novo"
    }
  }
}
