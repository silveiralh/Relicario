// Heróis das classes: modelo KayKit com armas, clipes de ataque do esqueleto Medium,
// roupa tingida nas 3 cores da escola (com brilho pulsando) e aura no chão.
import * as THREE from 'three';
import { ClassId, CLASSES } from '../classes';
import { SchoolId, SCHOOLS } from '../schools';
import { Actor } from './actors';
import { loadNames, models } from './assets';
import { dressMage } from './mage';
import { facePaint } from './facepaint';
import { fxTex, SpellFx } from './spellfx';
import { ClassRig, crystalOrb } from './classaura';
import { useSchool } from './schoolvis';

const HERO_PACKS = ['anim_h_general', 'anim_h_movementbasic', 'anim_h_movementadvanced', 'anim_h_combatmelee', 'anim_h_combatranged'];
const SHOT_MODELS = ['cw_arrow_bow', 'cw_dagger', 'cw_arrow_crossbow', 'cw_smokebomb', 'cw_turret_base', 'cw_spear_B'];

/** Cores de cada escola: [efeito 1, efeito 2, roupa principal, roupa 2, detalhes] (demo de classes, aprovada 15/12). */
export const PAL: Record<SchoolId, [number, number, number, number, number]> = {
  arcano: [0x10cfc0, 0x8a4cff, 0x2bb8b0, 0x6a4fd0, 0xf2d27a],
  fogo: [0xff6a10, 0xffc81e, 0xc8361a, 0x3a2420, 0xffb02a],
  gelo: [0x4ab8ff, 0xbfe8ff, 0x3f8fe0, 0xe8f6ff, 0x8fe4ff],
  raio: [0x2a5cff, 0xa03cff, 0x3a4ab8, 0xf2e04a, 0xbfe6ff],
  sombra: [0x7a1fe0, 0xe01fa8, 0x4a1a8a, 0x14081e, 0x9a4ae0],
  tempo: [0xffb21e, 0x1fd0c0, 0xd8a032, 0x2a7a8a, 0xfff0c0],
  agua: [0x1f96ff, 0xa8ecff, 0x1f6fd0, 0x12b3a6, 0xe8fbff],
  natureza: [0x3fcf2f, 0xf2d21e, 0x2f8f3a, 0x7a5a2a, 0xf0ffd0],
  almas: [0x2cff5e, 0xb6ff2a, 0x1a8a3c, 0x0c2414, 0x7dffb0],
};
const GLOW: Record<SchoolId, [number, number, number]> = {
  arcano: [0, 0.7, 0], fogo: [0, 1, 0], gelo: [0, 0.5, 0], raio: [0, 0.9, 0], sombra: [0, 0.8, 0], tempo: [0, 0.8, 0], agua: [0.6, 0.4, 0], natureza: [0.5, 0, 0], almas: [0, 0.9, 0],
};
/**
 * Classes com roupa grande na segunda cor (camisa do Licantropo, também na forma de lobo):
 * brilho da roupa mais fraco e segunda cor um pouco mais escura, para o boneco continuar legível.
 */
const GLOW_K: Partial<Record<ClassId, number>> = { licantropo: 0.3 };
const TINT2_K: Partial<Record<ClassId, number>> = { licantropo: 0.72 };
/**
 * Roupa de cada classe em cada escola: [principal, segunda cor, detalhes].
 * Nenhuma cor principal ou segunda cor se repete entre as combinações.
 * O Necromante tem preto predominante; o Vampiro tem a roupa vermelho-sangue.
 */
