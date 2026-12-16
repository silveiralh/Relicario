import { fill } from './movimento';
// Modo leve (teste de desempenho): menos pixels, sombra mais simples, bloom menor e
// shaders compilados antes da luta. O painel de teste só aparece abrindo o jogo com #teste no
// endereço (ou VITE_TESTE=1 no build); o botão dele liga/desliga e fica salvo no navegador.
// Quem nunca abriu com #teste joga exatamente como antes.
const KEY = 'magoquest.leve';
/** Volta tudo ao normal: abrir com #normal apaga a escolha. */
if (/normal/.test(location.hash)) { try { localStorage.removeItem(KEY); } catch { /* */ } }
const read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const LEVE = read();
// com o modo leve ligado o painel sempre aparece, para dar para desligar
export const TESTE = !!import.meta.env.VITE_TESTE || /teste/.test(location.hash) || LEVE;
export function setLeve(on: boolean) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* sem armazenamento */ } location.reload(); }

/** Painel pequeno no topo: FPS, pior quadro e o botão do modo leve. */
export function perfPanel() {
  if (!TESTE) return () => {};
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:9999;display:flex;gap:8px;align-items:center;'
    + 'background:rgba(10,8,24,.78);color:#fff;font:600 12px system-ui;padding:5px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.18);pointer-events:auto';
  const tx = document.createElement('span'); tx.textContent = '…';
  const bt = document.createElement('button');
  bt.textContent = LEVE ? 'Modo leve: LIGADO' : 'Modo leve: desligado';
  bt.style.cssText = `font:600 12px system-ui;border-radius:999px;border:0;padding:4px 10px;cursor:pointer;background:${LEVE ? '#3fe08a' : '#ff9a3c'};color:#111`;
  bt.addEventListener('pointerdown', e => { e.stopPropagation(); setLeve(!LEVE); });
  el.append(tx, bt); document.body.appendChild(el);
  let acc = 0, n = 0, worst = 0, last = performance.now();
  return () => {
    const now = performance.now(), ms = now - last; last = now;
    acc += ms; n++; worst = Math.max(worst, ms);
    if (acc >= 1000) { tx.textContent = `${Math.round(n * 1000 / acc)} FPS · pior quadro ${Math.round(worst)} ms`; acc = 0; n = 0; worst = 0; }
  };
}

/** Véu de "preparando" por cima do jogo enquanto a fase aquece (texturas, shaders, efeitos). */
export function prepOverlay(title: string): { set: (k: number, msg?: string) => void; done: () => void } {
  const el = document.createElement('div');
  el.className = 'prep';
  el.innerHTML = `<div class="prep-in"><div class="prep-t"></div><div class="prep-bar"><i></i></div><div class="prep-s">Preparando as magias…</div></div>`;
  (el.querySelector('.prep-t') as HTMLElement).textContent = title;
  document.body.appendChild(el);
  const bar = el.querySelector('.prep-bar i') as HTMLElement, sub = el.querySelector('.prep-s') as HTMLElement;
  return {
    set: (k, msg) => { fill(bar, k); if (msg) sub.textContent = msg; },
    done: () => { el.classList.add('out'); setTimeout(() => el.remove(), 380); },
  };
}
export const nextFrame = () => new Promise<void>(r => requestAnimationFrame(() => r()));
