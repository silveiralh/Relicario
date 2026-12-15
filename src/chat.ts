// Chat de texto do jogo em dupla. As mensagens vão pelo mesmo canal direto da sala (WebRTC),
// sem servidor. Tudo que vem do outro navegador entra na tela só como texto (textContent),
// nunca como HTML.
import { icon } from './icons';
import { CHAT_MAX, cleanChat } from './nick';

/** Frases rápidas: um toque e já vai (bom no celular, sem abrir o teclado). */
export const QUICK = ['Oi!', 'Vem cá', 'Me ajuda!', 'Cuidado!', 'Vou subir', 'Boa!', 'Espera'];

const SHOW_MS = 6000; // quanto tempo uma mensagem nova fica na tela
const KEEP = 30; // quantas ficam guardadas para quando o chat abre

type Line = { who: string; text: string; mine: boolean; at: number };

let sendFn: ((text: string) => void) | null = null;
let onOpenChange: (open: boolean) => void = () => {};
const lines: Line[] = [];
let isOpen = false;
let feed: HTMLElement | null = null;
let box: HTMLElement | null = null;
let btn: HTMLElement | null = null;
let tag: HTMLElement | null = null;
let bubbleT = 0;
let unread = 0;
// limite para quem recebe: no máximo 6 mensagens a cada 4 s (o resto é descartado)
let recv: number[] = [];

const el = (html: string) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as HTMLElement; };

function build() {
  if (feed) return;
  feed = el(`<div id="chat-feed" class="chat-feed" aria-live="polite"></div>`);
  document.body.appendChild(feed);
  btn = el(`<button id="btn-chat" class="chat-btn" aria-label="Chat"><span class="cb-ic">${icon('chat', 20)}</span><b class="cb-n"></b></button>`);
  btn.addEventListener('pointerdown', e => e.stopPropagation());
  btn.addEventListener('click', e => { e.stopPropagation(); if (isOpen) close(); else open(); });
  document.getElementById('hud')?.appendChild(btn);
  box = el(`<form id="chat-box" class="chat-box glass" autocomplete="off">
      <div class="cx-row">
        <input id="chat-input" type="text" maxlength="${CHAT_MAX}" enterkeyhint="send" autocomplete="off" autocorrect="on" spellcheck="false" placeholder="Mensagem para o parceiro" />
        <button type="submit" class="btn cx-send" aria-label="Enviar">Enviar</button>
        <button type="button" class="btn ghost cx-x" aria-label="Fechar">${icon('x', 16)}</button>
      </div>
      <div class="cx-quick">${QUICK.map((q, i) => `<button type="button" class="cx-q" data-i="${i}">${q}</button>`).join('')}</div>
    </form>`);
  document.body.appendChild(box);
  const inp = box.querySelector('input') as HTMLInputElement;
  // as teclas do jogo (Espaço, Q, E, R, números, setas…) ficam presas ao campo de texto
  for (const t of ['keydown', 'keyup', 'keypress'] as const) inp.addEventListener(t, e => {
    e.stopPropagation();
    if (t === 'keydown' && (e as KeyboardEvent).key === 'Escape') { e.preventDefault(); close(); }
  });
  box.addEventListener('pointerdown', e => e.stopPropagation());
  box.addEventListener('submit', e => { e.preventDefault(); submit(inp.value); });
  (box.querySelector('.cx-x') as HTMLElement).onclick = () => close();
  box.querySelectorAll<HTMLElement>('.cx-q').forEach(b => { b.onclick = () => { submit(QUICK[+b.dataset.i!]); }; });
  tag = el(`<div id="ally-tag" class="ally-tag"><div class="at-bubble"></div><div class="at-nick"></div></div>`);
  document.body.appendChild(tag);
}

function submit(raw: string) {
  const text = cleanChat(raw);
  const inp = box?.querySelector('input') as HTMLInputElement | null;
  if (inp) inp.value = '';
  if (text && sendFn) sendFn(text);
  close();
}

