import * as THREE from 'three';
import { ClassId } from '../classes';
import { SchoolId } from '../schools';
import { fxTex, rnd, SpellFx } from './spellfx';
import { fxCols } from './schoolvis';

/**
 * Herói parado, igual à demo de classes:
 * 1) assinatura da CLASSE: um brilho único em peças do próprio boneco (máscara, chifres, coroa, aljava...)
 *    e poucas partículas próprias (fogo nos pés do Necromante, chi do Monge, bafo do Licantropo...);
 * 2) aura da ESCOLA: só a partícula indicadora (aros do Arcano, faíscas de carvão do Fogo, relógios do Tempo...).
 * Leve: peças fixas sem luz, poucas partículas por segundo.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const addMat = (c: number, o = 0.85, map: THREE.Texture | null = null) =>
  new THREE.MeshBasicMaterial({ color: c, map, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const spr = (c: number, s: number, o = 0.85) => {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex.light_02, color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.scale.setScalar(s);
  return m;
};

/** Mostrador de relógio (o mesmo desenho da demo), para a aura do Tempo. */
let clockTex: THREE.Texture | null = null;
function clock() {
  if (clockTex) return clockTex;
  const n = 256, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const x = cv.getContext('2d')!;
  x.translate(n / 2, n / 2); x.strokeStyle = '#fff'; x.fillStyle = '#fff';
  x.lineWidth = 5; x.beginPath(); x.arc(0, 0, n * 0.47, 0, 7); x.stroke();
  x.lineWidth = 2; x.beginPath(); x.arc(0, 0, n * 0.38, 0, 7); x.stroke();
  x.font = '700 24px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 60; i++) { x.save(); x.rotate((i / 60) * 6.283); x.fillRect(-1, -n * 0.47, i % 5 ? 2 : 4, i % 5 ? 8 : 16); x.restore(); }
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = (i / 12) * 6.283; x.fillText(t, Math.sin(a) * n * 0.31, -Math.cos(a) * n * 0.31); });
  x.beginPath(); x.arc(0, 0, 6, 0, 7); x.fill();
  clockTex = new THREE.CanvasTexture(cv); clockTex.colorSpace = THREE.SRGBColorSpace;
  return clockTex;
}

/** Orbe de cristal da Ilusionista (feito à mão, igual à demo): garras de metal, esfera de vidro e miolo. */
export function crystalOrb() {
  const g = new THREE.Group();
  const met = new THREE.MeshStandardMaterial({ color: 0x8a8fa8, metalness: 0.8, roughness: 0.35 });
  for (let i = 0; i < 3; i++) {
    const cl = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.16, 6), met), a = (i / 3) * 6.283;
    cl.position.set(Math.cos(a) * 0.08, 0.12, Math.sin(a) * 0.08); cl.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(cl);
  }
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.55, metalness: 0.2, roughness: 0.05 }));
  orb.position.y = 0.24; orb.name = 'orb'; g.add(orb);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6 }));
  core.position.y = 0.24; core.name = 'orbCore'; g.add(core);
  g.scale.setScalar(1.7);
  return g;
}

/**
 * Casca brilhante: copia os triângulos de uma malha com esqueleto (no espaço do osso que a move)
 * e desenha por cima, aditiva. Serve para acender só uma parte (chifres, flechas, máscara, coroa).
 */
