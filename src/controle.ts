// Controle de PS5 (DualSense), PS4 e Xbox pela Gamepad API do navegador.
// Lê o controle a cada quadro e transforma os botões nas mesmas teclas do teclado,
// assim todo o jogo (golpes, relíquias, pausa, menus) funciona sem caminho novo.
// Os analógicos entram direto: andar (esquerdo) e mirar (direito).

export type PadKind = 'ps' | 'xbox';
export type Btn = 'a' | 'b' | 'x' | 'y' | 'lb' | 'rb' | 'lt' | 'rt' | 'select' | 'start' | 'l3' | 'r3' | 'up' | 'down' | 'left' | 'right' | 'home' | 'pad';

/** Mapeamento padrão do navegador (Chrome/Edge com DualSense ou Xbox, Firefox com Xbox). */
const STD: Btn[] = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'select', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right', 'home', 'pad'];
/** DualSense/DS4 sem mapeamento (leitura crua, comum no Firefox): □ ✕ ○ △ ... e direcional num eixo. */
const SONY_RAW: Btn[] = ['x', 'a', 'b', 'y', 'lb', 'rb', 'lt', 'rt', 'select', 'start', 'l3', 'r3', 'home', 'pad'];

export interface PadRead {
  down: Set<Btn>;
  lx: number; ly: number; rx: number; ry: number;
  lt: number; rt: number;
}

const DEAD = 0.2;
/** Zona morta circular: abaixo dela é zero, acima cresce de 0 a 1. */
function stick(x: number, y: number): [number, number] {
  const m = Math.hypot(x, y);
  if (m < DEAD) return [0, 0];
  const k = Math.min(1, (m - DEAD) / (1 - DEAD)) / m;
  return [x * k, y * k];
}

export function kindOf(id: string): PadKind {
  const s = id.toLowerCase();
  // Sony = vendor 054c; DS4Windows e Steam fazem o PS5 aparecer como Xbox (e aí os símbolos de Xbox estão certos)
  if (s.includes('054c') || s.includes('dualsense') || s.includes('dualshock') || s.includes('playstation') || s.includes('wireless controller')) return 'ps';
  return 'xbox';
}

function readPad(g: Gamepad): PadRead {
  const down = new Set<Btn>();
  const raw = g.mapping !== 'standard' && kindOf(g.id) === 'ps';
  const names = raw ? SONY_RAW : STD;
  g.buttons.forEach((b, i) => { const n = names[i]; if (n && (b.pressed || b.value > 0.5)) down.add(n); });
  let lt = g.buttons[6]?.value ?? 0, rt = g.buttons[7]?.value ?? 0;
  const ax = g.axes;
  let lx = ax[0] ?? 0, ly = ax[1] ?? 0, rx = ax[2] ?? 0, ry = ax[3] ?? 0;
  if (raw) {
    ry = ax[5] ?? 0;
    // gatilhos analógicos nos eixos 3 e 4 (de -1 a 1)
    if (ax.length > 4) { lt = Math.max(lt, ((ax[3] ?? -1) + 1) / 2); rt = Math.max(rt, ((ax[4] ?? -1) + 1) / 2); }
    // direcional como "chapéu" no eixo 9: -1 = cima, depois de 2/7 em 2/7 no sentido do relógio; parado > 1
    const h = ax[9];
    if (h !== undefined && h <= 1.01) {
      const k = Math.round((h + 1) * 3.5) % 8;
      if (k === 7 || k === 0 || k === 1) down.add('up');
      if (k >= 1 && k <= 3) down.add('right');
      if (k >= 3 && k <= 5) down.add('down');
      if (k >= 5 && k <= 7) down.add('left');
    }
  }
  if (lt > 0.35) down.add('lt');
  if (rt > 0.35) down.add('rt');
  [lx, ly] = stick(lx, ly);
  [rx, ry] = stick(rx, ry);
  return { down, lx, ly, rx, ry, lt, rt };
}

export interface PadEvents {
  /** Controle ligado ou desligado (nome simplificado para o aviso). */
  onConnect?: (kind: PadKind, on: boolean) => void;
  /** O jogador passou a usar o controle (true) ou voltou ao teclado/mouse/toque (false). */
  onActive?: (on: boolean) => void;
}

export class Controle {
  /** Último controle que apertou algo: é ele que comanda esta janela. */
  private idx = -1;
  private prev = new Set<Btn>();
  /** Estado lido neste quadro (null sem controle). */
  cur: PadRead | null = null;
  /** Botões que acabaram de ser apertados / soltos neste quadro. */
  pressed = new Set<Btn>();
  released = new Set<Btn>();
  kind: PadKind = 'xbox';
  /** true enquanto o controle é a última coisa que o jogador usou. */
  active = false;
  /** Avisados quando active muda (dicas na tela). */
  onActiveChange: (() => void)[] = [];

