// Navegação única das telas: toda tela que não é a raiz (menu principal ou a fase em jogo)
// registra para onde "voltar" leva. Quatro caminhos chamam a mesma ação:
//   botão "‹ <destino>" no canto de cima à esquerda, Esc, ○/B do controle e o voltar do navegador
//   (gesto de voltar do Android, botão voltar do mouse).
// Assim nenhuma tela fica sem saída e todas voltam do mesmo jeito.

export interface BackAction {
  /** Para onde volta, dito no botão: "Menu", "Pausa", "Mapa"... */
  to: string;
  go: () => void;
}

let cur: BackAction | null = null;
let fallback: (() => boolean) | null = null;
let guarded = false;

const btn = () => {
  let b = document.getElementById('nav-back') as HTMLButtonElement | null;
  if (!b) {
    b = document.createElement('button');
    b.id = 'nav-back';
    b.className = 'nav-back hidden';
    b.type = 'button';
    b.addEventListener('click', e => { e.stopPropagation(); back(); });
    document.body.appendChild(b);
  }
  return b;
};

function paint() {
  const b = btn();
  b.classList.toggle('hidden', !cur);
  document.body.classList.toggle('nav-on', !!cur);
  if (!cur) return;
  const touch = document.body.classList.contains('touch');
  // dica da tecla: Esc no teclado; com controle o CSS troca por ○ (PlayStation) ou B (Xbox)
  b.innerHTML = `<span class="nb-ar" aria-hidden="true">‹</span><span class="nb-tx">${cur.to}</span>${touch ? '' : '<kbd class="nb-k" aria-hidden="true">Esc</kbd>'}<kbd class="nb-pad" aria-hidden="true"></kbd>`;
  b.setAttribute('aria-label', `Voltar: ${cur.to}`);
}

/** Uma entrada extra no histórico do navegador: o gesto de voltar cai aqui em vez de sair do jogo. */
function guard() {
  if (guarded) return;
  try { history.pushState({ relicario: 1 }, ''); guarded = true; } catch { /* sem histórico (iframe bloqueado) */ }
}

/** A tela aberta diz para onde volta. Chamar depois de desenhar a tela. */
export function setBack(to: string, go: () => void) {
  cur = { to, go };
  paint();
  guard();
}

/** Tela raiz ou escolha obrigatória (sem voltar). */
export function clearBack() {
  cur = null;
  paint();
}

export function hasBack() { return !!cur; }

/** Volta um passo. Retorna false quando a tela atual não tem para onde voltar. */
export function back(): boolean {
  if (!cur) return false;
  const a = cur;
  cur = null;
  paint();
  a.go();
  return true;
}

/** O que fazer com o voltar quando não há tela aberta (na fase: pausar). Retorna false na raiz (menu). */
export function setFallback(fn: (() => boolean) | null) { fallback = fn; }

// Esc: antes de qualquer outro ouvinte, para a tela aberta não fechar e pausar ao mesmo tempo
window.addEventListener('keydown', e => {
  if (e.code !== 'Escape' || e.repeat) return;
  const t = e.target as HTMLElement | null;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') && (t as HTMLInputElement).value) {
    // primeiro Esc num campo com texto só tira o foco (padrão dos formulários)
    t.blur(); e.preventDefault(); e.stopImmediatePropagation(); return;
  }
  if (!cur) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  back();
}, true);

// voltar do navegador / gesto do Android
window.addEventListener('popstate', () => {
  guarded = false;
  const handled = cur ? back() : !!fallback?.();
  // ainda há para onde voltar (ou estamos jogando): mantém a proteção; no menu, o próximo voltar sai
  if (handled) guard();
});

// ---------- foco ----------
const FOCUSABLE = 'button:not([disabled]):not(.hidden), [role="button"][tabindex], input:not([type=hidden]):not([disabled]), select, [tabindex="0"]';

/** Há um botão/campo com foco: Enter e Espaço já são dele (o navegador clica), atalhos globais devem esperar. */
export function focusedControl() {
  const a = document.activeElement as HTMLElement | null;
  return !!a && a !== document.body && a.matches(FOCUSABLE);
}

/** Põe o foco no primeiro controle útil da tela (o principal, se houver). Só aparece para quem usa teclado. */
export function focusFirst(root: Element | null = document.getElementById('screen')) {
  if (!root) return;
  const want = root.querySelector<HTMLElement>('[data-autofocus], .btn:not(.ghost):not([disabled]), .nav-btn.primary') ?? root.querySelector<HTMLElement>(FOCUSABLE);
  // sem rolar a página e sem abrir o teclado do celular
  if (want && want.tagName !== 'INPUT') want.focus({ preventScroll: true });
}

/** Marca a camada de tela como diálogo para leitores de tela, com o título que ela tiver. */
export function markDialog(label: string) {
  const s = document.getElementById('screen');
  if (!s) return;
  s.setAttribute('role', 'dialog');
  s.setAttribute('aria-modal', 'true');
  s.setAttribute('aria-label', label);
}