function shell(mesh: THREE.SkinnedMesh | null, keep?: (p: THREE.Vector3) => boolean) {
  if (!mesh?.isSkinnedMesh) return null;
  const g = mesh.geometry, P = g.attributes.position, NO = g.attributes.normal, I = g.index, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  if (!P || !NO || !SI || !SW) return null;
  const cnt = new Map<number, number>();
  for (let i = 0; i < P.count; i += 7) for (let j = 0; j < 4; j++) if (SW.getComponent(i, j) > 0.5) { const b = SI.getComponent(i, j); cnt.set(b, (cnt.get(b) ?? 0) + 1); }
  const bi = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const sk = mesh.skeleton, bone = bi != null ? sk.bones[bi] : null;
  if (!bone) return null;
  const M = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[bi!], mesh.bindMatrix), N = new THREE.Matrix3().getNormalMatrix(M);
  const n = I ? I.count : P.count, pos: number[] = [], v = [V(), V(), V()], w = [V(), V(), V()], ce = V();
  for (let t = 0; t < n; t += 3) {
    ce.set(0, 0, 0);
    for (let k = 0; k < 3; k++) {
      const i = I ? I.getX(t + k) : t + k;
      v[k].fromBufferAttribute(P, i).applyMatrix4(M); w[k].fromBufferAttribute(NO, i).applyMatrix3(N).normalize();
      ce.addScaledVector(v[k], 1 / 3);
    }
    if (keep && !keep(ce)) continue;
    for (let k = 0; k < 3; k++) { const q = v[k].clone().addScaledVector(w[k], 0.012); pos.push(q.x, q.y, q.z); }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const sh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  sh.renderOrder = 3; bone.add(sh);
  return sh;
}

type Role = 'shell' | 'tipGlow' | 'halo' | 'haloGlow' | 'rect' | 'rectW' | 'chi' | 'blood' | 'bloodGlow' | 'footGlow'
  | 'hoop' | 'geo' | 'geoRing' | 'clock' | 'bub';
interface Part { o: THREE.Object3D; r: Role; i: number; k: number; t: number; follow: boolean }
interface Glow { m: THREE.MeshStandardMaterial; k: number; armor?: boolean }

/** Tudo que o herói mostra parado: brilho da classe e aura da escola. */
export class ClassRig {
  /** Peças que acompanham o herói (filho da raiz do boneco). */
  obj = new THREE.Group();
  private school = new THREE.Group();
  private cls: ClassId;
  private sk: SchoolId = 'arcano';
  private parts: Part[] = [];
  private sparts: Part[] = [];
  private glows: Glow[] = [];
  private bolts: { m: THREE.Mesh; a: number }[] = [];
  private c1 = 0xffffff; private c2 = 0xffffff;
  private vis = 1; private acc = 0; private sacc = 0;

