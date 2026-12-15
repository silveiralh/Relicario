// Visual das escolas trazido da demo de classes:
// brilho por escola (DIM), Sombra "vazio" (domo transparente, poça em degradê, fumaça e fagulhas roxo/rosa,
// sem tentáculos), Arcano com runas angulares, prisma e aros, Nova em ondas finas (pulseWave)
// e o raio amarelo e fino da escola Raio.
import * as THREE from 'three';
import { SchoolId } from '../schools';
import { PAL } from './heroes';
import { fxTex, rnd, SpellFx, V3 } from './spellfx';

/** Brilho de cada escola: multiplica tudo o que é aditivo (Arcano e Almas mais baixos). */
export const DIM: Record<SchoolId, number> = { arcano: 0.82, fogo: 0.68, gelo: 0.6, raio: 0.55, sombra: 1, tempo: 0.6, agua: 0.7, natureza: 0.72, almas: 0.42 };
/** Força das luzes rápidas por escola. */
export const LIGHT: Record<SchoolId, number> = { arcano: 0.45, fogo: 0.55, gelo: 0.55, raio: 0.55, sombra: 0.14, tempo: 0.55, agua: 0.55, natureza: 0.55, almas: 0.25 };
/** Raio: a cor do raio é o amarelo da roupa, e ele fica fino. */
export const BOLT_YELLOW = 0xf2e04a;

