// Visual do corpo a corpo (igual ao bloco "corpo a corpo" da demo de classes):
// rastro que segue a ponta da arma, impacto próprio de cada arma (corte, machadada que racha o chão, estocada,
// martelada, soco, chute, chave inglesa, garras), elemento da escola só no impacto, hitstop no finalizador,
// arma cravada no chão pulsando a escola e tremor de terra quando o martelo ou a espada caem no alvo.
import * as THREE from 'three';
import { SchoolId } from '../schools';
import { propClone } from './assets';
import { FxTex, rnd, SpellFx, V3 } from './spellfx';
import { runeImpactFx } from './movefx';
import { fxCols } from './schoolvis';

type V = THREE.Vector3;
const TEX: Record<SchoolId, FxTex> = { arcano: 'magic_02', fogo: 'fire_01', gelo: 'star_04', raio: 'spark_06', sombra: 'twirl_02', tempo: 'symbol_02', agua: 'drop', natureza: 'leaf', almas: 'flame_03' };
const at = (fx: SpellFx, t: number, fn: () => void) => (t <= 0 ? fn() : fx.task(t, undefined, fn));

export interface MeleeEv { kit: string; step: number; fin: boolean; hk: string; ts: number; f: number; face: number; r: number; n: number; far?: 1 }
export interface MeleeHero {
  /** mão (posição no mundo) */
  hand: (side?: 'r' | 'l') => V;
  /** peça da arma na mão (para o rastro seguir a ponta) */
  weapon: (side: 'r' | 'l') => THREE.Object3D | null;
}

// ---------- rastro: fita que segue a ponta da arma ----------
const TRV = 'attribute float a;attribute float w;varying float vA;varying float vW;void main(){vA=a;vW=w;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const TRF = 'uniform vec3 c1;uniform vec3 c2;uniform float o;varying float vA;varying float vW;void main(){vec3 c=mix(c1,c2,smoothstep(.45,1.,vW));float e=smoothstep(0.,.3,vW)*(.55+.45*vW);gl_FragColor=vec4(c,vA*e*o);}';
const TRN = 40;
interface Trail { mesh: THREE.Mesh; obj: THREE.Object3D; ax: 'x' | 'y' | 'z'; lo: number; hi: number; pts: { b: V; p: V; t: number }[]; until: number; life: number }

/** Ponta e base da peça pelo eixo mais comprido da caixa. */
function tipAxis(o: THREE.Object3D) {
  o.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), bb = new THREE.Box3();
  o.traverse(c => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    bb.union(m.geometry.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)));
  });
  const sz = bb.getSize(new THREE.Vector3());
  const ax: 'x' | 'y' | 'z' = sz.x > sz.y && sz.x > sz.z ? 'x' : sz.y > sz.z ? 'y' : 'z';
  // a ponta é o lado mais longe do cabo (a origem da peça fica na mão)
  const far = Math.abs(bb.max[ax]) > Math.abs(bb.min[ax]);
  return { ax, lo: far ? bb.max[ax] * 0.35 : bb.min[ax] * 0.35, hi: far ? bb.max[ax] : bb.min[ax] };
}

export class MeleeFx {
  private trails: Trail[] = [];
  private now = 0;
  private stuck: { o: THREE.Object3D; g: V; t: number; school: SchoolId } | null = null;

  constructor(private scene: THREE.Scene, private fx: SpellFx, private shake: (k: number) => void, private stop: (t: number) => void) {}

