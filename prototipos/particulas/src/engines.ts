// Quatro jeitos de simular e desenhar o mesmo efeito (rajadas de fagulhas de fogo):
//  - quarks: igual ao jogo hoje (um ParticleSystem novo do three.quarks por rajada, como o QS() de waterfx.ts)
//  - js:     simulação em TypeScript com vetores planos (SoA) e um só InstancedBufferGeometry
//  - wasm:   a mesma simulação em Rust/WASM (com e sem SIMD), escrevendo direto nos buffers do three.js
//  - gpu:    sem simulação por quadro: o shader calcula a posição pela fórmula (só a rajada é enviada)
import * as THREE from 'three';
import {
  ApplyForce, BatchedRenderer, Bezier, ColorOverLife, ColorRange, ConstantValue, Gradient, IntervalValue, ParticleSystem,
  PiecewiseBezier, RenderMode, SizeOverLife, SphereEmitter, Vector3 as QV3, Vector4 as QV4,
} from 'three.quarks';

export interface Fx { gravity: number; drag: number; wobble: number; size: number; speed: [number, number]; life: [number, number]; up: number }
export const FIRE: Fx = { gravity: 4, drag: 1.2, wobble: 3, size: 0.32, speed: [2.5, 7], life: [0.5, 1.1], up: 0.35 };

export interface Engine {
  name: string;
  /** cria n partículas em p */
  burst(n: number, p: THREE.Vector3): void;
  /** avança a simulação (só a parte de CPU do efeito) */
  update(dt: number, time: number): void;
  live(): number;
  dispose(): void;
}

// ---------- textura e cores compartilhadas ----------
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(0.25, 'rgba(255,255,255,.9)'); r.addColorStop(0.6, 'rgba(255,255,255,.3)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const TEX = dotTexture();
// degradê do fogo da demo: branco → amarelo → laranja → vermelho escuro
const GRAD: [number, number][] = [[0xffffff, 0], [0xffe27a, 0.2], [0xff8a1e, 0.5], [0xb3200a, 1]];

// ---------- material de instâncias (js, wasm e gpu usam o mesmo desenho) ----------
const COMMON_FS = `
uniform sampler2D map; varying vec2 vUv; varying float vT;
vec3 grad(float t){
  vec3 a=vec3(1.0), b=vec3(1.0,0.886,0.478), c=vec3(1.0,0.541,0.118), d=vec3(0.702,0.125,0.039);
  return t<0.2? mix(a,b,t/0.2) : t<0.5? mix(b,c,(t-0.2)/0.3) : mix(c,d,(t-0.5)/0.5);
}
void main(){
  float a = texture2D(map, vUv).a * (1.0 - smoothstep(0.6, 1.0, vT));
  if (a < 0.01) discard;
  gl_FragColor = vec4(grad(vT) * a, a);
}`;
// tamanho ao longo da vida: cresce rápido e encolhe até zero (igual ao Bezier [1,1,0.75,0] do jogo)
const SIZE_GLSL = `float sizeK(float t){ float u=1.0-t; return u*u*u + 3.0*u*u*t + 3.0*u*t*t*0.75; }`;

function quad() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
function material(vs: string, fx: Fx) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: TEX }, uSize: { value: fx.size }, uTime: { value: 0 }, uG: { value: fx.gravity }, uK: { value: fx.drag }, uW: { value: fx.wobble } },
    vertexShader: vs, fragmentShader: COMMON_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}
// billboard: desloca o canto do quadrado no espaço da câmera
const BILL = `
  vec4 mv = modelViewMatrix * vec4(wp, 1.0);
  mv.xy += position.xy * uSize * sizeK(vT) * (0.7 + 0.6 * aSeed);
  gl_Position = projectionMatrix * mv; vUv = uv;`;

// ---------- SoA na CPU (TypeScript ou Rust/WASM) ----------
const SOA_VS = `
attribute float aX, aY, aZ, aT, aSeed; uniform float uSize; varying vec2 vUv; varying float vT;
${SIZE_GLSL}
void main(){ vT = aT; vec3 wp = vec3(aX, aY, aZ); ${BILL} }`;

