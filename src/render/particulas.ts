// Motor de partículas próprio do Relicário. Faz exatamente as mesmas contas do three.quarks 0.18
// (MIT) no recorte que o jogo e a demo usam, para Fogo, Gelo, Natureza, Almas e Água ficarem iguais:
//  - formas: esfera, cone e círculo (mesmo sorteio de posição e direção);
//  - rajada no início (n) e emissão contínua (rate), com o mesmo arredondamento;
//  - gravidade (ApplyForce), tamanho na vida (Bezier), degradê de cor e alfa na vida,
//    tremor (TurbulenceField com o mesmo ruído simplex 4D), integração com o mesmo passo;
//  - desenho em billboard e billboard esticado com os mesmos shaders.
// O que muda é só o custo: as partículas vivem em vetores planos (sem um objeto por partícula),
// cada lote (textura + mistura + modo) é um único InstancedBufferGeometry, nada é recriado por
// rajada e só a parte viva do buffer vai para a GPU.
import * as THREE from 'three';
import { SimplexNoise } from './ruido4d';

export type Range = [number, number];
export const BILLBOARD = 0, ESTICADO = 1;

const _p = new THREE.Vector3(), _v = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion();
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Shape { init(pos: THREE.Vector3, vel: THREE.Vector3, speed: number): void }

export class SphereEmitter implements Shape {
  radius: number; thickness: number; arc: number;
  constructor(o: { radius?: number; thickness?: number; arc?: number } = {}) { this.radius = o.radius ?? 10; this.thickness = o.thickness ?? 1; this.arc = o.arc ?? Math.PI * 2; }
  init(pos: THREE.Vector3, vel: THREE.Vector3, speed: number) {
    const u = Math.random(), v = Math.random(), rand = lerp(1 - this.thickness, 1, Math.random());
    const theta = u * this.arc, phi = Math.acos(2 * v - 1);
    const sp = Math.sin(phi);
    pos.set(sp * Math.cos(theta), sp * Math.sin(theta), Math.cos(phi));
    vel.copy(pos).multiplyScalar(speed);
    pos.multiplyScalar(this.radius * rand);
  }
}

export class ConeEmitter implements Shape {
  radius: number; thickness: number; arc: number; angle: number;
  constructor(o: { radius?: number; thickness?: number; arc?: number; angle?: number } = {}) { this.radius = o.radius ?? 10; this.thickness = o.thickness ?? 1; this.arc = o.arc ?? Math.PI * 2; this.angle = o.angle ?? Math.PI / 6; }
  init(pos: THREE.Vector3, vel: THREE.Vector3, speed: number) {
    const u = Math.random(), rand = lerp(1 - this.thickness, 1, Math.random());
    const theta = u * this.arc, r = Math.sqrt(rand);
    pos.set(r * Math.cos(theta), r * Math.sin(theta), 0);
    const a = this.angle * r;
    vel.set(0, 0, Math.cos(a)).addScaledVector(pos, Math.sin(a)).multiplyScalar(speed);
    pos.multiplyScalar(this.radius);
  }
}

export class CircleEmitter implements Shape {
  radius: number; thickness: number; arc: number;
  constructor(o: { radius?: number; thickness?: number; arc?: number } = {}) { this.radius = o.radius ?? 10; this.thickness = o.thickness ?? 1; this.arc = o.arc ?? Math.PI * 2; }
  init(pos: THREE.Vector3, vel: THREE.Vector3, speed: number) {
    const u = Math.random(), r = lerp(1 - this.thickness, 1, Math.random());
    const theta = u * this.arc;
    pos.set(Math.cos(theta), Math.sin(theta), 0);
    vel.copy(pos).multiplyScalar(speed);
    pos.multiplyScalar(this.radius * r);
  }
}