  constructor(private ev: PadEvents = {}) {
    if (!('getGamepads' in navigator)) return;
    addEventListener('gamepadconnected', e => {
      const g = (e as GamepadEvent).gamepad;
      ev.onConnect?.(kindOf(g.id), true);
    });
    addEventListener('gamepaddisconnected', e => {
      const g = (e as GamepadEvent).gamepad;
      if (g.index !== this.idx) return;
      this.idx = -1; this.cur = null;
      this.releaseAll();
      this.setActive(false);
      ev.onConnect?.(kindOf(g.id), false);
    });
    // teclado, mouse ou toque de verdade (não os eventos que o próprio controle gera) devolvem as dicas de teclado
    const back = (e: Event) => { if (e.isTrusted) this.setActive(false); };
    addEventListener('keydown', back, true);
    addEventListener('pointerdown', back, true);
    addEventListener('mousemove', e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 3) back(e); }, true);
  }

  private setActive(on: boolean) {
    if (this.active === on) return;
    this.active = on;
    document.body.classList.toggle('pad', on);
    document.body.dataset.pad = on ? this.kind : '';
    this.ev.onActive?.(on);
    for (const f of this.onActiveChange) f();
  }

  private releaseAll() {
    for (const b of this.prev) this.released.add(b);
    this.prev = new Set();
  }

  /** Lê os controles. Chamar uma vez por quadro, antes de usar pressed/released/cur. */
  poll() {
    this.pressed.clear(); this.released.clear();
    const list = navigator.getGamepads?.() ?? [];
    // o primeiro controle que apertar algo com esta janela em foco vira o dela e fica com ela
    // (dupla com duas janelas no mesmo PC: clique numa janela e aperte um controle, depois na outra com o outro)
    if (this.idx < 0 || !list[this.idx]?.connected) {
      this.idx = -1; this.prev = new Set();
      if (document.hasFocus()) for (const g of list) {
        if (g?.connected && readPad(g).down.size) { this.idx = g.index; this.kind = kindOf(g.id); break; }
      }
    }
    const g = this.idx >= 0 ? list[this.idx] : null;
    if (!g || !g.connected) { this.cur = null; return; }
    const r = readPad(g);
    this.cur = r;
    for (const b of r.down) if (!this.prev.has(b)) this.pressed.add(b);
    for (const b of this.prev) if (!r.down.has(b)) this.released.add(b);
    this.prev = r.down;
    if (this.pressed.size || Math.hypot(r.lx, r.ly) > 0.5 || Math.hypot(r.rx, r.ry) > 0.5) this.setActive(true);
  }

  /** Vibra o controle (quando o navegador deixa). */
  rumble(strong: number, weak: number, ms: number) {
    const g = this.idx >= 0 ? navigator.getGamepads?.()[this.idx] : null;
    const v = (g as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, p: object) => Promise<unknown> } }) | null)?.vibrationActuator;
    v?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
  }
}

/** Símbolo de cada botão no controle usado (para as dicas na tela). */
export function glyph(b: Btn, kind: PadKind): string {
  const ps: Partial<Record<Btn, string>> = { a: '✕', b: '○', x: '□', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', l3: 'L3', r3: 'R3', select: 'Create', start: 'Options' };
  const xb: Partial<Record<Btn, string>> = { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', l3: 'LS', r3: 'RS', select: 'View', start: 'Menu' };
  return (kind === 'ps' ? ps : xb)[b] ?? b.toUpperCase();
}

/** Botão do controle → tecla do jogo (durante a fase). As relíquias seguem a ordem Q, E, R. */
export const PLAY_KEYS: Partial<Record<Btn, string>> = {
  // gatilhos e ombros = golpes (R1 1, R2 2, L1 3, L2 cura); ✕/A esquiva; ○/B, □/X e △/Y = relíquias Q, E e R.
  // A magia básica sai com o analógico direito (mirar já ataca), como nos jogos de dois analógicos.
  rb: 'Digit1', rt: 'Digit2', lb: 'Digit3', lt: 'Digit4',
  a: 'Space',
  b: 'KeyQ', x: 'KeyE', y: 'KeyR',
  start: 'Escape', select: 'KeyG', l3: 'KeyB', // L3: troca o nível dos bonecos no treino
};

/** Tecla do jogo → botão do controle (para trocar a dica da tecla pelo símbolo). */
export function btnForKey(code: string): Btn | null {
  for (const [b, c] of Object.entries(PLAY_KEYS)) if (c === code) return b as Btn;
  return null;
}

/** Simula a tecla para os ouvintes de teclado já existentes. */
export function sendKey(code: string, down: boolean) {
  const key = code.startsWith('Digit') ? code.slice(5) : code.startsWith('Key') ? code.slice(3).toLowerCase() : code === 'Space' ? ' ' : code;
  dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key, bubbles: true, cancelable: true }));
}
export function tapKey(code: string) { sendKey(code, true); sendKey(code, false); }

