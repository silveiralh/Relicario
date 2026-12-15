// Teste de igualdade: cada sistema gravado no jogo roda no three.quarks e no motor próprio
// com o mesmo sorteio (Math.random com semente) e passos de 1/60 s; compara cada partícula
// (posição, tamanho e cor) em todos os quadros. Uso: ver tools/particulas/README.md
import * as THREE from 'three';
import {
  ApplyForce, BatchedRenderer as QBR, Bezier, CircleEmitter as QCi, ColorOverLife, ColorRange, ConeEmitter as QCo, ConstantValue, Gradient, IntervalValue,
  ParticleSystem as QPS, PiecewiseBezier, RenderMode, SizeOverLife, SphereEmitter as QSp, TurbulenceField, Vector3 as QV3, Vector4 as QV4,
} from 'three.quarks';
import { BatchedRenderer, makeSystem } from '../../src/render/particulas';
import fs from 'node:fs';

let seed = 1;
Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const C4 = (c: number, a = 1) => { const k = new THREE.Color(c); return new QV4(k.r, k.g, k.b, a); };
const shapeQ = (s: any) => !s ? new QSp({ radius: 0.15, thickness: 1 }) : s.type === 'cone' ? new QCo(s) : s.type === 'circle' ? new QCi(s) : new QSp(s);
const mats: Record<string, THREE.MeshBasicMaterial> = {};
const mat = (m: any) => mats[m.tex + m.add] ??= new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: m.add ? THREE.AdditiveBlending : THREE.NormalBlending });

/** O QS() do jogo com o quarks (src/render/waterfx.ts antes da troca; o da demo é igual com os valores já resolvidos). */
function quarks(scene: THREE.Scene, batch: QBR, o: any) {
  const ps = new QPS({
    duration: o.dur ?? 0.2, looping: !!o.loop, autoDestroy: true, shape: shapeQ(o.shape),
    startLife: new IntervalValue(...(o.life ?? [0.4, 0.8]) as [number, number]), startSpeed: new IntervalValue(...(o.speed ?? [2, 4]) as [number, number]), startSize: new IntervalValue(...(o.size ?? [0.15, 0.3]) as [number, number]),
    startColor: new ColorRange(C4(o.c1), C4(o.c2)), startRotation: new IntervalValue(0, 6.28),
    emissionOverTime: new ConstantValue(o.rate ?? 0),
    emissionBursts: o.n ? [{ time: 0, count: new ConstantValue(o.n), cycle: 1, interval: 0.01, probability: 1 }] : [],
    material: mat(o.material), renderMode: o.stretch ? RenderMode.StretchedBillBoard : RenderMode.BillBoard, worldSpace: true,
    ...(o.stretch ? { rendererEmitterSettings: { speedFactor: o.sf ?? 0.06, lengthFactor: o.lf ?? 0.25 } } : {}),
  } as any);
  if (o.grav) ps.addBehavior(new ApplyForce(new QV3(0, -1, 0), new ConstantValue(o.grav)));
  ps.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(...(o.sz ?? [1, 1, 0.75, 0]) as [number, number, number, number]), 0]])));
  const a = o.a;
  const G: [QV3, number][] = o.grad ? o.grad.map(([c, t]: [number, number]) => { const k = new THREE.Color(c); return [new QV3(k.r, k.g, k.b), t]; }) : [[new QV3(1, 1, 1), 0], [new QV3(1, 1, 1), 1]];
  ps.addBehavior(new ColorOverLife(new Gradient(G, [[a, 0], [a, 0.6], [0, 1]])));
  if (o.wob) ps.addBehavior(new TurbulenceField(new QV3(1.5, 1.5, 1.5), 1, new QV3(o.wob, o.wob * 0.4, o.wob), new QV3(1, 1, 1)));
  const e = ps.emitter; e.position.fromArray(o.p);
  if (o.rot) e.rotation.fromArray(o.rot);
  if (o.at) e.lookAt(new THREE.Vector3().fromArray(o.at));
  scene.add(e); batch.addSystem(ps);
  return ps;
}

