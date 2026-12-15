import * as THREE from 'three';
import { attachWeapon, Rig, rigClone } from './assets';

export class Actor {
  rig: Rig;
  root = new THREE.Group();
  current: THREE.AnimationAction | null = null;
  currentName = '';
  hpBar?: { bg: THREE.Sprite; fill: THREE.Sprite; width: number };

  constructor(model: string, opts: { tint?: number; emissive?: number; scale?: number; weapons?: [string, 'r' | 'l'][]; hide?: string[] } = {}) {
    this.rig = rigClone(model, opts.tint, opts.emissive);
    this.root.add(this.rig.root);
    this.rig.root.scale.multiplyScalar(opts.scale ?? 1); // multiplica: as criaturas já vêm com a escala de ajuste no próprio modelo
    for (const [w, h] of opts.weapons ?? []) attachWeapon(this.rig.root, w, h);
    if (opts.hide) this.rig.root.traverse(o => { if (opts.hide!.includes(o.name)) o.visible = false; });
  }

  /** Toca uma animação (com transição suave). once = não repete. */
  play(name: string, opts: { once?: boolean; fade?: number; speed?: number; restart?: boolean } = {}) {
    const a = this.rig.actions[name];
    if (!a) return;
    a.timeScale = opts.speed ?? 1;
    if (this.currentName === name && !opts.restart) return;
    a.reset();
    a.setLoop(opts.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = !!opts.once;
    a.enabled = true;
    a.setEffectiveWeight(1);
    if (this.current && this.current !== a) a.crossFadeFrom(this.current, opts.fade ?? 0.15, false);
    a.play();
    this.current = a;
    this.currentName = name;
  }

  isPlaying(name: string) {
    return this.currentName === name && this.current!.isRunning();
  }

  addHpBar(width: number, color: number, y: number) {
    const mk = (c: number, o: number) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: c, transparent: true, opacity: o, depthTest: false }));
      s.center.set(0, 0.5); s.renderOrder = 10;
      return s;
    };
    const bg = mk(0x000000, 0.65); const fill = mk(color, 1);
    bg.scale.set(width + 0.08, 0.2, 1); bg.position.set(-width / 2 - 0.04, y, 0);
    fill.scale.set(width, 0.12, 1); fill.position.set(-width / 2, y, 0); fill.renderOrder = 11;
    this.root.add(bg, fill);
    this.hpBar = { bg, fill, width };
  }

  setHp(frac: number, show: boolean) {
    if (!this.hpBar) return;
    this.hpBar.bg.visible = this.hpBar.fill.visible = show;
    this.hpBar.fill.scale.x = Math.max(0.001, this.hpBar.width * frac);
  }

  update(dt: number) { this.rig.mixer.update(dt); }

  dispose() { this.root.removeFromParent(); this.rig.mixer.stopAllAction(); }
}