  private trail(obj: THREE.Object3D, school: SchoolId, dur: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRN * 6), 3));
    g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(TRN * 2), 1));
    g.setAttribute('w', new THREE.BufferAttribute(new Float32Array(TRN * 2), 1));
    const idx: number[] = [];
    for (let i = 0; i < TRN - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    const [c1, c2] = fxCols(school);
    const dark = school === 'sombra';
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: { c1: { value: new THREE.Color(dark ? 0x2a0850 : c1) }, c2: { value: new THREE.Color(dark ? 0xe01fa8 : c2).lerp(new THREE.Color(0xffffff), dark ? 0 : 0.45) }, o: { value: dark ? 0.85 : 0.9 } },
      vertexShader: TRV, fragmentShader: TRF,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false; mesh.renderOrder = 5;
    this.scene.add(mesh);
    const t = tipAxis(obj);
    this.trails.push({ mesh, obj, ...t, pts: [], until: this.now + dur, life: 0.17 });
  }

  update(dt: number) {
    this.now += dt;
    for (const t of this.trails) {
      if (t.until > this.now && t.obj.parent) {
        const b = V3(), p = V3();
        b[t.ax] = t.lo; p[t.ax] = t.hi;
        b.applyMatrix4(t.obj.matrixWorld); p.applyMatrix4(t.obj.matrixWorld);
        const L = t.pts[t.pts.length - 1];
        if (L) { const n = Math.min(6, Math.floor(L.p.distanceTo(p) / 0.12)); for (let i = 1; i <= n; i++) { const k = i / (n + 1); t.pts.push({ b: L.b.clone().lerp(b, k), p: L.p.clone().lerp(p, k), t: L.t + (this.now - L.t) * k }); } }
        t.pts.push({ b, p, t: this.now });
      }
      while (t.pts.length && this.now - t.pts[0].t > t.life) t.pts.shift();
      while (t.pts.length > TRN) t.pts.shift();
      const g = t.mesh.geometry, pa = g.attributes.position as THREE.BufferAttribute, aa = g.attributes.a as THREE.BufferAttribute, ww = g.attributes.w as THREE.BufferAttribute, n = t.pts.length;
      for (let i = 0; i < TRN; i++) {
        const q = t.pts[Math.min(i, n - 1)];
        if (!q) { aa.setX(i * 2, 0); aa.setX(i * 2 + 1, 0); continue; }
        const al = i < n ? Math.pow(Math.max(0, 1 - (this.now - q.t) / t.life), 1.6) : 0;
        pa.setXYZ(i * 2, q.b.x, q.b.y, q.b.z); pa.setXYZ(i * 2 + 1, q.p.x, q.p.y, q.p.z);
        aa.setX(i * 2, al); aa.setX(i * 2 + 1, al); ww.setX(i * 2, 0); ww.setX(i * 2 + 1, 1);
      }
      pa.needsUpdate = aa.needsUpdate = ww.needsUpdate = true;
      t.mesh.visible = n > 1;
    }
    for (const t of this.trails.filter(x => x.until < this.now && !x.pts.length)) { t.mesh.removeFromParent(); t.mesh.geometry.dispose(); (t.mesh.material as THREE.Material).dispose(); }
    this.trails = this.trails.filter(x => x.until >= this.now || x.pts.length);
    // espada cravada: pulsa a escola no chão
    const s = this.stuck;
    if (s) {
      s.t += dt;
      if (s.t > 0.7) {
        s.t = 0;
        const [c1] = fxCols(s.school);
        this.fx.D({ tex: 'circle_03', p: s.g.clone().setY(s.g.y + 0.08), c: c1, s0: 0.4, s1: 1.6, a0: 0.7, a1: 0, life: 0.7 });
        this.fx.P({ tex: TEX[s.school], p: s.g.clone().add(V3(rnd(-0.3, 0.3), 0.5, rnd(-0.3, 0.3))), v: V3(0, 1.4, 0), c: c1, s0: 0.5, s1: 0, life: 0.7 });
      }
    }
  }

  /** Golpe do combo: rastro na arma e impacto no tempo certo do clipe. */
  hit(e: MeleeEv, hero: MeleeHero, school: SchoolId, from: V, g: V) {
    const dur = 1.05 / e.ts, tHit = e.f * dur;
    const sides: ('r' | 'l')[] = e.hk === 'x2' || e.hk === 'stab2' || e.hk === 'claw' || e.hk === 'pounce' ? ['r', 'l'] : e.kit === 'chave' || e.kit === 'escudo' ? ['l'] : ['r'];
    if (!['punch', 'kick', 'hthrow'].includes(e.hk)) for (const sd of sides) { const w = hero.weapon(sd); if (w) at(this.fx, Math.max(0, tHit - 0.22), () => this.trail(w, school, 0.3)); }
    if (e.hk === 'hthrow') return; // o arremesso tem o próprio visual (arma voando)
    at(this.fx, tHit, () => this.impact(e, hero, school, from, g));
  }

  private impact(e: MeleeEv, hero: MeleeHero, school: SchoolId, from: V, g: V) {
    const fx = this.fx, [c1, c2] = fxCols(school), dir = g.clone().sub(from).setY(0).normalize();
    const chest = g.clone().setY(g.y + 1);
    if (e.n > 0 || e.fin) { this.stop(e.fin ? 0.13 : 0.055); this.shake(e.fin ? 0.3 : 0.1); }
    const cut = (a: number, c: number, R: number) => {
      // meia-lua inclinada pelo ângulo do golpe
      const right = V3(-dir.z, 0, dir.x), up = V3(0, 1, 0).applyAxisAngle(dir, a);
      for (let i = 0; i < 16; i++) {
        const k = -1 + (i / 15) * 2, q = chest.clone().addScaledVector(dir, -0.35 + (1 - k * k) * 0.25).addScaledVector(right, k * R * 0.45).addScaledVector(up, -k * R * 0.12 * Math.sign(a || 1));
        at(fx, i * 0.006, () => { fx.P({ tex: 'trace_03', p: q, c, s0: 1, s1: 0.12, life: 0.26, rot: Math.atan2(right.z, right.x) + a }); });
      }
    };
    const wave = (p: V, R: number) => fx.D({ tex: 'circle_03', p: p.clone().setY(p.y + 0.08), c: c1, s0: 0.3, s1: R * 2, a0: 0.8, a1: 0, life: 0.45 });
    const elem = (p: V, big = false) => { for (let i = 0; i < (big ? 10 : 5); i++) fx.P({ tex: TEX[school], p: p.clone().add(V3(rnd(-0.3, 0.3), rnd(0.2, 1), rnd(-0.3, 0.3))), v: V3(rnd(-2, 2), rnd(1, 3), rnd(-2, 2)), c: i % 2 ? c1 : c2, s0: big ? 0.8 : 0.55, s1: 0, life: 0.5, g: 3 }); };
    const ring = (c: number, R: number, six = false) => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(R, 0.05, 6, six ? 6 : 32), new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: school === 'sombra' ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false }));
      r.position.copy(chest).addScaledVector(dir, -0.3); r.quaternion.setFromUnitVectors(V3(0, 0, 1), dir); this.scene.add(r);
      fx.task(0.28, lt => { r.scale.setScalar(1 + lt * 5.5); r.rotation.z += six ? 0.2 : 0; (r.material as THREE.MeshBasicMaterial).opacity = 1 - lt / 0.28; }, () => { r.removeFromParent(); r.geometry.dispose(); (r.material as THREE.Material).dispose(); });
    };
    const ray = (a: V, b: V, c: number, w: number) => fx.bolt(a, b, c, w, 0.22, 0);
    switch (e.hk) {
      case 'arc': cut(-0.6, c1, 2.6); break;
      case 'claw': for (let i = 0; i < 3; i++) at(fx, i * 0.03, () => cut(e.step % 2 ? 0.7 : -0.7, i % 2 ? c2 : c1, 1.6 + i * 0.2)); break;
      case 'x2': cut(-0.55, c1, 1.9); at(fx, 0.05, () => cut(0.55, c2, 1.9)); break;
      case 'chop': cut(1.4, c1, 2.4); wave(g, 1.4); runeImpactFx(fx, school, g, 1.6, false, true); break;
      case 'smash': wave(g, 1.8); runeImpactFx(fx, school, g, 2, false, true); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; elem(g.clone().add(V3(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9))); } break;
      case 'cleave':
        cut(1.5, c1, 3.2); wave(g, 2.2); runeImpactFx(fx, school, g, 3, false, false);
        for (let i = 0; i < 6; i++) { const q = from.clone().lerp(g, 0.4 + i * 0.22); at(fx, i * 0.035, () => { fx.D({ tex: 'scorch_02', p: q.clone().setY(q.y + 0.072), c: 0x2a1a10, s0: 0.7, s1: 0.9, a0: 0.8, a1: 0, life: 1.6, norm: true }); elem(q); }); }
        break;
      case 'fissure': {
        cut(1.5, c1, 3); wave(g, 2.6); runeImpactFx(fx, school, g, 3, false, false);
        for (let i = 0; i < 9; i++) { const q = from.clone().addScaledVector(dir, 0.8 + i * 0.52); at(fx, i * 0.04, () => { fx.D({ tex: 'scorch_02', p: q.clone().setY(g.y + 0.072), c: 0x1a0e08, s0: 0.55, s1: 0.8, a0: 0.9, a1: 0, life: 2, norm: true }); elem(q.clone().setY(g.y), i % 3 === 0); }); }
        break;
      }
      case 'thrust': case 'stab2': { const a = hero.hand('r'), b = chest.clone().addScaledVector(dir, 1.2); ray(a, b, c1, 0.05); ray(a, b, 0xffffff, 0.02); fx.burst(chest, 12, c2, 'spark_05', 5, 0.3); break; }
      case 'lunge': { const a = from.clone().setY(from.y + 1), b = chest.clone().addScaledVector(dir, 3.2); ray(a, b, c1, 0.08); ray(a, b, 0xffffff, 0.03); for (let i = 0; i < 6; i++) at(fx, i * 0.03, () => elem(g.clone().addScaledVector(dir, -0.6 + i * 0.7))); break; }
      case 'sweep': cut(0.05, c1, 3.6); cut(0.05, 0xffffff, 2.2); break;
      case 'bash': ring(c1, 0.4); fx.burst(chest, e.fin ? 12 : 6, 0xfff2b0, 'star_06', 3, 0.4); break;
      case 'punch': ring(c1, 0.3); fx.P({ tex: 'star_06', p: chest.clone().addScaledVector(dir, -0.25), c: 0xffffff, s0: 0.9, s1: 0.2, a0: 1, a1: 0, life: 0.14 }); break;
      case 'kick': ring(c1, 0.5); fx.P({ tex: 'star_06', p: chest.clone().addScaledVector(dir, -0.25), c: 0xffffff, s0: 1.4, s1: 0.2, a0: 1, a1: 0, life: 0.18 }); fx.burst(g.clone().setY(g.y + 0.2), 8, 0xb8a890, 'smoke_04', 2, 0.6); break;
      case 'wrench': ring(0xffd27a, 0.32, true); fx.burst(chest, 12, 0xffe08a, 'spark_05', 5, 0.3); break;
      case 'pounce': cut(-0.6, c1, 2.2); at(fx, 0.05, () => cut(0.6, c2, 2.2)); wave(g, 1.6); break;
    }
    // elemento da escola só no impacto
    elem(chest, e.fin);
    fx.flash(c1, e.fin ? 10 : 5, chest, 0.2, 6);
  }

  /** Arremesso pesado chegando no alvo: tremor de terra na cor da escola. */
  quake(g: V, r: number, school: SchoolId) {
    const [c1, c2] = fxCols(school);
    this.stop(0.1); this.shake(0.35);
    runeImpactFx(this.fx, school, g, r * 1.4, false, false);
    for (let k = 0; k < 3; k++) at(this.fx, k * 0.12, () => this.fx.D({ tex: 'circle_03', p: g.clone().setY(g.y + 0.08), c: k % 2 ? c2 : c1, s0: 0.4, s1: r * 2.4, a0: 0.8 - k * 0.2, a1: 0, life: 0.6 }));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; this.fx.P({ tex: TEX[school], p: g.clone().add(V3(Math.cos(a) * r * 0.6, 0.3, Math.sin(a) * r * 0.6)), v: V3(Math.cos(a) * 2, 3, Math.sin(a) * 2), c: i % 2 ? c1 : c2, s0: 0.8, s1: 0, life: 0.6, g: 5 }); }
  }

  /** Espada cravada no chão até o herói passar por cima. */
  drop(g: V, face: number, school: SchoolId, model: string) {
    this.pickup();
    const o = propClone(model);
    o.scale.setScalar(1.3);
    // ponta para baixo, inclinada para trás do arremesso
    o.position.copy(g).setY(g.y + 0.62);
    o.rotation.set(0, -face + Math.PI / 2, 0);
    o.rotateX(Math.PI * 0.92);
    this.scene.add(o);
    this.stuck = { o, g: g.clone(), t: 0, school };
    this.fx.burst(g.clone().setY(g.y + 0.2), 14, 0xb8a890, 'smoke_04', 3, 0.6);
  }

  pickup(g?: V, school?: SchoolId) {
    if (this.stuck) { this.stuck.o.removeFromParent(); this.stuck = null; }
    if (g && school) { const [c1] = fxCols(school); this.fx.burst(g.clone().setY(g.y + 1.1), 10, c1, 'spark_05', 2.5, 0.3); this.fx.flash(c1, 4, g.clone().setY(g.y + 1.1), 0.2, 4); }
  }
}
