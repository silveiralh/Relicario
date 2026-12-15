// Bancada de partículas: compara three.quarks (como o jogo usa), TypeScript, Rust/WASM e GPU.
import * as THREE from 'three';
import { Engine, FIRE, GpuEngine, JsEngine, QuarksEngine, WasmEngine } from './engines';
import initPlain, * as plain from '../pkg/particulas.js';
import initSimd, * as simd from '../pkg-simd/particulas.js';
import { PLAIN, SIMD } from './wasm64';
const bytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); // igual ao jogo
document.getElementById('view')!.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x14101c);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
camera.position.set(20, 20, 20); camera.lookAt(0, 0, 0);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0x2a2233 }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);
function resize() {
  const host = renderer.domElement.parentElement!, w = host.clientWidth, h = host.clientHeight, a = w / h, v = 16;
  Object.assign(camera, { left: -v * a / 2, right: v * a / 2, top: v / 2, bottom: -v / 2 }); camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
addEventListener('resize', resize); resize();

let wasmErr = '';
let wasmPlain: WebAssembly.Memory, wasmSimd: WebAssembly.Memory | null = null;
const ready = (async () => {
  try { wasmPlain = (await initPlain({ module_or_path: bytes(PLAIN) })).memory; } catch (e) { wasmErr = String(e); return; }
  // SIMD do WASM: todo navegador atual tem, mas testamos antes
  try { wasmSimd = (await initSimd({ module_or_path: bytes(SIMD) })).memory; } catch { wasmSimd = null; }
})();

export type EngineId = 'quarks' | 'js' | 'wasm' | 'wasm-simd' | 'gpu';
const CAP = 200_000;
function make(id: EngineId): Engine {
  switch (id) {
    case 'quarks': return new QuarksEngine(scene);
    case 'js': return new JsEngine(scene, CAP);
    case 'wasm': return new WasmEngine(scene, CAP, 'wasm', plain, wasmPlain);
    case 'wasm-simd': return new WasmEngine(scene, CAP, 'wasm-simd', wasmSimd ? simd : plain, wasmSimd ?? wasmPlain);
    case 'gpu': return new GpuEngine(scene, CAP);
  }
}

/** Golpe pesado sem parar: 12 rajadas por segundo em pontos aleatórios, ~`live` partículas vivas ao mesmo tempo. */
class Storm {
  acc = 0; per: number; p = new THREE.Vector3();
  constructor(private e: Engine, live: number) { this.per = Math.max(1, Math.round(live / (12 * (FIRE.life[0] + FIRE.life[1]) / 2))); }
  step(dt: number) {
    this.acc += dt;
    while (this.acc >= 1 / 12) { this.acc -= 1 / 12; this.p.set((Math.random() - 0.5) * 12, 0.5, (Math.random() - 0.5) * 12); this.e.burst(this.per, this.p); }
  }
}

export interface Result { engine: string; target: number; live: number; frames: number; simMs: number; simP95: number; renderMs: number; gpuMs: number; fps: number; systems?: number; heapMB?: number }
const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const p95 = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.95)];

/**
 * Mede um motor. fixed=true: passos de 1/60 s sem esperar a tela (bancada sem GPU de verdade).
 * fixed=false: quadros reais (requestAnimationFrame), mede também o FPS que a tela consegue.
 */
export async function measure(id: EngineId, live: number, frames = 240, fixed = true, finish = false): Promise<Result> {
  await ready;
  const e = make(id), st = new Storm(e, live), gl = renderer.getContext(), px = new Uint8Array(4);
  const sim: number[] = [], ren: number[] = [], gpu: number[] = [], lives: number[] = [], sys: number[] = [];
  let time = 0, last = performance.now(), wall0 = 0;
  const one = (dt: number, rec: boolean) => {
    time += dt;
    const t0 = performance.now(); st.step(dt); e.update(dt, time); const t1 = performance.now();
    renderer.render(scene, camera); const t2 = performance.now();
    if (finish) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t3 = performance.now();
    if (rec) { sim.push(t1 - t0); ren.push(t2 - t1); gpu.push(t3 - t2); lives.push(e.live()); if (e instanceof QuarksEngine) sys.push(e.systemsAlive()); }
  };
  const warm = 90;
  if (fixed) {
    for (let i = 0; i < warm; i++) one(1 / 60, false);
    wall0 = performance.now();
    for (let i = 0; i < frames; i++) one(1 / 60, true);
  } else {
    await new Promise<void>(res => {
      let i = 0;
      const loop = () => {
        const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
        one(dt, i >= warm); if (i === warm) wall0 = performance.now();
        if (++i < warm + frames) requestAnimationFrame(loop); else res();
      };
      requestAnimationFrame(loop);
    });
  }
  const wall = (performance.now() - wall0) / 1000;
  const mem = (performance as any).memory;
  const r: Result = { engine: id, target: live, live: Math.round(avg(lives)), frames, simMs: +avg(sim).toFixed(3), simP95: +p95(sim).toFixed(3), renderMs: +avg(ren).toFixed(3), gpuMs: +avg(gpu).toFixed(2), fps: +(frames / wall).toFixed(1), ...(sys.length ? { systems: Math.round(avg(sys)) } : {}), ...(mem ? { heapMB: +(mem.usedJSHeapSize / 1e6).toFixed(1) } : {}) };
  e.dispose();
  renderer.render(scene, camera);
  return r;
}

