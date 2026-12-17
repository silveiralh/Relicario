// Formas candidatas (prévia) para as 3 relíquias que hoje aparecem como o mesmo losango:
// Estrela Sombria (passo), Coração de Brasa (brasa) e Cristal Glacial (gelo).
// Tudo procedural: não depende de .glb carregado (o losango aparecia porque a abertura
// desenha antes dos modelos chegarem). Cada função devolve um objeto com ~1 unidade de altura.
import * as THREE from 'three';
import { sawMesh } from './relics';

const M = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);

// ---------- texturas de rachadura (lava e gelo) ----------
function crackTex(seed: number, bg: string, line: string, width: number) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.strokeStyle = line; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let k = 0; k < 14; k++) {
    let x = rnd() * 256, y = rnd() * 256, a = rnd() * Math.PI * 2;
    g.lineWidth = width * (0.5 + rnd());
    g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < 7; i++) { a += (rnd() - 0.5) * 0.8; x += Math.cos(a) * 22; y += Math.sin(a) * 22; g.lineTo(x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ================= ESTRELA SOMBRIA =================
const voidMetal = () => M({ color: 0x2a1a3c, metalness: 0.7, roughness: 0.3, emissive: 0x5a20a8, emissiveIntensity: 0.75, flatShading: true });
const violet = () => M({ color: 0xd9b8ff, emissive: 0xa866ff, emissiveIntensity: 2.2, roughness: 0.2 });

/** 4 pontas: lâmina de estrela com 4 pontas longas (as 4 vítimas do corte) e 4 curtas, gema violeta no centro. */
function bladeStarShape(n: number, rOut: number[], rIn: number) {
  const sh = new THREE.Shape();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? rIn : rOut[(i / 2) % rOut.length];
    const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y);
  }
  sh.closePath(); return sh;
}
export function sombraEstrelaLaminas(): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.ExtrudeGeometry(bladeStarShape(8, [0.55, 0.24, 0.48, 0.24], 0.1), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 1 });
  geo.center(); g.add(new THREE.Mesh(geo, voidMetal()));
  const edge = new THREE.Mesh(new THREE.ExtrudeGeometry(bladeStarShape(8, [0.6, 0.27, 0.53, 0.27], 0.12), { depth: 0.01, bevelEnabled: false }), violet());
  edge.geometry.center(); edge.scale.z = 0.5; g.add(edge);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), violet()); gem.scale.z = 1.8; g.add(gem);
  return g;
}

/** Lua negra: crescente de metal escuro com uma estrela violeta presa na ponta e fiapos de fumaça. */
export function sombraLuaNegra(): THREE.Group {
  const g = new THREE.Group();
  // crescente: arco externo e arco interno deslocado
  const cr = new THREE.Shape();
  const N = 28; for (let i = 0; i <= N; i++) { const a = Math.PI * 0.28 + (i / N) * Math.PI * 1.44; const x = Math.cos(a) * 0.5, y = Math.sin(a) * 0.5; i ? cr.lineTo(x, y) : cr.moveTo(x, y); }
  for (let i = N; i >= 0; i--) { const a = Math.PI * 0.42 + (i / N) * Math.PI * 1.16; cr.lineTo(Math.cos(a) * 0.36 - 0.1, Math.sin(a) * 0.36); }
  const geo = new THREE.ExtrudeGeometry(cr, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 }); geo.center();
  const moon = new THREE.Mesh(geo, voidMetal()); moon.rotation.z = -0.35; g.add(moon);
  const st = new THREE.Mesh(new THREE.ExtrudeGeometry(bladeStarShape(4, [0.2], 0.06), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 1 }), violet());
  st.geometry.center(); st.position.set(0.22, 0.05, 0.04); g.add(st);
  const smoke = new THREE.MeshStandardMaterial({ color: 0x6a3aa8, emissive: 0x4a1a90, emissiveIntensity: 0.8, transparent: true, opacity: 0.45, depthWrite: false });
  for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.07 + i * 0.012, 10, 8), smoke); p.position.set(-0.32 - i * 0.07, -0.38 - i * 0.05, -0.05); g.add(p); }
  return g;
}

/** Shuriken de sombra: 4 lâminas curvas em redemoinho (o corte que passa por 4 inimigos), aro violeta. */
export function sombraShuriken(): THREE.Group {
  const g = new THREE.Group();
  const sh = new THREE.Shape(); const B = 4;
  for (let b = 0; b < B; b++) {
    const a0 = (b / B) * Math.PI * 2;
    const p = (a: number, r: number) => [Math.cos(a0 + a) * r, Math.sin(a0 + a) * r] as const;
    const [x0, y0] = p(0, 0.14); b ? sh.lineTo(x0, y0) : sh.moveTo(x0, y0);
    const [cx, cy] = p(0.25, 0.5), [tx, ty] = p(0.55, 0.58); sh.quadraticCurveTo(cx, cy, tx, ty);
    const [c2x, c2y] = p(0.95, 0.3), [ex, ey] = p(Math.PI / 2, 0.14); sh.quadraticCurveTo(c2x, c2y, ex, ey);
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.06, 0, Math.PI * 2, true); sh.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.025, bevelSegments: 1 }); geo.center();
  g.add(new THREE.Mesh(geo, voidMetal()));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 8, 24), violet()); g.add(ring);
  const tr = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.012, 6, 48, Math.PI * 0.6), violet()); tr.rotation.z = 0.4; g.add(tr);
  const tr2 = tr.clone(); tr2.rotation.z = 0.4 + Math.PI; g.add(tr2);
  return g;
}

