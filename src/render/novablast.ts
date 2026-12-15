// Nova (Espaço): a explosão da demo de classes, em azul, amarelo e roxo, com raio grande.
// Esferas de choque, anéis que correm pelo chão, raios cilíndricos que somem, estrelas que estouram,
// faíscas esticadas e fumaça com three.quarks, marca queimada no chão.
import * as THREE from 'three';
import { CircleEmitter, SphereEmitter } from './particulas';
import { fxTex, rnd, SpellFx, V3 } from './spellfx';
import { QS, UP } from './waterfx';

const B = 0x3a8cff, Y = 0xffd84a, PU = 0xa24cff;
const hueN = (c: number, d: number) => { const k = new THREE.Color(c), h = { h: 0, s: 0, l: 0 }; k.getHSL(h); return k.setHSL((h.h + d + 1) % 1, Math.min(1, h.s * 1.1 + 0.05), Math.min(0.78, Math.max(0.5, h.l * 1.1))).getHex(); };
const addMat = (c: number, o = 1, map?: THREE.Texture) => new THREE.MeshBasicMaterial({ color: c, map, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });

/** Estrelas de pontas redondas que voam e estouram em estrelinhas de cor vizinha. */
function starPop(fx: SpellFx, p: THREE.Vector3, c: number, n = 6, sp = 3.2, size = 0.5) {
  for (let i = 0; i < n; i++) {
    const v = V3(rnd(-1, 1), rnd(0.1, 1.2), rnd(-1, 1)).normalize().multiplyScalar(rnd(sp * 0.5, sp)), life = rnd(0.35, 0.6);
    fx.P({ tex: 'sparkle', p: p.clone(), v, c, s0: size, s1: size * 0.75, a0: 1, a1: 0.9, life, g: 2, drag: 1.5, vr: rnd(-4, 4) }, true);
    // onde ela termina (aproximado: arrasto 1,5 e gravidade 2)
    const k = (1 - Math.exp(-1.5 * life)) / 1.5, q = p.clone().addScaledVector(v, k).add(V3(0, -life * life, 0)), c2 = hueN(c, i % 2 ? 0.08 : -0.08);
    fx.task(life - 0.02, undefined, () => { for (let j = 0; j < 5; j++) fx.P({ tex: 'sparkle', p: q.clone(), v: V3(rnd(-1, 1), rnd(-0.4, 1), rnd(-1, 1)).multiplyScalar(2.3), c: c2, s0: 0.2, s1: 0, life: rnd(0.25, 0.45), g: 3, vr: 6 }, true); });
  }
}

/** Risco no chão de a até b. */
function streak(fx: SpellFx, a: THREE.Vector3, b: THREE.Vector3, c: number, op = 1) {
  const d = b.clone().sub(a), len = d.length(); if (len < 0.1) return;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 1), addMat(c, op, fxTex.cut));
  m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(-d.z, d.x); m.position.copy(a).add(b).multiplyScalar(0.5).setY(a.y + 0.09);
  fx.scene.add(m);
  fx.task(0.55, lt => { (m.material as THREE.MeshBasicMaterial).opacity = op * (1 - lt / 0.55); }, () => { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
}

/** Raio cilíndrico reto saindo do centro, que some conforme se afasta. */
function ray(fx: SpellFx, a: THREE.Vector3, b: THREE.Vector3, c: number, r = 0.06, life = 0.45, op = 0.5) {
  const d = b.clone().sub(a), len = d.length();
  const g = new THREE.CylinderGeometry(r * 0.45, r, len, 10, 1, true); g.translate(0, len / 2, 0);
  const ms = ([[1, op], [2.6, op * 0.35]] as const).map(([k, o]) => {
    const m = new THREE.Mesh(g, addMat(c, o, fxTex.fadeV));
    m.position.copy(a); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()); m.scale.set(k, 0, k);
    fx.scene.add(m); return [m, o] as const;
  });
  fx.task(life, lt => { const q = lt / life; for (const [m, o] of ms) { m.scale.y = Math.min(q * 4, 1); (m.material as THREE.MeshBasicMaterial).opacity = o * (1 - q); } },
    () => { for (const [m] of ms) { m.removeFromParent(); (m.material as THREE.Material).dispose(); } g.dispose(); });
}

