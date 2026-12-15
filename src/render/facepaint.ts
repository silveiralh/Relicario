import * as THREE from 'three';

// Pintura no rosto: copia os triângulos da frente da cabeça (no espaço do osso head),
// afasta um fio na direção da normal e desenha a pintura por shader (segue a superfície do modelo).
export function facePaint(root: THREE.Object3D, kind: string, ep: [number, number, number, number?]): THREE.Mesh | null {
  let head: THREE.SkinnedMesh | null = null, hb: THREE.Object3D | null = null;
  root.traverse(o => { if (!hb && /^head$/i.test(o.name)) hb = o; if (!head && (o as THREE.SkinnedMesh).isSkinnedMesh && /_Head$/.test(o.name)) head = o as THREE.SkinnedMesh; });
  if (!head || !hb) return null;
  const H = head as THREE.SkinnedMesh, B = hb as THREE.Object3D;
  const sk = H.skeleton, bi = sk.bones.findIndex(b => b.name === B.name);
  const M = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[bi], H.bindMatrix);
  const N = new THREE.Matrix3().getNormalMatrix(M);
  const g = H.geometry, P = g.attributes.position, NO = g.attributes.normal, I = g.index;
  const n = I ? I.count : P.count, pos: number[] = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], w = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let t = 0; t < n; t += 3) {
    let ok = true;
    for (let k = 0; k < 3; k++) {
      const i = I ? I.getX(t + k) : t + k;
      v[k].fromBufferAttribute(P, i).applyMatrix4(M); w[k].fromBufferAttribute(NO, i).applyMatrix3(N).normalize();
      if (v[k].z < ep[2] - 0.2 || Math.abs(v[k].x) > 0.4 || v[k].y < ep[1] - 0.3 || v[k].y > ep[1] + 0.2 || w[k].z < 0.2) ok = false;
    }
    if (!ok) continue;
    for (let k = 0; k < 3; k++) { const q = v[k].clone().addScaledVector(w[k], 0.004); pos.push(q.x, q.y, q.z); }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const FS = ({
    // sombra escura em volta do olho, com um puxado para fora e para cima
    bruxa: 'vec2 d=vec2(abs(p.x)-E.x,p.y-E.y-.03);float e=length(d/vec2(.105,.075));float a=1.-smoothstep(.55,1.,e);' +
      'vec2 w=d-vec2(.075,.035);float wing=(1.-smoothstep(.0,.022,abs(w.y-w.x*.55)))*(1.-smoothstep(.0,.06,w.x))*step(-.02,w.x);a=max(a*.9,wing*.85);col=vec3(.07,.02,.09);',
    // dois riscos: um saindo do meio de cada olho e descendo até a bochecha, afinando
    ilusionista: 'vec2 d=vec2(abs(p.x)-E.x,p.y-E.y);float L=clamp(-d.y,0.,.2);float x=d.x+L*.12;float wd=mix(.011,.004,L/.2);' +
      'float a=(1.-smoothstep(wd*.6,wd,abs(x)))*smoothstep(.035,.05,-d.y)*(1.-smoothstep(.17,.2,-d.y));col=vec3(.06,.05,.1);',
  } as Record<string, string>)[kind];
  if (!FS) return null;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { E: { value: new THREE.Vector2(ep[0], ep[1]) } },
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec2 E;varying vec3 p;void main(){vec3 col;' + FS + 'if(a<.01)discard;gl_FragColor=vec4(col,a);}',
  });
  const mesh = new THREE.Mesh(geo, m); mesh.name = 'facePaint'; mesh.renderOrder = 2;
  B.add(mesh);
  return mesh;
}