// ================= CORAÇÃO DE BRASA =================
const lava = () => M({ color: 0xffb040, emissive: 0xff5a10, emissiveIntensity: 2.4, roughness: 0.4 });
const rockMat = (seed: number, rep = 2) => { const t = crackTex(seed, '#fff', '#000', 7); t.repeat.set(rep, rep); return M({ color: 0x2a1a14, roughness: 0.9, metalness: 0.05, flatShading: true, alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide }); };

function heartShape(s: number) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.5 * s);
  h.bezierCurveTo(-0.15 * s, -0.32 * s, -0.55 * s, -0.12 * s, -0.5 * s, 0.18 * s);
  h.bezierCurveTo(-0.46 * s, 0.46 * s, -0.08 * s, 0.5 * s, 0, 0.26 * s);
  h.bezierCurveTo(0.08 * s, 0.5 * s, 0.46 * s, 0.46 * s, 0.5 * s, 0.18 * s);
  h.bezierCurveTo(0.55 * s, -0.12 * s, 0.15 * s, -0.32 * s, 0, -0.5 * s);
  return h;
}
/** Coração de magma: coração de rocha vulcânica com rachaduras de lava acesa por dentro. */
export function brasaCoracaoMagma(): THREE.Group {
  const g = new THREE.Group();
  const opt = { depth: 0.16, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 4, curveSegments: 24 };
  const inner = new THREE.ExtrudeGeometry(heartShape(0.96), opt); inner.center(); g.add(new THREE.Mesh(inner, lava()));
  const outer = new THREE.ExtrudeGeometry(heartShape(1), { ...opt, bevelThickness: 0.14, bevelSize: 0.11 }); outer.center();
  g.add(new THREE.Mesh(outer, rockMat(7, 2.4)));
  // chamazinha no topo
  const fl = M({ color: 0xffe080, emissive: 0xff8a20, emissiveIntensity: 2.6, transparent: true, opacity: 0.85 });
  for (const [x, h] of [[-0.12, 0.22], [0.12, 0.18], [0, 0.3]] as const) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.06, h, 10), fl); c.position.set(x, 0.33 + h / 2, 0); g.add(c); }
  return g;
}

function rockGeo(r: number, seed: number) {
  const geo = new THREE.IcosahedronGeometry(r, 1), p = geo.attributes.position;
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!seen.has(k)) seen.set(k, 0.8 + rnd() * 0.35);
    const f = seen.get(k)!; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
  }
  geo.computeVertexNormals(); return geo;
}
function fireTail(len: number, w: number) {
  const g = new THREE.Group();
  const cols = [[0xff3a08, 0.3, 1], [0xff8a20, 0.4, 0.72], [0xfff0a0, 0.6, 0.45]] as const;
  for (const [c, op, k] of cols) {
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (let j = 0; j < 3; j++) { const cone = new THREE.Mesh(new THREE.ConeGeometry(w * k * (1 - j * 0.2), len * k * (1 + j * 0.25), 14, 1, true), m); cone.position.set((j - 1) * w * 0.25, (len * k * (1 + j * 0.25)) / 2, 0); cone.rotation.z = (j - 1) * 0.12; g.add(cone); }
  }
  return g;
}
/** Meteoro em chamas: rocha que cai inclinada, rachaduras de lava e cauda de fogo. */
export function brasaMeteoro(): THREE.Group {
  const g = new THREE.Group(), body = new THREE.Group();
  body.add(new THREE.Mesh(rockGeo(0.3, 11), lava()));
  const shell = new THREE.Mesh(rockGeo(0.31, 11), rockMat(23, 3)); body.add(shell);
  const tail = fireTail(0.7, 0.27); tail.position.y = 0.05; body.add(tail);
  body.rotation.z = -0.7; body.position.set(-0.08, -0.12, 0); g.add(body);
  return g;
}
/** Brasa com meteoros em órbita: núcleo de magma e 3 pedrinhas em chamas girando em volta (a chuva). */
export function brasaNucleoOrbita(): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 2), lava()));
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.225, 2), rockMat(31, 2)));
  const orbit = new THREE.Group(); orbit.name = 'spin'; orbit.rotation.x = 0.5; g.add(orbit);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2, m = new THREE.Group();
    m.add(new THREE.Mesh(rockGeo(0.08, 40 + i), M({ color: 0x3a2418, roughness: 0.9, flatShading: true, emissive: 0xff4a10, emissiveIntensity: 0.5 })));
    const t = fireTail(0.28, 0.08); t.rotation.z = Math.PI / 2; m.add(t);
    m.position.set(Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46); m.rotation.y = -a; orbit.add(m);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.008, 6, 60), new THREE.MeshBasicMaterial({ color: 0xff8a30, transparent: true, opacity: 0.5 })); ring.rotation.x = Math.PI / 2; orbit.add(ring);
  return g;
}

