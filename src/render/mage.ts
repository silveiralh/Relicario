// Roupas do mago por escola: a túnica, o chapéu e a capa mudam de cor, o item na mão muda
// e uma luz da escola brilha na ponta do cajado/varinha. Também a vitrine 3D do menu.
import * as THREE from 'three';
import { SchoolId, SCHOOLS } from '../schools';
import { Actor } from './actors';
import { propClone } from './assets';
import { glowTex } from './levelView';
import type { SpellFx } from './spellfx';
import { ghostSkull, greenFlame, shadowBubble } from './schoolfx';

interface Tone { h: number; s: number; l: number } // l = multiplicador de luz
interface Outfit { main: Tone; accent: Tone; items: string[] }

/** Cores da túnica (main) e dos detalhes (accent) e itens visíveis de cada escola. */
export const OUTFITS: Record<SchoolId, Outfit> = {
  arcano: { main: { h: 182, s: 0.55, l: 1.05 }, accent: { h: 44, s: 0.9, l: 1.15 }, items: ['2H_Staff'] },
  fogo: { main: { h: 3, s: 0.72, l: 1.1 }, accent: { h: 36, s: 0.95, l: 1.2 }, items: ['2H_Staff'] },
  gelo: { main: { h: 200, s: 0.6, l: 1.55 }, accent: { h: 190, s: 0.25, l: 1.6 }, items: ['2H_Staff'] },
  raio: { main: { h: 222, s: 0.75, l: 1.1 }, accent: { h: 52, s: 1, l: 1.25 }, items: ['1H_Wand', 'Spellbook'] },
  sombra: { main: { h: 268, s: 0.4, l: 0.55 }, accent: { h: 285, s: 0.95, l: 1.1 }, items: ['1H_Wand', 'Spellbook'] },
  tempo: { main: { h: 36, s: 0.5, l: 1.0 }, accent: { h: 178, s: 0.75, l: 1.15 }, items: ['1H_Wand', 'Spellbook'] },
  agua: { main: { h: 212, s: 0.75, l: 1.15 }, accent: { h: 174, s: 0.8, l: 1.3 }, items: ['2H_Staff'] },
  natureza: { main: { h: 118, s: 0.6, l: 1.0 }, accent: { h: 52, s: 0.85, l: 1.2 }, items: ['2H_Staff'] },
  almas: { main: { h: 140, s: 0.7, l: 0.6 }, accent: { h: 95, s: 0.9, l: 1.2 }, items: ['1H_Wand', 'Spellbook'] },
};
const ITEMS = ['2H_Staff', '1H_Wand', 'Spellbook', 'Spellbook_open'];

