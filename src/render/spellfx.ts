// Motor de efeitos das magias: partículas com textura (uma chamada de desenho por textura),
// marcas no chão, raios em zigue-zague, cristais de gelo e luzes rápidas.
// Texturas: Kenney Particle Pack (CC0), em public/assets/fx.
import * as THREE from 'three';

export type FxTex = 'magic_02' | 'magic_04' | 'symbol_02' | 'circle_05' | 'circle_03' | 'twirl_02' | 'flame_03' | 'fire_01'
  | 'smoke_04' | 'spark_05' | 'spark_06' | 'star_04' | 'star_06' | 'scorch_02' | 'light_02' | 'trace_03' | 'skull' | 'bubble' | 'drop' | 'foam' | 'leaf' | 'ember' | 'sparkle' | 'cut' | 'fadeV' | 'flake';
const TEX_NAMES: FxTex[] = ['magic_02', 'magic_04', 'symbol_02', 'circle_05', 'circle_03', 'twirl_02', 'flame_03', 'fire_01', 'smoke_04', 'spark_05', 'spark_06', 'star_04', 'star_06', 'scorch_02', 'light_02', 'trace_03'];

export const fxTex = {} as Record<FxTex, THREE.Texture>;
const loader = new THREE.TextureLoader();
for (const n of TEX_NAMES) {
  const t = loader.load(import.meta.env.BASE_URL + 'assets/fx/' + n + '.png');
  t.colorSpace = THREE.SRGBColorSpace;
  fxTex[n] = t;
}

