// Aparência de cada escola de magia: preparação, voo, impacto e áreas no chão.
// Os aprimoramentos aumentam o tamanho (size) e o nível visual (tier 0 a 3) do poder.
import * as THREE from 'three';
import { SCHOOLS, SchoolId } from '../schools';
import { Shot, Zone } from '../state';
import { fxTex, rnd, SpellFx, V3 } from './spellfx';
import { propClone } from './assets';
import { splash, spray, WATER, whirl } from './waterfx';
import { fireHit, fireShot, fireShotEnd, fireShotMove, flames, sparks } from './firefx';
import { schoolHitQs, schoolShotQs, shotQsMove } from './quarksfx';
import { boltCol, runeBurst, runeMote, runeRing, vEmbers, voidHit, voidPool, fxCols } from './schoolvis';

const C0 = {
  arcano: [0x3fe0d0, 0x7ff6ea], fogo: [0xff7a1e, 0xffb040], gelo: [0x8fe4ff, 0xdff8ff],
  raio: [0xbfe6ff, 0xffffff], sombra: [0xa866ff, 0x5a2aff], tempo: [0xffcf6e, 0xfff0b0],
  agua: [0x3ab8ff, 0xbff4ff], natureza: [0x3fcf2f, 0xf2d21e], almas: [0x1fd04a, 0x6ad81e],
} as Record<SchoolId, [number, number]>;

/** Natureza: folhas verdes e amarelas girando (blending normal, nada de brilho estourado). */
const LEAF = [0x3fcf2f, 0x7ad83a, 0xd8c21e, 0x2f8f3a];
export function leafCut(fx: SpellFx, p: THREE.Vector3, n = 5, spd = 1.6) {
  for (let i = 0; i < n; i++) fx.P({ tex: 'leaf', norm: true, p: p.clone().add(V3(rnd(-0.3, 0.3), rnd(-0.2, 0.3), rnd(-0.3, 0.3))), v: V3(rnd(-spd, spd), rnd(0.3, spd), rnd(-spd, spd)), c: pick(LEAF), s0: rnd(0.25, 0.4), s1: 0.12, a0: 1, a1: 0, life: rnd(0.6, 1), vr: rnd(-6, 6), drag: 1.5, g: 1.2 });
}
/** Almas: caveirinha verde translúcida que sobe, com névoa fina (sem aditivo forte). */
export function soulWisp(fx: SpellFx, p: THREE.Vector3, s = 0.6, life = 1.1) {
  const v = V3(rnd(-0.25, 0.25), rnd(0.7, 1.2), rnd(-0.25, 0.25)), vr = rnd(-0.5, 0.5);
  fx.P({ tex: 'skull', norm: true, p: p.clone(), v, c: pick([0x9affb0, 0x6ad86a, 0xc8ffd0]), s0: s * 0.5, s1: s, a0: 0.75, a1: 0, life, rot: rnd(-0.2, 0.2), vr, drag: 0.6 });
  fx.P({ tex: 'smoke_04', norm: true, p: p.clone(), v: v.clone().multiplyScalar(0.6), c: 0x1a6a2a, s0: s * 0.8, s1: s * 1.8, a0: 0.3, a1: 0, life: life * 1.2, vr: rnd(-1, 1) });
}
/** Almas: fogo verde em blending normal. */
export function soulFlame(fx: SpellFx, p: THREE.Vector3, s = 0.5, life = 0.55, up = 1.4) {
  const v = V3(rnd(-0.15, 0.15), rnd(up * 0.7, up * 1.3), rnd(-0.15, 0.15));
  fx.P({ tex: Math.random() < 0.6 ? 'flame_03' : 'fire_01', norm: true, p: p.clone(), v, c: pick([0x1fd04a, 0x6ad81e, 0x2aa83a]), s0: s * 1.2, s1: s * 0.2, a0: 0.85, a1: 0, life: rnd(life * 0.7, life), vr: rnd(-2, 2) });
  if (Math.random() < 0.4) fx.P({ tex: 'flame_03', norm: true, p: p.clone(), v, c: 0xd8ffc0, s0: s * 0.45, s1: 0.02, a0: 0.8, a1: 0, life: life * 0.5, vr: 3 });
}

function sprite(tex: keyof typeof fxTex, color: number, size: number, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex[tex], color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
  s.scale.setScalar(size);
  return s;
}

/** Cores extras da Sombra: fogo-fátuo verde e bolhas roxas. */
export const SHADOW = { green: [0x5cff6a, 0xb4ff3a, 0x2aff9a], bubble: [0xb070ff, 0x8a44ff, 0xd8a0ff], skull: [0xc890ff, 0x7dff8a] };
const pick = (a: number[]) => a[Math.floor(Math.random() * a.length)];


/**
 * Partícula flutuante de aura em volta de um personagem parado: cada escola tem a sua forma,
 * sempre com um par de luz (brilho) e escuro (fumaça ou cinza) para dar contraste.
 * base = pés do personagem; r = raio da órbita; chamar algumas vezes por segundo.
 */