/** Liga o chat (sala conectada) ou desliga (saiu da sala). */
export function enable(send: ((text: string) => void) | null, openChange?: (open: boolean) => void) {
  build();
  sendFn = send;
  if (openChange) onOpenChange = openChange;
  document.body.classList.toggle('chat-on', !!send);
  if (!send) {
    close();
    lines.length = 0; unread = 0; recv = [];
    feed!.innerHTML = '';
    allyTag(null);
  }
  badge();
}

export const opened = () => isOpen;
export const enabled = () => !!sendFn;

export function open() {
  if (!sendFn || isOpen) return;
  build();
  isOpen = true;
  unread = 0; badge();
  document.body.classList.add('chat-open');
  render();
  const inp = box!.querySelector('input') as HTMLInputElement;
  // no celular o teclado só sobe com foco dentro do toque; no PC o foco vem na hora
  inp.focus({ preventScroll: true });
  onOpenChange(true);
}

export function close() {
  if (!isOpen) return;
  isOpen = false;
  document.body.classList.remove('chat-open');
  const inp = box?.querySelector('input') as HTMLInputElement | null;
  inp?.blur();
  window.scrollTo(0, 0); // o teclado do celular às vezes deixa a página rolada
  render();
  onOpenChange(false);
}

/** Mensagem nova (minha ou do parceiro). Devolve false se foi descartada pelo limite. */
export function add(who: string, raw: unknown, mine: boolean): boolean {
  const text = cleanChat(raw);
  if (!text) return false;
  const now = performance.now();
  if (!mine) {
    recv = recv.filter(t => now - t < 4000);
    if (recv.length >= 6) return false;
    recv.push(now);
  }
  lines.push({ who, text, mine, at: now });
  if (lines.length > KEEP) lines.shift();
  if (!mine) { bubble(text); if (!isOpen) { unread++; badge(); } }
  render();
  return true;
}

function badge() {
  if (!btn) return;
  const n = btn.querySelector('.cb-n') as HTMLElement;
  n.textContent = unread ? String(Math.min(9, unread)) : '';
  btn.classList.toggle('has-new', unread > 0);
}

function render() {
  if (!feed) return;
  const now = performance.now();
  const show = isOpen ? lines.slice(-6) : lines.filter(l => now - l.at < SHOW_MS).slice(-4);
  feed.innerHTML = '';
  for (const l of show) {
    const row = document.createElement('div');
    row.className = 'cf-line' + (l.mine ? ' mine' : '');
    if (!isOpen) row.style.animationDelay = `${Math.max(0, SHOW_MS - 900 - (now - l.at))}ms`;
    const b = document.createElement('b'); b.textContent = l.who;
    const s = document.createElement('span'); s.textContent = l.text;
    row.append(b, s);
    feed.appendChild(row);
  }
  feed.classList.toggle('open', isOpen);
  if (!isOpen && show.length) { clearTimeout(renderT); renderT = window.setTimeout(render, SHOW_MS - (now - show[0].at) + 50); }
}
let renderT = 0;

function bubble(text: string) {
  if (!tag) return;
  const b = tag.querySelector('.at-bubble') as HTMLElement;
  b.textContent = text;
  tag.classList.add('talk');
  clearTimeout(bubbleT);
  bubbleT = window.setTimeout(() => tag?.classList.remove('talk'), 4000);
}

/** Nome (e balão da última fala) em cima do herói do parceiro; x/y em pixels da tela. */
export function allyTag(d: { nick: string; x: number; y: number } | null) {
  if (!tag) return;
  if (!d) { tag.classList.remove('on'); return; }
  const n = tag.querySelector('.at-nick') as HTMLElement;
  if (n.textContent !== d.nick) n.textContent = d.nick;
  tag.classList.add('on');
  tag.style.transform = `translate(${Math.round(d.x)}px, ${Math.round(d.y)}px) translate(-50%, -100%)`;
}