/** Desenho para quem simula na CPU: um atributo por campo, sem cópia (aponta para os vetores da simulação). */
class SoaView {
  mesh: THREE.Mesh; geo = quad(); attrs: THREE.InstancedBufferAttribute[] = [];
  constructor(scene: THREE.Scene, fx: Fx, arrays: Float32Array[]) {
    ['aX', 'aY', 'aZ', 'aT', 'aSeed'].forEach((n, i) => {
      const a = new THREE.InstancedBufferAttribute(arrays[i], 1); a.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(n, a); this.attrs.push(a);
    });
    this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, material(SOA_VS, fx)); this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  /** só sobe para a GPU o trecho vivo */
  publish(live: number) {
    this.geo.instanceCount = live;
    for (const a of this.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, live); a.needsUpdate = true; }
  }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

let rng = 0x9e3779b9;
const rand = () => { rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5; return (rng >>> 8) / 16777216; };
const fastSin = (x: number) => { let q = x / (Math.PI * 2); q -= Math.floor(q + 0.5); return 8 * q - 16 * q * Math.abs(q); };

export class JsEngine implements Engine {
  name = 'js';
  private n = 0;
  private x: Float32Array; private y: Float32Array; private z: Float32Array; private t: Float32Array; private seed: Float32Array;
  private vx: Float32Array; private vy: Float32Array; private vz: Float32Array; private age: Float32Array; private inv: Float32Array;
  private view: SoaView;
  constructor(scene: THREE.Scene, private cap: number, private fx = FIRE) {
    const F = () => new Float32Array(cap);
    this.x = F(); this.y = F(); this.z = F(); this.t = F(); this.seed = F(); this.vx = F(); this.vy = F(); this.vz = F(); this.age = F(); this.inv = F();
    this.view = new SoaView(scene, fx, [this.x, this.y, this.z, this.t, this.seed]);
  }
  burst(n: number, p: THREE.Vector3) {
    const f = this.fx;
    for (let k = 0; k < n && this.n < this.cap; k++) {
      const i = this.n++;
      const u = rand() * 2 - 1, a = rand() * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - u * u));
      const sp = f.speed[0] + (f.speed[1] - f.speed[0]) * rand();
      this.x[i] = p.x; this.y[i] = p.y; this.z[i] = p.z;
      this.vx[i] = r * Math.cos(a) * sp; this.vy[i] = (u * (1 - f.up) + f.up) * sp; this.vz[i] = r * Math.sin(a) * sp;
      this.age[i] = 0; this.t[i] = 0; this.inv[i] = 1 / (f.life[0] + (f.life[1] - f.life[0]) * rand()); this.seed[i] = rand();
    }
  }
  update(dt: number, time: number) {
    const { x, y, z, vx, vy, vz, age, inv, t, seed } = this, f = this.fx;
    const d = Math.max(0, 1 - f.drag * dt), g = f.gravity * dt, w = f.wobble * dt, tp = time * 7;
    for (let i = 0; i < this.n; i++) {
      const ph = seed[i] * 40 + tp;
      vx[i] = (vx[i] + fastSin(ph) * w) * d; vy[i] = (vy[i] - g) * d; vz[i] = (vz[i] + fastSin(ph + 1.7) * w) * d;
      x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt;
      age[i] += dt; t[i] = age[i] * inv[i];
    }
    let i = 0;
    while (i < this.n) {
      if (t[i] >= 1) {
        const j = --this.n;
        x[i] = x[j]; y[i] = y[j]; z[i] = z[j]; t[i] = t[j]; seed[i] = seed[j]; vx[i] = vx[j]; vy[i] = vy[j]; vz[i] = vz[j]; age[i] = age[j]; inv[i] = inv[j];
      } else i++;
    }
    this.view.publish(this.n);
  }
  live() { return this.n; }
  dispose() { this.view.dispose(); }
}

