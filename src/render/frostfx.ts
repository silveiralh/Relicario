// Visual do Cristal Glacial: geada que se alastra pelo chão, fileiras de estacas de gelo
// brotando em leque, névoa fria rasteira, neve caindo e inimigos presos em blocos de gelo
// que trincam e se estilhaçam.
import * as THREE from 'three';
import { rnd, SpellFx, V3 } from './spellfx';

const ICE = 0xbfeeff, DEEP = 0x5fb8ff, WHITE = 0xf2fbff;

export class FrostFx {
  private blocks = new Map<number, { g: THREE.Group; t: number; mat: THREE.MeshStandardMaterial; crack: THREE.LineSegments }>();
  private blockGeo = new THREE.IcosahedronGeometry(1, 1);
  private shardGeo = new THREE.OctahedronGeometry(0.16, 0);
  private crackGeo: THREE.BufferGeometry;
  private shardMat: THREE.MeshStandardMaterial;

  constructor(private scene: THREE.Scene, private fx: SpellFx) {
    // bloco irregular: empurra alguns vértices para fora, como gelo lascado
    const pos = this.blockGeo.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    const seed = (x: number) => { const s = Math.sin(x * 91.7) * 43758.5; return s - Math.floor(s); };
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const k = 0.82 + seed(Math.round(v.x * 50) * 3 + Math.round(v.y * 50) * 7 + Math.round(v.z * 50) * 11) * 0.3;
      pos.setXYZ(i, v.x * k, v.y * k, v.z * k);
    }
    this.blockGeo.computeVertexNormals();
    // trincas: linhas brancas em zigue-zague na superfície do bloco
    const pts: number[] = [];
    for (let c = 0; c < 7; c++) {
      let a = rnd(0, 6.28), y = rnd(-0.7, 0.7);
      for (let s = 0; s < 5; s++) {
        const p0 = V3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)).multiplyScalar(1.02);
        a += rnd(-0.35, 0.35); y = Math.max(-0.95, Math.min(0.95, y + rnd(-0.3, 0.3)));
        const p1 = V3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)).multiplyScalar(1.02);
        pts.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
      }
    }
    this.crackGeo = new THREE.BufferGeometry();
    this.crackGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.shardMat = fx.iceMat;
  }

  private frostPatch(p: THREE.Vector3, size: number, delay: number, life: number) {
    this.fx.task(delay, undefined, () => {
      this.fx.D({ tex: 'scorch_02', p, c: 0xe8f8ff, s0: size * 0.4, s1: size, a0: 0.75, a1: 0, life, hold: life * 0.6, y: 0.06 });
      this.fx.D({ tex: 'star_06', p, c: ICE, s0: size * 0.5, s1: size * 0.8, a0: 0.55, a1: 0, life: life * 0.8, hold: life * 0.4, y: 0.07 });
    });
  }

  /** Mist rente ao chão. */
  private mist(p: THREE.Vector3, n: number, spread: number, ground: (q: THREE.Vector3) => boolean = () => true) {
    for (let i = 0; i < n; i++) {
      const at = p.clone().add(V3(rnd(-spread, spread), rnd(0.1, 0.5), rnd(-spread, spread)));
      if (!ground(at)) continue;
      this.fx.P({
      tex: 'smoke_04', p: at,
      v: V3(rnd(-0.6, 0.6), rnd(0, 0.15), rnd(-0.6, 0.6)), c: 0xeef8ff, s0: rnd(1.4, 2.4), s1: rnd(2.6, 3.6), a0: 0.22, a1: 0,
      life: rnd(1.6, 2.6), g: 0, drag: 0.6, vr: rnd(-0.4, 0.4), norm: true,
      });
    }
  }

  /** Relíquia do jogador: o frio se espalha a partir do mago em fileiras de estacas. */
  burstFrom(p: THREE.Vector3, targets: THREE.Vector3[], ground: (q: THREE.Vector3) => boolean = () => true) {
    const fx = this.fx;
    fx.flash(DEEP, 9, p.clone().add(V3(0, 1.5, 0)), 0.8, 16);
    // cristal central que brota sob o mago
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; fx.spike(p.clone().add(V3(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9)), rnd(1.2, 1.8), 0.28, 0.9); }
    this.frostPatch(p, 6, 0, 2.6);
    // fileiras de estacas em leque, cada uma um pouco depois da anterior
    const rays = 10;
    for (let r = 0; r < rays; r++) {
      const a = r / rays * Math.PI * 2 + rnd(-0.12, 0.12);
      for (let k = 1; k <= 7; k++) {
        const d = 1.2 + k * 1.35;
        const q = p.clone().add(V3(Math.cos(a) * d + rnd(-0.25, 0.25), 0, Math.sin(a) * d + rnd(-0.25, 0.25)));
        if (!ground(q)) break; // a fileira para na beira do chão
        const delay = k * 0.055;
        const h = Math.max(0.5, 1.7 - k * 0.15) * rnd(0.8, 1.15);
        fx.task(delay, undefined, () => {
          fx.spike(q, h, 0.22 * rnd(0.8, 1.2), 0.75 + k * 0.04);
          if (k % 2) fx.P({ tex: 'star_06', p: q.clone().add(V3(0, h * 0.7, 0)), v: V3(0, 0.6, 0), c: WHITE, s0: 0.5, s1: 0.05, a0: 1, a1: 0, life: 0.45, g: 0 });
        });
        if (k % 3 === 0) this.frostPatch(q, 3.2, delay, 2.2);
      }
    }
    this.mist(p, 26, 7, ground);
    // neve caindo sobre a área
    for (let i = 0; i < 70; i++) fx.P({
      tex: 'star_06', p: p.clone().add(V3(rnd(-9, 9), rnd(4, 8), rnd(-9, 9))), v: V3(rnd(-0.3, 0.3), rnd(-1.8, -0.8), rnd(-0.3, 0.3)),
      c: WHITE, s0: rnd(0.16, 0.3), s1: 0.1, a0: 1, a1: 0, life: rnd(2, 3.2), g: 0.2, drag: 0.2, vr: rnd(-2, 2),
    });
    // raio de frio até cada inimigo alcançado
    targets.slice(0, 14).forEach((t, i) => {
      const delay = 0.08 + i * 0.025;
      fx.task(delay, undefined, () => {
        for (let s = 0; s < 6; s++) fx.P({ tex: 'light_02', p: t.clone().add(V3(rnd(-0.6, 0.6), rnd(0.2, 2), rnd(-0.6, 0.6))), v: V3(0, rnd(0.3, 1), 0), c: ICE, s0: 0.4, s1: 0.05, a0: 1, a1: 0, life: 0.6, g: 0 });
        for (let s = 0; s < 4; s++) { const a = s / 4 * 6.28 + rnd(0, 1); fx.spike(t.clone().add(V3(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8)), rnd(0.8, 1.3), 0.2, 2.2); }
        this.frostPatch(t, 2.6, 0, 3);
      });
    });
  }

  /** Golpe de gelo do chefão: estacas no lugar marcado. */
  strike(p: THREE.Vector3, r: number) {
    const fx = this.fx;
    const n = 7 + Math.round(r * 2);
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), d = i === 0 ? 0 : rnd(0.2, r * 0.9);
      fx.spike(p.clone().add(V3(Math.cos(a) * d, 0, Math.sin(a) * d)), (i === 0 ? 2.2 : rnd(0.8, 1.6)), i === 0 ? 0.38 : 0.22, 0.7);
    }
    this.frostPatch(p, r * 2.4, 0, 2);
    this.mist(p, 6, r);
    for (let i = 0; i < 18; i++) fx.P({ tex: 'star_06', p: p.clone().add(V3(0, 0.5, 0)), v: V3(rnd(-4, 4), rnd(2, 6), rnd(-4, 4)), c: WHITE, s0: 0.3, s1: 0.05, a0: 1, a1: 0, life: 0.6, g: 10, drag: 1 });
    fx.flash(DEEP, 5, p.clone().add(V3(0, 1, 0)), 0.4, 7);
  }

  /** Bloco de gelo em volta de um inimigo congelado (chamado todo quadro). */
  encase(id: number, at: THREE.Vector3 | null, frozenT: number, size: number, dt: number) {
    let b = this.blocks.get(id);
    if (!at || frozenT <= 0) {
      if (b) { this.shatter(b.g.position.clone(), size); b.g.removeFromParent(); b.mat.dispose(); this.blocks.delete(id); }
      return;
    }
    if (!b) {
      const g = new THREE.Group();
      const mat = (this.fx.iceMat as THREE.MeshStandardMaterial).clone();
      mat.opacity = 0.5; mat.depthWrite = false; mat.side = THREE.DoubleSide;
      const m = new THREE.Mesh(this.blockGeo, mat);
      m.position.y = 1.05; m.scale.set(0.95, 1.25, 0.95);
      g.add(m);
      const crack = new THREE.LineSegments(this.crackGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
      crack.position.copy(m.position); crack.scale.copy(m.scale);
      g.add(crack);
      for (let i = 0; i < 5; i++) {
        const s = new THREE.Mesh(this.shardGeo, this.shardMat);
        const a = i / 5 * 6.28 + rnd(0, 0.6);
        s.position.set(Math.cos(a) * 0.8, rnd(0.3, 1.8), Math.sin(a) * 0.8);
        s.scale.set(1, rnd(2.5, 4), 1);
        s.lookAt(s.position.clone().multiplyScalar(2));
        s.rotateX(Math.PI / 2);
        g.add(s);
      }
      this.scene.add(g);
      b = { g, t: 0, mat, crack };
      this.blocks.set(id, b);
      for (let i = 0; i < 10; i++) this.fx.P({ tex: 'star_06', p: at.clone().add(V3(rnd(-0.8, 0.8), rnd(0.3, 2.2), rnd(-0.8, 0.8))), v: V3(0, 0.5, 0), c: WHITE, s0: 0.35, s1: 0.04, a0: 1, a1: 0, life: 0.5, g: 0 });
    }
    b.t += dt;
    const grow = Math.min(1, b.t / 0.18);
    const s = Math.max(0.7, size) * (0.5 + 0.5 * grow);
    b.g.position.copy(at);
    // perto de derreter: trincas aparecem e o bloco treme
    const late = frozenT < 0.9 ? 1 - frozenT / 0.9 : 0;
    (b.crack.material as THREE.LineBasicMaterial).opacity = late;
    const shake = late * 0.04 * Math.sin(b.t * 60);
    b.g.scale.set(s + shake, s * grow, s - shake);
    if (late > 0 && Math.random() < late * 0.3) this.fx.P({ tex: 'light_02', p: at.clone().add(V3(rnd(-0.6, 0.6), rnd(0.4, 2), rnd(-0.6, 0.6))), v: V3(0, -0.5, 0), c: ICE, s0: 0.2, s1: 0.03, a0: 1, a1: 0, life: 0.4, g: 2 });
  }

  /** Bloco quebrando em lascas. */
  private shatter(p: THREE.Vector3, size: number) {
    const fx = this.fx;
    const up = p.clone().add(V3(0, 1.1 * size, 0));
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(this.shardGeo, this.shardMat);
      m.position.copy(up).add(V3(rnd(-0.4, 0.4), rnd(-0.6, 0.6), rnd(-0.4, 0.4)));
      m.scale.set(1.3, rnd(1.5, 3), 1.3);
      const v = V3(rnd(-3, 3), rnd(2, 5), rnd(-3, 3)), w = V3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9));
      this.scene.add(m);
      fx.task(0.7, (lt, dt) => {
        v.y -= 14 * dt; m.position.addScaledVector(v, dt);
        if (m.position.y < p.y + 0.1) { m.position.y = p.y + 0.1; v.multiplyScalar(0.4); v.y = Math.abs(v.y); }
        m.rotation.x += w.x * dt; m.rotation.y += w.y * dt; m.rotation.z += w.z * dt;
        m.scale.multiplyScalar(lt > 0.45 ? 0.9 : 1);
      }, () => m.removeFromParent());
    }
    for (let i = 0; i < 16; i++) fx.P({ tex: 'star_06', p: up.clone(), v: V3(rnd(-4, 4), rnd(0, 5), rnd(-4, 4)), c: WHITE, s0: 0.35, s1: 0.04, a0: 1, a1: 0, life: 0.55, g: 8, drag: 1.2 });
    fx.P({ tex: 'smoke_04', p: up.clone(), v: V3(0, 0.3, 0), c: 0xe0f4ff, s0: 1.2, s1: 2.4, a0: 0.4, a1: 0, life: 0.8, g: 0, norm: true });
  }

  clear() { for (const b of this.blocks.values()) { b.g.removeFromParent(); b.mat.dispose(); } this.blocks.clear(); }
}