export const OUTFIT: Partial<Record<ClassId, Partial<Record<SchoolId, [number, number, number]>>>> = {
  mago: { arcano: [0x2beead, 0x854fb4, 0x2c6e58], fogo: [0xf93315, 0xdf8620, 0x6e3027], gelo: [0x4cc2f0, 0x696ee5, 0x32677c], raio: [0x08089b, 0xcbb24d, 0x191941], sombra: [0x8312a5, 0xbd0f61, 0x3d1e47], tempo: [0x9b5111, 0x29a490, 0x422e1c], agua: [0x0b5a8e, 0x77c5c0, 0x182e3c], natureza: [0x22c332, 0x9b883b, 0x29552d], almas: [0x1c4a21, 0x65f428, 0x162217] },
  cavaleiro: { fogo: [0xdd0606, 0xff8800, 0x5c2121], raio: [0x1c0df2, 0xd7dd88, 0x2b2766], gelo: [0x729dca, 0xbabaee, 0x43566b], arcano: [0x1aa39a, 0xe8c25a, 0x1f4a47] },
  barbaro: { fogo: [0xbd380f, 0xffba52, 0x502b20], gelo: [0x1885aa, 0xb5f2de, 0x213f49], raio: [0x4840bf, 0xd4de44, 0x373558], natureza: [0x7a8f1e, 0xc2662b, 0x3a4220] },
  patrulheiro: { gelo: [0x2162ed, 0x97a2ed, 0x2b3f6a], natureza: [0x1a951a, 0x99a43e, 0x1f411f], raio: [0x292e7a, 0xebf91f, 0x222338], fogo: [0x9e3a14, 0xffb347, 0x4a2418] },
  ladino: { sombra: [0x541268, 0xee2be1, 0x28162d], tempo: [0x937010, 0x32535d, 0x3f351b], raio: [0x0a0ac7, 0xc3cb4d, 0x1f1f53], natureza: [0x2f6b3a, 0xb6d84a, 0x1d2e20] },
  druida: { natureza: [0x698e4d, 0xba954a, 0x3b4533], agua: [0x0567c9, 0xa2cbd7, 0x1e3954], raio: [0x343f9d, 0xfad232, 0x2b2e48], gelo: [0x2f98ee, 0x64d8b1, 0x2d5270] },
  necromante: { almas: [0x0e1410, 0xa3da0b, 0x2a2a30], sombra: [0x130e18, 0xc059a1, 0x2a2a30], gelo: [0x0d1118, 0xdedeed, 0x2a2a30], tempo: [0x16120c, 0x4b8b8b, 0x2a2a30] },
  bruxa: { arcano: [0x12db7d, 0x7b1de6, 0x265d43], fogo: [0xf26406, 0xffa200, 0x653e24], gelo: [0x109bc1, 0x8888ea, 0x214752], raio: [0x0c4adc, 0xf4e271, 0x23345c], sombra: [0x230a5c, 0xec17ac, 0x181127], tempo: [0xa46c46, 0x457280, 0x4d3e33], agua: [0x1d6da3, 0x5aede3, 0x223847], natureza: [0x475d32, 0xabbb1b, 0x272d21], almas: [0x0a7f31, 0xb1f53d, 0x163620] },
  guardiao: { raio: [0x3a55ae, 0xfbfb6a, 0x303750], sombra: [0x613781, 0xaa1896, 0x34283d], tempo: [0xc07b22, 0x20b6b6, 0x544128], almas: [0x0da061, 0x50da0b, 0x1b4432] },
  ilusionista: { arcano: [0x2fbd80, 0xd374e7, 0x2d5444], tempo: [0xc35b16, 0x17816f, 0x533724], sombra: [0x3a1f47, 0xe51375, 0x1e1722], agua: [0x224477, 0x9ae2f4, 0x1e2836] },
  monge: { fogo: [0xa51d1d, 0xdcac74, 0x482323], raio: [0x0a39bc, 0xddcc88, 0x1e2b4f], agua: [0x057fd1, 0x5ad9ed, 0x1f4057], tempo: [0xd89a2a, 0x7a2a1a, 0x4a3418] },
  licantropo: { sombra: [0x440f8a, 0xc710bb, 0x28193b], natureza: [0x5ea71e, 0xda9b1f, 0x354923], gelo: [0x6785c5, 0x98aec8, 0x404c65], almas: [0x24563a, 0x7dff6a, 0x182a20] },
  engenheiro: { raio: [0x2b23a3, 0xe2cc5c, 0x272548], fogo: [0xcb4d4d, 0xdfb920, 0x623838], tempo: [0x786234, 0x27685f, 0x393326], gelo: [0x5aa6c8, 0xdfe8ee, 0x2b4654] },
  vampiro: { sombra: [0x8d3578, 0x830808, 0x1a0a0e], arcano: [0xa952ec, 0x6d263c, 0x1a0a0e], almas: [0x8bcf6e, 0x531d1d, 0x1a0a0e], raio: [0xfae529, 0x8e2045, 0x1a0a0e] },
};
/** Cores da roupa de uma classe numa escola. */
/** Vampiro: a roupa continua vermelho-sangue e só puxa um pouco o tom para a cor da escola. */
function hueToward(c: number, to: number, max: number) {
  const a = new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }), b = new THREE.Color(to).getHSL({ h: 0, s: 0, l: 0 });
  let d = b.h - a.h; if (d > 0.5) d -= 1; if (d < -0.5) d += 1;
  d = Math.max(-max, Math.min(max, d));
  return new THREE.Color().setHSL((a.h + d + 1) % 1, a.s, a.l).getHex();
}
export const outfitOf = (cls: ClassId, school: SchoolId): [number, number, number] => OUTFIT[cls]?.[school] ?? [PAL[school][2], PAL[school][3], PAL[school][4]];

