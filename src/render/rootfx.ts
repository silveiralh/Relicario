// Visual da Semente do Luar: raízes de casca escura que rasgam o chão, folhas, esporos
// e runas verde-lunares. Também desenha os cipós que prendem os inimigos.
import * as THREE from 'three';
import { rnd, SpellFx, V3 } from './spellfx';

const GREEN = 0x6dffa8, MOON = 0xbfffe0, DEEP = 0x2f9a5a;

/** Tubo que afina da base até a ponta (a raiz). */
function taperedTube(curve: THREE.Curve<THREE.Vector3>, segs: number, r: number, radial = 6, tipK = 0.08) {
  const g = new THREE.TubeGeometry(curve, segs, r, radial, false);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const P = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, P);
    const k = 1 - (1 - tipK) * Math.pow(t, 0.8);
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(P).multiplyScalar(k).add(P);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  // cor por vértice: casca escura embaixo, musgo verde-lunar na ponta
  const col = new Float32Array(pos.count * 3);
  const a = new THREE.Color(0x2a1d14), b = new THREE.Color(0x3f8a5a);
  for (let i = 0; i <= segs; i++) {
    const c = a.clone().lerp(b, Math.pow(i / segs, 1.6));
    for (let j = 0; j <= radial; j++) col.set([c.r, c.g, c.b], (i * (radial + 1) + j) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function leafShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.12, 0.08, 0.14, 0.26, 0, 0.42);
  s.bezierCurveTo(-0.14, 0.26, -0.12, 0.08, 0, 0);
  return new THREE.ShapeGeometry(s, 6);
}

