import * as THREE from 'three';
import { RelicId, RELICS } from '../progression';
import { sombraEstrelaLaminas, brasaMeteoro, geloFloco, ampulhetaTrincada, sementeFlorLua, ancoraCorrente, engrenagemOrbita, estelarNucleo } from './relicforms';

/** Roda dentada deitada (eixo Y), usada na relíquia Engrenagem Mestra e nas serras que giram em volta do herói. */
export function sawMesh(color: number, R = 0.5, teeth = 10, emissive = 0): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.3, emissive: color, emissiveIntensity: emissive });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(R, R, R * 0.22, 20), mat));
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const t = new THREE.Mesh(new THREE.BoxGeometry(R * 0.34, R * 0.2, R * 0.26), mat);
    t.position.set(Math.cos(a) * R * 1.08, 0, Math.sin(a) * R * 1.08); t.rotation.y = -a; g.add(t);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.3, R * 0.3, R * 0.34, 12), new THREE.MeshStandardMaterial({ color: 0x3a2c22, metalness: 0.6, roughness: 0.5 }));
  g.add(hub);
  return g;
}

/** Corrente de elos de ferro esticada entre dois pontos, com uma âncora na ponta (relíquia Âncora do Naufrágio). */
export class Chain {
  readonly root = new THREE.Group();
  private links: THREE.InstancedMesh;
  private head: THREE.Group;
  private static X = new THREE.Vector3(1, 0, 0);
  constructor(max = 80) {
    const iron = new THREE.MeshStandardMaterial({ color: 0xaebfca, metalness: 0.9, roughness: 0.28, emissive: 0x3ab0d0, emissiveIntensity: 0.85 });
    this.links = new THREE.InstancedMesh(new THREE.TorusGeometry(0.1, 0.032, 6, 12), iron, max);
    this.links.frustumCulled = false; this.links.castShadow = true;
    // na ponta da corrente vai a âncora simples (a relíquia já tem corrente enrolada)
    this.head = new THREE.Group(); const anc = anchorMesh(); anc.scale.multiplyScalar(2); this.head.add(anc);
    this.head.scale.setScalar(0.55);
    this.root.add(this.links, this.head);
  }
  /** Estica de a até b; k (0 a 1) é quanto da corrente já saiu, sag é a barriga no meio. */
  set(a: THREE.Vector3, b: THREE.Vector3, k = 1, sag = 0.25) {
    const end = a.clone().lerp(b, Math.min(1, k)), d = end.clone().sub(a), len = d.length();
    const max = this.links.instanceMatrix.count, n = Math.max(1, Math.min(max, Math.round(len / 0.165)));
    const dir = len > 0.001 ? d.clone().divideScalar(len) : Chain.X;
    const q0 = new THREE.Quaternion().setFromUnitVectors(Chain.X, dir), roll = new THREE.Quaternion().setFromAxisAngle(Chain.X, Math.PI / 2);
    const m = new THREE.Matrix4(), sc = new THREE.Vector3(1.45, 1, 1), pos = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      pos.copy(a).addScaledVector(d, t); pos.y -= Math.sin(t * Math.PI) * sag * Math.min(1, len / 4);
      m.compose(pos, i % 2 ? q0.clone().multiply(roll) : q0, sc);
      this.links.setMatrixAt(i, m);
    }
    this.links.count = n; this.links.instanceMatrix.needsUpdate = true;
    this.head.position.copy(end); this.head.rotation.y += 0.25;
  }
  dispose() { this.root.removeFromParent(); this.links.geometry.dispose(); (this.links.material as THREE.Material).dispose(); this.links.dispose(); }
}

function amulet(): THREE.Group {
  const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xe0b040, emissive: 0x8a5a10, emissiveIntensity: 0.6, metalness: 0.85, roughness: 0.28 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.075, 10, 36), gold);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.06, 28), new THREE.MeshStandardMaterial({ color: 0x7a5210, metalness: 0.7, roughness: 0.5 })); disc.rotation.x = Math.PI / 2;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.19), new THREE.MeshStandardMaterial({ color: 0x4aa8ff, emissive: 0x1f6fe0, emissiveIntensity: 1.1, roughness: 0.1, flatShading: true })); gem.scale.z = 0.6;
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 18), gold); loop.position.y = 0.5;
  g.add(ring, disc, gem, loop);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, st = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), gold); st.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.07); g.add(st); }
  return g;
}

