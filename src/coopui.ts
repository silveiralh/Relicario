// Telas do jogo em dupla (sala com código, entrar pelo código, status do parceiro no HUD).
import { GAME_NAME } from './config';
import { medal } from './icons';
import { fill } from './movimento';
import { SCHOOLS, SchoolId } from './schools';
import * as nav from './nav';

const $ = (id: string) => document.getElementById(id)!;
const screen = () => $('screen');

function show(html: string) {
  const s = screen();
  s.innerHTML = `<div class="panel sheet coop">${html}</div>`;
  s.classList.remove('hub-on', 'wm-on');
  s.classList.add('on');
  nav.clearBack();
  nav.markDialog(s.querySelector('.title')?.textContent?.trim() || 'Jogo em dupla');
}

/** Sair da sala a qualquer momento (o jogo liga: fecha a conexão e volta ao menu). */
let leave: (() => void) | null = null;
export function onLeave(fn: () => void) { leave = fn; }

/** Põe os botões de dupla no menu principal (logo antes de "Como jogar"). */
export function addMenuButtons(onCreate: () => void, onJoin: () => void) {
  const help = document.getElementById('h-help');
  if (!help || document.getElementById('coop-create')) return;
  help.insertAdjacentHTML('beforebegin', `
    <button class="nav-btn" id="coop-create"><span><b>Criar sala</b></span></button>
    <button class="nav-btn" id="coop-join"><span><b>Entrar em sala</b></span></button>`);
  $('coop-create').onclick = onCreate;
  $('coop-join').onclick = onJoin;
}

export function linkFor(code: string) {
  const u = new URL(location.href);
  u.search = ''; u.hash = '';
  const peer = new URLSearchParams(location.search).get('peer');
  if (peer) u.searchParams.set('peer', peer);
  u.searchParams.set('sala', code);
  return u.toString();
}

/** Sala criada: mostra o código e espera o segundo mago. */
export function waiting(code: string | null, school: SchoolId, onCancel: () => void) {
  const sc = SCHOOLS[school];
  show(`
    <div class="eyebrow">Jogo em dupla · ${sc.name}</div>
    <div class="title">Sua sala</div>
    <div class="room-code num" id="room-code">${code ?? '·····'}</div>
    <div class="subtitle" id="coop-status" role="status">${code ? 'Passe este código para o outro mago. Quando ele entrar, a jornada começa.' : 'Abrindo a sala…'}</div>
    <div class="actions">
      <button class="btn" id="copy-code"${code ? '' : ' disabled'}>Copiar código</button>
      <button class="btn ghost" id="copy-link"${code ? '' : ' disabled'}>Copiar convite</button>
      <button class="btn ghost" id="cancel">Cancelar</button>
    </div>
    <div class="small">Até 2 magos. A conexão é direta entre os navegadores, sem cadastro.</div>`);
  if (code) {
    $('copy-code').onclick = () => copy(code, 'copy-code', 'Código copiado');
    $('copy-link').onclick = () => {
      const url = linkFor(code);
      if (navigator.share && document.body.classList.contains('touch')) navigator.share({ title: GAME_NAME, text: `Entre na minha sala do ${GAME_NAME}: ${code}`, url }).catch(() => {});
      else copy(url, 'copy-link', 'Convite copiado');
    };
  }
  $('cancel').onclick = onCancel;
  nav.setBack('Menu', onCancel);
  nav.focusFirst();
}

function copy(text: string, btn: string, ok: string) {
  const b = $(btn);
  const old = b.innerHTML;
  navigator.clipboard?.writeText(text).then(() => { b.innerHTML = ok; setTimeout(() => { if (b.isConnected) b.innerHTML = old; }, 1600); }).catch(() => {});
}

