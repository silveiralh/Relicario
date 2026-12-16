import '@fontsource-variable/inter';
import '@fontsource-variable/cinzel';
import { Game } from './game';
import { GAME_NAME } from './config';
import { getProfile, setMutedPref } from './save';
import { isMuted, setMuted, setVolumes, uiSfx } from './sfx';
import { startMusic } from './music';
import { icon } from './icons';

document.title = GAME_NAME;

// som: trilha começa no primeiro toque/clique; o mudo fica salvo no navegador
setMuted(!!getProfile().muted);
if (getProfile().vol) setVolumes(getProfile().vol!);
const soundBtns = ['btn-sound', 'btn-sound2'].map(id => document.getElementById(id)!);
const paintSound = () => soundBtns.forEach(b => { b.innerHTML = icon(isMuted() ? 'sound-off' : 'sound-on', b.classList.contains('mini') ? 16 : 20); b.classList.toggle('off', isMuted()); b.title = isMuted() ? 'Ligar o som (M)' : 'Desligar o som (M)'; });
const toggleSound = () => { setMuted(!isMuted()); setMutedPref(isMuted()); paintSound(); if (!isMuted()) uiSfx.click(); };
soundBtns.forEach(b => b.addEventListener('pointerdown', e => { e.stopPropagation(); startMusic(); toggleSound(); }));
window.addEventListener('keydown', e => { if (e.code === 'KeyM') toggleSound(); });
const first = () => { startMusic(); window.removeEventListener('pointerdown', first); window.removeEventListener('keydown', first); };
window.addEventListener('pointerdown', first);
window.addEventListener('keydown', first);
paintSound();

import { initPwa } from './pwa';
import { initCloud } from './cloud/cloud';
import * as contaui from './contaui';
import { loadModels } from './render/assets';
import { SHOWCASE_MODELS } from './render/mage';
import { THEMES } from './progression';
import { heroModels } from './render/heroes';
import { getClass } from './save';
import * as ui from './ui';

async function boot() {
  ui.loading(0, 1);
  // a abertura fica pelo menos 3,2 s, para o nome terminar de surgir;
  // o herói salvo (classe e armas) carrega junto, para o menu já abrir com ele
  await Promise.all([loadModels((d, t) => ui.loading(d, t), THEMES[0], [...SHOWCASE_MODELS, ...heroModels(getClass())]), new Promise(r => setTimeout(r, 3200))]);
  const game = new Game(document.getElementById('stage')!);
  (window as unknown as { game: Game }).game = game; // depuração
  // conta: se o save da nuvem trouxer novidade com o menu aberto, redesenha o menu
  initCloud(() => { if (document.querySelector('.hub-home')) game.showMenu(); });
  // primeira vez: Google ou partida sem conta, e o apelido; depois vai direto ao menu
  ui.loadingReady(() => { game.menuBackdrop(); contaui.entry(() => game.showMenu()); });
}

initPwa();
boot();

// utilidades de depuração no console
import * as level from './level';
import * as stateMod from './state';
import * as sim from './sim';
import * as progression from './progression';
import * as config from './config';
import * as assets from './render/assets';
(window as unknown as { dbg: unknown }).dbg = { level, state: stateMod, sim, progression, config, assets };