/** Olhos brilhantes: posição no osso da cabeça de cada modelo (cobre os pontos pretos da textura). */
const EYES: Record<string, [number, number, number, number?]> = { ka000_Mage_M: [0.19, 0.375, 0.445, 1.1], ka006_Mage: [0.175, 0.32, 0.44], ka008_Rogue: [0.18, 0.36, 0.425], ky103_Vampire: [0.17, 0.34, 0.43] };

/** Relógio dos brilhos (o jogo atualiza a cada quadro). */
export const heroTime = { value: 0 };

export function heroModels(cls: ClassId) {
  const c = CLASSES[cls];
  return [c.model, ...(c.formModel ? [c.formModel] : []), ...c.weapons.map(w => w[0]), ...HERO_PACKS, ...(c.packs ?? []), ...SHOT_MODELS];
}
export const loadHero = (cls: ClassId) => loadNames(heroModels(cls));
export const heroReady = (cls: ClassId) => heroModels(cls).every(n => models[n]);

interface TintU { uTint: { value: THREE.Color }; uTint2: { value: THREE.Color }; uTint3: { value: THREE.Color }; uOn: { value: number }; uGlow: { value: THREE.Vector3 }; uTime: { value: number } }

const HEAD = `uniform vec3 uTint;uniform vec3 uTint2;uniform vec3 uTint3;uniform float uOn;uniform vec3 uGlow;uniform float uTime;
vec3 r2h(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);float e=1.e-10;return vec3(abs(q.z+(q.w-q.y)/(6.*d+e)),d/(q.x+e),q.x);}
vec3 h2r(vec3 c){vec4 K=vec4(1.,2./3.,1./3.,3.);vec3 p=abs(fract(c.xxx+K.xyz)*6.-K.www);return c.z*mix(K.xxx,clamp(p-K.xxx,0.,1.),c.y);}`;
// troca o tom de cada parte da roupa pela cor da escola; pele fica como está
const BODY = `vec3 gE=vec3(0.);
if(uOn>.5){vec3 g=pow(max(diffuseColor.rgb,vec3(0.)),vec3(1./2.2));vec3 h=r2h(g);bool skin=h.x>.02&&h.x<.12&&h.y<.7&&h.z>.45;
if(!skin){vec3 tc;float gw;float hx=h.x;
if(h.y<=.18){tc=uTint3;gw=uGlow.z;}else if(hx>.45&&hx<.9){tc=uTint;gw=uGlow.x;}else if(hx>=.9||hx<.2){tc=uTint2;gw=uGlow.y;}else{tc=uTint3;gw=uGlow.z;}
gE=tc*gw*(.75+.25*sin(uTime*3.));vec3 t=r2h(pow(tc,vec3(1./2.2)));
if(h.y>.18){h.x=t.x;h.y=mix(h.y,t.y,.75);h.z=mix(h.z,t.z,.45);}else if(h.z<.9){h.x=t.x;h.y=t.y*.5;h.z=mix(h.z,t.z,.35);}}
diffuseColor.rgb=pow(h2r(h),vec3(2.2));}`;

function tintMat(base: THREE.Material, u: TintU): THREE.Material {
  const m = base.clone();
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + BODY)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gE*0.35;');
  };
  m.customProgramCacheKey = () => 'heroTint';
  return m;
}

/** Herói jogável: o Actor de sempre, mais cor da escola, aura e clipes de ataque. */
export class Hero {
  actor: Actor;
  cls: ClassId;
  school: SchoolId = 'arcano';
  private u: TintU | null = null;
  private ring: THREE.Mesh;
  private pulseT = 0;
  /** Liga as partículas flutuantes de aura (parado e andando). */
  fx: SpellFx | null = null;
  idle = true;
  private sparkAcc = 0;
  /** Peças fixas da classe (auréola, caveiras, cacos...). */
  private rig: ClassRig;
  private hands: Record<'r' | 'l', THREE.Object3D | null> = { r: null, l: null };
  /** Brilho da escola nas armas, olhos e gemas da coroa. */
  private glows: { m?: THREE.MeshStandardMaterial; tip?: THREE.Sprite; k?: number; gem?: boolean; eye?: THREE.Mesh }[] = [];
  private oldMage: boolean;