/** Curva linear por partes (mesma busca do ContinuousLinearFunction do quarks). */
function linear(keys: number[][], dim: number, t: number, out: number[]) {
  const n = keys.length;
  let k = -1;
  for (let i = 0; i < n; i++) { const a = keys[i][dim], b = i + 1 < n ? keys[i + 1][dim] : 1; if (t >= a && t <= b) { k = i; break; } }
  if (k === -1) { for (let c = 0; c < dim; c++) out[c] = keys[0][c]; return; }
  if (k + 1 >= n) { for (let c = 0; c < dim; c++) out[c] = keys[n - 1][c]; return; }
  const a = keys[k], b = keys[k + 1], f = (t - a[dim]) / (b[dim] - a[dim]);
  for (let c = 0; c < dim; c++) out[c] = a[c] + (b[c] - a[c]) * f;
}

export interface SysOpts {
  duration: number; looping: boolean; shape: Shape;
  life: Range; speed: Range; size: Range;
  /** cor inicial sorteada entre c1 e c2 (r, g, b, a de 0 a 1) */
  c1: [number, number, number, number]; c2: [number, number, number, number];
  rate: number; burst: number;
  material: THREE.Material & { map?: THREE.Texture | null }; mode: number;
  sf?: number; lf?: number;
  /** força para baixo (negativa = sobe) */
  grav?: number;
  /** Bezier do tamanho na vida */
  sz: [number, number, number, number];
  /** degradê: [r, g, b, t] e alfa: [a, t] */
  grad: number[][]; alpha: number[][];
  /** tremor (turbulência) */
  wob?: number;
}


// dados de cada partícula (vetor plano): posição, velocidade, idade, vida, tamanho inicial, giro, cor inicial
const ST = 14, PX = 0, PY = 1, PZ = 2, VX = 3, VY = 4, VZ = 5, AGE = 6, LIFE = 7, SIZE = 8, ROT = 9, CR = 10, CG = 11, CB = 12, CA = 13;

export class ParticleSystem {
  readonly emitter = new THREE.Object3D();
  o: SysOpts;
  particleNum = 0;
  data = new Float64Array(ST * 8);
  /** valores calculados para o desenho (tamanho e cor da vida) */
  sizeNow = new Float32Array(8);
  colNow = new Float32Array(32);
  time = 0; wait = 0; burstDone = false;
  emitEnded = false; markForDestroy = false; firstTime = true; fresh = true;
  renderer: BatchedRenderer | null = null;
  batch: Batch | null = null;
  private nz: SimplexNoise | null = null;
  private tOff = [0, 0, 0];
  private normal = new THREE.Matrix3();

  constructor(o: SysOpts) {
    this.o = o;
    // turbulência: um ruído por sistema e o mesmo sorteio de fase do quarks (mesma ordem de Math.random)
    if (o.wob) { this.nz = new SimplexNoise(); this.tOff = [Math.random() / 1.5, Math.random() / 1.5, Math.random() / 1.5]; }
  }

  endEmit() { this.emitEnded = true; this.markForDestroy = true; }
  dispose() {
    this.renderer?.remove(this);
    this.emitter.removeFromParent();
  }

  private grow(n: number) {
    if (n * ST <= this.data.length) return;
    let c = this.data.length / ST; while (c < n) c *= 2;
    const d = new Float64Array(c * ST); d.set(this.data); this.data = d;
    const s = new Float32Array(c); s.set(this.sizeNow); this.sizeNow = s;
    const k = new Float32Array(c * 4); k.set(this.colNow); this.colNow = k;
  }

  private spawn(count: number, m: THREE.Matrix4) {
    if (count <= 0) return;
    const o = this.o;
    this.grow(this.particleNum + count);
    this.normal.getNormalMatrix(m);
    m.decompose(_t, _q, _s);
    const sc = Math.abs(_s.x);
    const D = this.data;
    for (let i = 0; i < count; i++) {
      const b = this.particleNum++ * ST;
      const cr = Math.random();
      D[b + CR] = lerp(o.c1[0], o.c2[0], cr); D[b + CG] = lerp(o.c1[1], o.c2[1], cr); D[b + CB] = lerp(o.c1[2], o.c2[2], cr); D[b + CA] = lerp(o.c1[3], o.c2[3], cr);
      const speed = lerp(o.speed[0], o.speed[1], Math.random());
      D[b + LIFE] = lerp(o.life[0], o.life[1], Math.random());
      D[b + AGE] = 0;
      D[b + SIZE] = lerp(o.size[0], o.size[1], Math.random()) * sc;
      D[b + ROT] = lerp(0, 6.28, Math.random());
      o.shape.init(_p, _v, speed);
      _p.applyMatrix4(m); _v.multiply(_s).applyMatrix3(this.normal);
      D[b + PX] = _p.x; D[b + PY] = _p.y; D[b + PZ] = _p.z;
      D[b + VX] = _v.x; D[b + VY] = _v.y; D[b + VZ] = _v.z;
    }
  }