  constructor(cls: ClassId, root: THREE.Object3D, school: SchoolId, armor: number) {
    this.cls = cls;
    this.obj.add(this.school);
    const find = (re: RegExp) => { let m: THREE.Mesh | null = null; root.traverse(o => { if (!m && (o as THREE.Mesh).isMesh && re.test(o.name)) m = o as THREE.Mesh; }); return m as THREE.Mesh | null; };
    const slot = (re: RegExp) => { let s: THREE.Object3D | null = null; root.traverse(o => { if (!s && re.test(o.name)) s = o; }); return s as THREE.Object3D | null; };
    const emit = (m: THREE.Mesh | null, k: number) => { if (!m) return; const mat = m.material as THREE.MeshStandardMaterial; if (!mat.emissive) return; mat.emissiveIntensity = k; this.glows.push({ m: mat, k }); };
    const add = (o: THREE.Object3D, r: Role, i = 0, k = 1, follow = true) => { if (follow) this.obj.add(o); this.parts.push({ o, r, i, k, t: 0, follow }); return o; };
    const sh = (m: THREE.Mesh | null, o: number, keep?: (p: THREE.Vector3) => boolean) => { const s = shell(m as THREE.SkinnedMesh | null, keep); if (s) add(s, 'shell', 0, o, false); return s; };
    switch (cls) {
      case 'patrulheiro': { // aljava: flechas acesas e um brilho na ponta
        const q = find(/_Quiver$/); emit(q, 0.35);
        const s = sh(q, 0.9, p => p.y > 0.35);
        if (s) { s.geometry.computeBoundingBox(); const g = spr(0xffffff, 0.45, 0.6); s.geometry.boundingBox!.getCenter(g.position); g.position.y = s.geometry.boundingBox!.max.y; s.parent!.add(g); add(g, 'tipGlow', 0, 1, false); }
        break;
      }
      case 'ladino': { const m = find(/_Mask$/); emit(m, 0.6); sh(m, 0.35); break; }
      case 'druida': sh(find(/_Head$/), 0.6, p => Math.abs(p.x) > 0.47); break; // chifres
      case 'necromante': { // coroa discreta + fogo nos pés (pouco brilho: precisa ler o boneco)
        const m = find(/_Crown$/); emit(m, 0.3); sh(m, 0.16);
        const fg = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), addMat(0xffffff, 0.16, fxTex.light_02));
        fg.scale.setScalar(0.8); fg.rotation.x = -Math.PI / 2; fg.position.y = 0.06; add(fg, 'footGlow');
        break;
      }
      case 'guardiao': { // auréola na cor da magia; escudo na cor da armadura
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.028, 8, 40), addMat(0xffffff, 0.9));
        ring.rotation.x = Math.PI / 2; add(ring, 'halo');
        add(spr(0xffffff, 0.9, 0.35), 'haloGlow');
        const h = slot(/handslot.?l/i);
        h?.traverse(o => { const mm = o as THREE.Mesh; if (!mm.isMesh || (o as THREE.Sprite).isSprite) return; const m = (mm.material as THREE.MeshStandardMaterial).clone(); m.emissiveIntensity = 0.55; mm.material = m; this.glows.push({ m, k: 0.55, armor: true }); });
        break;
      }
      case 'ilusionista': { // orbe de cristal aceso + retângulos girando
        const h = slot(/handslot.?r/i);
        h?.traverse(o => { if (o.name === 'orb' || o.name === 'orbCore') { const mm = o as THREE.Mesh; const m = (mm.material as THREE.MeshStandardMaterial).clone(); mm.material = m; this.glows.push({ m, k: o.name === 'orb' ? 0.9 : 1.4 }); } });
        for (let i = 0; i < 4; i++) add(new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.22), addMat(0xffffff, 0.75)), i % 2 ? 'rectW' : 'rect', i);
        break;
      }
      case 'monge': for (let i = 0; i < 2; i++) add(spr(0xffffff, 0.45, 0.7), 'chi', i); break;
      case 'vampiro': { // uma bola de sangue flutuando ao lado
        add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), new THREE.MeshStandardMaterial({ color: 0x9a0a1c, emissive: 0x8a0014, emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.3 })), 'blood');
        add(spr(0xc8102e, 0.75, 0.8), 'bloodGlow');
        break;
      }
    }
    this.setSchool(school, armor);
  }

  /** Cor própria para a aura (inimigos pintados): troca a cor da escola por outra. */
  tint(c: number, c2?: number) { this.c1 = c; this.c2 = c2 ?? new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.35).getHex(); for (const g of this.glows) if (!g.armor) g.m.emissive.setHex(c); }

  /** Troca a cor dos brilhos e monta as peças da aura da escola. */
  setSchool(s: SchoolId, armor: number) {
    const [c1, c2] = fxCols(s);
    this.c1 = c1; this.c2 = c2;
    for (const g of this.glows) g.m.emissive.setHex(g.armor ? armor : c1);
    if (s === this.sk && this.sparts.length + this.bolts.length) return;
    this.sk = s;
    for (const p of this.sparts) { p.o.removeFromParent(); (p.o as THREE.Mesh).geometry?.dispose(); }
    for (const b of this.bolts) { b.m.removeFromParent(); b.m.geometry.dispose(); }
    this.sparts = []; this.bolts = [];
    const add = (o: THREE.Object3D, r: Role, i = 0, k = 1) => { this.school.add(o); this.sparts.push({ o, r, i, k, t: Math.random(), follow: true }); return o; };
    if (s === 'arcano') {
      for (let i = 0; i < 2; i++) { const h = add(new THREE.Mesh(new THREE.TorusGeometry(0.62 + i * 0.12, 0.022, 6, 48), addMat(0xffffff, 0.8)), 'hoop', i); h.rotation.order = 'YXZ'; }
      for (let i = 0; i < 3; i++) {
        add(new THREE.Mesh(i % 2 ? new THREE.OctahedronGeometry(0.09) : new THREE.TetrahedronGeometry(0.1), new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })), 'geo', i);
        add(new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.008, 4, 28), addMat(0xffffff, 0.75)), 'geoRing', i);
      }
    }
    if (s === 'tempo') { add(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), addMat(0xffffff, 0.6, clock())), 'clock', 0, 1); add(new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), addMat(0xffffff, 0.5, clock())), 'clock', 1, -1.6); }
    if (s === 'agua') for (let i = 0; i < 3; i++) add(new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex.bubble, transparent: true, opacity: 0.9, depthWrite: false })), 'bub', i);
    if (s === 'raio') for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
      m.renderOrder = 5; m.frustumCulled = false; this.school.add(m); this.bolts.push({ m, a: 0 });
    }
  }

  /**
   * Um quadro. `base` = pés do herói no mundo; `hand` = mão (para as faíscas do Engenheiro).
   * As peças que giram em volta somem quando o herói anda; o brilho no corpo fica sempre.
   */
  update(t: number, dt: number, idle: boolean, fx: SpellFx | null, base: THREE.Vector3, hand: (s: 'r' | 'l') => THREE.Vector3, form = false) {
    this.vis += ((idle ? 1 : 0) - this.vis) * Math.min(1, dt * 5);
    this.school.visible = this.vis > 0.02;
    const c = this.c1, c2 = this.c2, T = t;
    for (const g of this.glows) g.m.emissiveIntensity = g.k * (0.8 + 0.2 * Math.sin(T * 3));
    const fade = (m: THREE.Material, o: number) => { (m as THREE.MeshBasicMaterial).opacity = o; };
    this.parts.forEach((p, i) => {
      const o = p.o, m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial;
      switch (p.r) {
        case 'shell': m.color.setHex(c); fade(m, p.k * (0.75 + 0.25 * Math.sin(T * 3 + i))); break;
        case 'tipGlow': m.color.setHex(c); fade(m, 0.45 + 0.15 * Math.sin(T * 5)); break;
        case 'footGlow': m.color.setHex(c); fade(m, 0.16 + 0.05 * Math.sin(T * 7) + 0.03 * Math.sin(T * 13)); break;
        case 'halo': m.color.setHex(c); o.position.y = 2.62 + Math.sin(T * 2) * 0.04; break;
        case 'haloGlow': m.color.setHex(c); o.position.y = 2.62 + Math.sin(T * 2) * 0.04; fade(m, 0.3 + 0.1 * Math.sin(T * 4)); break;
        case 'rect': case 'rectW': {
          if (p.r === 'rect') m.color.setHex(c);
          const a = T * 2 + p.i * 1.571, tilt = ((p.i % 3) - 1) * 0.9, x = Math.cos(a) * 0.8, z = Math.sin(a) * 0.8;
          o.position.set(x, 1.1 + z * Math.sin(tilt) * 0.5, z * Math.cos(tilt)); o.rotation.set(0, -a, T * 3 + p.i);
          fade(m, 0.75 * this.vis); break;
        }
        case 'chi': { m.color.setHex(c); const a = T * 0.4 + p.i * Math.PI; o.position.set(Math.cos(a) * 0.55, 1 + Math.sin(T * 1.6 + p.i * Math.PI) * 0.18, Math.sin(a) * 0.55); fade(m, 0.7 * this.vis); break; }
        case 'blood': case 'bloodGlow': o.position.set(0.62, 1.35 + Math.sin(T * 1.8) * 0.07, 0.05); if (p.r === 'bloodGlow') o.scale.setScalar(0.7 + 0.1 * Math.sin(T * 5)); break;
      }
    });
    for (const p of this.sparts) {
      const o = p.o, m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial;
      switch (p.r) {
        case 'hoop': m.color.setHex(p.i ? c2 : c); o.position.y = 1 + p.i * 0.15; o.rotation.set(Math.PI / 2 + Math.sin(T * 0.8 + p.i * 2) * 0.28, T * (p.i ? -0.7 : 0.5), Math.cos(T * 0.6 + p.i) * 0.3); fade(m, 0.8 * this.vis); break;
        case 'geo': case 'geoRing': {
          const a = T * 0.9 + p.i * 2.094; o.position.set(Math.cos(a) * 0.75, 1.25 + Math.sin(T * 1.7 + p.i * 2) * 0.25, Math.sin(a) * 0.75);
          if (p.r === 'geo') { m.color.setHex(c); o.rotation.set(T * 1.3, T * 1.7 + p.i, 0); fade(m, 0.9 * this.vis); } else { m.color.setHex(c2); o.rotation.set(T * 2 + p.i, T * 1.1, 0); fade(m, 0.75 * this.vis); }
          break;
        }
        case 'clock': m.color.setHex(p.k > 0 ? c : c2); o.rotation.set(-Math.PI / 2, 0, T * 0.6 * p.k); o.position.y = 0.95 + (p.k > 0 ? 0 : 0.06); fade(m, ((p.k > 0 ? 0.5 : 0.42) + 0.08 * Math.sin(T * 3)) * this.vis); break;
        case 'bub': {
          const a = p.i * 2.094 + T * 0.35;
          o.position.set(Math.cos(a) * 0.7, 0.9 + Math.sin(T * 1.3 + p.i * 2) * 0.18 + p.i * 0.28, Math.sin(a) * 0.7);
          (o as THREE.Sprite).material.color.setHex(c).lerp(new THREE.Color(0xffffff), 0.25);
          o.scale.setScalar(0.46 + 0.04 * Math.sin(T * 4 + p.i)); fade((o as THREE.Sprite).material, 0.9 * this.vis);
          if (fx && idle && Math.random() < dt * 1.6) { const w = o.getWorldPosition(V()); fx.P({ tex: 'drop', norm: true, p: w.add(V(rnd(-0.04, 0.04), -0.17, rnd(-0.04, 0.04))), v: V(0, -0.3, 0), g: 6, c: Math.random() < 0.5 ? c : c2, s0: 0.07, s1: 0.05, a0: 0.9, a1: 0.4, life: 0.45 }, true); }
          break;
        }
      }
    }
    for (const b of this.bolts) if (b.a > 0) { b.a -= dt * 2.5; (b.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, b.a) * this.vis; }
    if (!fx || dt <= 0) return;
    // partículas: poucas por segundo; andando, metade
    const k = idle ? 1 : 0.5;
    this.acc += dt; this.sacc += dt;
    if (this.acc >= 0.1) { const st = this.acc * k; this.acc = 0; this.classParts(fx, st, base, hand, form, T); }
    if (this.sacc >= 0.1) { const st = this.sacc * k; this.sacc = 0; this.schoolParts(fx, st, base, T); }
  }

  private classParts(fx: SpellFx, st: number, hp: THREE.Vector3, hand: (s: 'r' | 'l') => THREE.Vector3, wolf: boolean, T: number) {
    const c = this.c1, R = rnd, ring = (r0: number, r1: number, y0: number, y1: number) => { const a = R(0, 6.28), r = R(r0, r1); return hp.clone().add(V(Math.cos(a) * r, R(y0, y1), Math.sin(a) * r)); };
    switch (this.cls) {
      case 'cavaleiro': if (Math.random() < st * 3.5) fx.P({ tex: 'sparkle', p: ring(0.5, 0.8, 0.3, 1.8), v: V(0, R(0.1, 0.3), 0), c: Math.random() < 0.5 ? c : 0xffffff, s0: 0.13, s1: 0, a0: 0.95, a1: 0, life: 1.1 }, true); break;
      case 'necromante': {
        const q = ring(0.1, 0.4, 0.05, 0.15);
        fx.P({ tex: 'flame_03', p: q, v: V(R(-0.05, 0.05), R(0.6, 1), R(-0.05, 0.05)), c, s0: R(0.32, 0.45), s1: 0.06, a0: 0.5, a1: 0, life: R(0.55, 0.8), rot: R(-0.25, 0.25) }, true);
        fx.P({ tex: 'flame_03', p: q.clone().add(V(0, 0.05, 0)), v: V(0, R(0.7, 1.1), 0), c: new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.45).getHex(), s0: R(0.14, 0.2), s1: 0.03, a0: 0.55, a1: 0, life: R(0.35, 0.5) }, true);
        break;
      }
      case 'licantropo':
        if (Math.random() < st * 4) fx.P({ tex: 'smoke_04', norm: true, p: hp.clone().add(V(R(-0.1, 0.1), wolf ? 1.3 : 1.55, R(-0.1, 0.1))), v: V(R(-0.2, 0.2), 0.25, R(-0.2, 0.2)), c: 0xb8bcc4, s0: 0.12, s1: 0.45, a0: 0.35, a1: 0, life: 0.9 }, true);
        if (Math.random() < st * 1.4) {
          const a = R(0, 6.28), r = R(0.9, 1.2), p = hp.clone().add(V(Math.cos(a) * r, R(0.35, 0.6), Math.sin(a) * r)), sd = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.07);
          for (const s of [1, -1]) fx.P({ tex: 'light_02', p: p.clone().addScaledVector(sd, s), c: 0xff2a1a, s0: 0.14, s1: 0.1, a0: 1, a1: 0, life: 0.7 }, true);
        }
        break;
      case 'monge': if (Math.random() < st * 0.7) fx.D({ tex: 'circle_05', p: hp.clone().setY(0), y: 0.07, c: 0xffd8a0, s0: 0.6, s1: 2.6, a0: 0.45, a1: 0, life: 1.4 }); break;
      case 'engenheiro': {
        if (Math.random() < st * 3) { const h = hand('l'); for (let j = 0; j < 3; j++) fx.P({ tex: 'spark_05', p: h.clone(), v: V(R(-1.2, 1.2), R(0.6, 1.8), R(-1.2, 1.2)), g: 7, c: j ? 0xffb040 : 0xfff0c0, s0: 0.1, s1: 0.02, a0: 1, a1: 0, life: 0.5 }, true); }
        if (Math.random() < st) fx.P({ tex: 'smoke_04', norm: true, p: hp.clone().add(V(R(-0.2, 0.2), 1.5, R(-0.2, 0.2))), v: V(0, 0.5, 0), c: 0xd8dce0, s0: 0.15, s1: 0.5, a0: 0.3, a1: 0, life: 1 }, true);
        break;
      }
    }
    void T;
  }

  private schoolParts(fx: SpellFx, st: number, hp: THREE.Vector3, T: number) {
    const c = this.c1, c2 = this.c2, R = rnd, ring = (r0: number, r1: number, y0: number, y1: number) => { const a = R(0, 6.28), r = R(r0, r1); return hp.clone().add(V(Math.cos(a) * r, R(y0, y1), Math.sin(a) * r)); };
    const soft = this.cls === 'necromante' || this.cls === 'licantropo'; // aura mais fraca: não pode apagar o boneco
    switch (this.sk) {
      case 'fogo': { const n = Math.random() < st * 9 ? 3 : 2; for (let j = 0; j < n; j++) fx.P({ tex: 'ember', p: ring(0.35, 0.8, 0.2, 1.6), v: V(R(-0.12, 0.12), R(0.25, 0.6), R(-0.12, 0.12)), c: [0xff8a1a, 0xffc23a, 0xff4a10][j % 3], s0: R(0.09, 0.13), s1: 0.01, a0: 1, a1: 0, life: R(1.2, 1.8), vr: R(-2, 2) }, true); break; }
      case 'gelo': { const n = Math.random() < st * 8 ? 2 : 1; for (let j = 0; j < n; j++) fx.P({ tex: 'flake', p: ring(0.4, 0.8, 0.8, 1.9), v: V(R(-0.12, 0.12), R(-0.35, -0.2), R(-0.12, 0.12)), c: Math.random() < 0.5 ? 0xbfe8ff : c, s0: R(0.17, 0.22), s1: 0.08, a0: 0.9, a1: 0, life: R(1.6, 2.2), vr: R(-1.2, 1.2) }, true); break; }
      case 'raio': {
        if (Math.random() < st * 5) {
          const b = this.bolts.find(x => x.a <= 0);
          if (b) {
            const a0 = R(0, 6.28), A = V(Math.cos(a0) * 0.6, R(0.4, 1.6), Math.sin(a0) * 0.6), B = V(-A.x, R(0.4, 1.6), -A.z), pts: THREE.Vector3[] = [];
            for (let i = 0; i < 10; i++) { const p = A.clone().lerp(B, i / 9); if (i && i < 9) p.add(V(R(-0.09, 0.09), R(-0.09, 0.09), R(-0.09, 0.09))); pts.push(p); }
            b.m.geometry.dispose(); b.m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.012, 3);
            (b.m.material as THREE.MeshBasicMaterial).color.setHex(Math.random() < 0.5 ? 0x4a8cff : 0xffe04a); b.a = 1;
          }
        }
        break;
      }
      case 'sombra': {
        for (let j = 0; j < (soft ? 1 : 2); j++) fx.P({ tex: 'flame_03', p: ring(0.15, 0.55, 0.05, 0.3), v: V(R(-0.05, 0.05), R(0.45, 0.8), R(-0.05, 0.05)), c: j ? 0x7a1fe0 : 0xc060ff, s0: R(0.42, 0.58), s1: 0.05, a0: 0.7, a1: 0, life: R(0.5, 0.75), rot: R(-0.25, 0.25) }, true);
        if (Math.random() < st * 5) fx.P({ tex: 'smoke_04', norm: true, p: ring(0.2, 0.6, 0.1, 0.6), v: V(R(-0.1, 0.1), R(0.3, 0.55), R(-0.1, 0.1)), c: Math.random() < 0.5 ? 0x3a0a80 : 0x14061e, s0: 0.35, s1: 0.85, a0: 0.4, a1: 0, life: 1.4 }, true);
        break;
      }
      case 'natureza': {
        const a = T * 2.2, y = 0.35 + ((T * 0.25) % 1) * 1.5;
        fx.P({ tex: 'leaf', norm: true, p: hp.clone().add(V(Math.cos(a) * 0.7, y, Math.sin(a) * 0.7)), v: V(-Math.sin(a) * 0.5, 0.05, Math.cos(a) * 0.5), c: Math.random() < 0.6 ? c : c2, s0: 0.17, s1: 0.12, a0: 0.95, a1: 0, life: 1.1, vr: 3 }, true);
        if (Math.random() < st * 2) fx.P({ tex: 'leaf', norm: true, p: ring(0.3, 0.8, 1.6, 2), v: V(R(-0.3, 0.3), -0.35, R(-0.3, 0.3)), c: Math.random() < 0.6 ? c : c2, s0: 0.13, s1: 0.1, a0: 0.9, a1: 0, life: 2, vr: 2 }, true);
        break;
      }
      case 'almas': {
        const G = [0x1fd04a, 0x6ad81e, 0x2cff5e, 0xb6ff3a, 0x0a8a2a];
        for (let j = 0; j < (soft ? 1 : 3); j++) fx.P({ tex: 'flame_03', p: ring(0.15, 0.6, 0.05, 0.4), v: V(R(-0.05, 0.05), R(0.5, 0.85), R(-0.05, 0.05)), c: G[Math.floor(R(0, 5))], s0: R(0.35, 0.55), s1: 0.04, a0: 0.8, a1: 0, life: R(0.5, 0.8), rot: R(-0.25, 0.25) }, true);
        break;
      }
    }
  }

  dispose() { this.obj.removeFromParent(); for (const p of this.parts) if (!p.follow) p.o.removeFromParent(); }
}

