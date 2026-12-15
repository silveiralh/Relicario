// Tela "Conta e save": login com Google (save na nuvem), apelido do jogo em dupla,
// código para exportar/importar o progresso e a página de privacidade.
import * as cloud from './cloud/cloud';
import * as save from './save';

const $ = (id: string) => document.getElementById(id)!;
const screen = () => $('screen');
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
  el.innerHTML = `<div class="panel conta nick-box">
    <div class="eyebrow">Conta criada</div>
    <p class="opt-hint">Escolha o apelido que o outro mago vê no jogo em dupla. Dá para trocar depois em Conta e save.</p>
    <input id="nm-in" maxlength="${save.NICK_MAX}" placeholder="Seu apelido" value="${esc(save.getNick())}" autocomplete="nickname">
    <div class="actions"><button class="btn" id="nm-ok">Salvar apelido</button></div></div>`;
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
      <div class="opt-sec">Conta</div>
      <p class="ct-who">Conectado como <b>${esc(st.name)}</b></p>
      <p class="ct-st ${st.status}" id="ct-st">${esc(st.msg)}</p>
      <div class="actions"><button class="btn ghost" id="ct-out">Sair da conta</button><button class="btn ghost danger" id="ct-del">${confirmDel ? 'Toque de novo para apagar' : 'Apagar conta'}</button></div>
      <p class="opt-hint">Apagar a conta tira o save da nuvem. O progresso deste aparelho continua aqui.</p>` : `
      <div class="opt-sec">Conta</div>
      <p class="opt-hint">Entre com o Google para guardar o progresso na nuvem e continuar em outro celular ou computador. É opcional e grátis.</p>
      <div class="actions"><button class="btn" id="ct-in"${st.status === 'busy' ? ' disabled' : ''}>Entrar com Google</button></div>
      ${st.msg ? `<p class="ct-st">${esc(st.msg)}</p>` : ''}`;
    show(`<div class="eyebrow">Conta e save</div>
      ${acc}
      <div class="opt-sec">Apelido no jogo em dupla</div>
      <div class="ct-row"><input id="ct-nick" maxlength="${save.NICK_MAX}" placeholder="Seu apelido" value="${esc(save.getNick())}" autocomplete="nickname"></div>
      <div class="opt-sec">Código do save</div>
      <p class="opt-hint">Copie o código e cole em outro aparelho para levar o progresso, sem precisar de conta.</p>
      <div class="actions"><button class="btn ghost" id="ct-exp">Copiar código</button><button class="btn ghost" id="ct-file">Baixar arquivo</button></div>
      <textarea id="ct-code" rows="3" spellcheck="false" placeholder="Cole aqui um código de save"></textarea>
      <div class="actions"><button class="btn ghost" id="ct-imp">Carregar código</button><label class="btn ghost" for="ct-up">Abrir arquivo</label><input type="file" id="ct-up" accept=".txt,text/plain" hidden></div>
      <p class="ct-st" id="ct-msg"></p>
      <div class="actions"><button class="btn" id="ct-back">Voltar</button><button class="btn ghost" id="ct-priv">Privacidade</button></div>`);

    const msg = (t: string) => { $('ct-msg').textContent = t; };
    const nick = $('ct-nick') as HTMLInputElement;
    nick.onchange = () => { cloud.renameNick(nick.value); nick.value = save.getNick(); };
    nick.onkeydown = e => e.stopPropagation();
    const code = $('ct-code') as HTMLTextAreaElement;
    code.onkeydown = e => e.stopPropagation();
    $('ct-exp').onclick = async () => {
      const c = await save.exportCode();
      code.value = c;
      try { await navigator.clipboard.writeText(c); msg('Código copiado. Cole em outro aparelho em "Carregar código".'); }
      catch { code.select(); msg('Selecione o código acima e copie.'); }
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
      if (await save.importCode(t)) { msg('Progresso carregado e juntado com o deste aparelho.'); code.value = ''; nick.value = save.getNick(); }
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
    <div class="actions"><button class="btn" id="pv-back">Voltar</button></div>`);
  $('pv-back').onclick = onBack;
}
