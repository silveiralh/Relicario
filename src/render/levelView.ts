import * as THREE from 'three';
import { posedClone } from './assets';
import { CELL, RISE, STAIR_GAP } from '../config';
import { Floor, key } from '../level';
import { Theme } from '../progression';
import { fitScale, instanced, models, propClone } from './assets';
import { floorEnv, Mood, moodOf, mulColor, torchColorAt } from './mood';
import { grassField, snowCap, snowMounds } from './foliage';

/** Converte células do mundo para posição 3D (centro da célula). */
export const wx = (x: number) => x * CELL;
export const wz = (y: number) => y * CELL;

export interface FloorView {
  group: THREE.Group;
  stair: THREE.Group | null;
  spikes: { obj: THREE.Object3D; x: number; y: number; phase: number }[];
  plates: THREE.Mesh[];
  targets: THREE.Object3D[];
  lights: THREE.Vector3[]; // posições de tochas/brilhos para o conjunto de luzes
  occluders: Occluder[]; // peças altas que ficam transparentes quando escondem o mago
  /** Altura real do topo do piso num ponto do mundo (avisos no chão ficam logo acima dela). */
  topAt: (x: number, z: number) => number;
}

export interface Occluder { obj: THREE.Object3D; x: number; z: number; top: number; r: number; fade: number; mats?: THREE.Material[] }

const CAM_DIR = new THREE.Vector3(30, 22, 30).normalize();
/** O mago (ou algo no ponto p) está escondido atrás desta peça, vista pela câmera? */
export function hides(o: Occluder, p: THREE.Vector3) {
  if (o.top <= p.y) return false;
  const tTop = (o.top - p.y) / CAM_DIR.y;
  const dx = o.x - p.x, dz = o.z - p.z;
  const hx = CAM_DIR.x, hz = CAM_DIR.z;
  const t = Math.max(0, Math.min(tTop, (dx * hx + dz * hz) / (hx * hx + hz * hz)));
  const qx = p.x + hx * t - o.x, qz = p.z + hz * t - o.z;
  return qx * qx + qz * qz < o.r * o.r;
}

/** Deixa a peça translúcida (k = 0 opaca, 1 bem transparente). */
export function setFade(o: Occluder, k: number) {
  if (Math.abs(k - o.fade) < 0.01 && (k === 0 || k === 1)) return;
  o.fade = k;
  if (!o.mats) {
    o.mats = [];
    o.obj.traverse(c => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      m.material = Array.isArray(m.material) ? m.material.map(x => x.clone()) : (m.material as THREE.Material).clone();
      (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => o.mats!.push(x));
    });
  }
  const op = 1 - 0.75 * k;
  for (const m of o.mats) {
    const tr = op < 0.99;
    if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    m.opacity = op; m.depthWrite = !tr;
  }
  o.obj.traverse(c => { c.castShadow = op > 0.6; });
}

const plateGeo = new THREE.CylinderGeometry(0.75, 0.85, 0.16, 24);
const crystalGeo = new THREE.OctahedronGeometry(0.5, 0);
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
export { glowTex };

function numberTexture(n: number) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.font = 'bold 44px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#fff'; g.shadowColor = '#000'; g.shadowBlur = 6;
  g.fillText(String(n), 32, 34);
  return new THREE.CanvasTexture(c);
}