export function auraMote(fx: SpellFx, school: SchoolId, base: THREE.Vector3, r = 0.8, h = 1.9, _K = 1) {
  // parado: uma partícula pequena e própria da escola (sem halo, sem fumaça grande); receita da demo de classes (idleAura)
  const k = r / 0.75, sc = h / 1.9;
  const at3 = (r0: number, y0: number, y1: number) => { const a = rnd(0, 6.283), rr = rnd(r0 * 0.5, r0) * k; return base.clone().add(V3(Math.cos(a) * rr, rnd(y0, y1) * sc, Math.sin(a) * rr)); };
  const [c1, c2] = fxCols(school, C0[school]), cc = () => (Math.random() < 0.5 ? c1 : c2);
  switch (school) {
    case 'fogo': fx.P({ tex: 'ember', p: at3(0.55, 0.1, 1), v: V3(rnd(-0.15, 0.15), rnd(0.5, 1.1), rnd(-0.15, 0.15)), c: Math.random() < 0.5 ? 0xffb030 : 0xff6a10, s0: 0.1, s1: 0.02, a0: 0.9, a1: 0, life: 1.3 }, true); break;
    case 'gelo': fx.P({ tex: 'star_04', p: at3(0.6, 1.2, 2), v: V3(rnd(-0.1, 0.1), -0.35, rnd(-0.1, 0.1)), c: 0xdff4ff, s0: 0.12, s1: 0.07, a0: 0.8, a1: 0, life: 1.6, vr: 1 }, true); break;
    case 'raio': if (Math.random() < 0.5) { const q = at3(0.45, 0.5, 1.6); fx.bolt(q, q.clone().add(V3(rnd(-0.25, 0.25), rnd(-0.2, 0.3), rnd(-0.25, 0.25))), boltCol(), 0.012, 0.09, 0.1); } break;
    case 'sombra':
      fx.P({ tex: 'smoke_04', norm: true, p: at3(0.5, 0.05, 0.4), v: V3(rnd(-0.1, 0.1), rnd(0.25, 0.5), rnd(-0.1, 0.1)), c: Math.random() < 0.5 ? 0x3a0a80 : 0x14061e, s0: 0.3, s1: 0.75, a0: 0.3, a1: 0, life: 1.5 }, true);
      if (Math.random() < 0.4) vEmbers(fx, at3(0.5, 0.1, 0.6), 1, 0.1, 0.5);
      break;
    case 'tempo': fx.P({ tex: 'ember', p: at3(0.55, 1.3, 2), v: V3(0, -0.4, 0), c: cc(), s0: 0.08, s1: 0.03, a0: 0.9, a1: 0, life: 1.5 }, true); break;
    case 'agua': fx.P({ tex: 'drop', norm: true, p: at3(0.55, 0.9, 1.9), v: V3(0, -0.9, 0), c: cc(), s0: 0.09, s1: 0.05, a0: 0.8, a1: 0, life: 0.9 }, true); break;
    case 'natureza': if (Math.random() < 0.6) fx.P({ tex: 'leaf', norm: true, p: at3(0.6, 0.9, 1.9), v: V3(rnd(-0.2, 0.2), -0.3, rnd(-0.2, 0.2)), c: Math.random() < 0.6 ? c1 : c2, s0: 0.13, s1: 0.09, a0: 0.9, a1: 0, life: 1.8, vr: 1.6 }, true); break;
    case 'almas': fx.P({ tex: 'flame_03', norm: true, p: at3(0.5, 0.05, 0.35), v: V3(0, rnd(0.3, 0.6), 0), c: Math.random() < 0.5 ? 0x1fd04a : 0x6ad81e, s0: 0.2, s1: 0.04, a0: 0.4, a1: 0, life: 1.1 }, true); break;
    default: if (Math.random() < 0.5) runeMote(fx, at3(0.6, 0.3, 1.3), cc());
  }
}
/** Dois fios de luz finos subindo em espiral, em lados opostos (chamar a cada ~0,085 s). */
export function auraSpiral(fx: SpellFx, school: SchoolId, base: THREE.Vector3, t: number, r = 0.62, h = 1.9) {
  const [c1, c2] = fxCols(school, C0[school]);
  for (let j = 0; j < 2; j++) {
    const a = t * 1.5 + j * Math.PI, y = (t * 0.32 + j * 0.5) % 1;
    fx.P({ tex: 'star_04', norm: school === 'almas', p: base.clone().add(V3(Math.cos(a) * r, 0.15 + y * h, Math.sin(a) * r)), c: j ? c2 : c1, s0: 0.1 * (1 - y * 0.4), s1: 0.01, a0: 0.75 * Math.sin(Math.min(1, y * 4) * 1.57) * (1 - y * y), a1: 0, life: 0.5 }, true);
  }
}

