import * as THREE from 'three';

/**
 * Pintura de um inimigo, no mesmo formato do ateliê de pintura:
 * - cores: cada cor original da textura (chave "#rrggbb") vira outra cor, com brilho opcional;
 * - partes: cor por malha inteira (fim do nome da malha, ex. "Cloak", "Blade");
 * - tinta: cor que cobre o que não tem cor própria;
 * - detalhe: 0 = cor lisa, 1 = mantém as sombras do desenho original por baixo;
 * - olhos: cor e força da malha de olhos (ou pontos de luz na cabeça, se o modelo não tem olhos).
 * - opacidade: abaixo de 1 o corpo fica translúcido.
 * Ordem: tinta < parte < cor da textura < parte marcada com "sobre".
 */
export interface Paint {
  detalhe?: number;
  tinta?: string | null;
  /** brilho da tinta (o que não tem cor própria acende junto). */
  tintaBrilho?: number;
  cores?: Record<string, { cor?: string; brilho?: number }>;
  partes?: Record<string, { cor?: string; brilho?: number; sobre?: boolean }>;
  olhos?: { cor: string; forca: number } | null;
  /** 0-1: corpo translúcido (fantasmas). */
  opacidade?: number;
}

type RGB = [number, number, number];
const toLin = (c: number) => Math.pow(c / 255, 2.2);
const toSrgb = (c: number) => Math.round(255 * Math.pow(Math.min(1, Math.max(0, c)), 1 / 2.2));
const rgbOf = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const GLOW = 1.7; // emissiveIntensity do material pintado: o brilho de cada pixel vai na textura

const cache = new Map<string, THREE.MeshStandardMaterial>();
const eyeCache = new Map<string, THREE.MeshStandardMaterial>();

function pixels(tex: THREE.Texture) {
  const im = tex.image as CanvasImageSource & { width: number; height: number };
  const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
  const g = cv.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0);
  return { cv, g, data: g.getImageData(0, 0, cv.width, cv.height) };
}

