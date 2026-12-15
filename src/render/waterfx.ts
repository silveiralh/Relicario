// Efeitos da escola de Água: respingos, redemoinho e onda, com o motor de partículas
// próprio (particulas.ts, mesmas contas do three.quarks). As gotas usam mistura normal em azul (somadas, estouravam em branco).
import * as THREE from 'three';
import { fxTex, FxTex, rnd, SpellFx, V3 } from './spellfx';
import { BatchedRenderer as Motor, CircleEmitter, ConeEmitter, makeSystem, ParticleSystem } from './particulas';

export const WATER = { c1: 0x3ab8ff, c2: 0xbff4ff, dark: 0x1d5c80, foam1: 0xa8d8ff, foam2: 0x6fb4e6 };

let motor: Motor | null = null;
let root: THREE.Scene | null = null;
export function initWater(scene: THREE.Scene) { root = scene; motor = new Motor(); scene.add(motor); }
export function updateWater(dt: number) { if (motor && dt > 0) motor.update(dt); }

const mats: Record<string, THREE.MeshBasicMaterial> = {};
const mat = (t: FxTex, add: boolean) => mats[t + add] ?? (mats[t + add] = new THREE.MeshBasicMaterial({ map: fxTex[t], transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
export const UP = new THREE.Euler(-Math.PI / 2, 0, 0);

interface QOpts {
  p: THREE.Vector3; rot?: THREE.Euler; at?: THREE.Vector3; shape?: any; n?: number; rate?: number; loop?: boolean; dur?: number;
  life?: [number, number]; speed?: [number, number]; size?: [number, number]; c1?: number; c2?: number; a?: number; grav?: number;
  tex?: FxTex; add?: boolean; stretch?: boolean; sz?: [number, number, number, number];
  /** degradê de cor ao longo da vida [cor, tempo 0..1]; esticadas: sf/lf; wob = tremor (turbulência) */
  grad?: [number, number][]; sf?: number; lf?: number; wob?: number;
}
/** Cria um sistema de partículas que some sozinho. Devolve o sistema (use endEmit() nos de laço). */
export function QS(o: QOpts): ParticleSystem | null {
  if (!motor || !root) return null;
  return makeSystem(motor, root, { ...o, c1: o.c1 ?? WATER.c1, c2: o.c2 ?? o.c1 ?? WATER.dark, a: o.a ?? 1, material: mat(o.tex ?? 'drop', !!o.add) });
}
export const end = (...a: (ParticleSystem | null)[]) => a.forEach(ps => { try { ps?.endEmit(); } catch { /* já acabou */ } });

/** Coroa de respingos com espuma e bolhas. g = ponto no chão. */
export function splash(fx: SpellFx, g: THREE.Vector3, big = 1) {
  const p = g.clone().setY(g.y + 0.1);
  QS({ p, rot: UP, shape: new ConeEmitter({ radius: 0.25 * big, angle: 0.5, thickness: 1 }), n: Math.round(46 * big), life: [0.5, 0.9], speed: [3.5 * big, 6.5 * big], size: [0.12, 0.26], grav: 11, stretch: true });
  QS({ p, rot: UP, shape: new CircleEmitter({ radius: 0.3 * big, thickness: 0.2 }), n: Math.round(26 * big), life: [0.5, 0.9], speed: [1.8, 3.4], size: [0.45, 0.9], tex: 'foam', c1: WATER.foam1, c2: WATER.foam2, a: 0.5, grav: 1, sz: [0.5, 1, 1.1, 1.2] });
  for (let i = 0; i < 5; i++) fx.P({ tex: 'bubble', norm: true, p: p.clone().add(V3(rnd(-0.4, 0.4), rnd(0.1, 0.7), rnd(-0.4, 0.4))), v: V3(0, rnd(0.5, 1.2), 0), c: WATER.c2, s0: 0.22, s1: 0.36, a0: 1, a1: 0, life: rnd(0.6, 1.1) }, true);
  fx.D({ tex: 'circle_05', p: g, c: WATER.dark, s0: 0.4 * big, s1: 2.6 * big, a0: 0.7, a1: 0, life: 0.6 });
  fx.D({ tex: 'foam', p: g, c: WATER.foam2, norm: true, s0: 1 * big, s1: 2.3 * big, a0: 0.65, a1: 0, life: 1.5, vr: 0.6, y: 0.07 });
}

/** Redemoinho no chão com gêiser no centro. */
export function whirl(fx: SpellFx, g: THREE.Vector3, R: number, dur: number, big = 1) {
  fx.D({ tex: 'twirl_02', p: g, c: WATER.dark, s0: R * 2.6, s1: R * 2, a0: 0.9, a1: 0, life: dur + 0.5, vr: -5 });
  fx.D({ tex: 'twirl_02', p: g, c: WATER.c1, s0: R * 1.6, s1: R * 1.1, a0: 0.7, a1: 0, life: dur + 0.5, vr: -8, y: 0.09 });
  fx.D({ tex: 'foam', p: g, c: WATER.foam2, norm: true, s0: R * 2.4, s1: R * 2.7, a0: 0.6, a1: 0, life: dur + 0.7, vr: -2, y: 0.07 });
  const gey = QS({ p: g.clone().setY(g.y + 0.1), rot: UP, loop: true, dur: 0.5, shape: new ConeEmitter({ radius: 0.3 * big, angle: 0.14, thickness: 1 }), rate: 160 * big, life: [0.6, 1], speed: [6 * big, 9.5 * big], size: [0.14, 0.3], grav: 10, stretch: true });
  const mist = QS({ p: g.clone().setY(g.y + 0.3), rot: UP, loop: true, dur: 0.5, shape: new ConeEmitter({ radius: R * 0.6, angle: 0.6 }), rate: 28, life: [0.8, 1.3], speed: [1, 2.2], size: [0.8, 1.5], tex: 'foam', c1: WATER.foam1, c2: WATER.foam2, a: 0.3, sz: [0.5, 1, 1.2, 1.4] });
  fx.task(dur, () => {
    for (let j = 0; j < 3; j++) {
      const a = rnd(0, 6.28), r = R * rnd(0.5, 1);
      fx.P({ tex: 'drop', norm: true, p: g.clone().add(V3(Math.cos(a) * r, 0.12, Math.sin(a) * r)), v: V3(-Math.sin(a) * 4.5 - Math.cos(a) * 1.2, rnd(0.3, 1.4), Math.cos(a) * 4.5 - Math.sin(a) * 1.2), c: j ? WATER.c1 : WATER.c2, s0: 0.26, s1: 0.05, life: 0.5, g: 3 }, true);
    }
    if (Math.random() < 0.3) fx.P({ tex: 'bubble', norm: true, p: g.clone().add(V3(rnd(-R, R) * 0.6, 0.15, rnd(-R, R) * 0.6)), v: V3(0, rnd(0.6, 1.4), 0), c: WATER.c2, s0: 0.2, s1: 0.4, a0: 1, a1: 0, life: 1 }, true);
  }, () => end(gey, mist));
  fx.flash(WATER.c1, 4 * big, g.clone().add(V3(0, 1, 0)), dur * 0.6, 7);
}

const waterMat = new THREE.MeshStandardMaterial({ color: 0x5cc8ff, emissive: 0x0a5aa8, emissiveIntensity: 0.5, transparent: true, opacity: 0.78, roughness: 0.05, metalness: 0.1, depthWrite: false });
/** Onda que se espalha em volta (Nova). */
export function wave(fx: SpellFx, g: THREE.Vector3, R = 4) {
  QS({ p: g.clone().setY(g.y + 0.25), rot: UP, shape: new CircleEmitter({ radius: 0.6, thickness: 0.1 }), n: 140, life: [0.5, 0.8], speed: [R * 1.5, R * 2.1], size: [0.2, 0.4], grav: 5, stretch: true });
  QS({ p: g.clone().setY(g.y + 0.2), rot: UP, shape: new CircleEmitter({ radius: 0.6, thickness: 0.1 }), n: 70, life: [0.5, 0.8], speed: [R * 1.2, R * 1.7], size: [0.6, 1.1], tex: 'foam', c1: WATER.foam1, c2: WATER.foam2, a: 0.45 });
  if (!root) return;
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.22, 10, 56), waterMat.clone());
  m.rotation.x = -Math.PI / 2; m.position.copy(g).setY(g.y + 0.18); root.add(m);
  const sc = root;
  fx.task(0.8, lt => { const k = lt / 0.8, r = 0.5 + k * R; m.scale.set(r, r, 1.4 - k * 0.9); (m.material as THREE.MeshStandardMaterial).opacity = 0.8 * (1 - k); }, () => { sc.remove(m); m.geometry.dispose(); });
}

/** Jato curto de gotas numa direção (rastro, preparo, golpes). */
export function spray(p: THREE.Vector3, at: THREE.Vector3, n = 14, sp = 5, ang = 0.25) {
  QS({ p, at, shape: new ConeEmitter({ radius: 0.08, angle: ang, thickness: 1 }), n, life: [0.25, 0.5], speed: [sp * 0.7, sp * 1.2], size: [0.1, 0.2], grav: 6, stretch: true });
}

// ---------- água dos cenários: superfície animada (sem passe de reflexo, leve no celular) ----------
export const waterTime = { value: 0 };
/** Material de água com ondas e brilhos que andam (usa a posição no mundo, não precisa de UV). */
export function makeWaterMaterial(color: number, opacity = 0.82, scale = 1, lava = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: lava ? 0.6 : 0.12, metalness: lava ? 0 : 0.15, transparent: opacity < 1, opacity, emissive: color, emissiveIntensity: lava ? 0 : 0.1 });
  m.userData.water = true;
  m.onBeforeCompile = sh => {
    sh.uniforms.uWaterT = waterTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvWp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;\n#else\nvWp = (modelMatrix * vec4(position, 1.0)).xyz;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; uniform float uWaterT;
      float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float wNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float wFbm(vec2 p) { return wNoise(p) * 0.55 + wNoise(p * 2.13 + 7.1) * 0.3 + wNoise(p * 4.7 + 3.3) * 0.15; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 q = vWp.xz * ${(0.55 * scale).toFixed(2)}; float t = uWaterT * ${lava ? '0.12' : '0.35'};
        vec2 warp = vec2(wFbm(q + vec2(t, -t * 0.7)), wFbm(q * 1.3 + vec2(-t * 0.8, t) + 4.0));
        float w = wFbm(q * 1.6 + warp * 1.7 + vec2(t * 0.6, t * 0.4));
        ${lava
    ? `float crack = smoothstep(0.5, 0.74, w);
        diffuseColor.rgb = mix(vec3(0.07, 0.022, 0.014), diffuseColor.rgb * 0.75, crack);
        totalEmissiveRadiance = mix(vec3(0.05, 0.004, 0.0), vec3(0.85, 0.2, 0.02), crack) + vec3(0.5, 0.3, 0.03) * smoothstep(0.72, 0.9, w);`
    : `diffuseColor.rgb *= 0.72 + 0.5 * w;
        float foam = smoothstep(0.62, 0.8, wFbm(q * 3.1 + warp * 2.0 - vec2(t, 0.0)));
        diffuseColor.rgb += vec3(0.5, 0.7, 0.75) * foam * 0.22;
        totalEmissiveRadiance += vec3(0.6, 0.9, 1.0) * foam * 0.12;`}`);
  };
  m.customProgramCacheKey = () => 'water' + scale + lava;
  return m;
}
/** Troca os materiais chamados "water" de um modelo pela água animada. */
export function animateWaterIn(root: THREE.Object3D) {
  const made = new Map<THREE.Material, THREE.Material>();
  root.traverse(o => {
    const me = o as THREE.Mesh;
    if (!me.isMesh) return;
    const swap = (x: THREE.Material) => {
      if (!/^water$/i.test(x.name)) return x;
      if (!made.has(x)) made.set(x, makeWaterMaterial((x as THREE.MeshStandardMaterial).color.getHex(), 0.85, 2.2));
      return made.get(x)!;
    };
    me.material = Array.isArray(me.material) ? me.material.map(swap) : swap(me.material);
  });
}
/** Mar ou lago em volta do andar: um plano grande que acompanha a câmera. */
export function makeSea(color: number, lava = false): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), makeWaterMaterial(color, lava ? 1 : 0.92, lava ? 0.5 : 0.7, lava));
  m.rotation.x = -Math.PI / 2; m.renderOrder = -1; m.receiveShadow = true;
  return m;
}