/** Placa de vidro (espelho do Ilusionista): transparente, borda clara e um brilho na cor da escola. */
export function glassPane(c: number, w: number, h: number) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, emissive: c, emissiveIntensity: 0.25, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.2, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, h)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })));
  return g;
}
/** Caveira fantasma que sobe balançando e some. */
export function ghostSkull(fx: SpellFx, p: THREE.Vector3, s = 0.7, life = 1.1) {
  const v = V3(rnd(-0.3, 0.3), rnd(0.8, 1.4), rnd(-0.3, 0.3)), rot = rnd(-0.25, 0.25), vr = rnd(-0.6, 0.6);
  // corpo sólido (aparece até em piso claro) e brilho somado por cima
  fx.P({ tex: 'skull', norm: true, p: p.clone(), v, c: pick(SHADOW.skull), s0: s * 0.5, s1: s, a0: 1, a1: 0, life, rot, vr, drag: 0.6 });
  fx.P({ tex: 'skull', p: p.clone(), v, c: 0x9a60ff, s0: s * 0.55, s1: s * 1.1, a0: 0.6, a1: 0, life, rot, vr, drag: 0.6 });
  fx.P({ tex: 'light_02', p: p.clone(), v, c: 0x6a2aff, s0: s * 1.6, s1: s * 2, a0: 0.4, a1: 0, life: life * 0.8, drag: 0.6 }, true);
}
/** Bolha roxa que sobe devagar. */
export function shadowBubble(fx: SpellFx, p: THREE.Vector3, s = 0.3, life = 1) {
  fx.P({ tex: 'bubble', norm: true, p: p.clone(), v: V3(rnd(-0.25, 0.25), rnd(0.5, 1.2), rnd(-0.25, 0.25)), c: pick(SHADOW.bubble), s0: s * 0.6, s1: s * rnd(1.1, 1.6), a0: 1, a1: 0.3, life: rnd(life * 0.6, life), drag: 0.4 });
}
/** Chama verde (fogo-fátuo). */
export function greenFlame(fx: SpellFx, p: THREE.Vector3, s = 0.5, life = 0.5, up = 1.4) {
  const v = V3(rnd(-0.15, 0.15), rnd(up * 0.7, up * 1.3), rnd(-0.15, 0.15));
  fx.P({ tex: Math.random() < 0.6 ? 'flame_03' : 'fire_01', p: p.clone(), v, c: pick(SHADOW.green), s0: s * 1.3, s1: s * 0.2, a0: 1, a1: 0, life: rnd(life * 0.7, life), vr: rnd(-2, 2) }, true);
  fx.P({ tex: 'flame_03', p: p.clone(), v, c: 0xeaffd0, s0: s * 0.55, s1: 0.02, a0: 0.9, a1: 0, life: life * 0.6, vr: 3 }, true);
  if (Math.random() < 0.3) fx.P({ tex: 'light_02', p: p.clone(), v, c: 0x2aff5a, s0: s * 2.2, s1: s * 1.2, a0: 0.35, a1: 0, life: life * 0.8 }, true);
}

const SHOT_LOOK: Record<string, string> = { arrow: 'cw_arrow_bow', bolt: 'cw_arrow_crossbow', trident: 'cw_spear_B', dagger: 'cw_dagger', hammer: 'cw_paladin_hammer', axe: 'cw_ww_axe', sword: 'cw_sword_1handed', axe2: 'cw_axe_2handed' };