/** Explosão da Nova. p = chão sob o herói; R = raio visual (a demo usa 6,4). onBoom = no estouro (tremer a tela). */
export function novaBlast(fx: SpellFx, p: THREE.Vector3, R = 6.4, onBoom?: () => void) {
  const g0 = p.y, c = p.clone().setY(g0 + 1);
  const at = (t: number, f: () => void) => t <= 0 ? f() : fx.task(t, undefined, f);
  // carga: o chão se fecha para o centro e faíscas são sugadas
  fx.D({ tex: 'circle_05', p: p.clone().setY(g0 + 0.07), c: PU, s0: R * 1.6, s1: 0.6, a0: 0.1, a1: 1, life: 0.32 });
  fx.D({ tex: 'circle_03', p: p.clone().setY(g0 + 0.075), c: B, s0: R * 1.1, s1: 0.4, a0: 0.1, a1: 1, life: 0.32, vr: 6 });
  fx.task(0.3, () => { for (let j = 0; j < 4; j++) { const o = V3(rnd(-1, 1), rnd(-0.2, 0.8), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 3.6)); fx.P({ tex: 'spark_05', p: c.clone().add(o), v: o.clone().multiplyScalar(-6), c: [B, Y, PU][j % 3], s0: 0.3, s1: 0.05, life: 0.3 }, true); } });
  at(0.32, () => {
    onBoom?.();
    fx.flash(0xfff2b0, 9, c, 0.4, 14); fx.flash(B, 7, c.clone().add(V3(0, 1, 0)), 0.9, 14); fx.flash(PU, 8, c.clone().add(V3(0, 0.5, 0)), 1.3, 14);
    starPop(fx, c, Y, 8, 7, 0.7); starPop(fx, c, B, 8, 6, 0.6); starPop(fx, c, PU, 6, 5, 0.6);
    // esferas de choque
    ([[0xfff6c8, 1.4, 0.2, 0, 0.16], [Y, 2.6, 0.3, 0.03, 0.13], [B, 4.2, 0.42, 0.07, 0.13], [PU, 5.4, 0.55, 0.12, 0.11]] as const).forEach(([cc, r, T, t, op]) => at(t, () => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), addMat(cc, op)); m.position.copy(c); fx.scene.add(m);
      fx.task(T, lt => { const k = lt / T, e = 1 - Math.pow(1 - k, 3); m.scale.setScalar((0.2 + e * r) * R / 6.4); (m.material as THREE.MeshBasicMaterial).opacity = op * (1 - k) * (1 - k); }, () => { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
    }));
    // anéis que correm pelo chão
    ([[Y, 0, 1], [B, 0.08, 0.86], [PU, 0.16, 0.72]] as const).forEach(([cc, t, k], i) => at(t, () => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.16, 8, 64), addMat(cc)); m.rotation.x = -Math.PI / 2; m.position.copy(p).setY(g0 + 0.25); fx.scene.add(m);
      fx.task(0.62, lt => { const q = lt / 0.62, e = 1 - Math.pow(1 - q, 2.4), r = 0.4 + e * R * k; m.scale.set(r, r, 1.6 - q * 1.3); (m.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - q) * (1 - q); }, () => { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
      fx.D({ tex: 'circle_03', p: p.clone().setY(g0 + 0.07 + i * 0.004), c: cc, s0: 0.6, s1: R * 2.1 * k, a0: 0.45, a1: 0, life: 0.6 });
    }));
    // riscos no chão e raios cilíndricos
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * 6.283 + rnd(-0.1, 0.1), rr = R * rnd(0.7, 1), q = p.clone().add(V3(Math.cos(a) * rr, 0, Math.sin(a) * rr));
      streak(fx, p.clone().add(V3(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6)), q, [Y, B, PU][i % 3], 0.18);
      ray(fx, p.clone().add(V3(Math.cos(a) * 0.5, 0.35, Math.sin(a) * 0.5)), q.clone().setY(g0 + 0.35), [B, Y, PU][i % 3], 0.07, 0.5, 0.42);
    }
    // faíscas esticadas, fumaça e brilho que fica pairando
    ([[Y, 70, [7, 13]], [B, 60, [5, 11]], [PU, 50, [4, 9]]] as const).forEach(([cc, n, sp]) => QS({ p: c.clone().setY(g0 + 0.6), n, shape: new SphereEmitter({ radius: 0.4, thickness: 1 }), life: [0.45, 0.9], speed: [sp[0], sp[1]], size: [0.09, 0.17], grav: 7, stretch: true, sf: 0.05, lf: 1.4, tex: 'light_02', add: true, c1: cc, c2: cc }));
    QS({ p: p.clone().setY(g0 + 0.5), rot: UP, n: 46, shape: new CircleEmitter({ radius: 0.8, thickness: 0.3 }), life: [0.8, 1.4], speed: [3, 6], size: [1.2, 2.2], tex: 'smoke_04', add: false, c1: PU, c2: 0x2a3a9a, a: 0.55, sz: [0.5, 1, 1.3, 1.5] });
    QS({ p: c.clone(), n: 28, shape: new SphereEmitter({ radius: 0.6, thickness: 1 }), life: [0.5, 0.9], speed: [1, 3], size: [1, 1.8], tex: 'smoke_04', add: false, c1: Y, c2: 0xff9a3a, a: 0.4, sz: [0.6, 1, 1.1, 1.2], grav: -2 });
    fx.D({ tex: 'scorch_02', p: p.clone().setY(g0 + 0.065), c: 0x1a1030, norm: true, s0: 3, s1: 3.4, a0: 0.8, a1: 0, life: 2.2 });
    at(0.25, () => QS({ p: p.clone().setY(g0 + 0.2), rot: UP, n: 60, shape: new CircleEmitter({ radius: R * 0.6, thickness: 1 }), life: [0.8, 1.6], speed: [0.1, 0.4], size: [0.07, 0.14], grav: -1.6, tex: 'light_02', add: true, c1: Y, c2: PU }));
  });
}