  /** Forma alternativa (Licantropo lobo): outro modelo, sem armas. */
  readonly form: boolean;
  constructor(cls: ClassId, school: SchoolId, form = false) {
    this.cls = cls;
    const c = CLASSES[cls];
    this.form = form && !!c.formModel;
    this.actor = new Actor(this.form ? c.formModel! : c.model, { weapons: this.form ? [] : c.weapons });
    const root = this.actor.rig.root;
    root.traverse(o => {
      if (/handslot.?r/i.test(o.name)) this.hands.r ??= o;
      if (/handslot.?l/i.test(o.name)) this.hands.l ??= o;
    });
    this.oldMage = c.model === 'mage';
    // Ilusionista: orbe de cristal na mão (feito à mão, igual à demo)
    if (cls === 'ilusionista' && !this.form && this.hands.r) this.hands.r.add(crystalOrb());
    if (!this.oldMage) {
      const u: TintU = { uTint: { value: new THREE.Color() }, uTint2: { value: new THREE.Color() }, uTint3: { value: new THREE.Color() }, uOn: { value: 1 }, uGlow: { value: new THREE.Vector3() }, uTime: heroTime };
      this.u = u;
      const weapon = (o: THREE.Object3D) => { for (let q: THREE.Object3D | null = o.parent; q; q = q.parent) if (/handslot/i.test(q.name)) return true; return false; };
      root.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || weapon(mesh)) return;
        // bandana do Monge sai (a máscara fica); cabelo do Licantropo e do Necromante fica com a cor original
        if (/Headband/i.test(mesh.name)) { mesh.visible = false; return; }
        // Bruxa = maga sem chapéu
        if (cls === 'bruxa' && /_Hat$/.test(mesh.name)) { mesh.visible = false; return; }
        if ((cls === 'licantropo' || cls === 'necromante') && /_Head/.test(mesh.name)) return;
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(x => tintMat(x, u)) : tintMat(mesh.material, u);
      });
    }
    this.addClips();
    if (!this.oldMage) this.addGlows();
    // aura no chão
    // dois traços finos girando em sentidos opostos, borda que se dissolve (anel da demo de classes)
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { color: { value: new THREE.Color(0xffffff) }, t: heroTime },
      vertexShader: 'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 color;uniform float t;varying vec2 vU;void main(){float r=length(vU),a=atan(vU.y,vU.x);float l1=smoothstep(.03,0.,abs(r-.8))*(.5+.5*sin(a*2.+t*.9));float l2=smoothstep(.02,0.,abs(r-.62))*(.5+.5*sin(a*3.-t*1.3));float g=smoothstep(.95,.3,r)*.07;gl_FragColor=vec4(color,(l1*.5+l2*.35+g));}',
    }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.07; this.ring.renderOrder = 1;
    this.actor.root.add(this.ring);
    this.rig = new ClassRig(cls, root, school, outfitOf(cls, school)[0]);
    this.actor.root.add(this.rig.obj);
    this.setSchool(school);
  }

  /** Clipes do esqueleto Medium (servem para todos os heróis KayKit) e nomes usados pelo jogo. */
  private addClips() {
    const { mixer, actions } = this.actor.rig;
    const clips = new Map<string, THREE.AnimationClip>();
    for (const p of [...HERO_PACKS, ...(CLASSES[this.cls].packs ?? [])]) for (const c of models[p]?.animations ?? []) clips.set(c.name, c);
    for (const [n, c] of clips) if (!actions[n] || !this.oldMage) actions[n] = mixer.clipAction(c);
    const alias: Record<string, string> = { Idle: 'Idle_A', Spellcast_Shoot: 'Ranged_Magic_Shoot', Running_A: 'Running_A', Death_A: 'Death_A', Hit_A: 'Hit_A', Dodge_Forward: 'Dodge_Forward' };
    if (!this.oldMage) for (const [k, v] of Object.entries(alias)) if (clips.get(v)) actions[k] = mixer.clipAction(clips.get(v)!);
  }

  /**
   * Armas brilham na cor da escola: cajados acendem só a ponta (com miolo branco), as outras armas
   * brilham no corpo com uma ponta menor, escudos brilham fraco. Olhos brilhantes em Mago, Bruxa, Ilusionista (brancos) e Vampiro.
   * O Guardião usa coroa dourada com gemas na cor da escola.
   */
  private addGlows() {
    const c = CLASSES[this.cls];
    for (const side of ['r', 'l'] as const) {
      const h = this.hands[side];
      const names = c.weapons.filter(w => w[1] === side).map(w => w[0]).join(' ');
      if (!h || !names) continue;
      const staff = /staff/i.test(names), shield = /shield/i.test(names), lyc = this.cls === 'licantropo';
      if (!staff) h.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const m = (mesh.material as THREE.MeshStandardMaterial).clone();
        m.emissiveIntensity = shield ? (this.cls === 'cavaleiro' ? 0.55 : 0.3) : this.cls === 'bruxa' ? 0.6 : lyc ? 0.12 : 0.45;
        mesh.material = m; this.glows.push({ m });
      });
      if (shield) continue;
      const bb = new THREE.Box3();
      h.updateWorldMatrix(true, true);
      const inv = new THREE.Matrix4().copy(h.matrixWorld).invert();
      h.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.computeBoundingBox();
        bb.union(mesh.geometry.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld)));
      });
      if (bb.isEmpty()) continue;
      const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex.light_02, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      tip.position.set((bb.min.x + bb.max.x) / 2, bb.max.y, (bb.min.z + bb.max.z) / 2);
      const k = staff ? 0.75 : this.cls === 'bruxa' ? 0.45 : lyc ? 0.14 : 0.3;
      tip.scale.setScalar(k); h.add(tip); this.glows.push({ tip, k });
      if (staff) { const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })); core.position.copy(tip.position); h.add(core); }
    }
    let head: THREE.Object3D | null = null;
    this.actor.rig.root.traverse(o => { if (!head && /^head$/i.test(o.name)) head = o; });
    if (!head) return;
    const hb = head as THREE.Object3D;
    const ep = EYES[c.model];
    if (ep) for (const sx of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(sx * ep[0], ep[1], ep[2]); g.scale.setScalar(ep[3] ?? 1);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      core.scale.set(1, 0.7, 0.5); g.add(core);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex.light_02, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      gl.scale.setScalar(0.2); g.add(gl);
      hb.add(g); this.glows.push({ tip: gl, k: 0.2, eye: core });
    }
    // maquiagem escura da Bruxa e riscos da Ilusionista, pintados sobre o rosto (igual à demo)
    if (ep) facePaint(this.actor.rig.root, this.cls, ep);
    if (this.cls === 'guardiao') {
      // coroa dourada procedural (não há coroa no catálogo), gemas na cor da escola
      const g = new THREE.Group();
      const gold = new THREE.MeshStandardMaterial({ color: 0xf2c14a, metalness: 0.85, roughness: 0.25, emissive: 0x5a3a08, emissiveIntensity: 0.5 });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.14, 24, 1, true), gold); gold.side = THREE.DoubleSide; g.add(band);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283;
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.055, i % 2 ? 0.18 : 0.3, 5), gold);
        sp.position.set(Math.cos(a) * 0.34, 0.07 + (i % 2 ? 0.09 : 0.15), Math.sin(a) * 0.34); g.add(sp);
        if (!(i % 2)) {
          const m = new THREE.MeshStandardMaterial({ emissiveIntensity: 1.2, roughness: 0.1 });
          const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.045), m);
          gm.position.set(Math.cos(a) * 0.37, 0, Math.sin(a) * 0.37); g.add(gm); this.glows.push({ m, gem: true });
        }
      }
      g.position.y = 0.87; g.scale.setScalar(1.3); g.rotation.x = -0.08;
      g.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
      hb.add(g);
    }
  }

  /** Cor dos olhos: o Vampiro usa a cor pura da escola; os demais, a cor do efeito. */
  private glowColor() { return PAL[this.school][0]; }

  setSchool(id: SchoolId) {
    this.school = id;
    const P = outfitOf(this.cls, id);
    if (this.oldMage) dressMage(this.actor.rig.root, id);
    const gc = new THREE.Color(this.glowColor());
    // olhos da Ilusionista: brancos em qualquer escola
    const white = this.cls === 'ilusionista', W = new THREE.Color(0xffffff);
    for (const x of this.glows) {
      if (x.m) { x.m.emissive.copy(gc); if (x.gem) x.m.color.copy(gc); }
      if (x.tip) x.tip.material.color.copy(x.eye && white ? W : gc);
      if (x.eye) (x.eye.material as THREE.MeshBasicMaterial).color.copy(white ? W : gc.clone().lerp(W, 0.55));
    }
    if (this.u) {
      this.u.uTint.value.setHex(P[0]); this.u.uTint2.value.setHex(this.cls === 'vampiro' ? hueToward(P[1], P[0], 0.035) : P[1]); this.u.uTint2.value.multiplyScalar(TINT2_K[this.cls] ?? 1); this.u.uTint3.value.setHex(P[2]);
      const g = GLOW[id], gk = GLOW_K[this.cls] ?? 1; this.u.uGlow.value.set(g[0] * gk, g[1] * gk, g[2] * gk);
    }
    (this.ring.material as THREE.ShaderMaterial).uniforms.color.value.setHex(SCHOOLS[id].color);
    this.rig?.setSchool(id, P[0]);
  }

  /** Brilho da roupa pulsando (cura). */
  pulse(t: number) { this.pulseT = Math.max(this.pulseT, t); }

  /** Peça da arma na mão (para o rastro do golpe seguir a ponta). */
  weapon(side: 'r' | 'l'): THREE.Object3D | null {
    const h = this.hands[side];
    return h?.children.find(o => !(o as THREE.Sprite).isSprite && !((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry?.type === 'SphereGeometry')) ?? null;
  }
  /** Esconde a arma da mão enquanto ela está no ar ou cravada no chão. */
  hideWeapon(side: 'r' | 'l', on: boolean) {
    const h = this.hands[side];
    if (h && h.userData.wHidden !== on) { h.userData.wHidden = on; h.children.forEach(o => { o.visible = !on; }); }
  }

  hand(side: 'r' | 'l' = 'r'): THREE.Vector3 {
    const h = this.hands[side] ?? this.hands.r;
    const p = new THREE.Vector3();
    if (h) h.getWorldPosition(p); else { this.actor.root.getWorldPosition(p); p.y += 1.2; }
    return p;
  }

  update(dt: number) {
    const base = this.actor.root.getWorldPosition(new THREE.Vector3());
    // parado: brilho da classe + aura da escola (classaura.ts, igual à demo de classes)
    this.rig.update(heroTime.value, dt, this.idle, this.fx, base, s => this.hand(s), this.form);
    // pontas das armas e olhos soltam um brilho de vez em quando (como na demo)
    if (this.fx && dt > 0) {
      this.sparkAcc += dt;
      if (this.sparkAcc > 0.1) {
        const st = this.sparkAcc; this.sparkAcc = 0;
        const c = this.glowColor();
        for (const x of this.glows) if (x.tip && Math.random() < st * (x.eye ? 2.4 : 4)) {
          const col = x.eye && this.cls === 'ilusionista' ? 0xffffff : c;
          this.fx.P({ tex: 'light_02', p: x.tip.getWorldPosition(new THREE.Vector3()), v: new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.2 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4), c: col, s0: x.eye ? 0.18 : 0.16, s1: 0, life: 0.5 }, true);
        }
      }
    }
    if (this.u) {
      const g = GLOW[this.school], gk = GLOW_K[this.cls] ?? 1;
      const k = this.pulseT > 0 ? 0.6 * Math.sin(Math.min(1, this.pulseT) * Math.PI) : 0;
      this.u.uGlow.value.set(g[0] * gk + k, g[1] * gk + k, g[2] * gk + k);
    }
    this.pulseT = Math.max(0, this.pulseT - dt);
    for (const x of this.glows) if (x.tip) x.tip.scale.setScalar((x.k ?? 0.45) * (0.85 + 0.15 * Math.sin(heroTime.value * 7)));
    this.actor.update(dt);
  }

  dispose() { this.actor.dispose(); }
}

/**
 * Motor de efeitos ajustado para o herói do pedestal do menu (as mesmas regras do jogo:
 * Vampiro puxa as cores para o sangue, Necromante tem o próprio tom, cada escola tem seu brilho).
 */
export function menuSchool(fx: SpellFx, h: { cls: ClassId }, s: SchoolId) {
  useSchool(fx, s, h.cls === 'vampiro', h.cls === 'necromante');
}

/**
 * Herói do pedestal do menu: o MESMO herói do jogo, com o mesmo motor de partículas ligado
 * (aura da escola, assinatura da classe, faíscas das armas e dos olhos). Sem `fx` o herói só
 * mostra as peças fixas e o menu fica diferente do jogo; o teste test/menu-aura.mjs cobra isso.
 */
export function showcaseHero(fx: SpellFx, cls: ClassId, school: SchoolId, form = false) {
  menuSchool(fx, { cls }, school); // antes de montar: a aura lê as cores da escola na construção
  const h = new Hero(cls, school, form);
  h.fx = fx;
  return h;
}