/** Objeto 3D que representa um projétil do jogador. */
export function makeShotView(sh: Shot, fx: SpellFx): THREE.Object3D {
  const g = new THREE.Group();
  const school = sh.school ?? 'arcano', size = (sh.size ?? 1) * (sh.small ? 0.6 : 1), tier = sh.tier ?? 0;
  const [c1, c2] = fxCols(school, C0[school]);
  if (sh.look) {
    // flecha, adaga ou poção dos golpes das classes, com brilho da escola
    const o = new THREE.Group(); o.name = 'look';
    const m = sh.look === 'potion' ? new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: c1, emissive: c1, emissiveIntensity: 0.8, roughness: 0.2 }))
      : sh.look === 'mirror' ? glassPane(c1, 0.5, 0.75)
      : propClone(SHOT_LOOK[sh.look]);
    // arma arremessada (martelo, machado) gira no ar; adaga e lança voam de ponta
    if (sh.look === 'axe' || sh.look === 'hammer' || sh.look === 'axe2') m.scale.setScalar(1.3);
    else if (sh.look === 'sword') { m.scale.setScalar(1.3); m.rotation.x = Math.PI / 2; }
    else if (sh.look !== 'potion' && sh.look !== 'mirror') { m.scale.setScalar(sh.look === 'trident' ? 1.1 : 1.6); if (sh.look === 'dagger' || sh.look === 'trident') m.rotation.x = Math.PI / 2; }
    o.add(m);
    g.add(o, sprite('light_02', c1, 0.7, 0.8));
    return g;
  }
  if (school === 'agua') {
    // orbe de água: esfera translúcida com brilho por dentro
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.26 * size, 14, 10), new THREE.MeshStandardMaterial({ color: 0x5cc8ff, emissive: 0x0a5aa8, emissiveIntensity: 0.7, transparent: true, opacity: 0.8, roughness: 0.05, metalness: 0.1 }));
    m.name = 'orb';
    g.add(m, sprite('light_02', c1, 0.75 * size, 0.45));
  } else if (school === 'natureza') {
    const lf = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex.leaf, color: c1, transparent: true, depthWrite: false }));
    lf.scale.setScalar(0.75 * size); lf.name = 'spin';
    g.add(lf, sprite('light_02', c2, 0.6 * size, 0.35));
  } else if (school === 'almas') {
    const sk = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex.skull, color: 0xb0ffc0, transparent: true, depthWrite: false, opacity: 0.85 }));
    sk.scale.setScalar(0.7 * size); sk.name = 'skull';
    g.add(sk, sprite('light_02', c1, 0.8 * size, 0.3));
  } else if (school === 'arcano') {
    g.add(sprite('light_02', c1, 1.1 * size));
    g.add(sprite('magic_02', c2, 0.6 * size));
  } else if (school === 'fogo') {
    g.add(sprite('fire_01', c2, 1.1 * size));
    g.add(sprite('light_02', tier >= 3 ? 0xffffff : c1, 0.9 * size));
  } else if (school === 'gelo') {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), fx.iceMat);
    m.scale.set(0.6 * size, 0.6 * size, 1.9 * size);
    m.name = 'shard';
    g.add(m, sprite('light_02', c1, 0.8 * size, 0.8));
  } else if (school === 'raio') {
    g.add(sprite('spark_06', c2, 0.9 * size));
    g.add(sprite('light_02', c1, 0.8 * size));
  } else if (school === 'sombra') {
    // orbe do vazio: miolo escuro com borda violeta e rosa (sem caveira e sem fogo verde)
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.22 * size, 16, 12), new THREE.MeshBasicMaterial({ color: 0x0a0214 }));
    const rim = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex.circle_05, color: 0x7a1fe0, transparent: true, depthWrite: false }));
    rim.scale.setScalar(0.75 * size); rim.name = 'spin';
    g.add(core, rim, sprite('light_02', 0xe01fa8, 0.5 * size, 0.35));
  } else {
    g.add(sprite('light_02', c1, 1.0 * size));
    const sym = sprite('symbol_02', c2, 0.8 * size);
    sym.name = 'spin';
    g.add(sym);
  }
  if (tier >= 2 && school !== 'raio' && !sh.small) {
    const halo = sprite('circle_05', c1, 1.5 * size, 0.7);
    halo.name = 'spin';
    g.add(halo);
  }
  if (tier >= 3 && !sh.small) g.add(sprite('light_02', 0xffffff, 0.55 * size));
  return g;
}