// ================= CRISTAL GLACIAL =================
const ice = () => M({ color: 0xbff0ff, emissive: 0x3ab0e8, emissiveIntensity: 0.9, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.82, flatShading: true });
const iceCore = () => M({ color: 0xffffff, emissive: 0x8fe4ff, emissiveIntensity: 2.2 });

function prism(r: number, h: number, tip: number) {
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r, 0), new THREE.Vector2(r, h), new THREE.Vector2(0, h + tip)];
  return new THREE.LatheGeometry(pts, 6);
}
/** Drusa de gelo: cacho de cristais hexagonais pontudos saindo de uma base congelada. */
export function geloDrusa(): THREE.Group {
  const g = new THREE.Group(), mat = ice();
  const spec: [number, number, number, number, number][] = [[0, 0, 0.13, 0.62, 0], [0.18, 0.05, 0.09, 0.4, -0.45], [-0.17, 0.02, 0.1, 0.46, 0.42], [0.05, -0.16, 0.08, 0.32, -0.2], [-0.06, 0.17, 0.07, 0.28, 0.25], [0.26, -0.08, 0.06, 0.22, -0.8], [-0.26, -0.06, 0.06, 0.2, 0.75]];
  for (const [x, z, r, h, tilt] of spec) { const m = new THREE.Mesh(prism(r, h, r * 1.6), mat); m.position.set(x, -0.42, z); m.rotation.z = tilt; m.rotation.x = z * 1.5; g.add(m); }
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), iceCore()); core.position.y = 0.05; g.add(core);
  const base = new THREE.Mesh(rockGeo(0.22, 5), M({ color: 0x9ecbe0, roughness: 0.6, flatShading: true })); base.scale.set(1.4, 0.4, 1.2); base.position.y = -0.44; g.add(base);
  return g;
}
/** Floco de neve: 6 braços com galhos, de cristal grosso, com núcleo brilhante. */
export function geloFloco(): THREE.Group {
  const g = new THREE.Group(), mat = ice();
  const arm = (len: number, w: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, w * 0.7), mat); return m; };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, b = new THREE.Group(); b.rotation.z = a;
    const main = arm(0.5, 0.07); main.position.y = 0.27; b.add(main);
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), mat); tip.scale.y = 1.6; tip.position.y = 0.55; b.add(tip);
    for (const [y, l] of [[0.24, 0.18], [0.38, 0.12]] as const) for (const s of [-1, 1]) { const br = arm(l, 0.045); br.position.set(s * Math.sin(0.8) * l / 2, y + Math.cos(0.8) * l / 2, 0); br.rotation.z = -s * 0.8; b.add(br); }
    g.add(b);
  }
  const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 6), mat); hex.rotation.x = Math.PI / 2; g.add(hex);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), iceCore()); g.add(core);
  return g;
}
/** Pedra de gelo estilhaçando: bloco facetado (a pedra que cai) com núcleo aceso e cacos se soltando. */
export function geloPedraCacos(): THREE.Group {
  const g = new THREE.Group(), mat = ice();
  const rock = new THREE.Mesh(rockGeo(0.32, 77), mat); rock.scale.set(1, 1.2, 1); g.add(rock);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), iceCore()); g.add(core);
  const crack = crackTex(91, '#000', '#fff', 4); crack.repeat.set(2, 2);
  const lines = new THREE.Mesh(rockGeo(0.325, 77), new THREE.MeshBasicMaterial({ color: 0xe8fbff, alphaMap: crack, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  lines.scale.copy(rock.scale); g.add(lines);
  const sh = new THREE.Group(); sh.name = 'spin'; g.add(sh);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, s = new THREE.Mesh(new THREE.TetrahedronGeometry(0.05 + (i % 3) * 0.02), mat);
    s.position.set(Math.cos(a) * 0.5, Math.sin(i * 2.3) * 0.25, Math.sin(a) * 0.5); s.rotation.set(i, i * 2, i * 3); sh.add(s);
  }
  return g;
}

export const RELIC_FORMS = {
  passo: { name: 'Estrela Sombria', color: '#a866ff', opts: [['A · Estrela de lâminas', sombraEstrelaLaminas], ['B · Lua negra', sombraLuaNegra], ['C · Shuriken de sombra', sombraShuriken]] },
  brasa: { name: 'Coração de Brasa', color: '#ff7a1e', opts: [['A · Coração de magma', brasaCoracaoMagma], ['B · Meteoro em chamas', brasaMeteoro], ['C · Núcleo com meteoros', brasaNucleoOrbita]] },
  gelo: { name: 'Cristal Glacial', color: '#8fe4ff', opts: [['A · Drusa de gelo', geloDrusa], ['B · Floco de neve', geloFloco], ['C · Pedra estilhaçando', geloPedraCacos]] },
} as const;

// =====================================================================
// Rodada 2: opções para as outras 7 relíquias (a forma de hoje fica ao lado na prévia)
// =====================================================================
const gold = () => M({ color: 0xe0b040, emissive: 0x8a5a10, emissiveIntensity: 0.6, metalness: 0.85, roughness: 0.28 });
const glowM = (c: number, k = 2) => M({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.2 });
const glass = () => M({ color: 0xcfefff, transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });

// ---------- Relíquia do Tempo (volta 5 s) ----------
/** Relógio de bolso aberto: tampa dourada, mostrador turquesa, ponteiros e uma seta curva voltando. */
export function tempoRelogioBolso(): THREE.Group {
  const g = new THREE.Group(), au = gold(), tq = glowM(0x5fe8e0, 1.6);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 36), au); body.rotation.x = Math.PI / 2; g.add(body);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.32, 36), M({ color: 0x0c2a30, emissive: 0x0d4a50, emissiveIntensity: 0.8 })); face.position.z = 0.052; g.add(face);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, t = new THREE.Mesh(new THREE.BoxGeometry(0.025, i % 3 ? 0.04 : 0.08, 0.01), tq); t.position.set(Math.sin(a) * 0.27, Math.cos(a) * 0.27, 0.06); t.rotation.z = -a; g.add(t); }
  const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.012), tq); h1.position.set(0, 0.09, 0.065); h1.geometry.translate(0, 0, 0); g.add(h1);
  const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.012), tq); h2.position.set(0.05, -0.04, 0.066); h2.rotation.z = 2.2; g.add(h2);
  const arrow = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 8, 40, Math.PI * 1.3), tq); arrow.rotation.z = 0.9; g.add(arrow);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.13, 10), tq); const ta = 0.9; tip.position.set(Math.cos(ta) * 0.46, Math.sin(ta) * 0.46, 0); tip.rotation.z = ta; g.add(tip);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), au); crown.position.y = 0.43; g.add(crown);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 18), au); loop.position.y = 0.52; g.add(loop);
  return g;
}
/** Astrolábio do tempo: 3 aros cruzados com marcas de hora em volta de um núcleo turquesa. */
export function tempoAstrolabio(): THREE.Group {
  const g = new THREE.Group(), au = gold(), tq = glowM(0x5fe8e0, 2.2);
  const rings = new THREE.Group(); rings.name = 'spin'; g.add(rings);
  [[0.48, 0, 0], [0.4, Math.PI / 2, 0.5], [0.32, 1.1, -0.6]].forEach(([r, rx, ry]) => {
    const ring = new THREE.Group(); ring.rotation.set(rx, ry, 0);
    ring.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 8, 48), au));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, d = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.04), i % 3 ? au : tq); d.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); d.rotation.z = a; ring.add(d); }
    rings.add(ring);
  });
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), tq));
  const s = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 40), tq); g.add(s);
  return g;
}
/** Ouroboros: serpente turquesa comendo a própria cauda (o ciclo que volta), escamas douradas. */
export function tempoOuroboros(): THREE.Group {
  const g = new THREE.Group(), tq = M({ color: 0x2fb8b0, emissive: 0x1a8a88, emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.3 });
  const pts: THREE.Vector3[] = []; const N = 60;
  for (let i = 0; i <= N; i++) { const a = 0.35 + (i / N) * (Math.PI * 2 - 0.5); pts.push(new THREE.Vector3(Math.cos(a) * 0.4, Math.sin(a) * 0.4, Math.sin(a * 3) * 0.03)); }
  const curve = new THREE.CatmullRomCurve3(pts), tube = new THREE.TubeGeometry(curve, 80, 0.07, 10, false), p = tube.attributes.position;
  // corpo afina até a cauda
  const tmp = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const seg = Math.floor(i / 11) / 80, c = curve.getPointAt(Math.min(1, seg)); tmp.set(p.getX(i), p.getY(i), p.getZ(i)).sub(c).multiplyScalar(0.35 + 0.65 * seg).add(c); p.setXYZ(i, tmp.x, tmp.y, tmp.z); }
  tube.computeVertexNormals(); g.add(new THREE.Mesh(tube, tq));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), tq); head.scale.set(1.4, 0.9, 0.9);
  const hp = curve.getPointAt(1); head.position.copy(hp); head.rotation.z = -0.4; g.add(head);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), glowM(0xfff2a0, 2.5)); e.position.set(hp.x + 0.02, hp.y + 0.05, s * 0.07); g.add(e); }
  const au = gold(); for (let i = 1; i < 12; i++) { const c = curve.getPointAt(i / 12), d = new THREE.Mesh(new THREE.OctahedronGeometry(0.03), au); d.position.copy(c).multiplyScalar(1.17); g.add(d); }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), glowM(0x5fe8e0, 2.2)); gem.scale.y = 1.4; g.add(gem);
  return g;
}

