import * as THREE from 'three';

/**
 * Brilho em partes do vilão (repetir vilões trocando cor ou brilho em lugares específicos).
 * parts = pedaços do nome das malhas que brilham (ex.: "Eyes", "Visor", "Cape", "Helmet").
 */
const glowCache = new Map<string, THREE.Material>();
export function glowParts(root: THREE.Object3D, color: number, parts: string[]) {
  if (!parts.length) return;
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !parts.some(p => m.name.toLowerCase().includes(p.toLowerCase()))) return;
    const src = m.material as THREE.MeshStandardMaterial;
    const k = `${src.uuid}:${color}`;
    let g = glowCache.get(k) as THREE.MeshStandardMaterial | undefined;
    if (!g) {
      g = src.clone();
      g.emissive = new THREE.Color(color);
      g.emissiveIntensity = 1.6;
      if (g.emissiveMap === null && g.map) g.emissiveMap = g.map; // segue o desenho da textura
      glowCache.set(k, g);
    }
    m.material = g;
  });
}

/**
 * Olhos brilhando: dois pontos de luz na frente da cabeça, achados pela malha da cabeça
 * no espaço do osso "head" (vale para os personagens KayKit, que têm esse osso).
 */
const eyeGeo = new THREE.SphereGeometry(1, 10, 8);
export function glowEyes(root: THREE.Object3D, color: number) {
  let head: THREE.SkinnedMesh | null = null, hb: THREE.Object3D | null = null;
  root.traverse(o => {
    if (!hb && /^head$/i.test(o.name)) hb = o;
    if (!head && (o as THREE.SkinnedMesh).isSkinnedMesh && /_Head$/.test(o.name)) head = o as THREE.SkinnedMesh;
  });
  if (!head || !hb) return;
  const H = head as THREE.SkinnedMesh, B = hb as THREE.Object3D;
  const sk = H.skeleton, bi = sk.bones.findIndex(b => b.name === B.name);
  if (bi < 0) return;
  const M = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[bi], H.bindMatrix);
  const P = H.geometry.attributes.position, v = new THREE.Vector3(), box = new THREE.Box3();
  for (let i = 0; i < P.count; i++) box.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(M));
  if (box.isEmpty()) return;
  const w = box.max.x - box.min.x, h = box.max.y - box.min.y;
  // a frente da cabeça: os olhos ficam um pouco acima do meio, perto da face
  let front = box.min.z;
  const ey = box.min.y + h * 0.5;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); if (Math.abs(v.y - ey) < h * 0.12 && Math.abs(Math.abs(v.x) - w * 0.2) < w * 0.12) front = Math.max(front, v.z); }
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(eyeGeo, mat);
    e.scale.set(w * 0.07, h * 0.05, w * 0.03);
    e.position.set(sx * w * 0.2, ey, front + w * 0.005);
    e.name = 'glowEye';
    B.add(e);
  }
}