// ---------------- telas e menus ----------------
import { back as navBack } from './nav';
const FOCUSABLE = 'button:not([disabled]), .card, .node, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
/** Botão principal de cada tela: onde o destaque começa. */
const PRIMARY = '#ld-start, #sc-ok, #ok, #go, #retry, .hub-nav .nav-btn.sel, .sel, .btn:not(.ghost)';
const BACK = '#sc-back, #opt-back, #close, [data-back]';

function visible(el: HTMLElement) {
  if (!el.isConnected) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false;
  const st = getComputedStyle(el);
  return st.visibility !== 'hidden' && st.pointerEvents !== 'none' && Number(st.opacity) > 0.05;
}

/** Tecla do teclado → botão do controle, para trocar as dicas das telas. */
const KEY_BTN: Record<string, Btn> = { '1': 'rb', '2': 'rt', '3': 'lb', '4': 'lt', Q: 'b', E: 'x', R: 'y', 'Espaço': 'a', Enter: 'a', Tab: 'select', Esc: 'start' };

/**
 * Navegação das telas com o controle: direcional/analógico move um destaque dourado entre
 * botões e cartas (pelo mais próximo naquela direção), ✕/A confirma, ○/B volta.
 */
export class PadMenu {
  private el: HTMLElement | null = null;
  private dir = '';
  private next = 0;
  private obs: MutationObserver | null = null;

  constructor(private c: Controle) {
    nav = this;
    const scr = document.getElementById('screen');
    if (scr) {
      this.obs = new MutationObserver(() => this.glyphs());
      this.obs.observe(scr, { childList: true, subtree: true });
    }
    c.onActiveChange.push(() => { this.glyphs(); if (!c.active) this.mark(null); });
  }

  private root() { return document.querySelector<HTMLElement>('#screen.on'); }

  private items(root: HTMLElement) { return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(visible); }

  private lastAt = -1;
  private lastLen = 0;
  private mark(el: HTMLElement | null, list?: HTMLElement[]) {
    if (this.el && this.el !== el) this.el.classList.remove('pad-foco');
    this.el = el;
    if (list && el) { this.lastAt = list.indexOf(el); this.lastLen = list.length; }
    if (!el) { this.lastAt = -1; return; }
    if (el.classList.contains('pad-foco')) return;
    el.classList.add('pad-foco');
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    // o menu inicial tem a própria seleção (passar o mouse): acompanha o destaque
    el.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
  }

  /** Destaque atual (ou o botão principal, se a tela mudou). */
  private current(root: HTMLElement, list: HTMLElement[]) {
    if (this.el && list.includes(this.el)) return this.el;
    // a tela se redesenhou: fica no mesmo botão (mesmo id, ou mesma posição na lista)
    if (this.el && this.lastAt >= 0) {
      const same = (this.el.id && list.find(e => e.id === this.el!.id)) || list[Math.min(this.lastAt, list.length - 1)];
      if (same && this.lastLen === list.length) { this.mark(same, list); return same; }
    }
    const p = Array.from(root.querySelectorAll<HTMLElement>(PRIMARY)).find(e => list.includes(e)) ?? list[0] ?? null;
    this.mark(p, list);
    return p;
  }

  private move(dx: number, dy: number, root: HTMLElement, list: HTMLElement[]) {
    const cur = this.current(root, list);
    if (!cur) return;
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best: HTMLElement | null = null, bs = Infinity;
    for (const e of list) {
      if (e === cur || cur.contains(e) || e.contains(cur)) continue;
      const r = e.getBoundingClientRect();
      // ponto do outro mais perto do centro atual (cartas grandes não perdem para botões pequenos)
      const px = Math.max(r.left, Math.min(ax, r.right)), py = Math.max(r.top, Math.min(ay, r.bottom));
      const vx = (dx ? r.left + r.width / 2 : px) - ax, vy = (dy ? r.top + r.height / 2 : py) - ay;
      const along = vx * dx + vy * dy;
      if (along <= 4) continue;
      const score = along + Math.abs(vx * dy - vy * dx) * 2.5;
      if (score < bs) { bs = score; best = e; }
    }
    if (best) { this.mark(best, list); uiHover?.(); }
  }

