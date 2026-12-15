// Lado a lado: os mesmos sistemas gravados no jogo, na mesma ordem e com o mesmo sorteio,
// no three.quarks (esquerda) e no motor próprio (direita), com a câmera do jogo.
// Abrir com ?log=<arquivo em tools/particulas/logs> (ver README).
import * as THREE from 'three';
import {
  ApplyForce, BatchedRenderer as QBR, Bezier, CircleEmitter as QCi, ColorOverLife, ColorRange, ConeEmitter as QCo, ConstantValue, Gradient, IntervalValue,
  ParticleSystem as QPS, PiecewiseBezier, RenderMode, SizeOverLife, SphereEmitter as QSp, TurbulenceField, Vector3 as QV3, Vector4 as QV4,
} from 'three.quarks';
import { BatchedRenderer, makeSystem } from '../../src/render/particulas';
import { fxTex, FxTex } from '../../src/render/spellfx';

const W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.setScissorTest(true);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

// dois sorteios iguais e independentes, um para cada motor
const rng = (s: number) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const realRandom = Math.random;
let rA = rng(7), rB = rng(7);
const withR = <T>(r: () => number, f: () => T): T => { Math.random = r; try { return f(); } finally { Math.random = realRandom; } };

const C4 = (c: number, a = 1) => { const k = new THREE.Color(c); return new QV4(k.r, k.g, k.b, a); };
const shapeQ = (s: any) => !s ? new QSp({ radius: 0.15, thickness: 1 }) : s.type === 'cone' ? new QCo(s) : s.type === 'circle' ? new QCi(s) : new QSp(s);
const mats: Record<string, THREE.MeshBasicMaterial> = {};
const mat = (o: any) => mats[o.tex + o.material.add] ??= new THREE.MeshBasicMaterial({ map: fxTex[(o.tex ?? 'drop') as FxTex] ?? fxTex.leaf /* 'flower' é textura só da demo */, transparent: true, depthWrite: false, blending: o.material.add ? THREE.AdditiveBlending : THREE.NormalBlending });
function quarks(scene: THREE.Scene, batch: QBR, o: any) {
  const ps = new QPS({
    duration: o.dur ?? 0.2, looping: !!o.loop, autoDestroy: true, shape: shapeQ(o.shape),
    startLife: new IntervalValue(...(o.life ?? [0.4, 0.8]) as [number, number]), startSpeed: new IntervalValue(...(o.speed ?? [2, 4]) as [number, number]), startSize: new IntervalValue(...(o.size ?? [0.15, 0.3]) as [number, number]),
    startColor: new ColorRange(C4(o.c1), C4(o.c2)), startRotation: new IntervalValue(0, 6.28), emissionOverTime: new ConstantValue(o.rate ?? 0),
    emissionBursts: o.n ? [{ time: 0, count: new ConstantValue(o.n), cycle: 1, interval: 0.01, probability: 1 }] : [],
    material: mat(o), renderMode: o.stretch ? RenderMode.StretchedBillBoard : RenderMode.BillBoard, worldSpace: true,
    ...(o.stretch ? { rendererEmitterSettings: { speedFactor: o.sf ?? 0.06, lengthFactor: o.lf ?? 0.25 } } : {}),
  } as any);
  if (o.grav) ps.addBehavior(new ApplyForce(new QV3(0, -1, 0), new ConstantValue(o.grav)));
  ps.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(...(o.sz ?? [1, 1, 0.75, 0]) as [number, number, number, number]), 0]])));
  const G: [QV3, number][] = o.grad ? o.grad.map(([c, t]: [number, number]) => { const k = new THREE.Color(c); return [new QV3(k.r, k.g, k.b), t]; }) : [[new QV3(1, 1, 1), 0], [new QV3(1, 1, 1), 1]];
  ps.addBehavior(new ColorOverLife(new Gradient(G, [[o.a, 0], [o.a, 0.6], [0, 1]])));
  if (o.wob) ps.addBehavior(new TurbulenceField(new QV3(1.5, 1.5, 1.5), 1, new QV3(o.wob, o.wob * 0.4, o.wob), new QV3(1, 1, 1)));
  const e = ps.emitter; e.position.fromArray(o.p); if (o.rot) e.rotation.fromArray(o.rot); if (o.at) e.lookAt(new THREE.Vector3().fromArray(o.at));
  scene.add(e); batch.addSystem(ps); return ps;
}
const spec = (o: any) => ({ ...o, p: new THREE.Vector3().fromArray(o.p), rot: o.rot ? new THREE.Euler().fromArray(o.rot) : undefined, at: o.at ? new THREE.Vector3().fromArray(o.at) : undefined, material: mat(o) });

const q = new URLSearchParams(location.search);
const data = await (await fetch('./logs/' + q.get('log'))).json();
const log: any[] = data.log, cam = data.cam;
const camera = new THREE.OrthographicCamera(cam.l, cam.r, cam.t, cam.b, cam.near, cam.far);
camera.position.fromArray(cam.pos); camera.quaternion.fromArray(cam.quat); camera.zoom = cam.zoom; camera.updateProjectionMatrix();
const aspect = (W / 2) / H, hh = (cam.t - cam.b) / 2; camera.left = -hh * aspect; camera.right = hh * aspect; camera.updateProjectionMatrix();

const sA = new THREE.Scene(), sB = new THREE.Scene();
for (const s of [sA, sB]) { s.background = new THREE.Color(0x14101e); const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: 0x2a2238 })); g.rotation.x = -Math.PI / 2; g.position.y = cam.floor; s.add(g); }
const bA = new QBR(), bB = new BatchedRenderer(); sA.add(bA); sB.add(bB);
// lotes já criados nos dois (criar lote gasta Math.random com uuid de jeitos diferentes)
withR(rng(1), () => { for (const o of log) { const a = quarks(sA, bA, o); bA.update(1 / 60); a.dispose(); } });
withR(rng(1), () => { for (const o of log) { const b = makeSystem(bB, sB, spec(o)); bB.update(1 / 60); b.dispose(); } });

let frame = log.length ? log[0].t : 0, k = 0;
const end = (log.length ? log[log.length - 1].t : 0) + 150;
// uma passada inteira antes, sem desenhar: os buffers dos lotes já crescem até o tamanho máximo
// (crescer também gasta Math.random no quarks e não no motor próprio)
const t0 = frame;
withR(rng(3), () => { const all: any[] = []; for (let f = t0; f < end; f++) { while (k < log.length && log[k].t <= f) all.push(quarks(sA, bA, log[k++])); bA.update(1 / 60); } all.forEach(p => p.dispose()); bA.update(1 / 60); });
k = 0;
withR(rng(3), () => { const all: any[] = []; for (let f = t0; f < end; f++) { while (k < log.length && log[k].t <= f) all.push(makeSystem(bB, sB, spec(log[k++]))); bB.update(1 / 60); } all.forEach(p => p.dispose()); bB.update(1 / 60); });
k = 0;
(window as any).__frame = () => {
  const now: any[] = []; while (k < log.length && log[k].t <= frame) now.push(log[k++]);
  withR(rA, () => { for (const o of now) quarks(sA, bA, o); bA.update(1 / 60); });
  withR(rB, () => { for (const o of now) makeSystem(bB, sB, spec(o)); bB.update(1 / 60); });
  renderer.setViewport(0, 0, W / 2, H); renderer.setScissor(0, 0, W / 2, H); renderer.render(sA, camera);
  renderer.setViewport(W / 2, 0, W / 2, H); renderer.setScissor(W / 2, 0, W / 2, H); renderer.render(sB, camera);
  frame++; return frame < end;
};
(window as any).__ready = true;