// ---------- Égide Dourada (cúpula que bloqueia e rebate) ----------
/** Sol-égide: disco dourado com raios e gema azul no centro (a cúpula de luz). */
export function egideSol(): THREE.Group {
  const g = new THREE.Group(), au = gold();
  const disc = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), au); disc.rotation.x = Math.PI / 2; disc.scale.y = 0.4; g.add(disc);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = new THREE.Mesh(new THREE.ConeGeometry(0.06, i % 2 ? 0.2 : 0.32, 4), au); const d = 0.3 + (i % 2 ? 0.1 : 0.16); r.position.set(Math.cos(a) * d, Math.sin(a) * d, 0); r.rotation.z = a - Math.PI / 2; g.add(r); }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), M({ color: 0x4aa8ff, emissive: 0x1f6fe0, emissiveIntensity: 1.3, flatShading: true })); gem.position.z = 0.12; gem.scale.z = 0.6; g.add(gem);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 36), au); g.add(ring);
  return g;
}
/** Escaravelho dourado: asas abertas em leque formando meio domo (proteção), corpo de gema azul. */
export function egideEscaravelho(): THREE.Group {
  const g = new THREE.Group(), au = gold();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 12), M({ color: 0x4aa8ff, emissive: 0x1f6fe0, emissiveIntensity: 1.1, roughness: 0.1, metalness: 0.3 })); body.scale.set(0.8, 1.2, 0.6); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), au); head.position.y = 0.22; g.add(head);
  for (const s of [-1, 1]) {
    const wing = new THREE.Shape(); wing.moveTo(0, 0); wing.bezierCurveTo(s * 0.25, 0.35, s * 0.6, 0.25, s * 0.55, -0.05); wing.bezierCurveTo(s * 0.5, -0.25, s * 0.2, -0.2, 0, 0);
    const w = new THREE.Mesh(new THREE.ExtrudeGeometry(wing, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 }), au);
    w.position.set(s * 0.06, 0.04, -0.02); w.rotation.y = s * 0.35; g.add(w);
    for (let i = 0; i < 3; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.3 - i * 0.06, 0.012, 0.03), M({ color: 0x7a5210, metalness: 0.7, roughness: 0.4 })); v.position.set(s * (0.25 + i * 0.03), 0.12 - i * 0.1, 0.03); v.rotation.z = s * (0.5 - i * 0.35); g.add(v); }
    const leg = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 6, 12, Math.PI * 0.8), au); leg.position.set(s * 0.05, -0.12, 0.04); leg.rotation.z = s > 0 ? -1.4 : Math.PI + 1.4 - Math.PI * 0.8; g.add(leg);
  }
  const sun = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 8, 24), au); sun.position.y = 0.36; g.add(sun);
  return g;
}

