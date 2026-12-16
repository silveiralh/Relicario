// Teste: o herói da seleção de heróis (pedestal do menu) mostra a MESMA aura e as mesmas partículas do jogo.
// Já quebrou mais de uma vez (o herói do menu ficava sem o motor de partículas e a Sombra voltava às bolhas antigas).
//
// Como rodar:  npm run teste:menu   (sobe o Vite sozinho, abre o Chromium sem janela e confere cada caso)
// Precisa do Chromium do Playwright: npx playwright install chromium (uma vez).
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

const PORT = 5287;
const URL = `http://127.0.0.1:${PORT}/?previa=1`;

// classe, escola, partícula que a aura da escola/classe PRECISA soltar, partículas que NÃO podem aparecer
const CASOS = [
  ['mago', 'fogo', ['ember'], []],
  ['mago', 'sombra', ['flame_03', 'smoke_04'], ['bubble', 'skull']],
  ['necromante', 'almas', ['flame_03'], ['bubble', 'skull']],
  ['vampiro', 'sombra', ['flame_03'], ['bubble', 'skull']],
  ['druida', 'natureza', ['leaf'], []],
  ['licantropo', 'gelo', ['flake', 'smoke_04'], []],
  ['cavaleiro', 'gelo', ['flake', 'sparkle'], []],
];

const falhas = [];
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FALHA'} ${msg}`); if (!cond) falhas.push(msg); };

async function esperaVite() {
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch(URL); if (r.ok) return; } catch { /* ainda subindo */ }
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('o Vite não subiu');
}

(async () => {
  const vite = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'ignore', detached: process.platform !== 'win32', shell: process.platform === 'win32' });
  const fim = code => { try { process.kill(-vite.pid); } catch { vite.kill(); } process.exit(code); };
  try {
    await esperaVite();
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.on('pageerror', e => ok(false, `erro na página: ${e.message}`));
    await p.goto(URL);
    await p.click('#ld-start', { timeout: 120000 });
    try { await p.click('#en-casual', { timeout: 8000 }); } catch { /* sem tela de conta */ }
    try { await p.fill('#en-nick', 'Teste', { timeout: 5000 }); await p.click('#en-ok'); } catch { /* já tem apelido */ }
    await p.click('#h-school', { timeout: 30000 });

    const heroi = () => p.evaluate(() => window.__menuAura.hero());
    const conta = on => p.evaluate(o => window.__menuAura.count(o), on);
    const esperaHeroi = async (cls, school) => {
      for (let i = 0; i < 80; i++) { const h = await heroi(); if (h && h.cls === cls && h.school === school) return h; await p.waitForTimeout(250); }
      return heroi();
    };

    for (const [cls, school, precisa, proibido] of CASOS) {
      await p.click(`.cl-item[data-cl="${cls}"]`);
      await p.waitForTimeout(300);
      const s = await p.$(`.sc-item[data-id="${school}"]`);
      if (s) await s.click();
      const h = await esperaHeroi(cls, school);
      const nome = `${cls}/${school}`;
      ok(!!h && h.cls === cls && h.school === school, `${nome}: herói certo no pedestal`);
      if (!h) continue;
      ok(h.fx, `${nome}: herói do menu ligado ao motor de partículas do jogo`);
      ok(h.blood === (cls === 'vampiro'), `${nome}: cores de sangue só no Vampiro`);
      ok(h.necro === (cls === 'necromante'), `${nome}: tom próprio só no Necromante`);
      await conta(true);
      await p.waitForTimeout(2500);
      const t = (await conta(false)) || {};
      for (const tex of precisa) ok((t[tex] ?? 0) > 0, `${nome}: solta "${tex}" (${t[tex] ?? 0})`);
      for (const tex of proibido) ok(!t[tex], `${nome}: não solta "${tex}" (aura antiga)`);
    }

    // Licantropo: a prévia de Transformar troca o pedestal para o lobo; fechar a prévia volta a humano
    await p.click('.cl-item[data-cl="licantropo"]');
    await esperaHeroi('licantropo', 'gelo');
    await p.click(`button[data-tab="golpes"]`);
    const i = await p.evaluate(() => [...document.querySelectorAll('.mv')].findIndex(b => /Transformar/.test(b.textContent)));
    ok(i >= 0, 'licantropo: Transformar aparece na lista de golpes');
    if (i >= 0) {
      await p.click(`.mv[data-mv="${i}"]`);
      let lobo = null;
      for (let k = 0; k < 40 && !lobo?.form; k++) { await p.waitForTimeout(250); lobo = await heroi(); }
      ok(!!lobo?.form, 'licantropo: vira lobo na prévia de Transformar');
      ok(!!lobo?.fx, 'licantropo lobo: com o motor de partículas do jogo');
      await p.waitForTimeout(1200);
      ok(!!(await heroi())?.form, 'licantropo: continua lobo durante a prévia (não desfaz na hora)');
      await p.click('#pv-close');
      await p.waitForTimeout(500);
      ok((await heroi())?.form === false, 'licantropo: volta a humano ao fechar a prévia');
    }
    await b.close();
  } catch (e) {
    ok(false, `o teste parou: ${e.message}`);
  }
  console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo: o menu usa a mesma aura do jogo.');
  fim(falhas.length ? 1 : 0);
})();