const files = process.argv.slice(2);
// Um renderizador de cada motor para todos os testes, com os lotes já criados: criar um lote
// gasta Math.random (uuid do three) de jeitos diferentes nos dois, e no jogo isso só acontece uma vez.
const QS_ = new THREE.Scene(), QB_ = new QBR(); QS_.add(QB_);
const NS_ = new THREE.Scene(), NB_ = new BatchedRenderer(); NS_.add(NB_);
const toSpec = (o: any) => ({ ...o, p: new THREE.Vector3().fromArray(o.p), rot: o.rot ? new THREE.Euler().fromArray(o.rot) : undefined, at: o.at ? new THREE.Vector3().fromArray(o.at) : undefined, material: mat(o.material) });
for (const f of files) for (const o of JSON.parse(fs.readFileSync(f, 'utf8'))) {
  const a = quarks(QS_, QB_, o); QB_.update(1 / 60); a.dispose();
  const b = makeSystem(NB_, NS_, toSpec(o)); NB_.update(1 / 60); b.dispose();
}
let sys = 0, frames = 0, parts = 0, worst = 0, fails = 0;
for (const f of files) {
  const log = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (let k = 0; k < log.length; k++) {
    const o = log[k];
    const runs: number[][][] = [];
    for (const eng of ['quarks', 'novo']) {
      seed = 1000 + k;
      const st: number[][] = [];
      let step: () => void, read: () => number[], cleanup: () => void;
      if (eng === 'quarks') {
        const b = QB_; const ps = quarks(QS_, b, o); cleanup = () => ps.dispose();
        step = () => b.update(1 / 60);
        read = () => { const r: number[] = []; for (let i = 0; i < ps.particleNum; i++) { const p: any = ps.particles[i]; r.push(p.position.x, p.position.y, p.position.z, p.size.x, p.color.x, p.color.y, p.color.z, p.color.w, p.velocity.x, p.velocity.y, p.velocity.z); } return r; };
      } else {
        const b = NB_; const ps = makeSystem(b, NS_, toSpec(o)); cleanup = () => ps.dispose();
        step = () => b.update(1 / 60);
        read = () => { const r: number[] = []; const D = ps.data; for (let i = 0; i < ps.particleNum; i++) { const q = i * 14; r.push(D[q], D[q + 1], D[q + 2], ps.sizeNow[i], ps.colNow[i * 4], ps.colNow[i * 4 + 1], ps.colNow[i * 4 + 2], ps.colNow[i * 4 + 3], D[q + 3], D[q + 4], D[q + 5]); } return r; };
      }
      // 240 quadros (4 s) de cada sistema
      for (let t = 0; t < 240; t++) { step(); st.push(read()); }
      cleanup!();
      runs.push(st);
    }
    sys++;
    const [A, B] = runs;
    for (let t = 0; t < A.length; t++) { if (process.env.DBG) { let m = 0, at = -1; const L = Math.min(A[t].length, B[t].length); for (let i = 0; i < L; i++) { const fi = i % 11; if (fi >= 3 && fi <= 7) continue; const d = Math.abs(A[t][i] - B[t][i]); if (d > m) { m = d; at = i; } } if (m > 1e-12) { console.log("primeiro desvio quadro", t, "dif", m, "campo", at % 11, "part", Math.floor(at / 11), A[t].length / 11); break; } }
      frames++;
      if (A[t].length !== B[t].length) { fails++; console.log('DIFERENTE (quantidade)', f, k, 'quadro', t, A[t].length / 11, B[t].length / 11); break; }
      parts += A[t].length / 11;
      for (let i = 0; i < A[t].length; i++) { const d = Math.abs(A[t][i] - B[t][i]); if (d > worst) worst = d; }
    }
  }
}
console.log(JSON.stringify({ sistemas: sys, quadros: frames, particulasComparadas: parts, maiorDiferenca: worst, falhas: fails }));