/** Ajusta o motor de efeitos para a escola do jogador (chamado a cada quadro). */
export function useSchool(fx: SpellFx, s: SchoolId, blood = false, necro = false) { fx.dimK = DIM[s]; fx.lightK = LIGHT[s]; fxState.blood = blood; fxState.necro = necro; }
/** Vampiro: as cores dos efeitos de magia puxam para o vermelho-sangue (como na demo de classes). */
export const fxState = { blood: false, necro: false };
/** Cor do raio: amarelo da roupa (vermelho no Vampiro). */
export const boltCol = () => (fxState.blood ? 0xff3b4a : BOLT_YELLOW);
const mix = (a: number, b: number, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();
/** Duas cores dos efeitos da escola (já em vermelho quando o herói é Vampiro). */
export function fxCols(s: SchoolId, base?: readonly [number, number]): [number, number] {
  const [a, b] = base ?? [PAL[s][0], PAL[s][1]];
  return fxState.blood ? [mix(a, 0xc8102e, 0.86), mix(b, 0xff3b4a, 0.75)] : [a, b];
}

// ---------- texturas: runas angulares e simétricas (nunca haste com traços de um lado só) ----------
function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  draw(cv.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const RUNES: number[][][] = [
  [[0.25, 0.9, 0.8, 0.4], [0.8, 0.4, 0.5, 0.1], [0.5, 0.1, 0.2, 0.4], [0.2, 0.4, 0.75, 0.9]],
  [[0.5, 0.9, 0.5, 0.1], [0.5, 0.5, 0.2, 0.15], [0.5, 0.5, 0.8, 0.15]],
  [[0.2, 0.15, 0.2, 0.85], [0.8, 0.15, 0.8, 0.85], [0.2, 0.15, 0.8, 0.85], [0.8, 0.15, 0.2, 0.85]],
  [[0.5, 0.1, 0.85, 0.5], [0.85, 0.5, 0.5, 0.9], [0.5, 0.9, 0.15, 0.5], [0.15, 0.5, 0.5, 0.1], [0.5, 0.36, 0.64, 0.5], [0.64, 0.5, 0.5, 0.64], [0.5, 0.64, 0.36, 0.5], [0.36, 0.5, 0.5, 0.36]],
  [[0.5, 0.92, 0.5, 0.1], [0.5, 0.1, 0.2, 0.42], [0.5, 0.1, 0.8, 0.42]],
  [[0.2, 0.9, 0.2, 0.1], [0.8, 0.9, 0.8, 0.1], [0.2, 0.1, 0.8, 0.5], [0.8, 0.1, 0.2, 0.5]],
];
const runeTex = RUNES.map(L => canvasTex(64, (x, n) => {
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const [w, c] of [[n * 0.2, 'rgba(10,6,30,.9)'], [n * 0.1, '#fff']] as [number, string][]) {
    x.lineWidth = w; x.strokeStyle = c; x.beginPath();
    L.forEach(([a, b, c2, d]) => { x.moveTo(a * n, b * n); x.lineTo(c2 * n, d * n); });
    x.stroke();
  }
}));
const ringTex = canvasTex(512, (x, n) => {
  x.translate(n / 2, n / 2); x.strokeStyle = '#fff'; x.lineCap = 'round'; x.lineJoin = 'round';
  for (const [r, w] of [[0.48, 6], [0.37, 3], [0.2, 3]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, n * r, 0, 7); x.stroke(); }
  x.lineWidth = 3;
  for (const o of [0, Math.PI / 3]) { x.beginPath(); for (let i = 0; i < 3; i++) { const a = o + i * 2.094; x.lineTo(Math.sin(a) * n * 0.37, -Math.cos(a) * n * 0.37); } x.closePath(); x.stroke(); }
  x.lineWidth = 5;
  for (let i = 0; i < 12; i++) {
    x.save(); x.rotate((i / 12) * 6.283); x.translate(0, -n * 0.425); x.beginPath();
    RUNES[i % 6].forEach(([a, b, c, d]) => { x.moveTo((a - 0.5) * 32, (b - 0.5) * 32); x.lineTo((c - 0.5) * 32, (d - 0.5) * 32); });
    x.stroke(); x.restore();
  }
});

// ---------- peças soltas na cena (malha + tarefa) ----------
function sprite(map: THREE.Texture, color: number, size: number, norm = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: norm ? THREE.NormalBlending : THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
}
function flatDecal(fx: SpellFx, map: THREE.Texture, p: THREE.Vector3, c: number, s0: number, s1: number, life: number, vr: number, y = 0.085) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, color: c, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.copy(p).setY(p.y + y); m.renderOrder = 1;
  fx.scene.add(m);
  fx.task(life, lt => { const k = lt / life; m.scale.setScalar(s0 + (s1 - s0) * k); (m.material as THREE.MeshBasicMaterial).opacity = 1 - k; m.rotation.z += vr * 0.016; },
    () => { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
}

// ---------- Arcano ----------
const pcol = (s: SchoolId) => fxCols(s);
/** Dois aros de runas girando em sentidos opostos no chão. */
export function runeRing(fx: SpellFx, p: THREE.Vector3, s0: number, s1: number, life: number, vr = 1.2) {
  const [c1, c2] = pcol('arcano');
  flatDecal(fx, ringTex, p, c1, s0, s1, life, vr, 0.085);
  flatDecal(fx, ringTex, p, c2, s0 * 0.62, s1 * 0.62, life, -vr * 1.6, 0.08);
}
/** Runas que se espalham em leque. */
export function runeBurst(fx: SpellFx, p: THREE.Vector3, n: number, sp = 4) {
  const [c1, c2] = pcol('arcano');
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283, s = sprite(runeTex[i % 6], i % 2 ? c1 : c2, 0.42);
    s.position.copy(p); fx.scene.add(s);
    const v = V3(Math.cos(a) * sp, rnd(0.5, 2), Math.sin(a) * sp);
    fx.task(0.8, (lt, dt) => { v.multiplyScalar(Math.max(0, 1 - 2 * dt)); s.position.addScaledVector(v, dt); s.scale.setScalar(0.42 - lt * 0.27); s.material.opacity = 1 - lt / 0.8; },
      () => { s.removeFromParent(); s.material.dispose(); });
  }
}
/** Runa pequena que sobe devagar e some (aura de parado do Arcano). */
export function runeMote(fx: SpellFx, p: THREE.Vector3, c: number) {
  const s = sprite(runeTex[Math.floor(rnd(0, 6))], c, 0.13); s.position.copy(p); fx.scene.add(s);
  const vy = rnd(0.2, 0.4);
  fx.task(1.6, (lt, dt) => { s.position.y += vy * dt; s.scale.setScalar(0.13 - lt * 0.02); s.material.opacity = 0.7 * (1 - lt / 1.6); }, () => { s.removeFromParent(); s.material.dispose(); });
}
/** Prisma geométrico com aros ("bambolês") e runas orbitando. */
export function arcPrism(fx: SpellFx, p: THREE.Vector3, R: number, dur: number, nr = 6) {
  const [c1, c2] = pcol('arcano');
  const g = new THREE.Group(); g.position.copy(p);
  const og = new THREE.OctahedronGeometry(R);
  const fill = new THREE.Mesh(og, new THREE.MeshBasicMaterial({ color: c1, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }));
  const ed = new THREE.LineSegments(new THREE.EdgesGeometry(og), new THREE.LineBasicMaterial({ color: c2 }));
  g.add(fill, ed);
  const rs = [0, 1].map(k => { const r = new THREE.Mesh(new THREE.TorusGeometry(R * 0.8, Math.max(0.02, R * 0.025), 6, 48), new THREE.MeshBasicMaterial({ color: k ? c1 : c2 })); r.rotation.x = Math.PI / 2; g.add(r); return r; });
  const ru = Array.from({ length: nr }, (_, k) => { const s = sprite(runeTex[k % 6], k % 2 ? c1 : c2, R * 0.3); fx.scene.add(s); return s; });
  g.scale.setScalar(0.01); fx.scene.add(g);
  fx.task(dur, lt => {
    g.scale.setScalar(Math.max(0.01, Math.min(lt / 0.2, 1) * (lt > dur - 0.2 ? (dur - lt) / 0.2 : 1)));
    g.rotation.y = lt * 1.4; rs[0].rotation.x = Math.PI / 2 + Math.sin(lt * 2) * 0.6; rs[1].rotation.z = lt * 2; rs[1].rotation.x = lt * 1.3;
    ru.forEach((q, k) => { const a = lt * 2.2 + (k / nr) * 6.283; q.position.set(p.x + Math.cos(a) * R * 0.85, p.y + Math.sin(lt * 3 + k) * R * 0.4, p.z + Math.sin(a) * R * 0.85); });
  }, () => { g.removeFromParent(); og.dispose(); ru.forEach(s => { s.removeFromParent(); s.material.dispose(); }); });
}

// ---------- Sombra: o vazio ----------
const VOID_SMOKE = [0x3a0a80, 0x14061e, 0x5a1ab0];
/** Fagulhas tipo brasa de carvão em roxo e rosa (a única coisa aditiva da Sombra). */
export function vEmbers(fx: SpellFx, p: THREE.Vector3, n: number, R = 1, up = 1) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.28), r = rnd(0, R);
    fx.P({ tex: 'ember', p: p.clone().add(V3(Math.cos(a) * r, rnd(-0.2, 0.4), Math.sin(a) * r)), v: V3(Math.cos(a) * rnd(0.2, 1.6), rnd(0.6, 2.4) * up, Math.sin(a) * rnd(0.2, 1.6)), c: (fxState.blood ? [0xff3b4a, 0xc8102e, 0xff6a5a, 0x8a0a1a] : [0xb04cff, 0xff4fc8, 0x8a3cff, 0xff8ae0])[i % 4], s0: rnd(0.1, 0.2), s1: 0.02, a0: 1, a1: 0, life: rnd(0.8, 1.7), g: -0.6, drag: 0.8 }, true);
  }
}
/** Muita fumaça escura e roxa. */
export function smokeBig(fx: SpellFx, p: THREE.Vector3, n: number, R = 1, sp = 2) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.28);
    fx.P({ tex: 'smoke_04', norm: true, p: p.clone().add(V3(Math.cos(a) * R * 0.3, rnd(0, 0.5), Math.sin(a) * R * 0.3)), v: V3(Math.cos(a) * rnd(0.3, sp), rnd(0.3, 1.4), Math.sin(a) * rnd(0.3, sp)), c: (fxState.blood ? [0x5a0a14, 0x1e0608, 0x8a1020] : VOID_SMOKE)[i % 3], s0: R * 0.7, s1: R * 1.9, a0: 0.7, a1: 0, life: rnd(0.9, 1.6), drag: 1.2 });
  }
}
/** Domo grande e transparente que respira, com borda violeta e rosa. */
export function voidDome(fx: SpellFx, p: THREE.Vector3, R: number, dur: number, grow = 0.3) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { c: { value: new THREE.Color(fxState.blood ? 0x7a0010 : 0x7a1fe0) }, c2: { value: new THREE.Color(fxState.blood ? 0xff2a3a : 0xe01fa8) }, o: { value: 1 }, t: { value: 0 } },
    vertexShader: 'uniform float t;varying vec3 vN;varying vec3 vP;void main(){vec3 q=position*(1.+.03*sin(t*4.+position.y*5.)+.02*sin(t*6.+position.x*6.));vN=normalize(normalMatrix*normal);vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}',
    fragmentShader: 'uniform vec3 c;uniform vec3 c2;uniform float o;uniform float t;varying vec3 vN;varying vec3 vP;void main(){float f=pow(1.-abs(vN.z),2.4);float b=.5+.5*sin(vP.y*7.+t*3.+sin(vP.x*5.+t)*2.);vec3 k=mix(vec3(.03,0.,.08),c,smoothstep(.1,.8,f)+b*.1);k=mix(k,c2,smoothstep(.75,1.,f)*.8);gl_FragColor=vec4(k,(.07+f*.5+b*.05)*o);}',
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), mat);
  m.position.copy(p); m.scale.setScalar(0.01); fx.scene.add(m);
  fx.task(dur, lt => {
    const k = Math.min(lt / grow, 1), e = 1 - Math.pow(1 - k, 3);
    mat.uniforms.t.value = lt; mat.uniforms.o.value = lt > dur - 0.4 ? Math.max(0, (dur - lt) / 0.4) : 1;
    m.scale.setScalar(Math.max(0.01, R * e * (1 + Math.sin(lt * 4) * 0.025)));
    if (Math.random() < 0.6) { const a = rnd(0, 6.28), r = rnd(0, R * 0.9); fx.P({ tex: 'smoke_04', norm: true, p: p.clone().add(V3(Math.cos(a) * r, rnd(-R * 0.5, R * 0.3), Math.sin(a) * r)), v: V3(-Math.sin(a) * 1.2, rnd(0.3, 1.1), Math.cos(a) * 1.2), c: Math.random() < 0.5 ? 0x3a0a80 : 0x14061e, s0: R * 0.5, s1: R * 1.15, a0: 0.55, a1: 0, life: 1.1 }); }
    if (Math.random() < 0.35) vEmbers(fx, p.clone().add(V3(0, -R * 0.3, 0)), 1, R * 0.8);
  }, () => { m.removeFromParent(); m.geometry.dispose(); mat.dispose(); });
}
/** Poça negra em degradê fluido (centro escuro, violeta, rosa, borda que se dissolve). */
export function voidPool(fx: SpellFx, p: THREE.Vector3, R: number, dur: number) {
  const pm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, o: { value: 1 }, vi: { value: new THREE.Vector3(...(fxState.blood ? [0.62, 0.05, 0.1] : [0.48, 0.12, 0.88])) }, mg: { value: new THREE.Vector3(...(fxState.blood ? [1, 0.2, 0.25] : [0.88, 0.12, 0.66])) } },
    vertexShader: 'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float t;uniform float o;uniform vec3 vi;uniform vec3 mg;varying vec2 vU;void main(){float r=length(vU),a=atan(vU.y,vU.x);float w=sin(a*3.+r*7.-t*2.2)*.5+sin(a*5.-r*4.+t*1.4)*.3+sin(r*13.-t*3.)*.2;float rr=r+w*.07;vec3 dk=vec3(.012,0.,.035);vec3 k=mix(dk,vi,smoothstep(.3,.78,rr)*(.75+w*.25));k=mix(k,mg,smoothstep(.68,.98,rr)*(.55+w*.45));float al=smoothstep(1.,.5,rr)*(.5+.4*smoothstep(.75,.1,rr));gl_FragColor=vec4(k,al*o);}',
  });
  const d = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), pm);
  d.rotation.x = -Math.PI / 2; d.position.copy(p).setY(p.y + 0.085); d.scale.setScalar(0.01); d.renderOrder = 1;
  fx.scene.add(d);
  fx.task(dur, lt => {
    pm.uniforms.t.value = lt; pm.uniforms.o.value = Math.min(lt / 0.3, 1) * (lt > dur - 0.5 ? Math.max(0, (dur - lt) / 0.5) : 1);
    d.scale.setScalar(Math.max(0.01, R * Math.min(lt / 0.25, 1) * (1 + Math.sin(lt * 5) * 0.03)));
    if (Math.random() < 0.4) fx.P({ tex: 'smoke_04', norm: true, p: p.clone().add(V3(rnd(-R, R) * 0.8, 0.15, rnd(-R, R) * 0.8)), v: V3(rnd(-0.3, 0.3), rnd(0.5, 1.3), rnd(-0.3, 0.3)), c: Math.random() < 0.5 ? 0x3a0a80 : 0x12041e, s0: 0.5, s1: 1.2, a0: 0.7, a1: 0, life: 1 });
    if (Math.random() < 0.45) vEmbers(fx, p.clone().setY(p.y + 0.15), 1, R * 0.8);
  }, () => { d.removeFromParent(); d.geometry.dispose(); pm.dispose(); });
}
/** Impacto da Sombra: domo pequeno, fumaça e fagulhas (sem tentáculos e sem cor chapada). */
export function voidHit(fx: SpellFx, at: THREE.Vector3, R = 0.8) {
  voidDome(fx, at, R, 0.7, 0.15);
  smokeBig(fx, at, 5, R * 0.8, 1.6);
  vEmbers(fx, at, 10, R * 0.6, 1.2);
}