/** Rastro do projétil (chamado todo quadro). */
export function shotTrail(fx: SpellFx, sh: Shot, view: THREE.Object3D, t: number) {
  const school = sh.school ?? 'arcano', size = (sh.size ?? 1) * (sh.small ? 0.6 : 1), tier = sh.tier ?? 0;
  const [c1, c2] = fxCols(school, C0[school]);
  const p = view.position;
  view.children.forEach(o => {
    if (o.name === 'spin') (o as THREE.Sprite).material.rotation = t * 6;
    if (o.name === 'skull') { (o as THREE.Sprite).material.rotation = Math.sin(t * 9 + sh.id) * 0.25; o.position.y = Math.sin(t * 7 + sh.id) * 0.06; }
  });
  const look = view.getObjectByName('look');
  if (look) {
    look.lookAt(p.clone().add(V3(sh.vx, 0, sh.vy)));
    if (sh.look === 'dagger') look.rotateX(t * 25);
    if (sh.look === 'axe' || sh.look === 'hammer' || sh.look === 'axe2') look.rotateX(t * 22);
    if (sh.look === 'mirror') look.rotateZ(Math.sin(t * 8) * 0.3);
    if (school === 'agua') { if (Math.random() < 0.6) fx.P({ tex: 'drop', norm: true, p: p.clone(), v: V3(rnd(-0.6, 0.6), rnd(0.2, 1), rnd(-0.6, 0.6)), c: c1, s0: 0.22, s1: 0.04, life: 0.4, g: 5 }, true); return; }
    fx.P({ tex: 'trace_03', p: p.clone(), c: c1, s0: 0.35, s1: 0, a0: 0.7, life: 0.2 });
    if (Math.random() < 0.5) fx.P({ tex: school === 'fogo' ? 'flame_03' : school === 'gelo' ? 'star_04' : school === 'raio' ? 'spark_06' : 'magic_02', p: p.clone(), c: c2, s0: 0.3, s1: 0, life: 0.3 });
    return;
  }
  const shard = view.getObjectByName('shard');
  if (shard) { shard.lookAt(p.clone().add(V3(sh.vx, 0, sh.vy))); shard.rotateZ(t * 20); }
  const dir = V3(sh.vx, 0, sh.vy).normalize();
  const side = V3(-dir.z, 0, dir.x);
  switch (school) {
    case 'agua': {
      shotQsMove((view.userData.qs ??= schoolShotQs('agua', p, size)), p);
      const orb = view.getObjectByName('orb');
      if (orb) orb.scale.set(1 + Math.sin(t * 18 + sh.id) * 0.12, 1 - Math.sin(t * 18 + sh.id) * 0.12, 1.25);
      for (let j = 0; j < 2 + Math.min(tier, 2); j++) fx.P({ tex: 'drop', norm: true, p: p.clone().add(V3(rnd(-0.12, 0.12), rnd(-0.12, 0.12), rnd(-0.12, 0.12)).multiplyScalar(size)), v: V3(rnd(-0.6, 0.6), rnd(0.1, 0.9), rnd(-0.6, 0.6)).addScaledVector(dir, -1.5), c: j % 2 ? c1 : WATER.dark, s0: 0.24 * size, s1: 0.04, life: 0.45, g: 5 }, true);
      if (Math.random() < 0.25 + tier * 0.1) fx.P({ tex: 'bubble', norm: true, p: p.clone(), v: V3(0, rnd(0.4, 0.9), 0), c: c2, s0: 0.14, s1: 0.26, a0: 1, a1: 0, life: 0.6 }, true);
      break;
    }
    case 'arcano':
      for (let j = 0; j < 1 + Math.min(tier, 2); j++) {
        const a = t * 22 + (j * 6.28) / (1 + Math.min(tier, 2));
        const q = p.clone().addScaledVector(side, Math.cos(a) * 0.35 * size); q.y += Math.sin(a) * 0.35 * size;
        fx.P({ tex: 'magic_02', p: q, c: c1, s0: 0.45 * size, s1: 0, life: 0.4 });
      }
      if (tier >= 1) fx.P({ tex: 'spark_05', p: p.clone(), c: c2, s0: 0.3, s1: 0, life: 0.3, v: V3(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)) });
      break;
    case 'fogo': {
      // bola de fogo da demo: labaredas, brasas e faíscas (three.quarks) que seguem o projétil
      const qs = (view.userData.qs ??= fireShot(p, size)) as ReturnType<typeof fireShot>;
      fireShotMove(qs, p);
      if (Math.random() < 0.5) fx.P({ tex: 'smoke_04', p: p.clone(), v: V3(0, 0.6, 0), c: 0x3a2a28, norm: true, s0: 0.4 * size, s1: 1.1 * size, a0: 0.4, a1: 0, life: 0.7, vr: 1 });
      break;
    }
    case 'gelo':
      shotQsMove((view.userData.qs ??= schoolShotQs('gelo', p, size)), p);
      fx.P({ tex: 'star_04', p: p.clone().add(V3(rnd(-0.15, 0.15), rnd(-0.15, 0.15), rnd(-0.15, 0.15))), c: c2, s0: 0.35 * size, s1: 0, life: 0.35 });
      if (tier >= 1) fx.P({ tex: 'magic_04', p: p.clone(), c: c1, s0: 0.5 * size, s1: 0, life: 0.3 });
      break;
    case 'raio':
      fx.P({ tex: 'spark_06', p: p.clone().add(V3(rnd(-0.2, 0.2), rnd(-0.2, 0.2), rnd(-0.2, 0.2))), c: c2, s0: 0.4 * size, s1: 0, life: 0.12 });
      break;
    case 'sombra': {
      fx.P({ tex: 'smoke_04', norm: true, p: p.clone().add(V3(rnd(-0.1, 0.1), rnd(-0.1, 0.1), rnd(-0.1, 0.1))), v: V3(rnd(-0.3, 0.3), rnd(0.2, 0.7), rnd(-0.3, 0.3)).addScaledVector(dir, -0.8), c: Math.random() < 0.5 ? 0x3a0a80 : 0x14061e, s0: 0.45 * size, s1: 1.1 * size, a0: 0.7, a1: 0, life: 0.7 });
      if (Math.random() < 0.5 + tier * 0.15) vEmbers(fx, p.clone(), 1, 0.15, 0.6);
      break;
    }
    case 'tempo':
      fx.P({ tex: 'magic_02', p: p.clone(), c: c1, s0: 0.45 * size, s1: 0, life: 0.45 });
      if (tier >= 1) fx.P({ tex: 'symbol_02', p: p.clone(), c: c2, s0: 0.3 * size, s1: 0.6 * size, a0: 0.8, a1: 0, life: 0.4, vr: 3 });
      break;
    case 'natureza':
      shotQsMove((view.userData.qs ??= schoolShotQs('natureza', p, size)), p);
      if (Math.random() < 0.7) fx.P({ tex: 'leaf', norm: true, p: p.clone().add(V3(rnd(-0.15, 0.15), rnd(-0.1, 0.1), rnd(-0.15, 0.15))), v: V3(rnd(-0.4, 0.4), rnd(0, 0.5), rnd(-0.4, 0.4)).addScaledVector(dir, -1), c: pick(LEAF), s0: 0.28 * size, s1: 0.1, a0: 1, a1: 0, life: 0.6, vr: rnd(-6, 6), g: 0.8 });
      break;
    case 'almas':
      shotQsMove((view.userData.qs ??= schoolShotQs('almas', p, size)), p);
      soulFlame(fx, p.clone().add(V3(rnd(-0.08, 0.08), -0.1, rnd(-0.08, 0.08))), 0.38 * size, 0.35, 0.7);
      if (Math.random() < 0.06 + tier * 0.03) soulWisp(fx, p.clone(), 0.4 * size, 0.8);
      break;
  }
}