// ---------- Ampulheta Partida (para o tempo dos inimigos) ----------
/** Ampulheta trincada: vidro quebrado de um lado, cacos e grãos de areia parados no ar. */
export function ampulhetaTrincada(): THREE.Group {
  const g = new THREE.Group(), au = gold(), sand = glowM(0xffd870, 1.2), gl = glass();
  for (const y of [-0.42, 0.42]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 20), au); d.position.y = y; g.add(d); }
  // cone de cima inteiro, cone de baixo com uma fatia faltando
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.4, 20, 1, true), gl); c1.position.y = 0.2; c1.rotation.x = Math.PI; g.add(c1);
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.4, 20, 1, true, 1.2, Math.PI * 2 - 1.4), gl); c2.position.y = -0.2; g.add(c2);
  const s2 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.18, 16), sand); s2.rotation.x = Math.PI; s2.position.y = 0.16; g.add(s2);
  for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.84, 6), au); const a = i / 3 * Math.PI * 2 + 0.3; p.position.set(Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26); if (i === 0) { p.scale.y = 0.5; p.position.y = 0.21; p.rotation.z = 0.15; } g.add(p); }
  const fr = new THREE.Group(); fr.name = 'spin'; g.add(fr);
  for (let i = 0; i < 8; i++) { const sh = new THREE.Mesh(new THREE.TetrahedronGeometry(0.035 + (i % 3) * 0.015), M({ color: 0xe8f8ff, emissive: 0x88c8ff, emissiveIntensity: 0.8, transparent: true, opacity: 0.7, flatShading: true })); sh.position.set(0.3 + (i % 4) * 0.06, -0.3 + i * 0.05, 0.18 - (i % 3) * 0.1); sh.rotation.set(i, i * 2, i); fr.add(sh); }
  for (let i = 0; i < 14; i++) { const gr = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), sand); gr.position.set(Math.sin(i * 1.7) * 0.06, -0.02 - i * 0.022, Math.cos(i * 2.3) * 0.05); g.add(gr); }
  return g;
}
/** Ampulheta partida ao meio: duas metades afastadas, a areia suspensa no vão entre elas. */
export function ampulhetaDuasMetades(): THREE.Group {
  const g = new THREE.Group(), au = gold(), sand = glowM(0xffd870, 1.2), gl = glass();
  const half = (sgn: number) => {
    const h = new THREE.Group();
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 20), au); d.position.y = sgn * 0.42; h.add(d);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.34, 20, 1, true), gl); c.position.y = sgn * 0.23; c.rotation.x = sgn > 0 ? Math.PI : 0; h.add(c);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.01, 6, 12), glowM(0xffe8a0, 1.6)); edge.rotation.x = Math.PI / 2; edge.position.y = sgn * 0.06; h.add(edge);
    for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 6), au); const a = i * Math.PI + 0.6; p.position.set(Math.cos(a) * 0.26, sgn * 0.24, Math.sin(a) * 0.26); h.add(p); }
    const s = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.16, 16), sand); s.position.y = sgn * 0.3; s.rotation.x = sgn > 0 ? Math.PI : 0; h.add(s);
    h.position.y = sgn * 0.1; h.rotation.z = sgn * 0.12; return h;
  };
  g.add(half(1), half(-1));
  for (let i = 0; i < 16; i++) { const gr = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 4), sand); gr.position.set(Math.cos(i * 2.4) * (0.04 + i * 0.012), -0.16 + i * 0.02, Math.sin(i * 2.4) * (0.04 + i * 0.012)); g.add(gr); }
  return g;
}

