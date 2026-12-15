// Mede o protótipo: cada motor × quantidade, passos fixos de 1/60 s, GPU quase sem pixels (só CPU).
const { chromium } = require('playwright');
const X = JSON.parse(process.argv[2] || '{}');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 640, height: 360 } });
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
  p.on('pageerror', e => console.error('pageerror', e.message)); p.on('console', m => m.type() === 'error' && console.error(m.text()));
  await p.goto('http://localhost:4174/'); await p.waitForFunction(() => window.bench); await p.evaluate(() => window.bench.ready);
  if (X.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: X.cpu });
  await p.evaluate(pr => window.bench.renderer.setPixelRatio(pr), X.pr ?? 0.05);
  const engines = X.engines ?? ['quarks', 'js', 'wasm', 'wasm-simd', 'gpu'], lives = X.lives ?? [2000, 10000, 40000, 100000];
  for (const L of lives) for (const e of engines) {
    if (e === 'quarks' && L > (X.qmax ?? 40000)) continue;
    await browser_gc(cdp);
    await cdp.send('Performance.enable');
    await b.startTracing(p, { categories: ['v8', 'disabled-by-default-v8.gc'] });
    const r = await p.evaluate(([e, L, n]) => window.bench.measure(e, L, n, true, false), [e, L, X.frames ?? 240]);
    const tr = JSON.parse((await b.stopTracing()).toString());
    let gc = 0, gmax = 0; for (const ev of tr.traceEvents) if (ev.ph === 'X' && (ev.name === 'MinorGC' || ev.name === 'MajorGC')) { gc += ev.dur / 1000; gmax = Math.max(gmax, ev.dur / 1000); }
    r.gcMsPerFrame = +(gc / (r.frames + 90)).toFixed(3); r.gcMax = +gmax.toFixed(1);
    console.log(JSON.stringify(r));
  }
  await b.close();
})();
async function browser_gc(cdp) { try { await cdp.send('HeapProfiler.collectGarbage'); } catch {} }
