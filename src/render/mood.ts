// Direção de luz de cada fase (src/data/iluminacao.json): cores das luzes, tint das estruturas,
// piso refletivo e o que flutua no ar. Fica separado do etapas.json para não brigar com a curadoria das peças.
import * as THREE from 'three';
import data from '../data/iluminacao.json';
import type { Theme } from '../progression';

export type AmbientKind = 'brasas' | 'cinzas' | 'fumaca' | 'nevoa' | 'chuva' | 'neve' | 'vagalumes' | 'poeira' | 'estrelas' | 'folhas' | 'faiscas';

export interface Mood {
  sky?: [string, string]; fog?: number; fogNear?: number; fogFar?: number;
  hemiSky?: number; hemiGround?: number; hemiIntensity?: number;
  sun?: number; sunIntensity?: number;
  side: { color: number; intensity: number };
  torches: number[]; torchPower: number;
  tint: { walls: number; props: number; floor: number; base: number };
  floor: { mirror: boolean; rough: number; metal: number; power: number; sky: [string, string]; spots: string[] } | null;
  particles: { kind: AmbientKind; color: number; n: number }[];
  dress: string[]; crystal: number;
  patches: number; patchScale: number;
  grass: { base: number; tip: number; size: number; density: number } | null; snow: number; rails: boolean;
  bloom?: number;
}

interface RawMood {
  ceu?: string[]; fog?: string; neblina?: number[]; luzCeu?: string; luzChao?: string; forcaCeu?: number; sol?: string; forcaSol?: number;
  lateral?: { cor: string; forca: number }; tochas?: string[]; forcaTocha?: number;
  tint?: { paredes?: string; objetos?: string; piso?: string; base?: string };
  piso?: { reflexo?: boolean; aspereza?: number; metal?: number; forca?: number; ceu?: string[]; luzes?: string[] };
  particulas?: { tipo: string; cor: string; qtd: number }[]; manchas?: number; manchasEscala?: number; mato?: { pe?: string; ponta?: string; tamanho?: number; densidade?: number }; neveNoChao?: number; trilhos?: boolean; vestir?: string[]; cristal?: string; brilho?: number;
}

const hx = (c: string | undefined, d: number) => (c ? parseInt(c.replace('#', ''), 16) : d);
const hxo = (c: string | undefined) => (c ? parseInt(c.replace('#', ''), 16) : undefined);

const cache = new Map<string, Mood>();
export function moodOf(t: Theme): Mood {
  let m = cache.get(t.name);
  if (m) return m;
  const r = ((data.fases as Record<string, RawMood>)[t.name] ?? {}) as RawMood;
  m = {
    sky: r.ceu ? [r.ceu[0], r.ceu[1]] : undefined, fog: hxo(r.fog), fogNear: r.neblina?.[0], fogFar: r.neblina?.[1],
    hemiSky: hxo(r.luzCeu), hemiGround: hxo(r.luzChao), hemiIntensity: r.forcaCeu,
    sun: hxo(r.sol), sunIntensity: r.forcaSol,
    side: { color: hx(r.lateral?.cor, 0xffffff), intensity: r.lateral?.forca ?? 0 },
    torches: (r.tochas ?? []).map(c => hx(c, t.lightColor)), torchPower: r.forcaTocha ?? 1,
    tint: {
      walls: hx(r.tint?.paredes, 0xffffff), props: hx(r.tint?.objetos, 0xffffff),
      floor: hx(r.tint?.piso, 0xffffff), base: hx(r.tint?.base, 0xffffff),
    },
    floor: r.piso?.reflexo ? {
      mirror: true, rough: r.piso.aspereza ?? 0.2, metal: r.piso.metal ?? 0.4, power: r.piso.forca ?? 1,
      sky: [r.piso.ceu?.[0] ?? '#6a3cd8', r.piso.ceu?.[1] ?? '#100420'], spots: r.piso.luzes ?? ['#ffa24a'],
    } : null,
    particles: (r.particulas ?? []).map(p => ({ kind: p.tipo as AmbientKind, color: hx(p.cor, 0xffffff), n: p.qtd })),
    dress: r.vestir ?? [], crystal: hx(r.cristal, 0x8fd8ff),
    patches: r.manchas ?? 0.25, patchScale: r.manchasEscala ?? 1,
    grass: r.mato ? { base: hx(r.mato.pe, 0x1c3a1a), tip: hx(r.mato.ponta, 0x7fae5a), size: r.mato.tamanho ?? 1, density: r.mato.densidade ?? 1 } : null,
    snow: r.neveNoChao ?? 0, rails: !!r.trilhos,
    bloom: r.brilho,
  };
  if (!m.torches.length) m.torches = [t.lightColor];
  cache.set(t.name, m);
  return m;
}

/** Cor da luz pontual num ponto (alterna as cores da fase de forma fixa por posição). */
export function torchColorAt(m: Mood, p: THREE.Vector3): number {
  const i = Math.abs(Math.round(p.x * 0.5) * 7 + Math.round(p.z * 0.5) * 13) % m.torches.length;
  return m.torches[i];
}

/** Multiplica duas cores (tint sobre tint). */
export function mulColor(a: number, b: number): number {
  if (b === 0xffffff) return a;
  if (a === 0xffffff) return b;
  return new THREE.Color(a).multiply(new THREE.Color(b)).getHex();
}

// ---------- reflexo do piso: um "céu" pequeno com manchas de luz, pré-filtrado (PMREM) ----------
const envCache = new Map<string, THREE.Texture>();
export function mirrorEnv(renderer: THREE.WebGLRenderer, m: Mood, key: string): THREE.Texture | null {
  if (!m.floor) return null;
  if (envCache.has(key)) return envCache.get(key)!;
  const sc = new THREE.Scene();
  const top = new THREE.Color(m.floor.sky[0]), bot = new THREE.Color(m.floor.sky[1]);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: top }, bot: { value: bot } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float k = smoothstep(-0.25, 0.8, vP.y); gl_FragColor = vec4(mix(bot, top, k), 1.0); }',
  }));
  sc.add(dome);
  // manchas de luz no "teto": viram os brilhos que correm pelo piso
  m.floor.spots.forEach((c, i) => {
    for (let k = 0; k < 3; k++) {
      const a = (i * 3 + k) * 2.39, el = 0.35 + 0.5 * ((k * 0.37 + i * 0.21) % 1);
      const s = new THREE.Mesh(new THREE.SphereGeometry(3.5 + k, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2) }));
      s.position.set(Math.cos(a) * Math.cos(el) * 40, Math.sin(el) * 40, Math.sin(a) * Math.cos(el) * 40);
      sc.add(s);
    }
  });
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(sc, 0.02).texture;
  pm.dispose();
  sc.traverse(o => { const me = o as THREE.Mesh; if (me.isMesh) { me.geometry.dispose(); (me.material as THREE.Material).dispose(); } });
  envCache.set(key, tex);
  return tex;
}

let currentEnv: THREE.Texture | null = null;
export const setFloorEnv = (t: THREE.Texture | null) => { currentEnv = t; };
export const floorEnv = () => currentEnv;