  /** Um passo, na mesma ordem do ParticleSystem.update do quarks. */
  update(delta: number) {
    let top: THREE.Object3D = this.emitter;
    while (top.parent) top = top.parent;
    if ((top as THREE.Scene).type !== 'Scene') { this.dispose(); return; }
    if (this.firstTime) { this.firstTime = false; this.emitter.updateWorldMatrix(true, false); }
    if (this.emitEnded && this.particleNum === 0) { if (this.markForDestroy && this.emitter.parent) this.dispose(); return; }
    if (delta > 0.1) delta = 0.1;
    // No quarks, o 1º passo de um sistema novo o tira e o põe de volta no fim da lista (updateSystem),
    // e por isso ele anda duas vezes no primeiro quadro. Repetido aqui para o efeito sair igual.
    if (this.fresh) { this.fresh = false; const r = this.renderer, b = this.batch; if (r) { r.systems.delete(this); r.systems.add(this); } if (b) { b.systems.delete(this); b.systems.add(this); } }
    const o = this.o, m = this.emitter.matrixWorld;
    // emissão
    if (this.time > o.duration) {
      if (o.looping) { this.time -= o.duration; this.burstDone = false; }
      else if (!this.emitEnded) this.endEmit();
    }
    const total = Math.ceil(this.wait);
    this.spawn(total, m);
    this.wait -= total;
    if (!this.burstDone && o.burst) { this.burstDone = true; if (Math.random() < 1) this.spawn(o.burst, m); }
    if (!this.emitEnded) this.wait += delta * o.rate;
    this.time += delta;
    // comportamentos (gravidade, tamanho, cor, tremor), um de cada vez como no quarks
    const D = this.data, n = this.particleNum, S = this.sizeNow, C = this.colNow;
    if (o.grav) { const g = -o.grav * delta; for (let i = 0; i < n; i++) { const b = i * ST; if (D[b + AGE] < D[b + LIFE]) D[b + VY] += g; } }
    const [z0, z1, z2, z3] = o.sz;
    for (let i = 0; i < n; i++) {
      const b = i * ST; if (D[b + AGE] >= D[b + LIFE]) continue;
      const t = D[b + AGE] / D[b + LIFE], mt = 1 - t;
      S[i] = D[b + SIZE] * (z0 * mt * mt * mt + z1 * mt * mt * t * 3 + z2 * mt * t * t * 3 + z3 * t * t * t);
    }
    const col = TMP4, al = TMP1;
    for (let i = 0; i < n; i++) {
      const b = i * ST; if (D[b + AGE] >= D[b + LIFE]) continue;
      const t = D[b + AGE] / D[b + LIFE];
      linear(o.grad, 3, t, col); linear(o.alpha, 1, t, al);
      C[i * 4] = col[0] * D[b + CR]; C[i * 4 + 1] = col[1] * D[b + CG]; C[i * 4 + 2] = col[2] * D[b + CB]; C[i * 4 + 3] = al[0] * D[b + CA];
    }
    if (this.nz && o.wob) {
      const T = this.tOff; T[0] += delta; T[1] += delta; T[2] += delta;
      const w = o.wob, w4 = w * 0.4, z = this.nz;
      for (let i = 0; i < n; i++) {
        const b = i * ST; if (D[b + AGE] >= D[b + LIFE]) continue;
        const x = D[b + PX] / 1.5, y = D[b + PY] / 1.5, zz = D[b + PZ] / 1.5;
        // mesma ordem de contas do quarks: (ruído × força) × delta
        D[b + VX] += z.noise4D(x, y, zz, T[0]) * w * delta;
        D[b + VY] += z.noise4D(x, y, zz, T[1]) * w4 * delta;
        D[b + VZ] += z.noise4D(x, y, zz, T[2]) * w * delta;
      }
    }
    // movimento e idade
    for (let i = 0; i < n; i++) {
      const b = i * ST;
      D[b + PX] += D[b + VX] * delta; D[b + PY] += D[b + VY] * delta; D[b + PZ] += D[b + VZ] * delta;
      D[b + AGE] += delta;
    }
    // quem morreu sai trocando com o último (mesma ordem de desenho do quarks)
    for (let i = 0; i < this.particleNum; i++) {
      const b = i * ST;
      if (D[b + AGE] >= D[b + LIFE]) {
        const l = this.particleNum - 1;
        if (i !== l) {
          const lb = l * ST;
          for (let k = 0; k < ST; k++) { const t = D[b + k]; D[b + k] = D[lb + k]; D[lb + k] = t; }
          const ts = S[i]; S[i] = S[l]; S[l] = ts;
          for (let k = 0; k < 4; k++) { const t = C[i * 4 + k]; C[i * 4 + k] = C[l * 4 + k]; C[l * 4 + k] = t; }
        }
        this.particleNum--; i--;
      }
    }
  }
}
const TMP4 = [0, 0, 0], TMP1 = [0];