/** Mesma coisa, mas a simulação roda no Rust (pkg = módulo gerado pelo wasm-bindgen). */
export class WasmEngine implements Engine {
  private w: any; private view: SoaView;
  constructor(scene: THREE.Scene, cap: number, public name: string, mod: { World: any }, memory: WebAssembly.Memory, private fx = FIRE) {
    this.w = new mod.World(cap);
    const c = this.w.cap();
    // vetores do Rust vistos como Float32Array (a memória não cresce depois daqui)
    const v = (p: number) => new Float32Array(memory.buffer, p, c);
    this.view = new SoaView(scene, fx, [v(this.w.ptr_x()), v(this.w.ptr_y()), v(this.w.ptr_z()), v(this.w.ptr_t()), v(this.w.ptr_seed())]);
  }
  burst(n: number, p: THREE.Vector3) { const f = this.fx; this.w.burst(n, p.x, p.y, p.z, f.speed[0], f.speed[1], f.up, f.life[0], f.life[1]); }
  update(dt: number, time: number) { const f = this.fx; this.view.publish(this.w.step(dt, f.gravity, f.drag, f.wobble, time)); }
  live() { return this.w.live(); }
  dispose() { this.view.dispose(); this.w.free(); }
}

// ---------- GPU: posição pela fórmula, nada simulado por quadro ----------
const GPU_VS = `
attribute vec3 aP0, aV0; attribute float aT0, aLife, aSeed;
uniform float uSize, uTime, uG, uK, uW; varying vec2 vUv; varying float vT;
${SIZE_GLSL}
void main(){
  float s = uTime - aT0; vT = s / aLife;
  if (vT < 0.0 || vT >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } // morta ou ainda não nasceu
  // arrasto exponencial: v(s) = v0·e^(-k s); com gravidade constante
  float e = exp(-uK * s), f = (1.0 - e) / uK;
  vec3 wp = aP0 + aV0 * f;
  wp.y -= uG / uK * (s - f);
  float ph = aSeed * 40.0 + uTime * 7.0;
  wp.xz += vec2(sin(ph), sin(ph + 1.7)) * uW * 0.5 * f * f; // tremor aproximado
  ${BILL}
}`;

export class GpuEngine implements Engine {
  name = 'gpu';
  private geo = quad(); private mesh: THREE.Mesh; private mat: THREE.ShaderMaterial;
  private p0: THREE.InstancedBufferAttribute; private v0: THREE.InstancedBufferAttribute; private t0: THREE.InstancedBufferAttribute;
  private life: THREE.InstancedBufferAttribute; private seed: THREE.InstancedBufferAttribute;
  private head = 0; private time = 0; private dirty: [number, number][] = [];
  constructor(scene: THREE.Scene, private cap: number, private fx = FIRE) {
    const A = (k: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.p0 = A(3); this.v0 = A(3); this.t0 = A(1); this.life = A(1); this.seed = A(1);
    this.t0.array.fill(-1e9);
    this.geo.setAttribute('aP0', this.p0); this.geo.setAttribute('aV0', this.v0); this.geo.setAttribute('aT0', this.t0);
    this.geo.setAttribute('aLife', this.life); this.geo.setAttribute('aSeed', this.seed);
    this.geo.instanceCount = cap;
    this.mat = material(GPU_VS, fx);
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  /** anel circular: a rajada nova escreve por cima das mais antigas */
  burst(n: number, p: THREE.Vector3) {
    const f = this.fx, P = this.p0.array as Float32Array, V = this.v0.array as Float32Array;
    const T = this.t0.array as Float32Array, L = this.life.array as Float32Array, S = this.seed.array as Float32Array;
    n = Math.min(n, this.cap);
    const start = this.head;
    for (let k = 0; k < n; k++) {
      const i = this.head; this.head = (this.head + 1) % this.cap;
      const u = rand() * 2 - 1, a = rand() * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - u * u));
      const sp = f.speed[0] + (f.speed[1] - f.speed[0]) * rand();
      P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z;
      V[i * 3] = r * Math.cos(a) * sp; V[i * 3 + 1] = (u * (1 - f.up) + f.up) * sp; V[i * 3 + 2] = r * Math.sin(a) * sp;
      T[i] = this.time; L[i] = f.life[0] + (f.life[1] - f.life[0]) * rand(); S[i] = rand();
    }
    if (start + n <= this.cap) this.dirty.push([start, n]); else { this.dirty.push([start, this.cap - start]); this.dirty.push([0, start + n - this.cap]); }
  }
  update(dt: number) {
    this.time += dt; this.mat.uniforms.uTime.value = this.time;
    if (!this.dirty.length) return;
    for (const a of [this.p0, this.v0, this.t0, this.life, this.seed]) {
      a.clearUpdateRanges();
      for (const [s, c] of this.dirty) a.addUpdateRange(s * a.itemSize, c * a.itemSize);
      a.needsUpdate = true;
    }
    this.dirty = [];
  }
  live() { const T = this.t0.array as Float32Array, L = this.life.array as Float32Array; let n = 0; for (let i = 0; i < this.cap; i++) if (this.time - T[i] < L[i]) n++; return n; }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}