export function buildFloor(f: Floor, theme: Theme): FloorView {
  const group = new THREE.Group();
  const mood = moodOf(theme);
  const T = mood.tint;
  const founds: THREE.Matrix4[] = [];
  // piso: modelo principal + variações sorteadas; o caminho central pode ter outra peça por cima
  const byModel = new Map<string, THREE.Matrix4[]>();
  const pathM: THREE.Matrix4[] = [];
  const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + f.index * 74.7) * 43758.5453; return v - Math.floor(v); };
  for (let x = f.rect.x0; x < f.rect.x1; x++) for (let y = f.rect.y0; y < f.rect.y1; y++) {
    if (f.holes.has(key(x, y))) continue;
    const cx = wx(x + 0.5), cz = wz(y + 0.5);
    const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.floor(hash(y, x) * 4) * Math.PI / 2);
    let model = theme.tile;
    let r = hash(x, y);
    for (const v of theme.tileVariants) { if (r < v.chance) { model = v.modelo; break; } r -= v.chance; }
    const sc = fitScale(model);
    if (!byModel.has(model)) byModel.set(model, []);
    byModel.get(model)!.push(new THREE.Matrix4().compose(new THREE.Vector3(cx, f.h, cz), rot, new THREE.Vector3(sc, 1, sc)));
    if (theme.path?.modelo && f.lane(x, y)) {
      const ps = fitScale(theme.path.modelo);
      pathM.push(new THREE.Matrix4().compose(new THREE.Vector3(cx, f.h + 0.02, cz), rot, new THREE.Vector3(ps, 1, ps)));
    }
    founds.push(new THREE.Matrix4().compose(new THREE.Vector3(cx, f.h - 2.08, cz), new THREE.Quaternion(), new THREE.Vector3(1 / 1.1, 1, 1 / 1.1)));
  }
  const floorGroup = new THREE.Group();
  for (const [model, mats] of byModel) floorGroup.add(instanced(model, mats, mulColor(theme.tileTint, T.floor)));
  if (pathM.length) floorGroup.add(instanced(theme.path!.modelo!, pathM, mulColor(theme.path!.cor, T.floor)));
  if (mood.floor) mirrorFloor(floorGroup, mood);
  if (mood.patches > 0 || mood.snow > 0) patchFloor(floorGroup, mood.patches, mood.patchScale, mood.snow);
  group.add(floorGroup);
  group.add(instanced('floor_foundation_allsides', founds, mulColor(theme.foundationTint, T.base), { cast: true, receive: true }));

  // rocha flutuante embaixo de cada cômodo (os corredores ficam como pontes)
  const rockMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(mulColor(theme.foundationTint, T.base)).multiplyScalar(0.35), roughness: 1, flatShading: true });
  for (const r of f.rooms) {
    const w = r.x1 - r.x0, d = r.y1 - r.y0, s = Math.max(w, d);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(s * CELL * 0.5, s * 0.9 + 2, 6, 1), rockMat);
    rock.rotation.x = Math.PI;
    rock.rotation.y = (r.x0 * 7 + r.y0 * 3) % 6;
    rock.scale.set(w / s, 1, d / s);
    rock.position.set(wx((r.x0 + r.x1) / 2), f.h - 2 - (s * 0.9 + 2) / 2, wz((r.y0 + r.y1) / 2));
    group.add(rock);
  }

  const lights: THREE.Vector3[] = [];
  const occluders: Occluder[] = [];
  const box = new THREE.Box3();
  // objetos que ocupam células
  for (const [k, pc] of f.blocked) {
    const [x, y] = k.split(',').map(Number);
    if (pc.modelo === 'torch') {
      const torch = propClone(theme.torch);
      const low = theme.torch === 'torch_lit';
      torch.scale.setScalar(theme.torchScale);
      torch.position.set(wx(x + 0.5), f.h + (low ? 0.55 : 0), wz(y + 0.5));
      group.add(torch);
      const lp = torch.position.clone().add(new THREE.Vector3(0, 1.2, 0));
      lights.push(lp);
      // a poça e o reflexo ficam logo acima do topo real do piso (cada pacote de piso tem altura própria)
      const top = floorTopAt(floorGroup, lp.x, lp.z, f.h);
      group.add(lightPool(lp, top, torchColorAt(mood, lp), mood.floor ? 1.25 : 1));
      if (mood.floor) group.add(lightStreak(lp, top, torchColorAt(mood, lp), mood.floor.power));
      continue;
    }
    if (pc.hide) continue; // parte de uma estrutura grande, já desenhada
    const o = pc.estatua ? posedClone(pc.modelo, theme.statues.cor) : propClone(pc.modelo, T.props, pc.at ? undefined : theme.emissiveProp);
    o.scale.setScalar(pc.escala);
    o.position.set(wx(pc.at ? pc.at.x : x + 0.5), f.h + (pc.altura ?? 0), wz(pc.at ? pc.at.y : y + 0.5));
    o.rotation.y = pc.rot;
    if (mood.snow > 0) snowCap(o, mood.snow);
    group.add(o);
    box.setFromObject(o);
    if (box.max.y - f.h > 1.4) occluders.push({ obj: o, x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2, top: box.max.y, r: Math.max(0.9, ((box.max.x - box.min.x) + (box.max.z - box.min.z)) / 4 * 0.85), fade: 0 });
    if (theme.emissiveProp && hash(x, y) < 0.4) lights.push(o.position.clone().add(new THREE.Vector3(0, 1.5, 0)));
  }
  // bordas do fundo
  for (const w of f.walls) {
    const o = propClone(w.modelo, mulColor(theme.borders.cor, T.walls));
    o.scale.setScalar(w.escala);
    if (w.canto) o.position.set(wx(w.x) - 0.5, f.h, wz(w.y) - 0.5);
    else o.position.set(wx(w.x) - (w.rot ? 0.5 : 0), f.h, wz(w.y) - (w.rot ? 0 : 0.5));
    o.rotation.y = w.rot;
    if (mood.snow > 0) snowCap(o, mood.snow);
    group.add(o);
  }
  // enfeites
  for (const d of f.decor) {
    const o = propClone(d.modelo, T.props);
    o.scale.setScalar(d.escala);
    o.position.set(wx(d.x), f.h, wz(d.y));
    o.rotation.y = d.rot;
    o.traverse(c => { c.castShadow = false; });
    group.add(o);
  }
  dressFloor(f, theme, mood, group);
  groundCover(f, mood, group);
  if (mood.rails) mineRails(f, group);

  // espinhos
  const spikes: FloorView['spikes'] = [];
  for (const sp of f.spikes) {
    const o = propClone('floor_tile_big_spikes');
    o.scale.set(0.5, 0.55, 0.5);
    o.position.set(wx(sp.x + 0.5), f.h - 1.1, wz(sp.y + 0.5));
    group.add(o);
    // marca no chão para avisar do perigo
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ color: 0x401010, transparent: true, opacity: 0.55 }));
    mark.rotation.x = -Math.PI / 2; mark.position.set(wx(sp.x + 0.5), f.h + 0.07, wz(sp.y + 0.5));
    group.add(mark);
    spikes.push({ obj: o, x: sp.x, y: sp.y, phase: sp.phase });
  }

  // puzzle
  const plates: THREE.Mesh[] = [];
  const targets: THREE.Object3D[] = [];
  if (f.puzzle) {
    f.puzzle.cells.forEach((c, i) => {
      if (f.puzzle!.kind === 'targets') {
        const t = new THREE.Group();
        const m = new THREE.Mesh(crystalGeo, new THREE.MeshStandardMaterial({ color: 0x9ff6ff, emissive: 0x3fd0ff, emissiveIntensity: 1.6, roughness: 0.2, flatShading: true }));
        m.scale.set(0.9, 1.5, 0.9);
        m.castShadow = true;
        t.add(m);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0x3a3a5a, roughness: 0.8 }));
        base.position.y = -1; t.add(base);
        t.position.set(wx(c.x + 0.5), f.h + 1.25, wz(c.y + 0.5));
        group.add(t);
        targets.push(t);
      } else {
        const color = f.puzzle!.kind === 'timed' ? 0xffb040 : f.puzzle!.kind === 'sequence' ? 0xc58bff : 0x5fe8e0;
        const p = new THREE.Mesh(plateGeo, new THREE.MeshStandardMaterial({ color: 0x2a2a3a, emissive: color, emissiveIntensity: 0.25, roughness: 0.4, metalness: 0.3 }));
        p.position.set(wx(c.x + 0.5), f.h + 0.08, wz(c.y + 0.5));
        p.receiveShadow = true;
        p.userData.color = color;
        group.add(p);
        plates.push(p);
        if (f.puzzle!.kind === 'sequence') {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: numberTexture(i + 1), transparent: true, depthTest: false }));
          sp.scale.setScalar(0.9); sp.position.set(0, 0.9, 0); sp.visible = false;
          p.add(sp);
        }
      }
    });
  }

  // escada (aparece quando o andar é concluído)
  let stair: THREE.Group | null = null;
  if (f.stair) {
    stair = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: theme.stairTint, roughness: 0.85 });
    const edge = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x8f7bff, emissiveIntensity: 0.6 });
    const steps = STAIR_GAP * 2;
    const st = f.stair;
    for (let k = 0; k < steps; k++) {
      const t0 = (k + 1) / steps;
      const hTop = f.h + t0 * RISE;
      const height = hTop - (f.h - 1.2);
      const geo = f.dir === 'x'
        ? new THREE.BoxGeometry(CELL / 2, height, (st.y1 - st.y0) * CELL)
        : new THREE.BoxGeometry((st.x1 - st.x0) * CELL, height, CELL / 2);
      const step = new THREE.Mesh(geo, mat);
      step.castShadow = true; step.receiveShadow = true;
      const along = (k + 0.5) / steps * STAIR_GAP;
      if (f.dir === 'x') step.position.set(wx(f.ox - along), hTop - height / 2, wz((st.y0 + st.y1) / 2));
      else step.position.set(wx((st.x0 + st.x1) / 2), hTop - height / 2, wz(f.oy - along));
      stair.add(step);
      const lip = new THREE.Mesh(f.dir === 'x' ? new THREE.BoxGeometry(0.08, 0.06, (st.y1 - st.y0) * CELL) : new THREE.BoxGeometry((st.x1 - st.x0) * CELL, 0.06, 0.08), edge);
      if (f.dir === 'x') lip.position.set(wx(f.ox - along + 0.25), hTop + 0.02, wz((st.y0 + st.y1) / 2));
      else lip.position.set(wx((st.x0 + st.x1) / 2), hTop + 0.02, wz(f.oy - along + 0.25));
      stair.add(lip);
    }
    stair.visible = false;
    group.add(stair);
  }

  return { group, stair, spikes, plates, targets, lights, occluders, topAt: (x: number, z: number) => floorTopAt(floorGroup, x, z, f.h) };
}