function bake(src: THREE.MeshStandardMaterial, p: Paint, parte: { cor?: string; brilho?: number; sobre?: boolean } | undefined) {
  const det = p.detalhe ?? 0.5, lift = !!src.userData.lift;
  const keys = Object.entries(p.cores ?? {}).map(([k, v]) => ({ rgb: rgbOf(k), v }));
  const pick = (r: number, g: number, b: number) => {
    let best: (typeof keys)[number] | null = null, bd = 54;
    for (const k of keys) { const d = Math.abs(k.rgb[0] - r) + Math.abs(k.rgb[1] - g) + Math.abs(k.rgb[2] - b); if (d < bd) { bd = d; best = k; } }
    return best?.v;
  };
  const mat = src.clone();
  mat.metalness = 0;
  let anyGlow = lift;
  if (src.map?.image) {
    const { cv, g, data } = pixels(src.map);
    const emi = g.createImageData(data.width, data.height);
    const memo = new Map<number, [number, number, number, number, number, number]>();
    const d = data.data, e = emi.data;
    for (let i = 0; i < d.length; i += 4) {
      const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      let out = memo.get(key);
      if (!out) {
        const r = d[i], gg = d[i + 1], b = d[i + 2];
        const c = pick(r, gg, b);
        let cor = p.tinta ?? null, br = p.tinta ? p.tintaBrilho ?? 0 : 0;
        if (parte?.cor) cor = parte.cor;
        if (parte?.brilho) br = parte.brilho;
        if (c?.cor) cor = c.cor;
        if (c?.brilho != null) br = c.brilho;
        if (parte?.sobre) { if (parte.cor) cor = parte.cor; if (parte.brilho != null) br = parte.brilho; }
        const lr = toLin(r), lg = toLin(gg), lb = toLin(b);
        let o: RGB = [r, gg, b];
        let em: RGB = lift ? [toSrgb(lr * 0.32 / GLOW), toSrgb(lg * 0.32 / GLOW), toSrgb(lb * 0.32 / GLOW)] : [0, 0, 0];
        if (cor) {
          const t = rgbOf(cor).map(toLin);
          const gz = Math.min(1, Math.max(0, (0.299 * lr + 0.587 * lg + 0.114 * lb) * 2.2)), k = 1 + (gz - 1) * det;
          o = [toSrgb(t[0] * k), toSrgb(t[1] * k), toSrgb(t[2] * k)];
          em = [0, 0, 0];
          if (br > 0) { const s = Math.min(1, br * 1.2 / GLOW); em = [toSrgb(t[0] * s), toSrgb(t[1] * s), toSrgb(t[2] * s)]; anyGlow = true; }
        }
        out = [o[0], o[1], o[2], em[0], em[1], em[2]];
        memo.set(key, out);
      }
      d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2];
      e[i] = out[3]; e[i + 1] = out[4]; e[i + 2] = out[5]; e[i + 3] = 255;
    }
    g.putImageData(data, 0, 0);
    // clone() divide a mesma Source com a textura original: cada textura pintada ganha a sua
    const map = src.map.clone(); map.source = new THREE.Source(cv); map.needsUpdate = true;
    mat.map = map;
    if (anyGlow) {
      const ec = document.createElement('canvas'); ec.width = cv.width; ec.height = cv.height; ec.getContext('2d')!.putImageData(emi, 0, 0);
      const emap = src.map.clone(); emap.source = new THREE.Source(ec); emap.needsUpdate = true;
      mat.emissiveMap = emap; mat.emissive = new THREE.Color(0xffffff); mat.emissiveIntensity = GLOW;
    } else { mat.emissiveMap = null; mat.emissive = new THREE.Color(0); }
  } else {
    // sem textura: a cor do material faz o papel da cor original
    const hex = '#' + src.color.getHexString(), [r, gg, b] = rgbOf(hex);
    const c = pick(r, gg, b), cor = parte?.sobre && parte.cor ? parte.cor : c?.cor ?? parte?.cor ?? p.tinta;
    const br = parte?.sobre && parte.brilho != null ? parte.brilho : c?.brilho ?? parte?.brilho ?? (p.tinta ? p.tintaBrilho ?? 0 : 0);
    if (cor) mat.color.set(cor);
    if (br > 0 && cor) { mat.emissive = new THREE.Color(cor); mat.emissiveIntensity = br * 1.2; }
  }
  return mat;
}

/** Pinta todas as malhas do inimigo (armas presas na mão também). true = o modelo tem malha de olhos. */
export function paintModel(root: THREE.Object3D, p: Paint): boolean {
  const pk = JSON.stringify([p.detalhe, p.tinta, p.tintaBrilho, p.cores, p.partes, p.opacidade]);
  let eyes = false;
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.name === 'glowEye') return;
    const src = m.material as THREE.MeshStandardMaterial;
    if (!src || Array.isArray(src) || !(src as THREE.MeshStandardMaterial).isMeshStandardMaterial) return;
    if (/Eyes$/.test(m.name)) {
      eyes = true;
      if (!p.olhos) return;
      const k = `${p.olhos.cor}:${p.olhos.forca}`;
      let e = eyeCache.get(k);
      if (!e) { e = src.clone(); e.map = null; e.color.set(p.olhos.cor); e.emissiveMap = null; e.emissive = new THREE.Color(p.olhos.cor); e.emissiveIntensity = p.olhos.forca * 1.2; eyeCache.set(k, e); }
      m.material = e;
      return;
    }
    const nome = Object.keys(p.partes ?? {}).find(k => m.name === k || m.name.endsWith('_' + k) || m.name.endsWith(k));
    const parte = nome ? p.partes![nome] : undefined;
    const k = `${src.uuid}|${pk}|${nome ?? ''}`;
    let mat = cache.get(k);
    if (!mat) {
      mat = bake(src, p, parte);
      if (p.opacidade != null && p.opacidade < 1) { mat.transparent = true; mat.opacity = p.opacidade; mat.depthWrite = false; }
      cache.set(k, mat);
    }
    m.material = mat;
  });
  return eyes;
}
