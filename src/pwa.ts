// Jogo instalável e tela cheia no celular:
// - registra o service worker (permite "instalar" o jogo na tela inicial);
// - ao tocar para jogar, entra em tela cheia e trava deitado (onde o navegador deixa);
// - botão de tela cheia no HUD; aviso para girar o celular; dica de instalação.
import { icon, medal } from './icons';

const $ = (id: string) => document.getElementById(id);
const touch = () => document.body.classList.contains('touch');
const standalone = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches
  || (navigator as unknown as { standalone?: boolean }).standalone === true;
const isIOS = () => /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const canFullscreen = () => !!document.documentElement.requestFullscreen;
const inFullscreen = () => !!document.fullscreenElement;

let installEvt: (Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> }) | null = null;

async function enterFullscreen() {
  if (standalone() || !canFullscreen() || inFullscreen()) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await lockLandscape();
  } catch { /* o navegador recusou: segue normal */ }
}

function toggleFullscreen() {
  if (inFullscreen()) document.exitFullscreen().catch(() => {});
  else enterFullscreen();
}

function refreshFsButton() {
  const b = $('btn-fs');
  if (!b) return;
  b.classList.toggle('hidden', standalone() || !canFullscreen());
  b.innerHTML = icon(inFullscreen() ? 'exit-fullscreen' : 'fullscreen', 20);
}

// ---- sempre deitado: trava a tela onde o navegador deixa; onde não deixa, pede para girar ----
async function lockLandscape() {
  const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
  try { await o.lock?.('landscape'); } catch { /* só funciona em tela cheia ou no jogo instalado */ }
}
function refreshRotate() {
  const r = $('rotate');
  if (!r) return;
  const portrait = matchMedia('(orientation: portrait)').matches;
  r.classList.toggle('hidden', !(touch() && portrait));
}

// ---- dica de instalação ----
const INSTALL_KEY = 'mq-install-dismissed';
function refreshInstall() {
  const el = $('install');
  if (!el) return;
  const menuOpen = !!document.querySelector('#screen.on #h-play, #screen.on #play');
  const want = touch() && !standalone() && localStorage.getItem(INSTALL_KEY) !== '1' && menuOpen && (installEvt || isIOS());
  el.classList.toggle('hidden', !want);
  if (!want || el.dataset.ready) return;
  el.dataset.ready = '1';
  const how = installEvt
    ? `<button class="btn" id="inst-go">${icon('download', 18)} Instalar</button>`
    : `<span class="inst-how">Toque em ${icon('share', 16)} Compartilhar e depois em <b>Adicionar à Tela de Início</b></span>`;
  el.innerHTML = `<div class="inst-tx"><b>Jogue em tela cheia</b><span>Instale Relicário na tela inicial: abre sem a barra do navegador.</span>${how}</div>
    <button class="inst-x" id="inst-x" aria-label="Fechar">${icon('x', 14)}</button>`;
  $('inst-x')!.onclick = () => { localStorage.setItem(INSTALL_KEY, '1'); el.classList.add('hidden'); };
  const go = $('inst-go');
  if (go) go.onclick = async () => {
    if (!installEvt) return;
    await installEvt.prompt();
    installEvt = null;
    el.classList.add('hidden');
  };
}

export function initPwa() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    installEvt = e as typeof installEvt;
    delete $('install')?.dataset.ready;
    refreshInstall();
  });
  window.addEventListener('appinstalled', () => { installEvt = null; $('install')?.classList.add('hidden'); });

  // qualquer toque num botão de começar/continuar já leva para a tela cheia
  document.addEventListener('click', e => {
    if (!touch()) return;
    const t = e.target as HTMLElement;
    if (t.closest('#screen button')) enterFullscreen();
  }, true);

  const fs = $('btn-fs');
  if (fs) fs.addEventListener('pointerdown', e => { e.stopPropagation(); toggleFullscreen(); });
  document.addEventListener('fullscreenchange', refreshFsButton);

  // tocar no aviso tenta tela cheia + trava deitado (no Android gira sozinho; no iPhone é preciso girar à mão)
  $('rotate')?.addEventListener('click', async () => { await enterFullscreen(); await lockLandscape(); });
  lockLandscape();
  const rotIc = $('rotate')?.querySelector('.rot-ic');
  if (rotIc) rotIc.innerHTML = medal('smartphone', 44);

  const refresh = () => { refreshFsButton(); refreshRotate(); refreshInstall(); };
  matchMedia('(orientation: portrait)').addEventListener('change', refresh);
  window.addEventListener('resize', refresh);
  new MutationObserver(refresh).observe($('screen')!, { childList: true, attributes: true, attributeFilter: ['class'] });
  // a classe "touch" entra no body só depois que o jogo inicia
  new MutationObserver(refresh).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  refresh();
}