export class RootFx {
  private tendrils: { geo: THREE.BufferGeometry; leaves: THREE.Vector3[] }[] = [];
  private wrapGeo: THREE.BufferGeometry;
  private bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: 0x0b2a18, emissiveIntensity: 1 });
  private leafGeo = leafShape();
  private leafMat = new THREE.MeshStandardMaterial({ color: 0x5fcf78, emissive: 0x1f6a3a, emissiveIntensity: 0.9, side: THREE.DoubleSide, roughness: 0.6 });
  private budGeo = new THREE.SphereGeometry(0.07, 8, 6);
  private budMat = new THREE.MeshBasicMaterial({ color: 0xd8ffe8 });
  private wraps = new Map<number, THREE.Group>();

  constructor(private scene: THREE.Scene, private fx: SpellFx) {
    // seis formas de raiz: sobem, se curvam para fora e enrolam a ponta
    for (let i = 0; i < 6; i++) {
      const h = 1.2 + i * 0.12, out = 0.35 + (i % 3) * 0.15, curl = (i % 2 ? 1 : -1) * (0.18 + i * 0.03);
      const curve = new THREE.CatmullRomCurve3([
        V3(0, -0.35, 0), V3(out * 0.25, h * 0.3, curl * 0.3), V3(out * 0.7, h * 0.62, curl),
        V3(out * 1.05, h * 0.88, curl * 0.4), V3(out * 0.8, h, -curl * 0.5),
      ]);
      const geo = taperedTube(curve, 18, 0.13 + (i % 3) * 0.02);
      const leaves = [0.45, 0.68, 0.86].map(t => curve.getPointAt(t));
      this.tendrils.push({ geo, leaves });
    }
    // cipó em espiral para prender um inimigo
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI * 5; pts.push(V3(Math.cos(a) * (0.55 - t * 0.12), -0.1 + t * 1.5, Math.sin(a) * (0.55 - t * 0.12))); }
    this.wrapGeo = taperedTube(new THREE.CatmullRomCurve3(pts), 80, 0.07, 5, 0.3);
  }

  /** Uma raiz brotando do chão. */
  private tendril(at: THREE.Vector3, ang: number, size: number, delay: number, stay: number) {
    const T = this.tendrils[Math.floor(Math.random() * this.tendrils.length)];
    const g = new THREE.Group();
    const m = new THREE.Mesh(T.geo, this.bark);
    m.castShadow = true;
    g.add(m);
    T.leaves.forEach((p, i) => {
      const l = new THREE.Mesh(this.leafGeo, this.leafMat);
      l.position.copy(p);
      l.rotation.set(rnd(-0.6, 0.6), rnd(0, 6.28), (i % 2 ? 1 : -1) * rnd(0.6, 1.2));
      l.scale.setScalar(rnd(0.8, 1.3));
      g.add(l);
    });
    const tip = new THREE.Mesh(this.budGeo, this.budMat);
    tip.position.copy(T.leaves[2]);
    g.add(tip);
    g.position.copy(at);
    g.rotation.set(rnd(-0.15, 0.15), ang, rnd(-0.15, 0.15));
    g.visible = false;
    this.scene.add(g);
    const sway = rnd(0, 6);
    this.fx.task(delay + stay + 0.45, (lt) => {
      const t = lt - delay;
      if (t < 0) return;
      g.visible = true;
      // cresce rápido com um leve passo além, balança, e volta para a terra
      const grow = t < 0.16 ? t / 0.16 : t < 0.26 ? 1 + 0.12 * Math.sin((t - 0.16) / 0.1 * Math.PI) : 1;
      const back = t > stay ? Math.max(0, 1 - (t - stay) / 0.45) : 1;
      const k = Math.max(0.01, grow * back);
      g.scale.set(size * (0.6 + 0.4 * k), size * k, size * (0.6 + 0.4 * k));
      g.rotation.z = Math.sin(lt * 5 + sway) * 0.05;
      g.position.y = at.y - (1 - back) * 0.4;
    }, () => g.removeFromParent());
  }

  /** Erupção de raízes num ponto. enemy = raiz do chefão (mais escura e agressiva). */
  erupt(p: THREE.Vector3, r: number, enemy: boolean) {
    const fx = this.fx;
    const c1 = enemy ? DEEP : GREEN;
    // terra rachada e anel de runas
    fx.D({ tex: 'scorch_02', p, c: 0x140f08, s0: r * 1.6, s1: r * 2.1, a0: 0.85, a1: 0, life: 2.2, hold: 1.2, norm: true, y: 0.05 });
    fx.D({ tex: 'circle_03', p, c: c1, s0: r * 0.5, s1: r * 2.6, a0: 1, a1: 0, life: 0.6 });
    fx.D({ tex: 'symbol_02', p, c: enemy ? 0x4fd08a : MOON, s0: r * 2.2, s1: r * 2.0, a0: 0.9, a1: 0, life: 1.1, vr: enemy ? -1.6 : 1.6, y: 0.1 });
    // raízes
    const n = 4 + Math.round(r * 1.5);
    const base = rnd(0, 6.28);
    for (let i = 0; i < n; i++) {
      const a = base + (i / n) * Math.PI * 2 + rnd(-0.3, 0.3), d = i === 0 ? 0 : rnd(0.25, r * 0.75);
      this.tendril(V3(p.x + Math.cos(a) * d, p.y, p.z + Math.sin(a) * d), -a + Math.PI / 2, rnd(0.75, 1.15) * (enemy ? 1.1 : 1), i * 0.025, rnd(0.6, 0.85));
    }
    // torrões de terra, folhas soltas e esporos que sobem
    for (let i = 0; i < 10; i++) fx.P({ tex: 'smoke_04', p: p.clone(), v: V3(rnd(-2.5, 2.5), rnd(2, 4.5), rnd(-2.5, 2.5)), c: 0x2b2116, s0: 0.35, s1: 0.15, a0: 0.9, a1: 0, life: 0.6, g: 12, drag: 1, norm: true });
    for (let i = 0; i < 12; i++) fx.P({ tex: 'magic_04', p: p.clone().add(V3(rnd(-r, r) * 0.5, rnd(0.3, 1.2), rnd(-r, r) * 0.5)), v: V3(rnd(-1.5, 1.5), rnd(0.5, 2.5), rnd(-1.5, 1.5)), c: 0x5fcf78, s0: 0.3, s1: 0.2, a0: 1, a1: 0, life: rnd(0.8, 1.4), g: 1.2, drag: 2, vr: rnd(-6, 6), norm: true });
    for (let i = 0; i < 16; i++) fx.P({ tex: 'light_02', p: p.clone().add(V3(rnd(-r, r) * 0.6, rnd(0, 0.8), rnd(-r, r) * 0.6)), v: V3(rnd(-0.4, 0.4), rnd(0.8, 2.2), rnd(-0.4, 0.4)), c: enemy ? 0x7fe0a0 : MOON, s0: 0.28, s1: 0.04, a0: 1, a1: 0, life: rnd(0.9, 1.6), g: -0.4, drag: 0.8 });
    fx.flash(c1, enemy ? 5 : 7, p.clone().add(V3(0, 1, 0)), 0.45, 7);
  }

  /** Esporos subindo na área marcada antes da raiz sair. */
  warn(p: THREE.Vector3, r: number, enemy: boolean) {
    if (Math.random() < 0.35) this.fx.P({ tex: 'light_02', p: p.clone().add(V3(rnd(-r, r) * 0.7, 0.05, rnd(-r, r) * 0.7)), v: V3(0, rnd(0.6, 1.4), 0), c: enemy ? 0x5fd090 : MOON, s0: 0.2, s1: 0.03, a0: 1, a1: 0, life: 0.7, g: 0 });
  }

  /** Cipós enrolados em quem está preso (chamado todo quadro). */
  wrap(id: number, parent: THREE.Object3D | null, rooted: boolean, scale: number) {
    let w = this.wraps.get(id);
    if (!rooted || !parent) {
      if (w) { w.removeFromParent(); this.wraps.delete(id); }
      return;
    }
    if (!w) {
      w = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(this.wrapGeo, this.bark);
        m.rotation.y = (i / 3) * Math.PI * 2;
        m.scale.set(1, 0.7 + i * 0.25, 1);
        w.add(m);
        for (let k = 0; k < 3; k++) {
          const l = new THREE.Mesh(this.leafGeo, this.leafMat);
          const a = rnd(0, 6.28), y = rnd(0.2, 1.2);
          l.position.set(Math.cos(a) * 0.5, y, Math.sin(a) * 0.5);
          l.rotation.set(rnd(-1, 1), -a, rnd(-0.5, 0.5));
          w.add(l);
        }
      }
      w.userData.t = 0;
      this.wraps.set(id, w);
      parent.add(w);
    }
    w.userData.t += 1 / 60;
    const k = Math.min(1, w.userData.t / 0.2);
    const s = Math.max(0.6, scale);
    w.scale.set(s, s * k, s);
    w.rotation.y += 0.01;
    if (Math.random() < 0.06) this.fx.P({ tex: 'light_02', p: parent.getWorldPosition(new THREE.Vector3()).add(V3(rnd(-0.5, 0.5), rnd(0.3, 1.6), rnd(-0.5, 0.5))), v: V3(0, 0.8, 0), c: MOON, s0: 0.18, s1: 0.02, a0: 1, a1: 0, life: 0.8, g: 0 });
  }

  clear() { for (const w of this.wraps.values()) w.removeFromParent(); this.wraps.clear(); }
}
