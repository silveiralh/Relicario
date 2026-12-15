// Vegetação e neve procedurais dos cenários (não bloqueiam nada, só enfeitam):
// - mato: tufos de folhas finas num único InstancedMesh, balançando ao vento no shader;
// - neve: montinhos achatados e uma "capa" de neve no topo de paredes e objetos.
import * as THREE from 'three';
import { waterTime } from './waterfx';

// ---------- mato ----------
/** Um tufo: várias lâminas finas e curvas em volta do centro, com cor do pé (escuro) até a ponta. */
function tuftGeometry(blades = 7): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + r() * 0.8;
    const lean = 0.18 + r() * 0.35, h = 0.55 + r() * 0.55, w = 0.07 + r() * 0.04;
    const ox = Math.cos(a) * 0.08, oz = Math.sin(a) * 0.08;
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx; // direção da inclinação e lateral
    const base = pos.length / 3;
    const segs = 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, ww = w * (1 - t * 0.92), bend = lean * t * t;
      const cx = ox + dx * bend, cz = oz + dz * bend, y = h * t;
      pos.push(cx - px * ww, y, cz - pz * ww, cx + px * ww, y, cz + pz * ww);
      col.push(t, t, t, t, t, t); // r = altura relativa (usada no balanço e na cor)
    }
    for (let s = 0; s < segs; s++) {
      const i = base + s * 2;
      idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const TUFT = tuftGeometry();

function grassMaterial(base: number, tip: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const cb = new THREE.Color(base), ct = new THREE.Color(tip);
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = waterTime;
    sh.uniforms.uBase = { value: cb }; sh.uniforms.uTip = { value: ct };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 color;\nuniform float uT;\nvarying float vH;\nvarying float vSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vH = color.r;
        vec4 wp0 = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vSeed = fract(sin(dot(wp0.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float sw = sin(uT * 1.7 + wp0.x * 0.35 + wp0.z * 0.27) * 0.6 + sin(uT * 3.1 + wp0.x * 0.9) * 0.25;
        transformed.x += sw * 0.16 * vH * vH;
        transformed.z += sw * 0.09 * vH * vH;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uBase; uniform vec3 uTip;\nvarying float vH;\nvarying float vSeed;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(uBase, uTip * (0.8 + 0.4 * vSeed), smoothstep(0.0, 1.0, vH));`);
  };
  m.customProgramCacheKey = () => 'grass';
  return m;
}

export interface GrassSpec { base: number; tip: number; size: number }
/** Muitos tufos de mato num só desenho. spots = posições no chão (mundo) com escala. */
export function grassField(spots: { x: number; y: number; z: number; s: number; rot: number }[], spec: GrassSpec): THREE.InstancedMesh | null {
  if (!spots.length) return null;
  const im = new THREE.InstancedMesh(TUFT, grassMaterial(spec.base, spec.tip), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  spots.forEach((p, i) => {
    const s = p.s * spec.size;
    m.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(up, p.rot), new THREE.Vector3(s, s * (0.8 + (i % 5) * 0.1), s));
    im.setMatrixAt(i, m);
  });
  im.castShadow = false; im.receiveShadow = true;
  im.computeBoundingSphere();
  return im;
}

// ---------- neve ----------
const moundGeo = (() => { const g = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); return g; })();
const snowMat = new THREE.MeshStandardMaterial({ color: 0xe6eef8, roughness: 0.95 });
/** Montinhos de neve achatados (amontoados junto às paredes e espalhados). */
export function snowMounds(spots: { x: number; y: number; z: number; s: number; rot: number }[]): THREE.InstancedMesh | null {
  if (!spots.length) return null;
  const im = new THREE.InstancedMesh(moundGeo, snowMat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  spots.forEach((p, i) => {
    m.compose(new THREE.Vector3(p.x, p.y - 0.02, p.z), q.setFromAxisAngle(up, p.rot), new THREE.Vector3(p.s * 1.4, p.s * 0.32, p.s));
    im.setMatrixAt(i, m);
  });
  im.receiveShadow = true; im.castShadow = false;
  im.computeBoundingSphere();
  return im;
}

/** Capa de neve: o que estiver virado para cima (topo de paredes, colunas, caixas) fica branco. */
const capCache = new Map<string, THREE.Material>();
export function snowCap(obj: THREE.Object3D, k = 1) {
  obj.traverse(o => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || (me as unknown as THREE.InstancedMesh).isInstancedMesh) return;
    const swap = (src: THREE.Material) => {
      if (src.userData.water) return src;
      const id = src.uuid + ':' + k;
      if (!capCache.has(id)) {
        const c = src.clone();
        c.onBeforeCompile = sh => {
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWn;\nvarying vec3 vWp2;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWn = normalize(mat3(modelMatrix) * objectNormal);\nvWp2 = (modelMatrix * vec4(transformed, 1.0)).xyz;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWn;\nvarying vec3 vWp2;')
            .replace('#include <color_fragment>', `#include <color_fragment>
              { float up = smoothstep(0.55, 0.85, vWn.y);
                float n = fract(sin(dot(floor(vWp2.xz * 3.0), vec2(12.9898, 78.233))) * 43758.5453);
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 1.0), up * ${k.toFixed(2)} * (0.85 + 0.15 * n)); }`);
        };
        c.customProgramCacheKey = () => 'snowcap' + k;
        capCache.set(id, c);
      }
      return capCache.get(id)!;
    };
    me.material = Array.isArray(me.material) ? me.material.map(swap) : swap(me.material);
  });
}
