// Voo na vassoura da Bruxa, igual à demo de classes: vassoura KayKit (KY-106) sob a Bruxa
// agachada (clipe Crouching), volta no ar em volta do alvo com rastro da escola (sprites +
// three.quarks) e poções arremessadas que voam em arco até o chão.
import * as THREE from 'three';
import { ParticleSystem } from './particulas';
import { broomPos } from '../moves';
import { SchoolId } from '../schools';
import { Player, Shot } from '../state';
import { propClone } from './assets';
import { Actor } from './actors';
import { makeShotView, shotTrail } from './schoolfx';
import { fxCols } from './schoolvis';
import { schoolShotQs, shotQsMove } from './quarksfx';
import { SpellFx, V3 } from './spellfx';
import { end } from './waterfx';
import { wx, wz } from './levelView';

/** Pose da Bruxa em cima da vassoura (clipe do pacote anim_h_broom). */
export const BROOM_POSE = 'Crouching';
const TEX: Partial<Record<SchoolId, Parameters<SpellFx['P']>[0]['tex']>> = { fogo: 'flame_03', gelo: 'star_04', raio: 'spark_06', natureza: 'leaf', almas: 'skull', agua: 'drop', tempo: 'magic_02', arcano: 'magic_02' };

interface Ride { broom: THREE.Object3D; qs: ParticleSystem[]; school: SchoolId; ox: number; oy: number; oh: number }
interface Potion { view: THREE.Object3D; qs: ParticleSystem[]; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; sh: Shot }

export class BroomFx {
  private rides = new Map<Actor, Ride>();
  private potions: Potion[] = [];
  constructor(private scene: THREE.Scene, private fx: SpellFx) {}

  /**
   * Põe o herói no ar se ele está voando na vassoura. Devolve true enquanto voa
   * (aí o jogo não mexe na posição, no giro nem no clipe do herói).
   */
  ride(p: Player, a: Actor, ground: number, dt: number): boolean {
    let r = this.rides.get(a);
    if (!p.broom || p.dead) {
      if (r) {
        // pousa: some a vassoura e marca o chão onde ela volta
        r.broom.removeFromParent(); end(...r.qs); this.rides.delete(a);
        const [c1] = fxCols(r.school);
        this.fx.D({ tex: 'circle_05', p: V3(wx(r.ox), r.oh + 0.07, wz(r.oy)), c: c1, s0: 0.4, s1: 2.2, a0: 0.8, a1: 0, life: 0.4 });
        a.play('Idle', { fade: 0.2 });
      }
      return false;
    }
    if (!r) {
      const g = new THREE.Group(), b = propClone('ky106_Broom');
      b.rotation.x = Math.PI / 2; b.scale.setScalar(0.8); b.position.set(0, 0.5, 0.2);
      b.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
      g.add(b);
      a.root.add(g);
      r = { broom: g, qs: [], school: p.school, ox: p.broom.ox, oy: p.broom.oy, oh: ground };
      r.qs = schoolShotQs(p.school, a.root.position.clone(), 0.8);
      this.rides.set(a, r);
    }
    const q = broomPos(p.broom);
    a.root.position.set(wx(q.x), ground + q.h, wz(q.y));
    a.root.rotation.y = Math.atan2(Math.cos(q.face), Math.sin(q.face));
    a.play(BROOM_POSE, { fade: 0.2 });
    // rastro atrás das cerdas da vassoura
    const back = V3(Math.sin(a.root.rotation.y), 0, Math.cos(a.root.rotation.y)).multiplyScalar(-0.8);
    const tail = a.root.position.clone().add(V3(0, 0.4, 0)).add(back);
    shotQsMove(r.qs, tail);
    if (dt > 0 && Math.random() < 0.7) {
      const [c1, c2] = fxCols(p.school), sombra = p.school === 'sombra';
      this.fx.P({ tex: sombra ? 'smoke_04' : TEX[p.school] ?? 'magic_02', norm: sombra || p.school === 'natureza' || p.school === 'almas' || p.school === 'agua', p: tail, c: sombra ? 0x3a1466 : Math.random() < 0.5 ? c1 : c2, s0: 0.45, s1: 0.05, a0: 0.8, a1: 0, life: 0.5 });
    }
    return true;
  }

  /** Poção solta do alto da vassoura até o ponto do chão (o acerto vem do jogo). */
  potion(school: SchoolId, from: THREE.Vector3, to: THREE.Vector3, dur: number) {
    const sh = { id: -1, school, look: 'potion', x: 0, y: 0, h: 0, vx: to.x - from.x, vy: to.z - from.z, size: 0.9 } as unknown as Shot;
    const view = makeShotView(sh, this.fx);
    view.position.copy(from);
    this.scene.add(view);
    this.potions.push({ view, qs: schoolShotQs(school, from, 0.6), from, to, t: 0, dur, sh });
  }

  update(dt: number, t: number) {
    for (let i = this.potions.length - 1; i >= 0; i--) {
      const o = this.potions[i];
      o.t += dt;
      const k = Math.min(1, o.t / o.dur);
      const p = o.from.clone().lerp(o.to, k);
      p.y += Math.sin(k * Math.PI) * 0.4;
      o.view.position.copy(p);
      o.view.rotation.x += dt * 9;
      shotQsMove(o.qs, p);
      if (dt > 0) shotTrail(this.fx, o.sh, o.view, t);
      if (k >= 1) {
        o.view.removeFromParent(); end(...o.qs);
        this.fx.burst(p, 8, fxCols(o.sh.school ?? 'arcano')[1], 'spark_05', 3, 0.5, 0.25, 0.05, 4);
        this.potions.splice(i, 1);
      }
    }
  }

  clear() {
    for (const [, r] of this.rides) { r.broom.removeFromParent(); end(...r.qs); }
    this.rides.clear();
    for (const o of this.potions) { o.view.removeFromParent(); end(...o.qs); }
    this.potions.length = 0;
  }
}