// ---------- Semente do Luar (cura + cipós) ----------
/** Semente no colo de uma lua crescente prateada, com um broto saindo. */
export function sementeLuaCrescente(): THREE.Group {
  const g = new THREE.Group();
  const cr = new THREE.Shape(); const N = 28;
  for (let i = 0; i <= N; i++) { const a = Math.PI * 0.95 + (i / N) * Math.PI * 1.1; const x = Math.cos(a) * 0.48, y = Math.sin(a) * 0.48; i ? cr.lineTo(x, y) : cr.moveTo(x, y); }
  for (let i = N; i >= 0; i--) { const a = Math.PI * 1.05 + (i / N) * Math.PI * 0.9; cr.lineTo(Math.cos(a) * 0.36, Math.sin(a) * 0.36 + 0.06); }
  const moon = new THREE.Mesh(new THREE.ExtrudeGeometry(cr, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2 }), M({ color: 0xe8f0ff, emissive: 0x9ab8e0, emissiveIntensity: 0.7, metalness: 0.4, roughness: 0.3 }));
  moon.geometry.center(); moon.position.y = -0.18; g.add(moon);
  const sd = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), M({ color: 0xe8ffd0, emissive: 0x9fe87a, emissiveIntensity: 1.1 })); sd.scale.set(0.85, 1.1, 0.85); sd.position.y = -0.02; g.add(sd);
  const leaf = M({ color: 0x6fdc5a, emissive: 0x2a8a20, emissiveIntensity: 0.6, side: THREE.DoubleSide });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.2, 6), leaf); stem.position.y = 0.17; g.add(stem);
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6), leaf); l.scale.set(1.4, 0.25, 0.7); l.position.set(s * 0.09, 0.27, 0); l.rotation.z = s * 0.5; g.add(l); }
  for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.025), glowM(0xe8f4ff, 2.4)); st.position.set(-0.35 + i * 0.22, 0.32 + (i % 2) * 0.1, 0); g.add(st); }
  return g;
}
/** Flor da lua: botão fechado de pétalas prateadas com um orbe lunar dentro e cipós enrolados no caule. */
export function sementeFlorLua(): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(1.35); const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), glowM(0xeaffd8, 1.8)); orb.position.y = 0.12; g.add(orb);
  const pet = M({ color: 0xd8f0e0, emissive: 0x6ac090, emissiveIntensity: 0.5, side: THREE.DoubleSide, roughness: 0.4 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, p = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI), pet); p.scale.set(0.6, 1.4, 0.5); p.position.set(Math.cos(a) * 0.1, 0.1, Math.sin(a) * 0.1); p.rotation.set(0, -a + Math.PI / 2, 0); p.rotateX(-0.35); g.add(p); }
  const vine = M({ color: 0x4aa83a, emissive: 0x2a7a20, emissiveIntensity: 0.6 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.5, 8), vine); stem.position.y = -0.22; g.add(stem);
  const helix = new THREE.CatmullRomCurve3(Array.from({ length: 20 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.9) * 0.07, -0.45 + i * 0.025, Math.sin(i * 0.9) * 0.07)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(helix, 60, 0.016, 6), vine));
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 6), vine); l.scale.set(1.5, 0.22, 0.7); l.position.set(s * 0.12, -0.32 + s * 0.06, 0); l.rotation.z = s * 0.4; g.add(l); }
  return g;
}