// ---------- luz e cenário de cada fase ----------

/**
 * Altura do topo do piso em volta de um ponto (raio de ~1,5): as poças de luz são desenhadas logo acima.
 * Antes ficavam fixas em h + 0,05, que é o próprio topo de alguns pisos (madeira) e fica abaixo das bordas
 * de outros (ladrilho da Cripta): o desenho brigava com o chão e piscava em listras (z-fighting).
 */
const ray = new THREE.Raycaster();
const DOWN = new THREE.Vector3(0, -1, 0);
function floorTopAt(floorGroup: THREE.Object3D, x: number, z: number, h: number): number {
  floorGroup.updateMatrixWorld(true);
  let top = h;
  for (const [dx, dz] of [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]]) {
    ray.set(new THREE.Vector3(x + dx, h + 2, z + dz), DOWN);
    ray.far = 3;
    const hit = ray.intersectObject(floorGroup, true)[0];
    if (hit) top = Math.max(top, hit.point.y);
  }
  return Math.min(top, h + 0.6);
}

/** Poça de luz no chão embaixo de uma tocha (barata: não é uma luz de verdade). */
const poolGeo = new THREE.PlaneGeometry(1, 1);
/** Material de decalque no chão: desenhado por cima do piso sem brigar com ele pela profundidade. */
function decalMat(color: number, opacity: number) {
  return new THREE.MeshBasicMaterial({
    map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
}
function lightPool(p: THREE.Vector3, h: number, color: number, k: number) {
  const m = new THREE.Mesh(poolGeo, decalMat(color, 0.32 * k));
  m.rotation.x = -Math.PI / 2;
  m.scale.setScalar(6.5 * k);
  m.position.set(p.x, h + 0.03, p.z);
  m.renderOrder = 1;
  return m;
}

/**
 * Reflexo da chama no piso polido/molhado: a imagem espelhada de uma luz a altura h aparece
 * deslocada na direção da câmera (+x,+z), esticada nessa direção.
 */
function lightStreak(p: THREE.Vector3, h: number, color: number, k: number) {
  const up = Math.max(0.6, p.y - h);
  const m = new THREE.Mesh(poolGeo, decalMat(color, Math.min(0.9, 0.45 * k)));
  m.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
  m.scale.set(0.9, up * 3.2, 1);
  const d = up * 1.36 * 0.72;
  m.position.set(p.x + d, h + 0.04, p.z + d);
  m.renderOrder = 1;
  return m;
}

/** Piso polido que reflete o "céu" da fase (mapa de ambiente pré-filtrado, sem passe extra de reflexo). */
function mirrorFloor(g: THREE.Group, mood: Mood) {
  const env = floorEnv();
  if (!env || !mood.floor) return;
  const done = new Map<THREE.Material, THREE.Material>();
  g.traverse(o => {
    const me = o as THREE.Mesh;
    if (!me.isMesh) return;
    const src = me.material as THREE.MeshStandardMaterial;
    if (!done.has(src)) {
      const c = src.clone();
      c.envMap = env; c.envMapIntensity = mood.floor!.power;
      c.roughness = mood.floor!.rough; c.metalness = mood.floor!.metal;
      done.set(src, c);
    }
    me.material = done.get(src)!;
  });
}

/**
 * Manchas de luz e sombra no piso (ruído no espaço do mundo): quebra o chão "chapado" como luar
 * filtrado por folhas, fuligem na forja ou umidade na pedra. k = força (0..1).
 */
const patchMats = new Map<string, THREE.Material>();
function patchFloor(g: THREE.Group, k: number, scale: number, snow = 0) {
  g.traverse(o => {
    const me = o as THREE.Mesh;
    if (!me.isMesh) return;
    const src = me.material as THREE.MeshStandardMaterial;
    const id = src.uuid + k + scale + ':' + snow;
    if (!patchMats.has(id)) {
      const c = src.clone();
      c.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPw;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvPw = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;\n#else\nvPw = (modelMatrix * vec4(position, 1.0)).xyz;\n#endif');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vPw;
          float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float pNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(pHash(i), pHash(i + vec2(1.0, 0.0)), f.x), mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), f.x), f.y); }`)
          .replace('#include <map_fragment>', `#include <map_fragment>
            { vec2 q = vPw.xz * ${(0.09 * scale).toFixed(3)};
              float n = pNoise(q) * 0.6 + pNoise(q * 2.7 + 5.0) * 0.3 + pNoise(q * 7.0 + 2.0) * 0.1;
              diffuseColor.rgb *= mix(1.0 - ${k.toFixed(2)}, 1.0 + ${(k * 0.45).toFixed(2)}, smoothstep(0.25, 0.75, n));
              float sn = pNoise(q * 1.7 + 11.0) * 0.65 + pNoise(q * 5.3 + 3.0) * 0.35;
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.97), ${snow.toFixed(2)} * smoothstep(0.38, 0.62, sn)); }`);
      };
      c.customProgramCacheKey = () => 'patch' + k + scale + ':' + snow;
      patchMats.set(id, c);
    }
    me.material = patchMats.get(id)!;
  });
}

const crystalBits = new THREE.OctahedronGeometry(0.5, 0);
const emberBits = new THREE.DodecahedronGeometry(0.22, 0);
/** Peça pequena de enfeite: modelo da fase ou peça procedural (cristal brilhante, brasa). */
function dressPiece(name: string, theme: Theme, mood: Mood, tint: number, r: () => number): THREE.Object3D | null {
  if (name === 'cristal') {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(mood.crystal).lerp(new THREE.Color(0xffffff), 0.35), emissive: mood.crystal, emissiveIntensity: 1.3, roughness: 0.25, flatShading: true });
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(crystalBits, mat);
      const s = 0.18 + r() * 0.28;
      c.scale.set(s, s * (2.2 + r() * 1.4), s);
      c.position.set((r() - 0.5) * 0.6, s * 0.9, (r() - 0.5) * 0.6);
      c.rotation.set((r() - 0.5) * 0.7, r() * 3, (r() - 0.5) * 0.7);
      g.add(c);
    }
    return g;
  }
  if (name === 'brasa') {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a0e08, emissive: 0xff4a10, emissiveIntensity: 1.1, roughness: 0.9, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a0a08, roughness: 1, flatShading: true });
    const n = 3 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(emberBits, i % 3 ? dark : mat);
      c.scale.setScalar(0.6 + r() * 0.9);
      c.position.set((r() - 0.5) * 0.9, 0.08, (r() - 0.5) * 0.9);
      c.rotation.set(r() * 3, r() * 3, r() * 3);
      g.add(c);
    }
    return g;
  }
  if (!models[name]) return null;
  const o = propClone(name, tint);
  const known = [...theme.decor, ...theme.cornerDecor].find(d => d.modelo === name);
  o.scale.setScalar((known?.escala ?? 0.8) * (0.85 + r() * 0.3));
  o.rotation.y = r() * Math.PI * 2;
  o.traverse(c => { c.castShadow = false; });
  return o;
}

/**
 * Grupinhos de enfeites (não bloqueiam): ao pé de colunas e estruturas altas e encostados em
 * trechos de parede. Deixam o meio dos cômodos livre e dão "peso" às bordas, em vez de espalhar.
 */
function dressFloor(f: Floor, theme: Theme, mood: Mood, group: THREE.Group) {
  if (!mood.dress.length) return;
  let seed = (f.index * 9301 + f.stage * 49297 + 233) >>> 0;
  const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const busy = new Set<string>();
  f.spikes.forEach(s => busy.add(key(s.x, s.y)));
  f.puzzle?.cells.forEach(c => busy.add(key(c.x, c.y)));
  f.puzzle?.extra?.forEach(c => busy.add(key(c.x, c.y)));
  const free = (x: number, y: number) => {
    const k = key(x, y);
    return x >= f.rect.x0 && x < f.rect.x1 && y >= f.rect.y0 && y < f.rect.y1 && !f.holes.has(k) && !f.blocked.has(k) && !busy.has(k) && !f.lane(Math.floor(x), Math.floor(y)) && !(f.stair && inStair(f, x, y));
  };
  const used = new Set<string>();
  const cluster = (cx: number, cy: number, n: number) => {
    const k = key(cx, cy);
    if (used.has(k) || !free(cx, cy)) return;
    used.add(k);
    for (let i = 0; i < n; i++) {
      const name = mood.dress[Math.floor(r() * mood.dress.length)];
      const o = dressPiece(name, theme, mood, mood.tint.props, r);
      if (!o) continue;
      const a = r() * Math.PI * 2, d = i === 0 ? 0.1 : 0.25 + r() * 0.3;
      o.position.set(wx(cx + 0.5 + Math.cos(a) * d), f.h, wz(cy + 0.5 + Math.sin(a) * d));
      group.add(o);
    }
  };
  // ao pé das peças altas (colunas, árvores, estruturas)
  for (const [k, pc] of f.blocked) {
    if (pc.hide || pc.modelo === 'torch' || (pc.alto ?? 1.5) < 2.5) continue;
    if (r() > 0.55) continue;
    const [x, y] = k.split(',').map(Number);
    const opts = [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]].filter(([a, b]) => free(a, b));
    if (opts.length) { const [a, b] = opts[Math.floor(r() * opts.length)]; cluster(a, b, 2 + Math.floor(r() * 2)); }
  }
  // encostados nas paredes do fundo, um grupinho a cada trecho
  f.walls.forEach((w, i) => {
    if (w.canto || r() > 0.28) return;
    const cx = w.rot ? w.x : w.x - 1 + (i % 2), cy = w.rot ? w.y - 1 + (i % 2) : w.y;
    cluster(cx, cy, 1 + Math.floor(r() * 3));
  });
}
/**
 * Cobertura do chão: mato (tufos por célula, mais denso nas bordas e ao pé das peças, ralo na trilha)
 * e montinhos de neve (junto às paredes e espalhados).
 */
function groundCover(f: Floor, mood: Mood, group: THREE.Group) {
  if (!mood.grass && mood.snow <= 0) return;
  let seed = (f.index * 7919 + f.stage * 104729 + 99) >>> 0;
  const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const busy = new Set<string>();
  f.spikes.forEach(s => busy.add(key(s.x, s.y)));
  f.puzzle?.cells.forEach(c => busy.add(key(c.x, c.y)));
  f.puzzle?.extra?.forEach(c => busy.add(key(c.x, c.y)));
  const floorAt = (x: number, y: number) => x >= f.rect.x0 && x < f.rect.x1 && y >= f.rect.y0 && y < f.rect.y1 && !f.holes.has(key(x, y));
  const grass: { x: number; y: number; z: number; s: number; rot: number }[] = [];
  const mounds: { x: number; y: number; z: number; s: number; rot: number }[] = [];
  for (let x = f.rect.x0; x < f.rect.x1; x++) for (let y = f.rect.y0; y < f.rect.y1; y++) {
    const k = key(x, y);
    if (!floorAt(x, y) || busy.has(k) || (f.stair && inStair(f, x, y))) continue;
    const blocked = f.blocked.has(k);
    const edge = !floorAt(x - 1, y) || !floorAt(x + 1, y) || !floorAt(x, y - 1) || !floorAt(x, y + 1);
    const nearObj = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => f.blocked.has(key(x + a, y + b)));
    const lane = f.lane(x, y);
    if (mood.grass) {
      // quantos tufos nesta célula
      let n = lane ? 1 : 4;
      if (edge || nearObj) n += 3;
      if (blocked) n = 3; // em volta do pé do objeto
      n = Math.round(n * mood.grass.density * (0.6 + r() * 0.8));
      for (let i = 0; i < n; i++) {
        let px = r(), py = r();
        if (blocked) { const a = r() * Math.PI * 2; px = 0.5 + Math.cos(a) * 0.48; py = 0.5 + Math.sin(a) * 0.48; }
        else if (lane && r() < 0.8) { if (r() < 0.5) px = r() < 0.5 ? r() * 0.15 : 0.85 + r() * 0.15; else py = r() < 0.5 ? r() * 0.15 : 0.85 + r() * 0.15; }
        grass.push({ x: wx(x + px), y: f.h + 0.02, z: wz(y + py), s: 0.7 + r() * 0.7, rot: r() * 6.28 });
      }
    }
    if (mood.snow > 0 && !blocked) {
      const back = !floorAt(x - 1, y) || !floorAt(x, y - 1);
      const n = back ? (r() < 0.7 ? 2 : 1) : (!lane && r() < 0.12 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const px = back ? (!floorAt(x - 1, y) ? 0.15 + r() * 0.25 : r()) : r(), py = back ? (!floorAt(x, y - 1) ? 0.15 + r() * 0.25 : r()) : r();
        mounds.push({ x: wx(x + px), y: f.h + 0.02, z: wz(y + py), s: (back ? 0.55 : 0.35) + r() * 0.45, rot: r() * 6.28 });
      }
    }
  }
  if (mood.grass) { const g = grassField(grass, mood.grass); if (g) group.add(g); }
  const m = snowMounds(mounds); if (m) group.add(m);
}

/** Trilhos de vagonete pela trilha principal (da entrada até a escada), com dormentes de madeira. */
const railGeo = new THREE.BoxGeometry(1, 1, 1);
const railMat = new THREE.MeshStandardMaterial({ color: 0xb0aaa4, metalness: 0.5, roughness: 0.3 });
const tieMat = new THREE.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.95 });
function mineRails(f: Floor, group: THREE.Group) {
  const ok = (x: number, y: number) => x >= f.rect.x0 && x < f.rect.x1 && y >= f.rect.y0 && y < f.rect.y1 && !f.holes.has(key(x, y)) && f.lane(x, y) && !f.blocked.has(key(x, y));
  const sx = Math.floor(f.entry.x), sy = Math.floor(f.entry.y);
  if (!ok(sx, sy)) return;
  const goal = f.stair ? { x: (f.stair.x0 + f.stair.x1) / 2, y: (f.stair.y0 + f.stair.y1) / 2 } : { x: (f.rect.x0 + f.rect.x1) / 2, y: (f.rect.y0 + f.rect.y1) / 2 };
  const prev = new Map<string, string>([[key(sx, sy), '']]);
  const q: [number, number][] = [[sx, sy]];
  let best = key(sx, sy), bd = Infinity;
  for (let h = 0; h < q.length; h++) {
    const [x, y] = q[h];
    const d = Math.hypot(x + 0.5 - goal.x, y + 0.5 - goal.y);
    if (d < bd) { bd = d; best = key(x, y); }
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const k = key(nx, ny);
      if (prev.has(k) || !ok(nx, ny)) continue;
      prev.set(k, key(x, y)); q.push([nx, ny]);
    }
  }
  const path: [number, number][] = [];
  for (let k = best; k; k = prev.get(k)!) path.push(k.split(',').map(Number) as [number, number]);
  if (path.length < 3) return;
  const rails: THREE.Matrix4[] = [], ties: THREE.Matrix4[] = [];
  const q0 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, ay] = path[i], [bx, by] = path[i + 1];
    const a = new THREE.Vector3(wx(ax + 0.5), f.h + 0.08, wz(ay + 0.5)), b = new THREE.Vector3(wx(bx + 0.5), f.h + 0.08, wz(by + 0.5));
    const along = bx !== ax; // ao longo de x
    q0.setFromAxisAngle(up, along ? 0 : Math.PI / 2);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    for (const side of [-0.42, 0.42]) {
      const p = mid.clone().add(along ? new THREE.Vector3(0, 0, side) : new THREE.Vector3(side, 0, 0));
      rails.push(new THREE.Matrix4().compose(p, q0, new THREE.Vector3(2.1, 0.1, 0.13)));
    }
    for (const t of [0.25, 0.75]) {
      const p = a.clone().lerp(b, t).setY(f.h + 0.04);
      ties.push(new THREE.Matrix4().compose(p, q0, new THREE.Vector3(0.22, 0.06, 1.25)));
    }
  }
  for (const [list, mat] of [[rails, railMat], [ties, tieMat]] as const) {
    const im = new THREE.InstancedMesh(railGeo, mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.receiveShadow = true;
    im.computeBoundingSphere();
    group.add(im);
  }
}

function inStair(f: Floor, x: number, y: number) {
  const s = f.stair!;
  return x >= s.x0 - 1 && x <= s.x1 && y >= s.y0 - 1 && y <= s.y1;
}

export function disposeFloor(v: FloorView) {
  v.group.traverse(o => {
    const m = o as THREE.Mesh;
    if ((m as unknown as THREE.InstancedMesh).isInstancedMesh) (m as unknown as THREE.InstancedMesh).dispose();
  });
  v.group.removeFromParent();
}