/** Texturas desenhadas no próprio código (sem arquivo): caveira e bolha. */
function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  draw(cv.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
fxTex.skull = canvasTex(128, (g, s) => {
  const k = s / 128;
  g.scale(k, k);
  g.shadowColor = '#fff'; g.shadowBlur = 14; g.fillStyle = '#fff';
  // crânio e maxilar
  g.beginPath(); g.ellipse(64, 54, 36, 34, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.roundRect(42, 70, 44, 30, 9); g.fill();
  g.shadowBlur = 0;
  g.globalCompositeOperation = 'destination-out';
  // olhos, nariz e dentes
  g.beginPath(); g.ellipse(49, 58, 11, 12, -0.2, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(79, 58, 11, 12, 0.2, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(64, 70); g.lineTo(58, 82); g.lineTo(70, 82); g.closePath(); g.fill();
  g.fillRect(46, 89, 36, 3);
  for (const x of [53, 61, 69, 77]) g.fillRect(x - 1, 86, 2.5, 14);
  g.fillRect(28, 99, 72, 20);
  // brilho fraco nos olhos
  g.globalCompositeOperation = 'source-over';
  const eye = (x: number) => { const r = g.createRadialGradient(x, 58, 0, x, 58, 8); r.addColorStop(0, 'rgba(255,255,255,0.85)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(x - 8, 50, 16, 16); };
  eye(49); eye(79);
});
fxTex.bubble = canvasTex(64, (g, s) => {
  const c = s / 2;
  const r = g.createRadialGradient(c, c, s * 0.18, c, c, s * 0.46);
  r.addColorStop(0, 'rgba(255,255,255,0.2)'); r.addColorStop(0.7, 'rgba(255,255,255,0.5)');
  r.addColorStop(0.9, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.beginPath(); g.arc(c, c, s * 0.46, 0, Math.PI * 2); g.fill();
  const h = g.createRadialGradient(c * 0.7, c * 0.66, 0, c * 0.7, c * 0.66, s * 0.13);
  h.addColorStop(0, 'rgba(255,255,255,1)'); h.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = h; g.fillRect(0, 0, s, s);
});

/** Água: gota e espuma (desenhadas no código). */
fxTex.drop = canvasTex(64, (x, n) => {
  const g = x.createRadialGradient(n * 0.42, n * 0.38, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, '#fff'); g.addColorStop(0.12, 'rgba(255,255,255,.95)'); g.addColorStop(0.3, 'rgba(190,225,255,.9)');
  g.addColorStop(0.7, 'rgba(150,200,255,.7)'); g.addColorStop(1, 'rgba(120,180,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, n, n);
});
/** Natureza: folha com nervuras. */
// brasa: núcleo branco, amarelo e laranja que some (fagulhas do Fogo, igual à demo de classes)
fxTex.ember = canvasTex(32, (x, n) => {
  const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,240,170,1)'); g.addColorStop(0.55, 'rgba(255,140,30,.6)'); g.addColorStop(1, 'rgba(255,60,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, n, n);
});
/** Estrela de pontas arredondadas (Nova da demo). */
fxTex.sparkle = canvasTex(96, (x, n) => {
  x.translate(n / 2, n / 2); const r = n * 0.46;
  x.shadowColor = '#fff'; x.shadowBlur = n * 0.07; x.lineJoin = 'round'; x.lineWidth = n * 0.075; x.strokeStyle = '#fff'; x.fillStyle = '#fff';
  x.beginPath(); x.moveTo(0, -r * 0.8);
  for (let i = 1; i <= 4; i++) { const a = i * Math.PI / 2, m = a - Math.PI / 4; x.quadraticCurveTo(Math.sin(m) * r * 0.15, -Math.cos(m) * r * 0.15, Math.sin(a) * r * 0.8, -Math.cos(a) * r * 0.8); }
  x.closePath(); x.fill(); x.stroke();
});
/** Risco que afina nas pontas (rastros no chão). */
fxTex.cut = canvasTex(128, (x, n) => {
  const g = x.createLinearGradient(0, 0, n, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath(); x.moveTo(0, n / 2); x.quadraticCurveTo(n / 2, n * 0.3, n, n / 2); x.quadraticCurveTo(n / 2, n * 0.7, 0, n / 2); x.fill();
});
/** Degradê vertical (raio cilíndrico que some na ponta). */
fxTex.fadeV = canvasTex(64, (x, n) => {
  const g = x.createLinearGradient(0, n, 0, 0); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, n, n);
});
fxTex.leaf = canvasTex(64, (x, n) => {
  x.translate(n / 2, n / 2); x.rotate(0.6); x.fillStyle = '#fff';
  x.beginPath(); x.moveTo(0, -n * 0.44); x.bezierCurveTo(n * 0.3, -n * 0.2, n * 0.26, n * 0.24, 0, n * 0.44); x.bezierCurveTo(-n * 0.26, n * 0.24, -n * 0.3, -n * 0.2, 0, -n * 0.44); x.fill();
  x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = n * 0.035; x.beginPath(); x.moveTo(0, -n * 0.4); x.lineTo(0, n * 0.42);
  for (const k of [-0.2, 0, 0.2]) { x.moveTo(0, n * k); x.lineTo(n * 0.13, n * (k - 0.1)); x.moveTo(0, n * k); x.lineTo(-n * 0.13, n * (k - 0.1)); }
  x.stroke();
});
/** Gelo: floco de neve de seis pontas (partículas three.quarks, igual à demo de classes). */
fxTex.flake = canvasTex(64, (x, n) => {
  x.translate(n / 2, n / 2); x.strokeStyle = '#fff'; x.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    x.rotate(Math.PI / 3); x.lineWidth = n * 0.07; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -n * 0.45); x.stroke();
    x.lineWidth = n * 0.05;
    for (const d of [0.22, 0.34]) { x.beginPath(); x.moveTo(0, -n * d); x.lineTo(n * 0.1, -n * (d + 0.1)); x.moveTo(0, -n * d); x.lineTo(-n * 0.1, -n * (d + 0.1)); x.stroke(); }
  }
});
fxTex.foam = canvasTex(128, (x, n) => {
  for (let i = 0; i < 46; i++) {
    const r = Math.random() * n * 0.16 + 3, a = Math.random() * 6.28, d = Math.random() * n * 0.3, cx = n / 2 + Math.cos(a) * d, cy = n / 2 + Math.sin(a) * d;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, n, n);
  }
});

export interface POpts {
  tex: FxTex; p: THREE.Vector3; c?: number; v?: THREE.Vector3; s0?: number; s1?: number; a0?: number; a1?: number;
  life?: number; g?: number; drag?: number; vr?: number; rot?: number; norm?: boolean;
}

const VS = `
attribute float size; attribute float alpha; attribute float rot; attribute vec3 tint;
uniform float uScale;
varying vec3 vC; varying float vA; varying float vR;
void main(){ vC=tint; vA=alpha; vR=rot; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=size*uScale; }`;
const FS = `
uniform sampler2D map;
varying vec3 vC; varying float vA; varying float vR;
void main(){ vec2 uv=gl_PointCoord-0.5; float c=cos(vR), s=sin(vR); uv=mat2(c,-s,s,c)*uv*1.414+0.5;
 if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0) discard; vec4 t=texture2D(map,uv); float a=t.a*vA; if(a<0.004) discard; gl_FragColor=vec4(t.rgb*vC,a); }`;

/** Muitas partículas de uma textura em uma só chamada de desenho. */
class Pool {
  n = 0;
  private max: number;
  private pos: Float32Array; private col: Float32Array; private size: Float32Array; private alpha: Float32Array; private rotA: Float32Array;
  private vel: Float32Array; private life: Float32Array; private total: Float32Array; private s0: Float32Array; private s1: Float32Array;
  private a0: Float32Array; private a1: Float32Array; private g: Float32Array; private drag: Float32Array; private vr: Float32Array;
  private next = 0;
  private geo = new THREE.BufferGeometry();
  points: THREE.Points;
  constructor(scene: THREE.Scene, tex: THREE.Texture, normal: boolean, uScale: { value: number }, max = 500) {
    this.max = max;
    const F = (k: number) => new Float32Array(max * k);
    this.pos = F(3); this.col = F(3); this.size = F(1); this.alpha = F(1); this.rotA = F(1);
    this.vel = F(3); this.life = F(1); this.total = F(1); this.s0 = F(1); this.s1 = F(1); this.a0 = F(1); this.a1 = F(1); this.g = F(1); this.drag = F(1); this.vr = F(1);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('tint', new THREE.BufferAttribute(this.col, 3));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    this.geo.setAttribute('rot', new THREE.BufferAttribute(this.rotA, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, uScale }, vertexShader: VS, fragmentShader: FS,
      transparent: true, depthWrite: false, blending: normal ? THREE.NormalBlending : THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = normal ? 2 : 3;
    scene.add(this.points);
  }
  private idle = false;
  add(o: POpts) {
    this.idle = false; this.points.visible = true;
    const i = this.next; this.next = (this.next + 1) % this.max;
    const c = new THREE.Color(o.c ?? 0xffffff);
    this.pos.set([o.p.x, o.p.y, o.p.z], i * 3);
    this.col.set([c.r, c.g, c.b], i * 3);
    const v = o.v; this.vel.set(v ? [v.x, v.y, v.z] : [0, 0, 0], i * 3);
    this.life[i] = 0; this.total[i] = o.life ?? 0.6;
    this.s0[i] = o.s0 ?? 0.5; this.s1[i] = o.s1 ?? this.s0[i];
    this.a0[i] = o.a0 ?? 1; this.a1[i] = o.a1 ?? 0;
    this.g[i] = o.g ?? 0; this.drag[i] = o.drag ?? 0; this.vr[i] = o.vr ?? 0;
    this.rotA[i] = o.rot ?? Math.random() * 6.28;
    this.size[i] = this.s0[i]; this.alpha[i] = this.a0[i];
  }
  update(dt: number) {
    // grupo vazio não percorre as vagas, não reenvia os buffers para a GPU e não gasta chamada de desenho
    if (this.idle) return;
    let live = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.total[i] <= 0) continue;
      this.life[i] += dt;
      const k = this.life[i] / this.total[i];
      if (k >= 1) { this.total[i] = 0; this.alpha[i] = 0; this.size[i] = 0; continue; }
      live++;
      const j = i * 3;
      this.vel[j + 1] -= this.g[i] * dt;
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[j] *= d; this.vel[j + 1] *= d; this.vel[j + 2] *= d;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * k;
      this.alpha[i] = this.a0[i] + (this.a1[i] - this.a0[i]) * k;
      this.rotA[i] += this.vr[i] * dt;
    }
    this.n = live;
    for (const a of ['position', 'tint', 'size', 'alpha', 'rot']) this.geo.attributes[a].needsUpdate = true;
    if (live === 0) this.idle = true; // este último envio já zerou tudo
    this.points.visible = live > 0;
  }
}

interface Decal { mesh: THREE.Mesh; age: number; life: number; s0: number; s1: number; a0: number; a1: number; vr: number; hold: number }
interface Timed { t: number; dur: number; fn?: (lt: number, dt: number) => void; end?: () => void }

export class SpellFx {
  private add = new Map<FxTex, Pool>();
  private norm = new Map<FxTex, Pool>();
  private decals: Decal[] = [];
  private decalFree: THREE.Mesh[] = [];
  private plane = new THREE.PlaneGeometry(1, 1);
  private timed: Timed[] = [];
  private lights: { l: THREE.PointLight; t: number; life: number; i0: number }[] = [];
  uScale = { value: 40 };
  iceMat = new THREE.MeshStandardMaterial({ color: 0xaeefff, emissive: 0x2a8cff, emissiveIntensity: 0.6, transparent: true, opacity: 0.85, roughness: 0.1 });
  private cone = new THREE.ConeGeometry(1, 1, 6);

  /** Brilho da escola do jogador (tabela DIM da demo): partículas e marcas aditivas e luzes ficam mais fracas. */
  dimK = 1;
  lightK = 0.55;

  constructor(public scene: THREE.Scene) {
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 10, 1.6);
      scene.add(l);
      this.lights.push({ l, t: 0, life: 0, i0: 0 });
    }
  }

  /** Só nos testes: conta as partículas criadas por textura (desligado = null, custo zero). */
  tally: Record<string, number> | null = null;

  /** Pixels por unidade do mundo (câmera ortográfica). */
  setScale(pixelsPerUnit: number) { this.uScale.value = pixelsPerUnit; }

  /** Partícula. Faíscas pequenas ganham tamanho, uma cópia e um halo de luz (mais visíveis de longe). */
  P(o: POpts, raw = false) {
    if (this.tally) this.tally[o.tex] = (this.tally[o.tex] ?? 0) + 1;
    if (!raw && !o.norm && (o.s0 ?? 1) < 0.7 && o.tex !== 'light_02' && o.tex !== 'skull' && o.tex !== 'bubble') {
      const s0 = (o.s0 ?? 1) * 1.45, s1 = (o.s1 ?? o.s0 ?? 1) * 1.45;
      o = { ...o, s0, s1 };
      this.P({ tex: 'light_02', p: o.p, v: o.v, c: o.c, s0: s0 * 2.6, s1: Math.max(s1 * 2.6, s0 * 1.2), a0: 0.55 * (o.a0 ?? 1), a1: 0, life: o.life, g: o.g, drag: o.drag }, true);
      this.P({ ...o, p: o.p.clone().add(new THREE.Vector3(rnd(-0.12, 0.12), rnd(-0.12, 0.12), rnd(-0.12, 0.12))), v: o.v ? o.v.clone().multiplyScalar(rnd(0.8, 1.2)) : undefined, rot: undefined }, true);
    }
    if (!o.norm && this.dimK !== 1) o = { ...o, a0: (o.a0 ?? 1) * (o.tex === 'light_02' ? this.dimK * 0.6 : this.dimK), a1: (o.a1 ?? 0) * this.dimK };
    const map = o.norm ? this.norm : this.add;
    let pool = map.get(o.tex);
    if (!pool) { pool = new Pool(this.scene, fxTex[o.tex], !!o.norm, this.uScale, o.norm ? 500 : 1200); map.set(o.tex, pool); }
    pool.add(o);
  }

  /** Marca no chão (plana), que cresce, gira e some. */
  D(o: { tex: FxTex; p: THREE.Vector3; c?: number; s0?: number; s1?: number; a0?: number; a1?: number; life?: number; vr?: number; norm?: boolean; y?: number; hold?: number }) {
    if (this.decals.length > 90) { const old = this.decals.shift()!; old.mesh.visible = false; this.decalFree.push(old.mesh); }
    let mesh = this.decalFree.pop();
    if (!mesh) {
      mesh = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 1;
      this.scene.add(mesh);
    }
    if (!o.norm && this.dimK !== 1) o = { ...o, a0: (o.a0 ?? 1) * this.dimK * 0.9, a1: (o.a1 ?? 0) * this.dimK * 0.9 };
    const m = mesh.material as THREE.MeshBasicMaterial;
    m.map = fxTex[o.tex]; m.color.setHex(o.c ?? 0xffffff);
    m.blending = o.norm ? THREE.NormalBlending : THREE.AdditiveBlending;
    m.needsUpdate = true;
    mesh.visible = true;
    mesh.position.set(o.p.x, o.p.y + (o.y ?? 0.08), o.p.z);
    mesh.rotation.z = Math.random() * 6.28;
    const d: Decal = { mesh, age: 0, life: o.life ?? 1, s0: o.s0 ?? 1, s1: o.s1 ?? o.s0 ?? 1, a0: o.a0 ?? 1, a1: o.a1 ?? 0, vr: o.vr ?? 0, hold: o.hold ?? 0 };
    mesh.scale.setScalar(d.s0); m.opacity = d.a0;
    this.decals.push(d);
  }

  /** Raio em zigue-zague entre dois pontos. */
  bolt(a: THREE.Vector3, b: THREE.Vector3, color: number, w = 0.07, life = 0.22, jag = 0.45) {
    if (this.timed.length > 160) return;
    const pts: THREE.Vector3[] = [];
    const n = Math.max(4, Math.round(a.distanceTo(b) * 1.6));
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n);
      if (i && i < n) p.add(new THREE.Vector3(rnd(-jag, jag), rnd(-jag, jag), rnd(-jag, jag)));
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const meshes = ([[w * 3, color, 0.35], [w, 0xffffff, 1]] as [number, number, number][]).map(([r, col, op]) => {
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, n * 3, r, 5), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
      this.scene.add(m);
      return m;
    });
    this.task(life, () => meshes.forEach(m => { (m.material as THREE.MeshBasicMaterial).opacity *= 0.88; }), () => meshes.forEach(m => { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); }));
  }

  /** Cristal de gelo que brota do chão e some. */
  spike(p: THREE.Vector3, h: number, r = 0.25, stay = 1.6) {
    const m = new THREE.Mesh(this.cone, this.iceMat);
    m.position.copy(p);
    m.rotation.set(rnd(-0.35, 0.35), rnd(0, 6), rnd(-0.35, 0.35));
    m.castShadow = true;
    this.scene.add(m);
    this.task(stay + 0.4, lt => {
      const k = lt < 0.12 ? lt / 0.12 : lt > stay ? Math.max(0, 1 - (lt - stay) / 0.4) : 1;
      m.scale.set(r * Math.max(k, 0.01), h * Math.max(k, 0.01), r * Math.max(k, 0.01));
      m.position.y = p.y + (h / 2) * k;
    }, () => m.removeFromParent());
  }

  flash(color: number, intensity: number, p: THREE.Vector3, life = 0.35, distance = 9) {
    intensity *= this.lightK;
    const L = this.lights.reduce((a, b) => (a.t / (a.life || 1) > b.t / (b.life || 1) || a.l.intensity === 0 ? a : b));
    const slot = this.lights.find(x => x.l.intensity === 0) ?? L;
    slot.l.color.setHex(color); slot.l.position.copy(p); slot.l.distance = distance;
    slot.t = 0; slot.life = life; slot.i0 = intensity; slot.l.intensity = intensity;
  }

  task(dur: number, fn?: (lt: number, dt: number) => void, end?: () => void) { this.timed.push({ t: 0, dur, fn, end }); }

  burst(p: THREE.Vector3, n: number, c: number, tex: FxTex = 'spark_05', sp = 4, life = 0.5, s0 = 0.45, s1 = 0.08, g = 4) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(rnd(-1, 1), rnd(0, 1.2), rnd(-1, 1)).normalize().multiplyScalar(rnd(sp * 0.4, sp));
      this.P({ tex, p, v, c, s0, s1, life: rnd(life * 0.6, life), g, drag: 1.5 });
    }
  }

  update(dt: number) {
    if (dt <= 0) return;
    for (const p of this.add.values()) p.update(dt);
    for (const p of this.norm.values()) p.update(dt);
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.age += dt;
      const k = Math.min(1, d.age / d.life);
      const m = d.mesh.material as THREE.MeshBasicMaterial;
      if (k >= 1) { d.mesh.visible = false; this.decalFree.push(d.mesh); this.decals.splice(i, 1); continue; }
      d.mesh.scale.setScalar(d.s0 + (d.s1 - d.s0) * Math.min(1, d.age / Math.max(0.05, d.life - d.hold)));
      m.opacity = d.age < d.hold ? d.a0 : d.a0 + (d.a1 - d.a0) * ((d.age - d.hold) / Math.max(0.01, d.life - d.hold));
      d.mesh.rotation.z += d.vr * dt;
    }
    for (let i = this.timed.length - 1; i >= 0; i--) {
      const t = this.timed[i];
      t.t += dt;
      if (t.fn && t.t <= t.dur) t.fn(t.t, dt);
      if (t.t >= t.dur) { this.timed.splice(i, 1); t.end?.(); }
    }
    for (const L of this.lights) {
      if (L.l.intensity <= 0) continue;
      L.t += dt;
      L.l.intensity = L.t >= L.life ? 0 : L.i0 * (1 - L.t / L.life);
    }
  }

  clear() {
    for (const d of this.decals) { d.mesh.visible = false; this.decalFree.push(d.mesh); }
    this.decals = [];
    for (const t of this.timed.splice(0)) t.end?.();
    for (const L of this.lights) L.l.intensity = 0;
  }
}

export function rnd(a: number, b: number) { return a + Math.random() * (b - a); }
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