// ---------- Véu Espectral (vira fantasma, atravessa tudo) ----------
/** Capuz vazio: manto/véu flutuando sem corpo, só dois olhos acesos lá dentro. */
export function veuCapuzVazio(): THREE.Group {
  const g = new THREE.Group(), pr: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; pr.push(new THREE.Vector2(0.06 + Math.sin(t * Math.PI * 0.55) * 0.3 + t * t * 0.08, 0.42 - t * 0.9)); }
  const geo = new THREE.LatheGeometry(pr, 32, Math.PI * 0.18, Math.PI * 1.64), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < -0.1) { const t = (-0.1 - y) / 0.4, an = Math.atan2(z, x), w = Math.sin(an * 7); p.setXYZ(i, x * (1 + 0.12 * w * t), y + 0.05 * w * t, z * (1 + 0.12 * w * t)); } }
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, M({ color: 0xd8fff4, emissive: 0x5ab8a8, emissiveIntensity: 0.6, transparent: true, opacity: 0.85, side: THREE.DoubleSide, roughness: 0.5 })));
  const inner = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), M({ color: 0x041410, roughness: 1 })); inner.position.set(0, 0.16, 0.04); inner.scale.set(1, 1.1, 0.7); g.add(inner);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), glowM(0xb8f4e8, 3)); e.scale.y = 1.5; e.position.set(s * 0.06, 0.18, 0.17); g.add(e); }
  return g;
}
/** Máscara espectral: máscara branca lisa com olhos vazados e um véu translúcido esvoaçando atrás. */
export function veuMascara(): THREE.Group {
  const g = new THREE.Group();
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 16, -Math.PI / 2, Math.PI, 0, Math.PI * 0.8), M({ color: 0xf4fffb, emissive: 0x6ac8b8, emissiveIntensity: 0.5, roughness: 0.35, side: THREE.DoubleSide }));
  mask.scale.set(0.9, 1.25, 0.6); mask.position.y = 0.1; g.add(mask);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), glowM(0x7af0d8, 3)); e.scale.set(1.3, 0.8, 0.4); e.position.set(s * 0.1, 0.17, 0.16); e.rotation.z = s * 0.3; g.add(e); }
  const vm = M({ color: 0xb8f4e8, emissive: 0x3a9a8a, emissiveIntensity: 0.7, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  for (let k = 0; k < 5; k++) {
    const rib = new THREE.PlaneGeometry(0.13, 0.7, 2, 16), p = rib.attributes.position, off = (k - 2) * 0.11;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), t = (0.35 - y) / 0.7; p.setXYZ(i, x * (1 + t) + off * (1 + t * 1.4) + Math.sin(t * 6 + k) * 0.05 * t, y - 0.1, -0.08 - t * 0.12 + Math.sin(t * 5 + k * 1.3) * 0.06); }
    rib.computeVertexNormals(); g.add(new THREE.Mesh(rib, vm));
  }
  return g;
}

// ---------- Âncora do Naufrágio (correntes puxam e deixam lentos) ----------
/** Âncora enrolada na corrente, com cracas e algas, a corrente sobrando para fora (o puxão). */
export function ancoraCorrente(): THREE.Group {
  const g = new THREE.Group();
  const iron = M({ color: 0x6a8090, metalness: 0.85, roughness: 0.45, emissive: 0x1a5a78, emissiveIntensity: 0.45 });
  const tipM = glowM(0x58c8e8, 1.6);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 10), iron));
  const eye = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 18), iron); eye.position.y = 0.48; g.add(eye);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.46, 8), iron); bar.rotation.z = Math.PI / 2; bar.position.y = 0.26; g.add(bar);
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.055, 8, 22, Math.PI), iron); arc.rotation.z = Math.PI; arc.position.y = -0.1; g.add(arc);
  for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 4), tipM); t.position.set(sx * 0.33, 0, 0); g.add(t); }
  const link = M({ color: 0xaebfca, metalness: 0.9, roughness: 0.28, emissive: 0x3ab0d0, emissiveIntensity: 0.85 });
  for (let i = 0; i < 16; i++) { const t = i / 16, a = t * Math.PI * 5; const l = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 10), link); l.scale.x = 1.4; l.position.set(Math.cos(a) * 0.08, 0.35 - t * 0.55, Math.sin(a) * 0.08); l.rotation.set(i % 2 ? Math.PI / 2 : 0, -a, 0.6); g.add(l); }
  for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 10), link); l.scale.x = 1.4; l.position.set(0.14 + i * 0.07, -0.22 - i * 0.03, 0.05); l.rotation.set(i % 2 ? Math.PI / 2 : 0, 0, -0.4); g.add(l); }
  const barn = M({ color: 0xd8d0c0, roughness: 0.9 }); for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.035, 6), barn); const a = Math.PI + (i / 6) * Math.PI; b.position.set(Math.cos(a) * 0.33, -0.1 + Math.sin(a) * 0.33, 0.05); g.add(b); }
  const alga = M({ color: 0x2a8a5a, emissive: 0x104a30, emissiveIntensity: 0.5, side: THREE.DoubleSide });
  for (const [x, y] of [[-0.25, -0.3], [0.05, -0.4]]) { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x, y, 0.05), new THREE.Vector3(x + 0.04, y - 0.1, 0.06), new THREE.Vector3(x - 0.02, y - 0.2, 0.05)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 12, 0.014, 5), alga)); }
  return g;
}
/** Leme de navio afundado: roda de madeira com manoplas, âncora pequena no centro e correntes pendendo. */
export function ancoraLeme(): THREE.Group {
  const g = new THREE.Group();
  const wood = M({ color: 0x6a4428, roughness: 0.8, emissive: 0x1a5a78, emissiveIntensity: 0.15 }), iron = M({ color: 0x9db4c2, metalness: 0.85, roughness: 0.3, emissive: 0x1a5a78, emissiveIntensity: 0.5 });
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 36), wood));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16), iron); hub.rotation.x = Math.PI / 2; g.add(hub);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.5, 6), wood); sp.position.set(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0); sp.rotation.z = a - Math.PI / 2; g.add(sp);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.12, 8), wood); h.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0); h.rotation.z = a - Math.PI / 2; g.add(h); }
  const tip = glowM(0x58c8e8, 1.8), mini = new THREE.Group();
  mini.add(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 6), tip));
  const ma = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 12, Math.PI), tip); ma.rotation.z = Math.PI; ma.position.y = -0.04; mini.add(ma);
  mini.position.z = 0.06; g.add(mini);
  return g;
}