/** O projétil sumiu: o raio desenha a descarga inteira do mago até onde chegou. */
export function shotGone(fx: SpellFx, sh: Shot, from: THREE.Vector3, to: THREE.Vector3, view?: THREE.Object3D, silent = false) {
  if (view?.userData.qs) { fireShotEnd(view.userData.qs); view.userData.qs = null; }
  if (silent) return;
  if (sh.school === 'raio') {
    const w = 0.06 + 0.015 * (sh.tier ?? 0) * (sh.size ?? 1);
    for (let r = 0; r < 2 + Math.min(2, sh.tier ?? 0); r++) fx.task(r * 0.05, undefined, () => fx.bolt(from, to, boltCol(), w * 0.42, 0.22, 0.45));
    fx.flash(fxCols('raio', C0.raio)[0], 14, to, 0.25, 8);
  }
}

/** Preparação: brilho na mão do mago ao lançar. */
export function castFx(fx: SpellFx, school: SchoolId, tier: number, hand: THREE.Vector3, body: THREE.Vector3) {
  const [c1, c2] = fxCols(school, C0[school]);
  const n = 3 + tier * 2;
  switch (school) {
    case 'agua': spray(hand.clone(), hand.clone().add(V3(0, 1, 0)), 6 + tier * 3, 3, 0.7); break;
    case 'arcano': for (let i = 0; i < n; i++) fx.P({ tex: 'symbol_02', p: hand.clone().add(V3(rnd(-0.4, 0.4), rnd(-0.2, 0.4), rnd(-0.4, 0.4))), c: c1, s0: 0.35, s1: 0, life: 0.35, vr: 4 }); break;
    case 'fogo': flames(hand.clone(), { n: 4 + tier * 2, r: 0.12, sp: [0.8, 1.8], life: [0.25, 0.45], size: [0.35, 0.65] }); sparks(hand.clone(), 6 + tier * 3, 4); break;
    case 'gelo': for (let i = 0; i < n; i++) fx.P({ tex: 'star_04', p: hand.clone(), v: V3(rnd(-1, 1), rnd(-0.3, 1), rnd(-1, 1)), c: c2, s0: 0.3, s1: 0, life: 0.35 }); break;
    case 'raio':
      for (let i = 0; i < n; i++) fx.P({ tex: 'spark_06', p: body.clone().add(V3(rnd(-0.5, 0.5), rnd(1.9, 2.5), rnd(-0.5, 0.5))), c: c1, s0: rnd(0.3, 0.6), s1: 0, life: 0.12 });
      if (tier >= 2) fx.bolt(hand, hand.clone().add(V3(rnd(-0.7, 0.7), rnd(0, 0.8), rnd(-0.7, 0.7))), c1, 0.025, 0.08, 0.2);
      break;
    case 'sombra':
      for (let i = 0; i < n; i++) fx.P({ tex: 'smoke_04', p: body.clone().add(V3(rnd(-0.5, 0.5), rnd(0.4, 1.5), rnd(-0.5, 0.5))), v: V3(rnd(-0.3, 0.3), rnd(0.3, 0.8), rnd(-0.3, 0.3)), c: i % 2 ? 0x3a0a80 : 0x14061e, norm: true, s0: 0.5, s1: 1.2, a0: 0.6, a1: 0, life: 0.7, vr: 1 });
      vEmbers(fx, hand.clone(), 2 + tier, 0.2, 0.8);
      break;
    case 'tempo': fx.P({ tex: 'symbol_02', p: body.clone().add(V3(0, 2.6, 0)), c: c1, s0: 0.3, s1: 0.9 + tier * 0.2, a0: 1, a1: 0, life: 0.45, vr: -4 }); break;
    case 'natureza': leafCut(fx, hand.clone(), 2 + tier, 1); break;
    case 'almas': for (let i = 0; i < 2 + tier; i++) soulFlame(fx, hand.clone().add(V3(rnd(-0.12, 0.12), 0, rnd(-0.12, 0.12))), 0.35, 0.4, 1.4); break;
  }
  fx.P({ tex: 'light_02', p: hand, c: c1, s0: 0.6 + tier * 0.15, s1: 0, life: 0.18 });
}