// ---------- desenho: os mesmos shaders do three.quarks (billboard e billboard esticado) ----------
const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 offset;
attribute float rotation;
attribute float size;
attribute vec4 color;
varying vec4 vColor;
varying vec2 vUv;
void main() {
  vec2 alignedPosition = position.xy * size;
  vec2 rotatedPosition;
  rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
  rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
  vec4 mvPosition = modelViewMatrix * vec4( offset, 1.0 );
  mvPosition.xy += rotatedPosition;
  vColor = color;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  vUv = uv;
}`;
const VERT_ESTICADO = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 offset;
attribute float rotation;
attribute float size;
attribute vec4 color;
attribute vec4 velocity;
varying vec4 vColor;
varying vec2 vUv;
void main() {
  float lengthFactor = velocity.w;
  float avgSize = size;
  vec4 mvPosition = modelViewMatrix * vec4( offset, 1.0 );
  vec3 viewVelocity = normalMatrix * velocity.xyz;
  float vlength = length(viewVelocity);
  mvPosition.xyz += position.y * normalize(cross(mvPosition.xyz, viewVelocity)) * avgSize;
  mvPosition.xyz -= (position.x + 0.5) * viewVelocity * (1.0 + lengthFactor / vlength) * avgSize;
  vColor = color;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  vUv = uv;
}`;
const FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D map;
varying vec4 vColor;
varying vec2 vUv;
void main() {
  vec4 diffuseColor = vColor;
  #include <logdepthbuf_fragment>
  #ifdef USE_MAP
  diffuseColor *= texture2D( map, vUv );
  #endif
  gl_FragColor = vec4( diffuseColor.rgb, diffuseColor.a );
  #include <tonemapping_fragment>
}`;

const PLANE = new THREE.PlaneGeometry(1, 1, 1, 1);

/** Um lote: todas as partículas com a mesma textura, mistura e modo, num único desenho. */
class Batch extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  systems = new Set<ParticleSystem>();
  cap = 0;
  off!: THREE.InstancedBufferAttribute; rot!: THREE.InstancedBufferAttribute; siz!: THREE.InstancedBufferAttribute;
  col!: THREE.InstancedBufferAttribute; vel: THREE.InstancedBufferAttribute | null = null;
  constructor(public key: string, src: THREE.Material & { map?: THREE.Texture | null }, public mode: number) {
    super(Batch.geo(), new THREE.ShaderMaterial({
      uniforms: { map: { value: src.map ?? null } }, defines: src.map ? { USE_MAP: '' } : {},
      vertexShader: mode === ESTICADO ? VERT_ESTICADO : VERT, fragmentShader: FRAG,
      transparent: src.transparent, depthWrite: !src.transparent, blending: src.blending,
      blendDst: src.blendDst, blendSrc: src.blendSrc, blendEquation: src.blendEquation,
      premultipliedAlpha: src.premultipliedAlpha, side: src.side, alphaTest: src.alphaTest, depthTest: src.depthTest,
    }));
    this.frustumCulled = false;
    this.alloc(64);
    this.geometry.instanceCount = 0;
  }
  static geo() {
    const g = new THREE.InstancedBufferGeometry();
    g.index = PLANE.index!.clone(); g.setAttribute('position', PLANE.getAttribute('position').clone()); g.setAttribute('uv', PLANE.getAttribute('uv').clone());
    return g;
  }
  private alloc(n: number) {
    // ao crescer, solta os buffers velhos da GPU e reaproveita a mesma geometria (sem gastar Math.random com uuid novo)
    if (this.cap) this.geometry.dispose();
    this.cap = n;
    const g = this.geometry, mk = (k: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.off = mk(3); this.rot = mk(1); this.siz = mk(1); this.col = mk(4);
    g.setAttribute('offset', this.off); g.setAttribute('rotation', this.rot); g.setAttribute('size', this.siz); g.setAttribute('color', this.col);
    if (this.mode === ESTICADO) { this.vel = mk(4); g.setAttribute('velocity', this.vel); }
  }
  update() {
    let count = 0;
    for (const s of this.systems) if (s.emitter.visible) count += s.particleNum;
    if (count > this.cap) { let c = this.cap; while (c < count) c *= 2; this.alloc(c); }
    const O = this.off.array as Float32Array, R = this.rot.array as Float32Array, Z = this.siz.array as Float32Array, K = this.col.array as Float32Array;
    const V = this.vel ? this.vel.array as Float32Array : null;
    let i = 0;
    for (const s of this.systems) {
      if (!s.emitter.visible) continue;
      s.emitter.updateWorldMatrix(true, false); s.emitter.updateMatrixWorld(true);
      const D = s.data, S = s.sizeNow, C = s.colNow, n = s.particleNum;
      const sf = s.o.sf || 0.001, lf = s.o.lf ?? 0;
      for (let j = 0; j < n; j++, i++) {
        const b = j * ST;
        O[i * 3] = D[b + PX]; O[i * 3 + 1] = D[b + PY]; O[i * 3 + 2] = D[b + PZ];
        R[i] = D[b + ROT]; Z[i] = S[j];
        K[i * 4] = C[j * 4]; K[i * 4 + 1] = C[j * 4 + 1]; K[i * 4 + 2] = C[j * 4 + 2]; K[i * 4 + 3] = C[j * 4 + 3];
        if (V) { V[i * 4] = D[b + VX] * sf; V[i * 4 + 1] = D[b + VY] * sf; V[i * 4 + 2] = D[b + VZ] * sf; V[i * 4 + 3] = lf; }
      }
    }
    this.geometry.instanceCount = i;
    if (i > 0) for (const a of [this.off, this.rot, this.siz, this.col, this.vel]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, i * a.itemSize); a.needsUpdate = true; }
  }
}

/** Grupo que guarda os lotes e anda todos os sistemas (no lugar do BatchedRenderer do quarks). */
export class BatchedRenderer extends THREE.Object3D {
  systems = new Set<ParticleSystem>();
  batches: Batch[] = [];
  private byKey = new Map<string, Batch>();
  addSystem(ps: ParticleSystem) {
    const m = ps.o.material;
    const key = `${m.map?.uuid}:${m.blending}:${m.transparent}:${m.side}:${ps.o.mode}`;
    let b = this.byKey.get(key);
    if (!b) { b = new Batch(key, m, ps.o.mode); this.byKey.set(key, b); this.batches.push(b); this.add(b); }
    ps.renderer = this; ps.batch = b; b.systems.add(ps); this.systems.add(ps);
  }
  remove(ps: ParticleSystem): this;
  remove(...o: THREE.Object3D[]): this;
  remove(...a: unknown[]): this {
    const ps = a[0];
    if (ps instanceof ParticleSystem) { ps.batch?.systems.delete(ps); this.systems.delete(ps); ps.renderer = null; ps.batch = null; return this; }
    return super.remove(...(a as THREE.Object3D[]));
  }
  update(delta: number) {
    for (const ps of this.systems) ps.update(delta);
    for (const b of this.batches) b.update();
  }
  /** Quantas partículas vivas (para o painel de teste). */
  get alive() { let n = 0; for (const s of this.systems) n += s.particleNum; return n; }
}

// ---------- montagem a partir das opções curtas usadas no jogo e na demo ----------
export interface QSpec {
  p: THREE.Vector3; rot?: THREE.Euler; at?: THREE.Vector3; shape?: unknown; n?: number; rate?: number; loop?: boolean; dur?: number;
  life?: Range; speed?: Range; size?: Range; c1: number; c2: number; a: number; grav?: number;
  material: THREE.Material & { map?: THREE.Texture | null }; stretch?: boolean; sf?: number; lf?: number;
  sz?: [number, number, number, number]; grad?: [number, number][]; wob?: number;
}
const rgb = (c: number) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
/** Cria e liga um sistema (o mesmo que o QS() do jogo fazia com o quarks). */
/** Aceita também as formas do three.quarks (mesmos parâmetros). */
function asShape(x: unknown): Shape | undefined {
  if (!x) return undefined;
  if ((x as Shape).init) return x as Shape;
  const q = x as { type: string; radius: number; thickness: number; arc: number; angle: number };
  if (q.type === 'cone') return new ConeEmitter(q);
  if (q.type === 'circle') return new CircleEmitter(q);
  if (q.type === 'sphere') return new SphereEmitter(q);
  throw new Error('forma de emissor sem suporte: ' + q.type);
}
export function makeSystem(r: BatchedRenderer, parent: THREE.Object3D, s: QSpec): ParticleSystem {
  const LOG = (globalThis as unknown as { __qsLog?: unknown[] }).__qsLog; // para tools/particulas: grava as chamadas quando __qsLog existe (teste de igualdade)
  if (LOG) { const sh = s.shape as Record<string, unknown> | undefined; LOG.push({ ...s, t: (globalThis as unknown as { __qsT?: number }).__qsT ?? 0, p: s.p.toArray(), rot: s.rot?.toArray(), at: s.at?.toArray(), shape: sh ? { type: sh.type ?? (sh instanceof ConeEmitter ? 'cone' : sh instanceof CircleEmitter ? 'circle' : 'sphere'), radius: sh.radius, thickness: sh.thickness, arc: sh.arc, angle: sh.angle } : undefined, material: { add: s.material.blending === THREE.AdditiveBlending, tex: (s.material.map?.image as { src?: string } | undefined)?.src ?? s.material.map?.uuid } }); }
  const a = s.a;
  const grad = s.grad ? s.grad.map(([c, t]) => [...rgb(c), t]) : [[1, 1, 1, 0], [1, 1, 1, 1]];
  const ps = new ParticleSystem({
    duration: s.dur ?? 0.2, looping: !!s.loop, shape: asShape(s.shape) ?? new SphereEmitter({ radius: 0.15, thickness: 1 }),
    life: s.life ?? [0.4, 0.8], speed: s.speed ?? [2, 4], size: s.size ?? [0.15, 0.3],
    c1: [...rgb(s.c1), 1] as [number, number, number, number], c2: [...rgb(s.c2), 1] as [number, number, number, number],
    rate: s.rate ?? 0, burst: s.n ?? 0, material: s.material, mode: s.stretch ? ESTICADO : BILLBOARD,
    sf: s.stretch ? s.sf ?? 0.06 : undefined, lf: s.stretch ? s.lf ?? 0.25 : undefined,
    grav: s.grav, sz: s.sz ?? [1, 1, 0.75, 0], grad, alpha: [[a, 0], [a, 0.6], [0, 1]], wob: s.wob,
  });
  const e = ps.emitter; e.position.copy(s.p);
  if (s.rot) e.rotation.copy(s.rot);
  if (s.at) e.lookAt(s.at);
  parent.add(e); r.addSystem(ps);
  return ps;
}

/** Nomes que a demo de classes usa (eram do three.quarks). */
export const RenderMode = { BillBoard: BILLBOARD, StretchedBillBoard: ESTICADO } as const;
