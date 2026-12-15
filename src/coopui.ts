// Telas do jogo em dupla (sala com código, entrar pelo código, status do parceiro no HUD).
import { GAME_NAME } from './config';
import { icon, medal } from './icons';
import { SCHOOLS, SchoolId } from './schools';
import { cleanNick, getNick, NICK_MAX, NICK_MIN, setNick } from './nick';

const $ = (id: string) => document.getElementById(id)!;
const screen = () => $('screen');

function show(html: string) {
  const s = screen();
  s.innerHTML = `<div class="panel sheet coop">${html}</div>`;
  s.classList.remove('hub-on', 'wm-on');
  s.classList.add('on');
}

/** Põe os botões de dupla no menu principal (logo antes de "Como jogar"). */
export function addMenuButtons(onCreate: () => void, onJoin: () => void) {
  const help = document.getElementById('h-help');
  if (!help || document.getElementById('coop-create')) return;
  help.insertAdjacentHTML('beforebegin', `
    <button class="nav-btn" id="coop-create">${icon('users', 18)}<span><b>Criar sala</b><small>Jogue em dupla pelo código</small></span></button>
    <button class="nav-btn" id="coop-join">${icon('portal', 18)}<span><b>Entrar numa sala</b><small>Use o código do outro mago</small></span></button>`);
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
    <div class="subtitle" id="coop-status">${code ? 'Passe este código para o outro mago. Quando ele entrar, a jornada começa.' : 'Abrindo a sala…'}</div>
    <div class="actions">
      <button class="btn" id="copy-code"${code ? '' : ' disabled'}>${icon('copy', 18)} Copiar código</button>
      <button class="btn ghost" id="copy-link"${code ? '' : ' disabled'}>${icon('link', 18)} Copiar convite</button>
      <button class="btn ghost" id="cancel">${icon('x', 18)} Cancelar</button>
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
}

function copy(text: string, btn: string, ok: string) {
  const b = $(btn);
  const old = b.innerHTML;
  navigator.clipboard?.writeText(text).then(() => { b.innerHTML = `${icon('check', 18)} ${ok}`; setTimeout(() => { if (b.isConnected) b.innerHTML = old; }, 1600); }).catch(() => {});
}

/** Pede o nick (só na primeira vez que a pessoa joga em dupla). */
export function askNick(prefill: string, onOk: () => void, onCancel: () => void) {
  show(`
    <div class="eyebrow">Jogo em dupla</div>
    <div class="title">Como te chamam?</div>
    <div class="subtitle">Esse nome aparece para o outro mago, em cima do seu herói e no chat.</div>
    <input class="room-input nick-input" id="nick-input" maxlength="${NICK_MAX}" autocomplete="nickname" autocapitalize="words" spellcheck="false" placeholder="Seu nick" />
    <div class="coop-err" id="coop-err"></div>
    <div class="actions">
      <button class="btn" id="nick-ok">${icon('check', 18)} Continuar</button>
      <button class="btn ghost" id="cancel">${icon('x', 18)} Voltar</button>
    </div>
    <div class="small">De ${NICK_MIN} a ${NICK_MAX} letras ou números. Dá para trocar depois em Opções.</div>`);
  const inp = $('nick-input') as HTMLInputElement;
  inp.value = prefill || getNick();
  const go = () => {
    const n = cleanNick(inp.value);
    if (!n) { status(`Use de ${NICK_MIN} a ${NICK_MAX} letras ou números.`, true); inp.focus(); return; }
    setNick(n); onOk();
  };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); });
  inp.addEventListener('keyup', e => e.stopPropagation());
  $('nick-ok').onclick = go;
  $('cancel').onclick = onCancel;
  if (!document.body.classList.contains('touch')) setTimeout(() => inp.focus(), 50);
}

/** Pede o código da sala. */
export function joinPrompt(prefill: string, onJoin: (code: string) => void, onCancel: () => void) {
  show(`
    <div class="eyebrow">Jogo em dupla</div>
    <div class="title">Entrar numa sala</div>
    <div class="subtitle">Digite o código que o outro mago te passou.</div>
    <input class="room-input num" id="room-input" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE" value="${prefill}" />
    <div class="coop-err" id="coop-err"></div>
    <div class="actions">
      <button class="btn" id="join">${icon('portal', 18)} Entrar</button>
      <button class="btn ghost" id="cancel">${icon('x', 18)} Voltar</button>
    </div>`);
  const inp = $('room-input') as HTMLInputElement;
  const go = () => { const v = inp.value.trim(); if (v.length >= 4) onJoin(v); else inp.focus(); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); });
  inp.addEventListener('keyup', e => e.stopPropagation());
  $('join').onclick = go;
  $('cancel').onclick = onCancel;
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
    <div class="actions"><button class="btn ghost" id="cancel">${icon('x', 18)} Cancelar</button></div>`);
  $('cancel').onclick = onCancel;
}

/** Erro com volta ao menu. */
export function failed(text: string, onOk: () => void) {
  show(`
    <div class="eyebrow" style="color:var(--danger)">Jogo em dupla</div>
    <div class="title">Não deu certo</div>
    <div class="subtitle">${text}</div>
    <div class="actions"><button class="btn" id="ok">Voltar ao menu</button></div>`);
  $('ok').onclick = onOk;
}

/** Convidado esperando o anfitrião (mapa, escolha da escola, fim de jogo). */
export function waitHost(text: string) {
  const go = document.getElementById('go') as HTMLButtonElement | null;
  if (go) { go.disabled = true; go.classList.add('ghost'); go.innerHTML = `${icon('hourglass', 18)} ${text}`; go.onclick = null; return; }
  show(`
    <div class="eyebrow">Jogo em dupla</div>
    <div class="title">Quase lá</div>
    <div class="subtitle">${text}</div>`);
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
  (el.querySelector('.p-hp div') as HTMLElement).style.width = `${d.dead ? 0 : Math.max(0, d.hp / d.maxHp) * 100}%`;
  el.classList.toggle('down', d.dead);
}