// ---------- three.quarks, do jeito que o jogo usa hoje ----------
export class QuarksEngine implements Engine {
  name = 'quarks';
  private batch = new BatchedRenderer();
  private mat = new THREE.MeshBasicMaterial({ map: TEX, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  private systems = new Set<ParticleSystem>();
  constructor(private scene: THREE.Scene, private fx = FIRE) { scene.add(this.batch); }
  burst(n: number, p: THREE.Vector3) {
    const f = this.fx;
    // igual ao QS() de src/render/waterfx.ts: sistema novo a cada rajada, some sozinho
    const ps = new ParticleSystem({
      duration: 0.2, looping: false, autoDestroy: true,
      shape: new SphereEmitter({ radius: 0.15, thickness: 1 }),
      startLife: new IntervalValue(f.life[0], f.life[1]), startSpeed: new IntervalValue(f.speed[0], f.speed[1]), startSize: new IntervalValue(f.size * 0.7, f.size * 1.3),
      startColor: new ColorRange(new QV4(1, 1, 1, 1), new QV4(1, 1, 1, 1)), startRotation: new IntervalValue(0, 6.28),
      emissionOverTime: new ConstantValue(0),
      emissionBursts: [{ time: 0, count: new ConstantValue(n), cycle: 1, interval: 0.01, probability: 1 }],
      material: this.mat, renderMode: RenderMode.BillBoard, worldSpace: true,
    } as any);
    ps.addBehavior(new ApplyForce(new QV3(0, -1, 0), new ConstantValue(f.gravity)));
    ps.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(1, 1, 0.75, 0), 0]])));
    const G = GRAD.map(([c, t]) => { const k = new THREE.Color(c); return [new QV3(k.r, k.g, k.b), t] as [QV3, number]; });
    ps.addBehavior(new ColorOverLife(new Gradient(G, [[1, 0], [1, 0.6], [0, 1]])));
    ps.emitter.position.copy(p);
    this.scene.add(ps.emitter); this.batch.addSystem(ps);
    this.systems.add(ps);
    (ps.emitter as any).addEventListener?.('destroy', () => this.systems.delete(ps));
  }
  update(dt: number) {
    this.batch.update(dt);
    for (const ps of this.systems) if ((ps as any).emitEnded && ps.particleNum === 0) this.systems.delete(ps);
  }
  live() { let n = 0; for (const ps of this.batch.systemToBatchIndex.keys()) n += ps.particleNum; return n; }
  systemsAlive() { return this.batch.systemToBatchIndex.size; }
  dispose() {
    for (const ps of [...this.batch.systemToBatchIndex.keys()]) { (ps.emitter as any).removeFromParent(); this.batch.deleteSystem(ps); }
    this.batch.removeFromParent();
  }
}
