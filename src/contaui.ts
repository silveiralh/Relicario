// Tela "Conta e save": login com Google (save na nuvem), apelido do jogo em dupla,
// código para exportar/importar o progresso e a página de privacidade.
import * as cloud from './cloud/cloud';
import * as save from './save';

const $ = (id: string) => document.getElementById(id)!;
const screen = () => $('screen');
const GOOGLE_G = '<svg class="g-ic" width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.2 5.6c4.2-3.9 7.1-9.6 7.1-17.1z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2.2 1.5-5 2.4-8.7 2.4-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>';
const esc = (t: string) => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

function show(html: string) {
  const s = screen();
  s.innerHTML = `<div class="panel sheet conta">${html}</div>`;
  s.classList.remove('hub-on', 'wm-on');
  s.classList.add('on');
}

/** Linha curta do botão no menu principal. */
export function menuLine() {
  const st = cloud.cloudState();
  if (st.status === 'off' || st.status === 'out') return cloud.cloudAvailable() ? 'Entre com o Google para salvar na nuvem' : 'Leve seu progresso para outro aparelho';
  return st.status === 'error' ? st.msg : `Conectado como ${st.name}`;
}

/** Põe o botão "Conta e save" no menu principal (antes de "Opções"). */
export function addMenuButton(onOpen: () => void) {
  const opts = document.getElementById('h-opts');
  if (!opts || document.getElementById('h-conta')) return;
  opts.insertAdjacentHTML('beforebegin', `<button class="nav-btn" id="h-conta"><span><b>Conta e save</b><small id="h-conta-l">${esc(menuLine())}</small></span></button>`);
  $('h-conta').onclick = onOpen;
}
cloud.watchCloud(s => {
  const l = document.getElementById('h-conta-l');
  if (l) l.textContent = menuLine();
  if (s.firstLogin && (s.status === 'ok' || s.status === 'pending')) nickPrompt();
});

/** Primeiro login: pede o apelido que o parceiro vai ver no jogo em dupla. */
function nickPrompt() {
  if (document.getElementById('nick-modal')) return;
  const el = document.createElement('div');
  el.id = 'nick-modal';
  el.innerHTML = `<div class="panel sheet conta nick-box">
    <div class="eyebrow">Conta criada</div>
    <p class="ct-p">Escolha o apelido que o outro mago vê no jogo em dupla. Dá para trocar depois em Conta e save.</p>
    <input class="ct-in" id="nm-in" maxlength="${save.NICK_MAX}" placeholder="Seu apelido" value="${esc(save.getNick())}" autocomplete="nickname">
    <div class="ct-foot"><span></span><span></span><button class="btn" id="nm-ok">Salvar apelido</button></div></div>`;
  document.body.appendChild(el);
  const inp = el.querySelector('#nm-in') as HTMLInputElement;
  const ok = () => { cloud.renameNick(inp.value || save.getNick()); el.remove(); const n = document.getElementById('ct-nick') as HTMLInputElement | null; if (n) n.value = save.getNick(); };
  inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') ok(); };
  (el.querySelector('#nm-ok') as HTMLElement).onclick = ok;
  setTimeout(() => { inp.focus(); inp.select(); }, 50);
}