  /** Chamar a cada quadro com uma tela aberta. */
  tick(paused: boolean) {
    const c = this.c, g = c.cur, root = this.root();
    if (!g || !root) { this.dir = ''; return; }
    const stale = !this.el || !this.el.isConnected || !root.contains(this.el);
    if (!c.pressed.size && !c.released.size && !g.lx && !g.ly && !g.ry && !this.dir && !(c.active && stale)) return;
    const list = this.items(root);
    if (c.active) this.current(root, list);
    // direção: direcional ou analógico esquerdo, com repetição ao segurar
    let d = '';
    if (g.down.has('up') || g.ly < -0.6) d = 'u';
    else if (g.down.has('down') || g.ly > 0.6) d = 'd';
    else if (g.down.has('left') || g.lx < -0.6) d = 'l';
    else if (g.down.has('right') || g.lx > 0.6) d = 'r';
    const now = performance.now();
    if (d && (d !== this.dir || now >= this.next)) {
      this.next = now + (d !== this.dir ? 380 : 130);
      this.move(d === 'l' ? -1 : d === 'r' ? 1 : 0, d === 'u' ? -1 : d === 'd' ? 1 : 0, root, list);
    }
    this.dir = d;
    // analógico direito rola o painel
    if (Math.abs(g.ry) > 0.2) {
      let s: HTMLElement | null = this.el;
      while (s && s !== document.body && !(s.scrollHeight > s.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
      if (s && s !== document.body) s.scrollTop += g.ry * 14;
    }
    if (c.pressed.has('a')) this.activate();
    if (c.pressed.has('b')) this.back();
    if (c.pressed.has('start') && paused) tapKey('Escape');
    if (c.pressed.has('select')) tapKey('Tab'); // fecha o grimório
  }

  /** Move o destaque para o botão mais próximo na direção (dx, dy de -1 a 1). Serve também às setas do teclado. */
  moveFocus(dx: number, dy: number, from?: HTMLElement | null) {
    const root = this.root();
    if (!root) return;
    const list = this.items(root);
    // teclado: parte do elemento com foco (o Tab pode ter levado para outro lugar)
    if (from && list.includes(from) && from !== this.el) this.mark(from, list);
    this.move(dx, dy, root, list);
  }

  /** Aperta o botão destacado (ou Enter, se nada estiver destacado). */
  activate() {
    const root = this.root();
    const el = root ? this.current(root, this.items(root)) : null;
    if (el) { if (el.matches('input, textarea, select')) el.focus(); else el.click(); }
    else tapKey('Enter');
  }

  /** Volta: a ação de voltar da tela (nav.ts); sem ela, botão de voltar/fechar da tela, senão Esc. */
  back() {
    if (navBack()) return;
    const root = this.root();
    if (!root) return;
    const back = Array.from(root.querySelectorAll<HTMLElement>(BACK)).find(visible)
      ?? this.items(root).find(e => /^(voltar|fechar|cancelar)\b/i.test(e.textContent?.trim() ?? ''));
    if (back) back.click(); else tapKey('Escape');
  }

  /** Troca as teclas escritas nas telas pelos símbolos do controle (e volta ao largar o controle). */
  glyphs() {
    const scr = document.getElementById('screen');
    if (!scr) return;
    this.obs?.disconnect();
    // só onde a tecla é um botão do jogo (golpes do herói, Enter/Tab dos botões); números de escolha somem pelo CSS
    for (const k of Array.from(scr.querySelectorAll<HTMLElement>('.slot kbd, .keychip kbd, .btn .kbd, .wm-go kbd, .wm-sock kbd'))) {
      const orig = k.dataset.k ?? k.textContent?.trim() ?? '';
      const b = KEY_BTN[orig];
      if (!b) continue;
      k.dataset.k = orig;
      const t = this.c.active ? glyph(b, this.c.kind) : orig;
      if (k.textContent !== t) k.textContent = t;
    }
    this.obs?.observe(scr, { childList: true, subtree: true });
  }
}

let uiHover: (() => void) | null = null;
/** Som de passar por um botão (o mesmo do mouse). */
export function setHoverSound(f: () => void) { uiHover = f; }

let nav: PadMenu | null = null;
/** Navegação das telas (a mesma do controle), para o teclado usar também. */
export function menuNav() { return nav; }