// ---------- tela ----------
const ENGINES: EngineId[] = ['quarks', 'js', 'wasm', 'wasm-simd', 'gpu'];
const LIVES = [2000, 10000, 40000, 100000];
const out = document.getElementById('out')!;
const NAMES: Record<EngineId, string> = { quarks: 'three.quarks (jogo hoje)', js: 'TypeScript', wasm: 'Rust/WASM', 'wasm-simd': 'Rust/WASM + SIMD', gpu: 'GPU (fórmula no shader)' };
function table(rs: Result[]) {
  const rows = rs.map(r => `<tr><td>${NAMES[r.engine as EngineId]}</td><td>${r.target.toLocaleString('pt-BR')}</td><td>${r.live.toLocaleString('pt-BR')}</td><td>${r.simMs.toFixed(2)}</td><td>${r.renderMs.toFixed(2)}</td><td>${r.fps}</td></tr>`).join('');
  out.innerHTML = `<table><tr><th>Motor</th><th>Alvo</th><th>Vivas</th><th>Simulação (ms/quadro)</th><th>Envio p/ GPU (ms)</th><th>FPS na tela</th></tr>${rows}</table>`;
}
document.getElementById('run')!.addEventListener('click', async () => {
  const btn = document.getElementById('run') as HTMLButtonElement; btn.disabled = true;
  const rs: Result[] = [];
  for (const L of LIVES) for (const id of ENGINES) {
    if (wasmErr && id.startsWith('wasm')) continue; // página sem permissão para WebAssembly
    if (id === 'quarks' && L > 40000) continue; // o quarks trava a aba nesse volume
    out.textContent = `Medindo ${NAMES[id]} com ${L.toLocaleString('pt-BR')} partículas…`;
    rs.push(await measure(id, L, 180, false));
    table(rs);
  }
  const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'GPU desconhecida';
  out.insertAdjacentHTML('beforeend', `<p class="ok">${wasmErr ? 'WebAssembly bloqueado aqui: ' + wasmErr + '<br>' : ''}Pronto. Tire um print desta tabela e mande na conversa.<br>${gpu} · ${renderer.domElement.width}×${renderer.domElement.height} px · ${navigator.userAgent}</p>`);
  btn.disabled = false;
});
// modo livre: mostra um motor rodando
let demo: { e: Engine; st: Storm } | null = null; let dlast = performance.now(), dtime = 0;
const sel = document.getElementById('engine') as HTMLSelectElement, cnt = document.getElementById('count') as HTMLSelectElement;
async function startDemo() { await ready; if (wasmErr && sel.value.startsWith('wasm')) { document.getElementById('hud')!.textContent = 'WebAssembly bloqueado nesta página'; return; } demo?.e.dispose(); const e = make(sel.value as EngineId); demo = { e, st: new Storm(e, +cnt.value) }; }
sel.onchange = cnt.onchange = () => { if (demo) startDemo(); };
(document.getElementById('free') as HTMLButtonElement).onclick = () => { if (demo) { demo.e.dispose(); demo = null; } else startDemo(); };
let fpsAcc = 0, fpsN = 0, simAcc = 0;
renderer.setAnimationLoop(() => {
  if (!demo) return;
  const now = performance.now(), dt = Math.min(0.1, (now - dlast) / 1000); dlast = now; dtime += dt;
  const t0 = performance.now(); demo.st.step(dt); demo.e.update(dt, dtime); simAcc += performance.now() - t0;
  renderer.render(scene, camera);
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { document.getElementById('hud')!.textContent = `${Math.round(fpsN / fpsAcc)} FPS · simulação ${(simAcc / fpsN).toFixed(2)} ms · ${demo.e.live().toLocaleString('pt-BR')} vivas`; fpsAcc = fpsN = simAcc = 0; }
});
(window as any).bench = { measure, ready, renderer };
