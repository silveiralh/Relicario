import * as THREE from 'three';
import { loadNames, posedClone, models } from '../../src/render/assets';
import { relicMesh } from '../../src/render/relics';
import { RELICS, RelicId } from '../../src/progression';

const cv = document.getElementById('cv') as HTMLCanvasElement;
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
R.setClearColor(0, 0); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
R.outputColorSpace = THREE.SRGBColorSpace;

function scene(rim: string) {
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight(0xcfc8ff, 0x2a2238, 1.25));
  const k = new THREE.DirectionalLight(0xfff0e0, 2.2); k.position.set(2.5, 4, 5); s.add(k);
  const r1 = new THREE.DirectionalLight(new THREE.Color(rim), 5); r1.position.set(-4, 3, -3); s.add(r1);
  const r2 = new THREE.DirectionalLight(new THREE.Color(rim), 3); r2.position.set(4, 1, -4); s.add(r2);
  return s;
}
(window as any).boss = async (model: string, tint: string, rim: string, pose: string, t: number, w: number, h: number) => {
  await loadNames([model, 'anim_m_general', 'anim_m_melee', 'anim_l_general', 'anim_l_melee']);
  R.setSize(w, h, false);
  const s = scene(rim);
  const o = posedClone(model, new THREE.Color(tint).getHex(), pose, t);
  s.add(o); o.rotation.y = -0.45;
  o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o, true), c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(26, w / h, 0.1, 100);
  // enquadra do quadril para cima (retrato), levemente de baixo
  const blob = model.startsWith('cr_'); // criaturas redondas da galeria: corpo inteiro
  const top = b.max.y, focusY = b.min.y + sz.y * (blob ? 0.5 : 0.62), hh = sz.y * (blob ? 0.78 : 0.62);
  const dist = hh / Math.tan(THREE.MathUtils.degToRad(13)) * 1.0;
  cam.position.set(c.x + dist * 0.12, focusY - sz.y * 0.06, c.z + dist); cam.lookAt(c.x, focusY, c.z);
  R.render(s, cam);
  return cv.toDataURL('image/png');
};
(window as any).relic = async (id: RelicId, w: number) => {
  R.setSize(w, w, false);
  const s = scene(RELICS[id].color);
  const o = relicMesh(id); s.add(o); o.rotation.y = 0.5;
  o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  cam.position.set(c.x, c.y + r * 0.3, c.z + r / Math.tan(THREE.MathUtils.degToRad(15)) * 1.05); cam.lookAt(c);
  R.render(s, cam);
  return cv.toDataURL('image/png');
};
(window as any).ready = true;
void models;