function rgb2hsl(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hsl2rgb(h: number, s: number, l: number): [number, number, number] {
  const c = new THREE.Color().setHSL(h / 360, s, l, THREE.SRGBColorSpace);
  return [c.r, c.g, c.b];
}

const matCache = new Map<string, THREE.Material>();

/** Material do mago com a paleta da escola (troca só os tons roxos/magenta da textura original). */
function schoolMaterial(base: THREE.MeshStandardMaterial, school: SchoolId): THREE.Material {
  const k = `${base.uuid}:${school}`;
  const hit = matCache.get(k);
  if (hit) return hit;
  const img = base.map?.image as CanvasImageSource & { width: number; height: number } | undefined;
  const m = base.clone();
  if (img && img.width) {
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const g = cv.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, cv.width, cv.height);
    const px = data.data, o = OUTFITS[school];
    for (let i = 0; i < px.length; i += 4) {
      const [h, s, l] = rgb2hsl(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255);
      let t: Tone | null = null;
      if (h >= 222 && h <= 290 && s > 0.12) t = o.main; // túnica roxa / azul-noite
      else if (h >= 300 && h <= 350 && s > 0.4) t = o.accent; // detalhes magenta
      if (!t) continue;
      const [r, gg, b] = hsl2rgb(t.h, Math.min(1, t.s * (0.6 + s * 0.6)), Math.min(0.92, l * t.l));
      px[i] = r * 255; px[i + 1] = gg * 255; px[i + 2] = b * 255;
    }
    g.putImageData(data, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    const src = base.map!;
    tex.flipY = src.flipY; tex.colorSpace = src.colorSpace; tex.wrapS = src.wrapS; tex.wrapT = src.wrapT;
    tex.magFilter = src.magFilter; tex.minFilter = src.minFilter; tex.generateMipmaps = src.generateMipmaps;
    m.map = tex;
  }
  matCache.set(k, m);
  return m;
}

/** Veste o mago com a roupa da escola. Pode ser chamado de novo para trocar. */
export function dressMage(root: THREE.Object3D, school: SchoolId) {
  const o = OUTFITS[school];
  root.traverse(c => {
    const mesh = c as THREE.Mesh;
    if (ITEMS.includes(c.name)) c.visible = o.items.includes(c.name);
    if (!mesh.isMesh) return;
    const orig = (mesh.userData.origMat ??= mesh.material) as THREE.MeshStandardMaterial;
    mesh.material = schoolMaterial(orig, school);
  });
  // luz da escola na ponta do item principal
  let orb = root.getObjectByName('school-orb') as THREE.Group | undefined;
  const holder = root.getObjectByName(o.items[0]) as THREE.Mesh | undefined;
  if (!orb) {
    orb = new THREE.Group(); orb.name = 'school-orb';
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.setScalar(0.75);
    orb.add(core, glow);
  }
  const col = new THREE.Color(SCHOOLS[school].color);
  (orb.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.color.copy(col).lerp(new THREE.Color(0xffffff), 0.45);
  (orb.children[1] as THREE.Sprite).material.color.copy(col);
  if (holder?.isMesh) {
    holder.geometry.computeBoundingBox();
    const b = holder.geometry.boundingBox!;
    // ponta = extremo do eixo mais comprido (o lado mais longe da mão)
    const size = b.getSize(new THREE.Vector3());
    const ax = size.x > size.y && size.x > size.z ? 'x' : size.y > size.z ? 'y' : 'z';
    const tip = new THREE.Vector3();
    b.getCenter(tip);
    tip[ax] = Math.abs(b.max[ax]) > Math.abs(b.min[ax]) ? b.max[ax] : b.min[ax];
    holder.add(orb);
    orb.position.copy(tip);
    // compensa a escala do item para a luz ter sempre o mesmo tamanho
    const ws = holder.getWorldScale(new THREE.Vector3()).x || 1;
    const rs = root.getWorldScale(new THREE.Vector3()).x || 1;
    orb.scale.setScalar(rs / ws);
  }
}

/** Mão que segura o item principal da escola (para efeitos de conjuração). */
export function schoolHand(root: THREE.Object3D) {
  let hand: THREE.Object3D | null = null;
  root.traverse(o => { if (!hand && /handslot.?r/i.test(o.name)) hand = o; });
  return hand as THREE.Object3D | null;
}

/** Modelos do salão do menu (carregados junto com o jogo). */
export const SHOWCASE_MODELS = ['kd249_wall_arched', 'kd270_wall_inset_candles', 'kd273_wall_inset_shelves_decoratedA', 'wall', 'pillar_decorated', 'torch_lit', 'banner_patternA_red', 'floor_tile_small', 'kd103_candle_triple', 'chest_gold'];

/**
 * Vitrine do menu: o mago no centro de um salão de masmorra, sobre um pedestal
 * com runas da escola, entre pilares com tochas. Vive na cena principal.
 */
export class MageShowcase {
  group = new THREE.Group();
  mage: Actor;
  private base: Actor;
  school: SchoolId = 'arcano';
  private ring: THREE.Mesh;
  private ring2: THREE.Mesh;
  private light = new THREE.PointLight(0xffffff, 8, 7, 1.6);
  private torches: { light: THREE.PointLight; p: THREE.Vector3 }[] = [];
  private glow: THREE.Sprite;
  private t = 0;
  private castT = 3;
  spin = 0; // giro manual (arrastar)
  private turn = 0.2;
  onCast?: (hand: THREE.Vector3, body: THREE.Vector3) => void;
  private moteT = 0;
  private emberT = 0;
  private hop = 0;
  intro = 0; // 1 = acabou de abrir (câmera se aproxima)
  /** prévia de habilidade passando: quem mexe no herói é a prévia (sem magia automática, sem giro) */
  hold = false;
  /** Herói de outra classe no pedestal (null = o mago de sempre). */
  private skin: { dress: (id: SchoolId) => void; update: (dt: number) => void; hand: () => THREE.Vector3 } | null = null;

  constructor(private fx?: SpellFx) {
    const stone = new THREE.MeshStandardMaterial({ color: 0x2a2433, roughness: 0.85, metalness: 0.05 });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 0.32, 8), stone);
    top.position.y = -0.16; top.receiveShadow = true; top.castShadow = true;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.0, 0.34, 8), new THREE.MeshStandardMaterial({ color: 0x1c1826, roughness: 0.9 }));
    base.position.y = -0.48; base.receiveShadow = true; base.castShadow = true;
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.24, 64), ringMat);
    this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.012;
    this.ring2 = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.79, 6, 1), ringMat.clone());
    this.ring2.rotation.x = -Math.PI / 2; this.ring2.position.y = 0.014;
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.glow.scale.set(4.2, 4.2, 1); this.glow.position.y = 1.1; this.glow.renderOrder = -1;
    this.light.position.set(0, 0.4, 1.6);
    this.group.add(base, top, this.ring, this.ring2, this.glow, this.light, ...this.hall());
    // o mago genérico só guarda o lugar: fica escondido até o herói salvo (classe, escola, arma) estar pronto,
    // para nunca aparecer um personagem que o jogador não escolheu e depois trocar
    this.mage = this.base = new Actor('mage');
    this.mage.root.visible = false;
    this.mage.root.rotation.y = this.turn;
    this.group.add(this.mage.root);
    this.mage.play('Idle');
  }

  /** Salão: piso, parede do fundo com arco, pilares, tochas, estandartes e velas. */
  private hall(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    const put = (name: string, x: number, y: number, z: number, sc = 1, ry = 0, tint = 0xffffff) => {
      const o = propClone(name, tint);
      o.position.set(x, y, z); o.scale.setScalar(sc); o.rotation.y = ry;
      o.traverse(c => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      out.push(o);
      return o;
    };
    const FY = -0.65;
    for (let x = -14; x <= 14; x += 2) for (let z = -5; z <= 9; z += 2) put('floor_tile_small', x, FY, z, 1, 0, 0x6a6274);
    const W = 1.5, wz = -5.2;
    const WT = 0x6e6478;
    put('kd249_wall_arched', 0, FY, wz, W, 0, WT);
    put('kd273_wall_inset_shelves_decoratedA', -6, FY, wz, W, 0, WT);
    put('kd270_wall_inset_candles', 6, FY, wz, W, 0, WT);
    put('wall', -12, FY, wz, W, 0, WT); put('wall', 12, FY, wz, W, 0, WT);
    put('wall', -14.5, FY, wz + 3, W, Math.PI / 2); put('wall', 14.5, FY, wz + 3, W, -Math.PI / 2);
    put('banner_patternA_red', -3.4, FY + 0.4, wz + 0.2, 1.25, 0, 0xb08080);
    put('banner_patternA_red', 3.4, FY + 0.4, wz + 0.2, 1.25, 0, 0xb08080);
    for (const sx of [-1, 1]) {
      put('pillar_decorated', sx * 4.4, FY, -2.6, 1.15, 0, WT);
      put('torch_lit', sx * 4.4, FY + 2.7, -1.4, 1.3);
      const p = new THREE.Vector3(sx * 4.4, FY + 3.6, -1.2);
      const light = new THREE.PointLight(0xff9a3c, 22, 14, 1.5);
      light.position.copy(p);
      out.push(light);
      this.torches.push({ light, p });
      put('kd103_candle_triple', sx * 2.7, FY, -0.8, 1.3, sx);
    }
    put('chest_gold', -7, FY, 0.5, 1.2, 0.5);
    return out;
  }
  setSchool(id: SchoolId, cast = true) {
    const changed = id !== this.school;
    this.school = id;
    if (this.skin) this.skin.dress(id); else dressMage(this.mage.rig.root, id);
    const c = new THREE.Color(SCHOOLS[id].color);
    (this.ring.material as THREE.MeshBasicMaterial).color.copy(c);
    (this.ring2.material as THREE.MeshBasicMaterial).color.copy(c);
    this.glow.material.color.copy(c);
    this.light.color.copy(c);
    if (cast && changed) this.castT = 0.05;
  }

  /** Toque no mago: ele comemora e solta a magia da escola. */
  react() {
    if (!this.skin || this.hold) return; // ainda sem herói no pedestal
    this.hop = 1;
    this.mage.play('Cheer', { once: true, restart: true, fade: 0.12 });
    this.castT = 1.4;
    const hand = schoolHand(this.mage.rig.root);
    const hp = hand ? hand.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.5, 0)) : new THREE.Vector3(0, 1.6, 0);
    this.onCast?.(hp, this.mage.root.getWorldPosition(new THREE.Vector3()));
  }

  /** Prévia de habilidade começa/acaba. Ao acabar, o herói gira de volta suave para a câmera. */
  setHold(on: boolean) {
    this.hold = on;
    if (!on) { this.turn = this.mage.root.rotation.y; this.mage.root.position.set(0, 0, 0); }
  }

  /** Lançar agora (ao trocar o ataque básico, por exemplo). */
  castNow() { this.castT = 0.01; }

  /** Já tem o herói do jogador no pedestal? */
  get ready() { return !!this.skin; }

  /** Troca o personagem do pedestal (classes). */
  setActor(actor: Actor | null, skin: { dress: (id: SchoolId) => void; update: (dt: number) => void; hand: () => THREE.Vector3 } | null) {
    actor ??= this.base;
    if (actor === this.mage) return;
    const rot = this.mage.root.rotation.y;
    this.mage.root.removeFromParent();
    if (this.skin) this.mage.dispose();
    this.mage = actor; this.skin = actor === this.base ? null : skin;
    actor.root.rotation.y = rot;
    this.group.add(actor.root);
    actor.play('Idle');
    this.setSchool(this.school, false);
  }

  update(dt: number) {
    this.t += dt;
    // partículas da escola subindo em volta do pedestal
    this.moteT -= dt;
    if (this.fx && this.moteT <= 0) {
      this.moteT = this.school === 'sombra' ? 0.06 : 0.16; // aura mais rala no menu, para as relíquias aparecerem
      const a = Math.random() * Math.PI * 2, r = 1.1 + Math.random() * 0.7;
      const mp = new THREE.Vector3(Math.cos(a) * r, 0.05, Math.sin(a) * r);
      if (this.school === 'sombra') {
        // bolhas roxas, fogo-fátuo verde e caveiras em volta do pedestal
        if (Math.random() < 0.5) shadowBubble(this.fx, mp.setY(0.2), 0.18 + Math.random() * 0.14, 2.2);
        else greenFlame(this.fx, mp, 0.25 + Math.random() * 0.15, 0.7, 1);
        if (Math.random() < 0.06) ghostSkull(this.fx, new THREE.Vector3(Math.cos(a) * r * 0.9, 0.6, Math.sin(a) * r * 0.9), 0.45, 1.8);
      } // demais escolas: a aura vem do próprio herói (escola + assinatura da classe)
    }
    this.torches.forEach((tc, i) => { tc.light.intensity = 20 + Math.sin(this.t * 11 + i * 3) * 2.5 + Math.sin(this.t * 27 + i) * 1.8; });
    this.emberT -= dt;
    if (this.fx && this.emberT <= 0) {
      this.emberT = 0.09;
      const tc = this.torches[Math.floor(Math.random() * this.torches.length)];
      if (tc) this.fx.P({ tex: 'spark_05', p: tc.p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, -0.2, 0)), v: new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.2 + Math.random(), (Math.random() - 0.5) * 0.4), c: 0xffa040, s0: 0.12, s1: 0, life: 1.2 + Math.random() });
    }
    this.intro = Math.max(0, this.intro - dt / 1.4);
    this.hop = Math.max(0, this.hop - dt * 2.5);
    if (this.hold) {
      this.ring.rotation.z = this.t * 0.4; this.ring2.rotation.z = -this.t * 0.25;
      this.castT = 1.2; // ao fechar a prévia, a magia de sempre volta um pouco depois
      if (this.skin) this.skin.update(dt); else this.mage.update(dt);
      return;
    }
    this.mage.root.position.y = Math.sin(this.hop * Math.PI) * 0.18;
    this.turn += (0.2 + this.spin - this.mage.root.rotation.y) * Math.min(1, dt * 6);
    this.mage.root.rotation.y = this.turn;
    this.ring.rotation.z = this.t * 0.4;
    this.ring2.rotation.z = -this.t * 0.25;
    (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.65 + Math.sin(this.t * 2.2) * 0.2;
    this.light.intensity = 7 + Math.sin(this.t * 3) * 1.5;
    this.castT -= dt;
    if (!this.skin) this.castT = Math.max(this.castT, 0.6); // sem herói, sem magia no ar
    else if (this.castT <= 0) {
      this.castT = 5.5;
      this.mage.play('Spellcast_Shoot', { once: true, restart: true, fade: 0.15 });
      setTimeout(() => {
        const hand = schoolHand(this.mage.rig.root);
        const hp = this.skin ? this.skin.hand().add(new THREE.Vector3(0, 0.3, 0)) : hand ? hand.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.5, 0)) : new THREE.Vector3(0, 1.6, 0);
        this.onCast?.(hp, this.mage.root.getWorldPosition(new THREE.Vector3()));
      }, 380);
    } else if (['Spellcast_Shoot', 'Cheer', 'Spellcast_Raise'].includes(this.mage.currentName) && !this.mage.current!.isRunning()) this.mage.play('Idle', { fade: 0.3 });
    if (this.skin) this.skin.update(dt); else this.mage.update(dt);
  }

  dispose() { this.group.removeFromParent(); }
}