export function open(onBack: () => void) {
  cloud.preloadCloud();
  let confirmDel = false;
  const draw = () => {
    const st = cloud.cloudState();
    const inAcc = st.status !== 'off' && st.status !== 'out';
    const acc = !cloud.cloudAvailable() ? '' : inAcc ? `
      <section class="ct-sec">
        <div class="ct-h">Conta</div>
        <div class="ct-acc">
          <div class="ct-acc-tx"><b>${esc(st.name)}</b><span class="ct-st ${st.status}" id="ct-st">${esc(st.msg)}</span></div>
          <button class="ct-link" id="ct-out">Sair</button>
        </div>
      </section>` : `
      <section class="ct-sec">
        <div class="ct-h">Conta</div>
        <div class="ct-acc">
          <div class="ct-acc-tx"><span class="ct-p">Guarde o progresso na nuvem e continue em outro aparelho.</span>${st.msg ? `<span class="ct-st">${esc(st.msg)}</span>` : ''}</div>
          <button class="btn ct-google" id="ct-in"${st.status === 'busy' ? ' disabled' : ''}>${GOOGLE_G}<span>Entrar com Google</span></button>
        </div>
      </section>`;
    show(`<div class="eyebrow">Conta e save</div>
      ${acc}
      <section class="ct-sec">
        <div class="ct-h">Apelido</div>
        <input class="ct-in" id="ct-nick" maxlength="${save.NICK_MAX}" placeholder="Como o outro mago te vê na dupla" value="${esc(save.getNick())}" autocomplete="nickname">
      </section>
      <section class="ct-sec">
        <div class="ct-h">Levar o progresso sem conta</div>
        <div class="ct-row2">
          <button class="btn ghost ct-sm" id="ct-exp">Copiar código</button>
          <button class="btn ghost ct-sm" id="ct-file">Baixar arquivo</button>
        </div>
        <div class="ct-imp">
          <input class="ct-in" id="ct-code" spellcheck="false" placeholder="Cole aqui um código de save" autocomplete="off">
          <button class="btn ghost ct-sm" id="ct-imp">Carregar</button>
        </div>
        <div class="ct-foot-row"><label class="ct-link" for="ct-up">Abrir arquivo de save</label><input type="file" id="ct-up" accept=".txt,text/plain" hidden><span class="ct-st" id="ct-msg"></span></div>
      </section>
      <div class="ct-foot">
        ${inAcc ? `<button class="ct-link danger" id="ct-del">${confirmDel ? 'Toque de novo para apagar a conta' : 'Apagar conta'}</button>` : '<span></span>'}
        <button class="ct-link" id="ct-priv">Privacidade</button>
        <button class="btn" id="ct-back">Voltar</button>
      </div>`);

    const msg = (t: string) => { $('ct-msg').textContent = t; };
    const nick = $('ct-nick') as HTMLInputElement;
    nick.onchange = () => { cloud.renameNick(nick.value); nick.value = save.getNick(); };
    nick.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') nick.blur(); };
    const code = $('ct-code') as HTMLInputElement;
    code.onkeydown = e => e.stopPropagation();
    $('ct-exp').onclick = async () => {
      const c = await save.exportCode();
      code.value = c;
      try { await navigator.clipboard.writeText(c); msg('Código copiado. Cole em outro aparelho em "Carregar código".'); }
      catch { code.select(); msg('Selecione o código no campo e copie.'); }
    };
    $('ct-file').onclick = async () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([await save.exportCode()], { type: 'text/plain' }));
      a.download = `relicario-save-${new Date().toISOString().slice(0, 10)}.txt`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      msg('Arquivo baixado.');
    };
    const load = async (t: string) => {
      if (!t.trim()) { msg('Cole um código primeiro.'); return; }
      if (await save.importCode(t)) { msg('Progresso carregado.'); code.value = ''; nick.value = save.getNick(); }
      else msg('Esse código não é um save do Relicário.');
    };
    $('ct-imp').onclick = () => void load(code.value);
    ($('ct-up') as HTMLInputElement).onchange = async e => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) await load(await f.text()); };
    $('ct-back').onclick = () => { stop(); onBack(); };
    $('ct-priv').onclick = () => { stop(); privacy(() => open(onBack)); };
    if (inAcc) {
      $('ct-out').onclick = () => void cloud.signOut();
      $('ct-del').onclick = async () => {
        if (!confirmDel) { confirmDel = true; draw(); return; }
        confirmDel = false;
        await cloud.deleteAccount();
      };
    } else if (cloud.cloudAvailable()) $('ct-in').onclick = () => void cloud.signIn();
  };
  let last = cloud.cloudState();
  const stop = cloud.watchCloud(s => {
    // só redesenha quando muda de "dentro" para "fora" da conta; no resto troca o texto
    const inNow = s.status !== 'off' && s.status !== 'out', inBefore = last.status !== 'off' && last.status !== 'out';
    const st = document.getElementById('ct-st');
    if (inNow !== inBefore || !st || s.status === 'busy' || last.status === 'busy') draw();
    else { st.textContent = s.msg; st.className = `ct-st ${s.status}`; }
    last = s;
  });
  draw();
}

export function privacy(onBack: () => void) {
  show(`<div class="eyebrow">Privacidade</div>
    <div class="ct-priv">
      <p>O Relicário pode ser jogado inteiro sem conta. Nesse caso, o progresso fica só neste navegador e não é enviado a lugar nenhum.</p>
      <p>Se você entrar com o Google, guardamos apenas o necessário para salvar o progresso na nuvem: o identificador da conta, o seu apelido e o save do jogo (perfil, recorde e jornada). O login é feito pelo Google por meio do Firebase, que também guarda o e-mail da conta. Não usamos esses dados para anúncios nem os compartilhamos.</p>
      <p>No jogo em dupla, o outro jogador vê só o seu apelido, a classe e a escola.</p>
      <p>Você pode apagar tudo a qualquer momento em Conta e save, no botão "Apagar conta". O save some da nuvem na hora.</p>
    </div>
    <div class="ct-foot"><span></span><span></span><button class="btn" id="pv-back">Voltar</button></div>`);
  $('pv-back').onclick = onBack;
}