/** Impacto da magia no inimigo. */
export function hitFx(fx: SpellFx, school: SchoolId, at: THREE.Vector3, ground: THREE.Vector3, tier: number, size: number, opt: { r?: number; freeze?: boolean; small?: boolean } = {}) {
  const [c1, c2] = fxCols(school, C0[school]);
  const k = opt.small ? 0.5 : 1;
  switch (school) {
    case 'agua':
      splash(fx, ground, (opt.r ? 0.7 + opt.r * 0.35 : 0.75 * size) * k);
      break;
    case 'arcano':
      runeRing(fx, ground, 0.5, (opt.r ? opt.r * 2 : 2 * size) * k, 0.7);
      runeBurst(fx, at, Math.round((5 + tier * 2) * k), 3.5);
      fx.burst(at, Math.round((6 + tier * 3) * k), c2, 'spark_05', 4);
      break;
    case 'gelo':
      fx.D({ tex: 'star_06', p: ground, c: c1, s0: 0.5, s1: 2.4 * size * k, a0: 1, a1: 0, life: opt.freeze ? 2 : 0.8 });
      fx.burst(at, Math.round(12 * k), c2, 'star_04', 3.5, 0.7, 0.35, 0.05, 2);
      if (opt.freeze) for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; fx.spike(ground.clone().add(V3(Math.cos(a) * rnd(0.5, 1), 0, Math.sin(a) * rnd(0.5, 1))), rnd(0.8, 1.6), rnd(0.15, 0.28)); }
      break;
    case 'raio':
      fx.burst(at, Math.round(12 * k), c2, 'spark_06', 5, 0.35, 0.5, 0.05, 0);
      fx.D({ tex: 'scorch_02', p: ground, c: 0x000000, norm: true, s0: 1.2 * size, s1: 1.2 * size, a0: 0.5, a1: 0, life: 1.6, hold: 0.8 });
      break;
    case 'sombra':
      voidHit(fx, at, (0.7 + tier * 0.1) * size * k);
      if (opt.r) voidPool(fx, ground, opt.r, 1);
      break;
    case 'tempo':
      fx.D({ tex: 'circle_05', p: ground, c: c1, s0: 0.4, s1: 2 * size, a0: 1, a1: 0, life: 0.6 });
      fx.P({ tex: 'symbol_02', p: at, c: c2, s0: 0.5, s1: 1.4 * size, a0: 1, a1: 0, life: 0.6, vr: -3 });
      fx.burst(at, 10 + tier * 4, c1, 'magic_02', 3);
      break;
    case 'fogo':
      fireHit(fx, at, ground, tier >= 2 || !!opt.r);
      if (opt.r) fx.D({ tex: 'scorch_02', p: ground, c: 0x000000, norm: true, s0: opt.r * 2, s1: opt.r * 2.2, a0: 0.7, a1: 0, life: 2, y: 0.065 });
      break;
    case 'natureza':
      leafCut(fx, at, Math.round((7 + tier * 3) * k), 2.4);
      fx.D({ tex: 'circle_03', p: ground, c: 0x2f8f3a, norm: true, s0: 0.4, s1: (opt.r ? opt.r * 2 : 1.6 * size) * k, a0: 0.6, a1: 0, life: 0.7 });
      break;
    case 'almas':
      soulWisp(fx, at.clone().add(V3(0, 0.2, 0)), (0.9 + tier * 0.12) * size * k, 1.1);
      for (let i = 0; i < Math.round(5 * k); i++) soulFlame(fx, ground.clone().add(V3(rnd(-0.5, 0.5), 0.15, rnd(-0.5, 0.5))), rnd(0.4, 0.65), 0.6, 1.6);
      break;
  }
  // neve, folhas, fogo verde e gotas com three.quarks (como na demo de classes)
  schoolHitQs(school, at, ground, tier >= 2 || !!opt.r, k);
  if (!opt.small) fx.flash(c1, (school === 'almas' ? 4 : school === 'natureza' ? 6 : 10) + tier * 4, at, 0.3, 8);
}

export function explodeFx(fx: SpellFx, at: THREE.Vector3, ground: THREE.Vector3, r: number, tier: number) {
  const n = Math.round(14 + r * 6 + tier * 4);
  for (let i = 0; i < n; i++) fx.P({ tex: 'fire_01', p: at, v: V3(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(1.2, 3) * r), c: [0xff7a1e, 0xffb040, 0xff4a10][i % 3], s0: 0.5 * r, s1: 1.3 * r, a0: 1, a1: 0, life: rnd(0.3, 0.6), drag: 3, vr: 3 });
  for (let i = 0; i < 5; i++) fx.P({ tex: 'smoke_04', p: at.clone().add(V3(rnd(-0.4, 0.4), 0, rnd(-0.4, 0.4))), v: V3(0, rnd(0.6, 1.3), 0), c: 0x2a2020, norm: true, s0: 0.8 * r, s1: 2.2 * r, a0: 0.6, a1: 0, life: rnd(1, 1.6), vr: 0.5 });
  fx.burst(at, 10 + tier * 4, 0xffc060, 'spark_05', 5, 0.8, 0.2, 0.05, 6);
  fx.D({ tex: 'scorch_02', p: ground, c: 0x000000, norm: true, s0: 2 * r, s1: 2 * r, a0: 0.8, a1: 0, life: 2.6, hold: 1.4 });
  fx.D({ tex: 'circle_05', p: ground, c: 0xff7a1e, s0: 0.4, s1: 2.2 * r, a0: 1, a1: 0, life: 0.45 });
  fx.flash(0xff7a1e, 22 + r * 8, at, 0.4, 10);
}

