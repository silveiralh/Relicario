// Bench v2: passos manuais de 1/60 s, golpes sem parar, mede CPU por parte, GC e "overdraw" (área de partículas / área da tela).
// uso: node b2.cjs <escola> <desktop|celular> <quadros> [extra-json]
const { chromium } = require('playwright');
const [school, dev, nf = '360', extra = '{}'] = process.argv.slice(2);
const X = JSON.parse(extra);
(async () => {
  const browser = await chromium.launch();
  const mobile = dev === 'celular';
  const ctx = await browser.newContext(mobile ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await page.addInitScript(([s, kit]) => { localStorage.setItem('magoquest.previa', '1'); localStorage.setItem('magoquest.perfil.v1', JSON.stringify({ v: 1, school: s, basic: {}, mastery: {}, basicXp: {}, seenHelp: true, muted: true, cls: 'mago', kits: { mago: kit } })); }, [school, X.kit ?? [7, 6, 2]]);
  page.on('pageerror', e => console.error('pageerror', e.message));
  await page.goto((X.url ?? 'http://localhost:4173/') + '?previa=1');
  await page.waitForFunction(() => window.game, null, { timeout: 60000 });
  await page.evaluate(() => window.game.startTraining());
  await page.waitForFunction(() => window.game.mode === 'play', null, { timeout: 90000 });
  await page.waitForTimeout(1000);
  if (mobile || X.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: X.cpu ?? 4 });
  await page.evaluate((X) => {
    const g = window.game;
    g.renderer.setPixelRatio(X.pr ?? 0.12); g.resize(); // GPU quase sem pixels: o tempo de render vira só CPU
    if (X.noBloom) g.bloom.enabled = false;
    if (X.norender) { g.composer.render = () => {}; }
    g.setTrainLevel(X.bots ?? 3);
    const T = (o, k) => { const f = o[k].bind(o); const B = { ms: 0 }; o[k] = (...a) => { const t = performance.now(); const r = f(...a); B.ms += performance.now() - t; return r; }; return B; };
    const batch = g.scene.children.find(o => o.batches && o.systemToBatchIndex);
    const B = { spell: T(g.spellFx, 'update'), parts: T(g.particles, 'update'), quarks: T(batch, 'update'), amb: T(g.ambient, 'update'), sync: T(g, 'sync'), render: T(g.composer, 'render') };
    const info = g.renderer.info; info.autoReset = false;
    g.renderer.setAnimationLoop(null); g.clock.getDelta = () => 1 / 60;
    const cam = g.camera;
    const cover = () => {
      const scr = (cam.right - cam.left) * (cam.top - cam.bottom); // área da tela em unidades do mundo
      const ppu = g.spellFx.uScale.value; let pts = 0, ptsN = 0, q = 0, qN = 0, dec = 0;
      for (const pool of [...g.spellFx.add.values(), ...g.spellFx.norm.values()]) { const s = pool.size, tot = pool.total; for (let i = 0; i < s.length; i++) if (tot[i] > 0) { const w = s[i] * ppu / (g.renderer.getDrawingBufferSize(new (g.camera.position.constructor.prototype.constructor === undefined ? Object : Object)()).y || 1); } }
      return null;
    };
    const dbs = { x: 0, y: 0 }; 
    const coverage = () => {
      const W = cam.right - cam.left, H = cam.top - cam.bottom, scr = W * H;
      const db = g.renderer.getContext().drawingBufferHeight; const ppu = g.spellFx.uScale.value; const wpp = H / db; // unidades por pixel
      let pts = 0, ptsN = 0, q = 0, qN = 0, dec = 0;
      for (const pool of [...g.spellFx.add.values(), ...g.spellFx.norm.values()]) { const s = pool.size, tot = pool.total; for (let i = 0; i < s.length; i++) if (tot[i] > 0) { const w = s[i] * ppu * wpp; pts += w * w; ptsN++; } }
      for (const ps of batch.systemToBatchIndex.keys()) { for (let i = 0; i < ps.particleNum; i++) { const p = ps.particles[i]; const sz = typeof p.size === 'number' ? p.size : p.size.x; const st = ps.rendererSettings?.renderMode === 1 ? 2.5 : 1; q += sz * sz * st; qN++; } }
      g.scene.traverseVisible(o => { if (o.isMesh && o.material?.transparent && o.renderOrder === 1 && o.geometry?.type === 'PlaneGeometry') { const s = o.scale.x; dec += s * s * 0.7; } });
      return { pts: pts / scr, ptsN, q: q / scr, qN, dec: dec / scr };
    };
    const fr = []; window.__fr = fr;
    window.__run = (N, rec) => {
      for (let i = 0; i < N; i++) {
        if (!X.idle) { if (i % 9 === 0) g.pressed.add('Digit' + (1 + ((i / 9) % 3))); g.keys.add('Space'); g.mouseL = true; }
        for (const k in B) B[k].ms = 0; info.reset();
        const t = performance.now(); g.frame(); const tot = performance.now() - t;
        if (rec) fr.push({ t, tot, ...Object.fromEntries(Object.entries(B).map(([k, v]) => [k, v.ms])), calls: info.render.calls, tris: info.render.triangles, qsys: batch.systemToBatchIndex.size, qbat: batch.batches.length, prog: info.programs.length, ...(i % 3 === 0 ? coverage() : {}) });
      }
    };
  }, X);
  await page.evaluate(() => window.__run(60, false));
  await cdp.send('Performance.enable');
  await browser.startTracing(page, { categories: ['v8', 'disabled-by-default-v8.gc', 'devtools.timeline'] });
  const h0 = (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'JSHeapUsedSize').value;
  if (X.prof) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  await page.evaluate(n => window.__run(n, true), +nf);
  if (X.prof) { const { profile } = await cdp.send('Profiler.stop'); require('fs').writeFileSync(X.prof, JSON.stringify(profile)); }
  const trace = JSON.parse((await browser.stopTracing()).toString());
  const fr = await page.evaluate(() => window.__fr.slice());
  const gc = { ms: 0, n: 0, max: 0 };
  for (const e of trace.traceEvents) if (e.ph === 'X' && e.dur && (e.name === 'MinorGC' || e.name === 'MajorGC')) { gc.ms += e.dur / 1000; gc.n++; gc.max = Math.max(gc.max, e.dur / 1000); }
  const n = fr.length, secs = n / 60;
  const avg = (k, a = fr) => { const b = a.filter(f => f[k] !== undefined); return b.reduce((s, f) => s + f[k], 0) / b.length; };
  const pct = (k, p) => { const a = fr.map(f => f[k]).sort((x, y) => x - y); return a[Math.floor(p * (a.length - 1))]; };
  const max = k => Math.max(...fr.filter(f => f[k] !== undefined).map(f => f[k]));
  const r2 = x => +x.toFixed(2);
  const parts = ['sync', 'spell', 'parts', 'quarks', 'amb', 'render'];
  console.log(JSON.stringify({ school, dev, X, frames: n,
    cpuFrame: { med: r2(pct('tot', 0.5)), renderMed: r2(pct('render', 0.5)), avg: r2(avg('tot')), p95: r2(pct('tot', 0.95)), max: r2(max('tot')) },
    parts: Object.fromEntries(parts.map(k => [k, r2(avg(k))])), simEtc: r2(avg('tot') - parts.reduce((s, k) => s + avg(k), 0)),
    calls: { avg: Math.round(avg('calls')), max: max('calls') }, tris: Math.round(avg('tris')),
    quarks: { sysAvg: r2(avg('qsys')), sysMax: max('qsys'), batchMax: max('qbat'), partMax: max('qN') },
    points: { avg: Math.round(avg('ptsN')), max: max('ptsN') },
    overdraw: { pts: r2(avg('pts')), q: r2(avg('q')), dec: r2(avg('dec')), totAvg: r2(avg('pts') + avg('q') + avg('dec')), ptsMax: r2(max('pts')), qMax: r2(max('q')) },
    programs: [fr[0].prog, fr[n - 1].prog],
    gc: { msPerSec: r2(gc.ms / secs), n: gc.n, maxPause: r2(gc.max) } }));
  await browser.close();
})();
