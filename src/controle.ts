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
  a: 'Digit1', x: 'Digit2', y: 'Digit3', b: 'Digit4',
  lt: 'Space',
  lb: 'KeyQ', rb: 'KeyE', r3: 'KeyR',
  start: 'Escape', select: 'KeyG',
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