// ---------- Engrenagem Mestra (serras giram em volta) ----------
/** Disco de serra: lâmina circular de dentes afiados em volta de uma engrenagem dourada. */
export function engrenagemSerra(): THREE.Group {
  const g = new THREE.Group();
  const sh = new THREE.Shape(), T = 16;
  for (let i = 0; i < T; i++) { const a0 = i / T * Math.PI * 2, a1 = (i + 0.8) / T * Math.PI * 2; const p0 = [Math.cos(a0) * 0.4, Math.sin(a0) * 0.4], p1 = [Math.cos(a0 + 0.05) * 0.52, Math.sin(a0 + 0.05) * 0.52], p2 = [Math.cos(a1) * 0.42, Math.sin(a1) * 0.42]; i ? sh.lineTo(p0[0], p0[1]) : sh.moveTo(p0[0], p0[1]); sh.lineTo(p1[0], p1[1]); sh.lineTo(p2[0], p2[1]); }
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.2, 0, Math.PI * 2, true); sh.holes.push(hole);
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 1 }), M({ color: 0xd8dde4, metalness: 0.6, roughness: 0.25, emissive: 0x404850, emissiveIntensity: 0.4 }));
  blade.geometry.center(); g.add(blade);
  const gear = sawMesh(0xf2b84b, 0.17, 8, 0.4); gear.rotation.x = Math.PI / 2; g.add(gear);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.008, 6, 64), glowM(0xffb450, 2)); g.add(edge);
  return g;
}
/** Engrenagem com 3 serrinhas em órbita: o núcleo dourado e as serras que giram em volta. */
export function engrenagemOrbita(): THREE.Group {
  const g = new THREE.Group();
  const core = sawMesh(0xf2b84b, 0.24, 10, 0.4); core.rotation.x = Math.PI / 2; g.add(core);
  const orbit = new THREE.Group(); orbit.name = 'spin'; orbit.rotation.x = 0.45; g.add(orbit);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, s = sawMesh(0xd8dde4, 0.11, 8, 0.3); s.position.set(Math.cos(a) * 0.48, 0, Math.sin(a) * 0.48); orbit.add(s); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.008, 6, 60), M({ color: 0xffb450, emissive: 0xffb450, emissiveIntensity: 1.5, transparent: true, opacity: 0.6 })); ring.rotation.x = Math.PI / 2; orbit.add(ring);
  return g;
}

export const RELIC_FORMS_2 = {
  tempo: { name: 'Relíquia do Tempo', color: '#5fe8e0', opts: [['A · Relógio de bolso', tempoRelogioBolso], ['B · Astrolábio', tempoAstrolabio], ['C · Ouroboros', tempoOuroboros]] },
  escudo: { name: 'Égide Dourada', color: '#ffcf6e', opts: [['A · Sol dourado', egideSol], ['B · Escaravelho', egideEscaravelho]] },
  ampulheta: { name: 'Ampulheta Partida', color: '#ffcf6e', opts: [['A · Ampulheta trincada', ampulhetaTrincada], ['B · Partida ao meio', ampulhetaDuasMetades]] },
  raizes: { name: 'Semente do Luar', color: '#9fe87a', opts: [['A · Semente na lua', sementeLuaCrescente], ['B · Flor da lua', sementeFlorLua]] },
  fantasma: { name: 'Véu Espectral', color: '#b8f4e8', opts: [['A · Capuz vazio', veuCapuzVazio], ['B · Máscara com véu', veuMascara]] },
  ancora: { name: 'Âncora do Naufrágio', color: '#58c8e8', opts: [['A · Âncora com corrente', ancoraCorrente], ['B · Leme afundado', ancoraLeme]] },
  engrenagem: { name: 'Engrenagem Mestra', color: '#ffb450', opts: [['A · Disco de serra', engrenagemSerra], ['B · Serras em órbita', engrenagemOrbita]] },
} as const;

// ---------- Núcleo Estelar (a Nova, ganha na Cratera da Estrela Caída) ----------
/** Estrela de 8 pontas de cristal violeta em volta de um núcleo branco, com 2 anéis de onda (a Nova). */
export function estelarNucleo(): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), M({ color: 0xffffff, emissive: 0xe8e0ff, emissiveIntensity: 2.4 }));
  g.add(core);
  const cris = M({ color: 0xb9a6ff, emissive: 0x7a5cff, emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, L = i % 2 ? 0.26 : 0.42;
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), cris);
    sp.scale.set(1, L / 0.07 / 2, 0.6); sp.position.set(Math.cos(a) * (0.16 + L / 2), Math.sin(a) * (0.16 + L / 2), 0); sp.rotation.z = a - Math.PI / 2;
    g.add(sp);
  }
  const ring = M({ color: 0xd8ccff, emissive: 0x9a80ff, emissiveIntensity: 1.8, transparent: true, opacity: 0.7 });
  for (const [r, rx] of [[0.5, 1.2], [0.62, -0.9]] as const) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 48), ring); t.rotation.x = rx; g.add(t); }
  return g;
}