function anchorMesh(): THREE.Group {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x9db4c2, metalness: 0.85, roughness: 0.3, emissive: 0x1a5a78, emissiveIntensity: 0.5 });
  const tipM = new THREE.MeshStandardMaterial({ color: 0x58c8e8, emissive: 0x58c8e8, emissiveIntensity: 1.6 });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 10), iron));
  const eye = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 18), iron); eye.position.y = 0.48; g.add(eye);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.46, 8), iron); bar.rotation.z = Math.PI / 2; bar.position.y = 0.26; g.add(bar);
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.055, 8, 22, Math.PI), iron); arc.rotation.z = Math.PI; arc.position.y = -0.1; g.add(arc);
  for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 4), tipM); t.position.set(sx * 0.33, 0, 0); g.add(t); }
  return g;
}

/** Fantasminha de lençol com barra ondulada, olhos, boca e bracinhos (Véu Espectral). */
function veilMesh(): THREE.Group {
  const g = new THREE.Group(), pr: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pr.push(new THREE.Vector2(Math.sin(a) * 0.3, 0.14 + Math.cos(a) * 0.3)); }
  for (let i = 1; i <= 8; i++) pr.push(new THREE.Vector2(0.3 + i * 0.006, 0.14 - i * 0.065));
  const geo = new THREE.LatheGeometry(pr, 28), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < 0.05) { const t = Math.min(1, (0.05 - y) / 0.42), an = Math.atan2(z, x), w = Math.sin(an * 6); p.setXYZ(i, x * (1 + 0.16 * w * t), y + 0.07 * w * t * t, z * (1 + 0.16 * w * t)); }
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xe6fffa, emissive: 0x4fd8c4, emissiveIntensity: 0.45, transparent: true, opacity: 0.9, side: THREE.DoubleSide, roughness: 0.35 });
  g.add(new THREE.Mesh(geo, mat));
  const dk = new THREE.MeshBasicMaterial({ color: 0x0c1a22 });
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), dk); e.scale.set(0.8, 1.25, 0.5); e.position.set(sx * 0.11, 0.24, 0.25); g.add(e);
    const arm = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat); arm.scale.set(1.3, 0.8, 0.8); arm.position.set(sx * 0.33, 0.05, 0.06); arm.rotation.z = sx * -0.5; g.add(arm);
  }
  const mo = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), dk); mo.scale.set(1, 1.3, 0.5); mo.position.set(0, 0.1, 0.285); g.add(mo);
  return g;
}

/**
 * Modelo 3D de cada relíquia: os mesmos objetos da demo de relíquias (amuleto, estrela,
 * lanterna, gema, ampulheta, semente, âncora, engrenagem, fantasminha), no dobro do tamanho
 * da demo (o jogo mostra a relíquia de longe: no chefão, no chão e na abertura).
 */
export function relicMesh(id: RelicId): THREE.Group {
  const g = new THREE.Group();
  const color = new THREE.Color(RELICS[id].color);
  const glow = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.8, roughness: 0.15, transparent: true, opacity: 0.9 });
  let obj: THREE.Object3D | null = null;
  switch (id) {
    case 'escudo': obj = amulet(); break;
    // formas escolhidas: desenhadas por código, aparecem certas já na abertura
    case 'passo': obj = sombraEstrelaLaminas(); break;
    case 'brasa': obj = brasaMeteoro(); break;
    case 'gelo': obj = geloFloco(); break;
    case 'ampulheta': obj = ampulhetaTrincada(); break;
    case 'raizes': obj = sementeFlorLua(); break;
    case 'ancora': obj = ancoraCorrente(); break;
    case 'engrenagem': obj = engrenagemOrbita(); break;
    case 'fantasma': obj = veilMesh(); break;
    case 'estelar': obj = estelarNucleo(); break;
    case 'tempo': {
      // Relíquia do Tempo (não está na demo): ampulheta de vidro brilhante
      const prof: THREE.Vector2[] = [];
      for (let i = 0; i <= 20; i++) { const y = i / 20 * 1.6 - 0.8; prof.push(new THREE.Vector2(0.08 + 0.42 * Math.pow(Math.abs(y) / 0.8, 1.3), y)); }
      const gold = new THREE.MeshStandardMaterial({ color: 0xf2b84b, metalness: 0.8, roughness: 0.3, emissive: 0x4a2a00 });
      g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 20), glow));
      for (const y of [-0.88, 0.88]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.14, 20), gold); d.position.y = y; g.add(d); }
      break;
    }
  }
  if (obj) { obj.scale.multiplyScalar(2); g.add(obj); }
  else if (id !== 'tempo') g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.5), glow)); // modelo ainda não carregado
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 48), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2 }));
  ring.rotation.x = Math.PI / 2;
  ring.name = 'ring';
  g.add(ring);
  g.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  return g;
}