/** Pede o código da sala. */
export function joinPrompt(prefill: string, onJoin: (code: string) => void, onCancel: () => void) {
  show(`
    <div class="eyebrow">Jogo em dupla</div>
    <div class="title">Entrar numa sala</div>
    <div class="subtitle">Digite o código que o outro mago te passou.</div>
    <input class="room-input num" id="room-input" aria-label="Código da sala" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE" value="${prefill}" />
    <div class="coop-err" id="coop-err" role="alert"></div>
    <div class="actions">
      <button class="btn" id="join">Entrar</button>
      <button class="btn ghost" id="cancel">Voltar</button>
    </div>`);
  const inp = $('room-input') as HTMLInputElement;
  const go = () => { const v = inp.value.trim(); if (v.length >= 4) onJoin(v); else inp.focus(); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); });
  inp.addEventListener('keyup', e => e.stopPropagation());
  $('join').onclick = go;
  $('cancel').onclick = onCancel;
  nav.setBack('Menu', onCancel);
  if (!document.body.classList.contains('touch')) setTimeout(() => inp.focus(), 50);
}

export function status(text: string, error = false) {
  const el = document.getElementById(error ? 'coop-err' : 'coop-status') ?? document.getElementById('coop-status') ?? document.getElementById('coop-err');
  if (el) { el.textContent = text; el.classList.toggle('err', error); }
}

export function connecting(code: string, onCancel: () => void) {
  show(`
    <div class="eyebrow">Jogo em dupla</div>
    <div class="title">Entrando…</div>
    <div class="room-code num">${code}</div>
    <div class="subtitle" id="coop-status">Procurando a sala</div>
    <div class="actions"><button class="btn ghost" id="cancel">Cancelar</button></div>`);
  $('cancel').onclick = onCancel;
  nav.setBack('Menu', onCancel);
  nav.focusFirst();
}

/** Erro com volta ao menu. */
export function failed(text: string, onOk: () => void) {
  show(`
    <div class="eyebrow" style="color:var(--danger)">Jogo em dupla</div>
    <div class="title">Não deu certo</div>
    <div class="subtitle">${text}</div>
    <div class="actions"><button class="btn" id="ok">Voltar ao menu</button></div>`);
  $('ok').onclick = onOk;
  nav.setBack('Menu', onOk);
  nav.focusFirst();
}

/** Convidado esperando o anfitrião (mapa, escolha da escola, fim de jogo). */
export function waitHost(text: string) {
  const go = document.getElementById('go') as HTMLButtonElement | null;
  if (go) { go.disabled = true; go.classList.add('ghost'); go.innerHTML = text; go.onclick = null; }
  else show(`
    <div class="eyebrow">Jogo em dupla</div>
    <div class="title">Quase lá</div>
    <div class="subtitle">${text}</div>
    <div class="actions"><button class="btn ghost" id="leave">Sair da sala</button></div>`);
  // antes era um beco sem saída: o convidado só podia esperar ou recarregar a página
  const out = () => leave?.();
  document.getElementById('leave')?.addEventListener('click', out);
  if (leave) nav.setBack('Sair da sala', out);
}

// ---------- HUD do parceiro ----------
export function partnerHud(d: { name: string; school: SchoolId; hp: number; maxHp: number; dead: boolean; revive: number; floorDiff: number; code: string } | null) {
  let el = document.getElementById('partner');
  if (!d) { el?.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'partner';
    el.className = 'partner glass';
    el.innerHTML = `<span class="p-ic"></span><div class="p-tx"><div class="p-nm"></div><div class="p-hp"><div></div></div></div>`;
    document.querySelector('.hud-tl')?.appendChild(el);
  }
  const sc = SCHOOLS[d.school];
  el.style.setProperty('--c', sc.css);
  const ic = el.querySelector('.p-ic') as HTMLElement;
  if (ic.dataset.s !== d.school) { ic.dataset.s = d.school; ic.innerHTML = medal(sc.icon, 18); }
  const where = d.dead ? (d.revive > 0 ? ` · reerguendo ${Math.round(d.revive * 100)}%` : ' · caído, fique ao lado') : d.floorDiff > 0 ? ' · andar acima' : d.floorDiff < 0 ? ' · andar abaixo' : '';
  (el.querySelector('.p-nm') as HTMLElement).textContent = `${d.name}${where}`;
  fill(el.querySelector('.p-hp div'), d.dead ? 0 : d.hp / d.maxHp);
  el.classList.toggle('down', d.dead);
}