// ---------- Nova em ondas ----------
/** 3 ondas finas que correm pelo chão até o raio R, perdendo força longe do centro. */
export function pulseWave(fx: SpellFx, school: SchoolId, p: THREE.Vector3, R = 8.5, n = 3, T = 0.85) {
  const so = school === 'sombra';
  const [c1, c2] = so ? (fxState.blood ? [0x7a0010, 0xff2a3a] : [0x7a1fe0, 0xe01fa8]) : pcol(school);
  for (let i = 0; i < n; i++) fx.task(i * 0.2, undefined, () => {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: so ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: { u: { value: 0 }, o: { value: 1 }, c: { value: new THREE.Color(i % 2 ? c2 : c1) }, c2: { value: new THREE.Color(i % 2 ? c1 : c2) } },
      vertexShader: 'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float u;uniform float o;uniform vec3 c;uniform vec3 c2;varying vec2 vU;void main(){float r=length(vU);float e=smoothstep(u,u-.035,r)*smoothstep(u-.16,u-.02,r);float tr=smoothstep(u-.55,u,r)*step(r,u)*.1;gl_FragColor=vec4(mix(c2,c,e),(e+tr)*o);}',
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2), m);
    q.rotation.x = -Math.PI / 2; q.position.copy(p).setY(p.y + 0.09 + i * 0.004); q.renderOrder = 1;
    fx.scene.add(q);
    const k0 = (so ? 0.7 : DIM[school] * 0.55) * (i ? 0.7 : 1);
    fx.task(T, lt => { const k = lt / T, e = 1 - Math.pow(1 - k, 2.2); m.uniforms.u.value = 0.05 + e * 0.95; m.uniforms.o.value = k0 * Math.pow(1 - k, 1.4); },
      () => { q.removeFromParent(); q.geometry.dispose(); m.dispose(); });
  });
}

export { fxTex };
