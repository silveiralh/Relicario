import * as THREE from 'three';
import { glowTex } from './levelView';
import type { SpellFx } from './spellfx';

/** Partículas aditivas em uma única chamada de desenho. */
export class Particles {
  private max = 1500;
  private pos = new Float32Array(this.max * 3);
  private col = new Float32Array(this.max * 3);
  private vel = new Float32Array(this.max * 3);
  private life = new Float32Array(this.max);
  private total = new Float32Array(this.max);
  private base = new Float32Array(this.max * 3);
  private grav = new Float32Array(this.max);
  private next = 0;
  points: THREE.Points;
  private geo = new THREE.BufferGeometry();

  constructor(scene: THREE.Scene) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const mat = new THREE.PointsMaterial({ size: 0.55, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    for (let i = 0; i < this.max; i++) this.pos[i * 3 + 1] = -9999;
  }

  /** Com o SpellFx ligado, as partículas viram sprites com textura: faíscas e estrelas de luz sobre fumaça escura. */
  private fx: SpellFx | null = null;
  setFx(fx: SpellFx) { this.fx = fx; }
  private static LIGHT = ['spark_05', 'star_04', 'spark_06', 'circle_05'] as const;
  private static dark(c: THREE.Color) { return new THREE.Color().copy(c).multiplyScalar(0.16).add(new THREE.Color(0x0c0612)).getHex(); }

  private spriteBurst(p: THREE.Vector3, n: number, colors: number[], speed: number, life: number, gravity: number, up: number) {
    const fx = this.fx!, c = new THREE.Color(), cap = Math.min(n, 42);
    for (let k = 0; k < cap; k++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * 2 - 1, sp = speed * (0.3 + Math.random() * 0.7);
      const v = new THREE.Vector3(Math.cos(a) * sp * Math.sqrt(1 - e * e), Math.abs(e) * sp * 0.6 + up, Math.sin(a) * sp * Math.sqrt(1 - e * e));
      c.setHex(colors[Math.floor(Math.random() * colors.length)]);
      const L = life * (0.6 + Math.random() * 0.6), big = n > 42 ? 1.25 : 1;
      if (k % 3 === 2) {
        // fumaça escura que sobe devagar: dá contraste para a luz
        fx.P({ tex: 'smoke_04', norm: true, p: p.clone(), v: v.clone().multiplyScalar(0.35), c: Particles.dark(c), s0: 0.4 * big, s1: 1.15 * big, a0: 0.7, a1: 0, life: L * 1.4, g: -0.6, drag: 1.6, vr: (Math.random() - 0.5) * 2 }, true);
      } else {
        const tex = Particles.LIGHT[Math.floor(Math.random() * Particles.LIGHT.length)];
        fx.P({ tex, p: p.clone(), v, c: c.getHex(), s0: 0.6 * big, s1: 0.08, a0: 1, a1: 0, life: L, g: -gravity, drag: 1.4, vr: (Math.random() - 0.5) * 6 }, true);
        if (k % 3 === 0) fx.P({ tex: 'light_02', p: p.clone(), v: v.clone().multiplyScalar(0.8), c: c.getHex(), s0: 1.2, s1: 0.3, a0: 0.55, a1: 0, life: L, g: -gravity, drag: 1.4 }, true);
      }
    }
  }

  burst(p: THREE.Vector3, n: number, color: number | number[], speed = 4, life = 0.6, gravity = -4, up = 1.5) {
    if (this.fx) { this.spriteBurst(p, n, Array.isArray(color) ? color : [color], speed, life, gravity, up); return; }
    const colors = Array.isArray(color) ? color : [color];
    const c = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (this.next + 1) % this.max;
      const a = Math.random() * Math.PI * 2, e = Math.random() * 2 - 1;
      const sp = speed * (0.3 + Math.random() * 0.7);
      this.pos.set([p.x, p.y, p.z], i * 3);
      this.vel.set([Math.cos(a) * sp * Math.sqrt(1 - e * e), Math.abs(e) * sp * 0.6 + up, Math.sin(a) * sp * Math.sqrt(1 - e * e)], i * 3);
      c.setHex(colors[Math.floor(Math.random() * colors.length)]);
      this.base.set([c.r, c.g, c.b], i * 3);
      this.life[i] = this.total[i] = life * (0.6 + Math.random() * 0.6);
      this.grav[i] = gravity;
    }
  }

  trail(p: THREE.Vector3, color: number) {
    if (this.fx) {
      const c = new THREE.Color(color), q = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.15));
      if (Math.random() < 0.3) this.fx.P({ tex: 'smoke_04', norm: true, p: q, v: new THREE.Vector3(0, 0.5, 0), c: Particles.dark(c), s0: 0.22, s1: 0.6, a0: 0.5, a1: 0, life: 0.7, drag: 1 }, true);
      else this.fx.P({ tex: Math.random() < 0.5 ? 'spark_05' : 'star_04', p: q, v: new THREE.Vector3(0, 0.4, 0), c: color, s0: 0.3, s1: 0.04, a0: 1, a1: 0, life: 0.45, vr: 3 }, true);
      return;
    }
    const i = this.next; this.next = (this.next + 1) % this.max;
    const c = new THREE.Color(color);
    this.pos.set([p.x + (Math.random() - 0.5) * 0.15, p.y + (Math.random() - 0.5) * 0.15, p.z + (Math.random() - 0.5) * 0.15], i * 3);
    this.vel.set([0, 0.3, 0], i * 3);
    this.base.set([c.r, c.g, c.b], i * 3);
    this.life[i] = this.total[i] = 0.3;
    this.grav[i] = 0;
  }

  update(dt: number) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.total[i]);
      const j = i * 3;
      this.vel[j + 1] += this.grav[i] * dt;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      this.col[j] = this.base[j] * k; this.col[j + 1] = this.base[j + 1] * k; this.col[j + 2] = this.base[j + 2] * k;
      if (this.life[i] <= 0) this.pos[j + 1] = -9999;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

/** Anéis e flashes temporários (nova, impactos, teleporte). */
export class Rings {
  private items: { mesh: THREE.Mesh; t: number; total: number; from: number; to: number }[] = [];
  constructor(private scene: THREE.Scene) {}

  spawn(p: THREE.Vector3, color: number, from: number, to: number, time = 0.4, width = 0.25) {
    const geo = new THREE.RingGeometry(1 - width, 1, 48);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(p).add(new THREE.Vector3(0, 0.12, 0));
    mesh.scale.setScalar(from);
    this.scene.add(mesh);
    this.items.push({ mesh, t: time, total: time, from, to });
  }

  update(dt: number) {
    this.items = this.items.filter(it => {
      it.t -= dt;
      const k = 1 - Math.max(0, it.t / it.total);
      const e = 1 - Math.pow(1 - k, 3);
      it.mesh.scale.setScalar(it.from + (it.to - it.from) * e);
      (it.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - k;
      if (it.t <= 0) { it.mesh.removeFromParent(); it.mesh.geometry.dispose(); (it.mesh.material as THREE.Material).dispose(); return false; }
      return true;
    });
  }
}