export function chainFx(fx: SpellFx, school: SchoolId, pts: THREE.Vector3[], tier: number) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (school === 'almas') {
      fx.task(0.35, lt => { const q = a.clone().lerp(b, lt / 0.35); q.y += Math.sin(lt / 0.35 * Math.PI) * 0.8; soulFlame(fx, q, 0.4, 0.4, 0.5); }, () => soulWisp(fx, b, 0.7, 0.9));
    } else if (school === 'gelo') {
      fx.task(0.4, lt => { const q = a.clone().lerp(b, lt / 0.4); q.y -= 0.9; fx.P({ tex: 'star_06', p: q, c: fxCols('gelo', C0.gelo)[0], s0: 0.6, s1: 0.2, life: 0.5 }); });
    } else {
      fx.task(i * 0.06, undefined, () => {
        for (let r = 0; r < 2; r++) fx.bolt(a, b, boltCol(), (0.06 + tier * 0.015) * 0.42, 0.25, 0.4);
        fx.burst(b, 8, fxCols('raio', C0.raio)[1], 'spark_06', 4, 0.3, 0.45, 0.05, 0);
      });
    }
  }
}


export function echoFx(fx: SpellFx, ground: THREE.Vector3) {
  fx.D({ tex: 'circle_05', p: ground, c: fxCols('tempo', C0.tempo)[0], s0: 0.3, s1: 2.2, a0: 1, a1: 0, life: 0.5 });
  fx.P({ tex: 'symbol_02', p: ground.clone().add(V3(0, 1.4, 0)), c: fxCols('tempo', C0.tempo)[1], s0: 0.5, s1: 1.6, a0: 0.9, a1: 0, life: 0.5, vr: 4 });
}

/** Área que acabou de aparecer no chão. */
export function zoneStart(fx: SpellFx, z: Zone, ground: THREE.Vector3) {
  if (z.kind === 'burn') fx.D({ tex: 'light_02', p: ground, c: 0xff5a10, s0: z.r * 2.2, s1: z.r * 2, a0: 0.8, a1: 0, life: z.total, hold: z.total * 0.6 });
  if (z.kind === 'pool') whirl(fx, ground, z.r * 1.4, z.total, 0.45);
  if (z.kind === 'vortex') voidPool(fx, ground, z.r * 1.1, z.total);
}

/** Partículas contínuas de uma área. */
export function zoneTick(fx: SpellFx, z: Zone, ground: THREE.Vector3) {
  if (z.kind === 'turret') {
    if (Math.random() < 0.25) fx.P({ tex: 'spark_05', p: ground.clone().add(V3(rnd(-0.3, 0.3), 0.9, rnd(-0.3, 0.3))), v: V3(0, rnd(0.5, 1.2), 0), c: SCHOOLS[z.school ?? 'raio'].color, s0: 0.25, s1: 0, life: 0.5 });
    return;
  }
  if (z.kind === 'pool') return;
  if (z.kind === 'soulfire') { const a = rnd(0, 6.28), d = rnd(0, z.r); if (Math.random() < 0.7) soulFlame(fx, ground.clone().add(V3(Math.cos(a) * d, 0.1, Math.sin(a) * d)), 0.45, 0.6, 1.4); return; }
  const a = rnd(0, 6.28), d = rnd(0, z.r);
  const q = ground.clone().add(V3(Math.cos(a) * d, 0.1, Math.sin(a) * d));
  if (z.kind === 'burn' && Math.random() < 0.7) fx.P({ tex: 'flame_03', p: q, v: V3(0, rnd(0.8, 1.6), 0), c: 0xff8a2a, s0: 0.5, s1: 0.05, life: 0.5 });
  if (z.kind === 'vortex') {
    const r = rnd(z.r * 0.4, z.r);
    fx.P({ tex: 'smoke_04', p: ground.clone().add(V3(Math.cos(a) * r, 0.3, Math.sin(a) * r)), v: V3(-Math.cos(a) * r, 0.8, -Math.sin(a) * r), c: 0x2a1050, norm: true, s0: 0.5, s1: 1.1, a0: 0.7, a1: 0, life: 0.6 });
    if (Math.random() < 0.3) vEmbers(fx, q, 1, 0.3);
  }
}

