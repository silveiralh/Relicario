// Cards de dica: conteúdo em src/data/dicas.json (para dica nova basta mexer lá).
// Três jeitos de ver, como nos roguelites (Hades, Dead Cells, Slay the Spire):
//  1. começo de fase: até 3 cards na primeira vez que se entra na fase; pula com Esc, B ou "Pular";
//  2. na hora certa: card pequeno que não pausa, na primeira vez que algo acontece (efeito, inimigo, puzzle...);
//  3. menu Dicas (menu inicial e pausa): todas as dicas por assunto, com "Novo" nas que ainda não foram vistas.
// Dica vista fica salva no perfil (navegador e conta); nas Opções dá para desligar as automáticas ou ver de novo.
import './dicas.css';
import data from './data/dicas.json';
import mec from './data/mecanicas.json';
import { medal } from './icons';
import { glyph, type PadKind, type Btn } from './controle';
import * as save from './save';
import * as nav from './nav';
import { THEMES, PREVIEW } from './progression';

export interface Dica { id: string; cat: string; icone: string; cor?: string; titulo: string; texto: string; quando?: string }
export interface Categoria { id: string; nome: string; icone: string }

// mecanicas.json (da frente de mapas/hordas) traz efeitos, hordas, perigos e puzzles: só entra o que já está no jogo
interface Mec { id: string; nome: string; noJogo: boolean; cor?: string; mapa?: string; texto?: string; dica?: string; perigo?: string; interacao?: string }
const M = mec as unknown as { efeitos: Mec[]; hordas: Mec[]; mapas: Mec[]; puzzles: Mec[] };
const ICON: Record<string, string> = {
  empurrao: 'wind', escuro: 'moon', dreno: 'heart-drop', veneno: 'droplets', queimar: 'flame', lento: 'snowflake', marca: 'target', encharcado: 'water-drop', choque: 'zap', atraso: 'stopwatch',
  patrulha: 'footprints', guarnicao: 'checked-shield', ninho: 'raise-skeleton', emboscada: 'wolf-trap', elite: 'spark-spirit', reforco: 'users',
  plates: 'puzzle', timed: 'timer-reset', sequence: 'pentacle', targets: 'crystal-ball', alavanca: 'git-fork', braseiros: 'small-fire', bloco: 'flat-hammer', dupla: 'two-shadows', parede: 'cracked-glass', mimico: 'gift',
};
const join = (...t: (string | undefined)[]) => t.filter(Boolean).join(' ');
const on = (l: Mec[] | undefined) => (l ?? []).filter(x => x.noJogo);
const FROM_MEC: Dica[] = [
  ...on(M.efeitos).map(x => ({ id: `efeito-${x.id}`, cat: 'efeitos', icone: ICON[x.id] ?? 'aura', cor: x.cor, titulo: x.nome, texto: join(x.mapa && x.mapa !== 'todos' ? `${x.mapa}:` : '', x.texto, x.dica), quando: `efeito:${x.id}` })),
  ...on(M.hordas).map(x => ({ id: `horda-${x.id}`, cat: 'hordas', icone: ICON[x.id] ?? 'users', titulo: x.nome, texto: join(x.texto, x.dica), quando: `horda:${x.id}` })),
  ...on(M.mapas).map(x => ({ id: `mapa-${x.id}`, cat: 'mapas', icone: 'aura', titulo: x.nome, texto: join(x.perigo, x.interacao) })),
  ...on(M.puzzles).map(x => ({ id: `pz-${x.id}`, cat: 'puzzles', icone: ICON[x.id] ?? 'puzzle', titulo: x.nome, texto: join(x.texto, x.dica), quando: `puzzle:${x.id}` })),
];
const ALL = [...(data.dicas as Dica[]), ...FROM_MEC];
const CATS = data.categorias as Categoria[];
// começo de cada fase: as dicas escolhidas em dicas.json + o perigo do mapa quando ele já estiver no jogo
const FASES: Record<string, string[]> = { ...(data.fases as Record<string, string[]>) };
for (const x of on(M.mapas)) FASES[x.nome] = [...(FASES[x.nome] ?? []).slice(0, 2), `mapa-${x.id}`];
const BY_ID = new Map(ALL.map(d => [d.id, d]));
const BY_WHEN = new Map(ALL.filter(d => d.quando).map(d => [d.quando!, d]));

/** Dicas de fases e relíquias ainda fora da versão lançada só aparecem na prévia. */
const HIDDEN = new Set<string>();
if (!PREVIEW) for (const t of THEMES) if (t.hidden) { for (const id of FASES[t.name] ?? []) HIDDEN.add(id); HIDDEN.add('rel-' + t.boss.relic); }
const visible = () => ALL.filter(d => !HIDDEN.has(d.id));

// ---------- teclas, botões do controle e botões de toque ----------
type Input = 'kb' | 'touch' | 'pad';
const inputNow = (): Input => document.body.classList.contains('pad') ? 'pad' : document.body.classList.contains('touch') ? 'touch' : 'kb';
const padKind = (): PadKind => (document.body.dataset.pad === 'ps' ? 'ps' : 'xbox');

const ACOES: Record<string, { kb: string[]; touch: string; pad?: Btn[]; padTx?: string }> = {
  andar: { kb: ['W', 'A', 'S', 'D'], touch: 'o analógico à esquerda', padTx: 'o analógico esquerdo' },
  magia: { kb: ['Clique'], touch: 'o botão grande', pad: ['rt'] },
  esquiva: { kb: ['Espaço'], touch: 'o botão Esquiva', pad: ['lt'] },
  nova: { kb: ['Q', 'E', 'R'], touch: 'o botão do Núcleo Estelar', pad: ['lb', 'rb', 'r3'] },
  golpes: { kb: ['1', '2', '3'], touch: 'os botões à esquerda do ataque', pad: ['a', 'x', 'y'] },
  cura: { kb: ['4'], touch: 'o botão de cura', pad: ['b'] },
  reliquias: { kb: ['Q', 'E', 'R'], touch: 'os botões em arco acima do ataque', pad: ['lb', 'rb', 'r3'] },
  grimorio: { kb: ['G'], touch: 'o livro no topo', pad: ['select'] },
  pausa: { kb: ['Esc'], touch: 'o botão de pausa', pad: ['start'] },
  mapa: { kb: ['Tab'], touch: 'um toque no minimapa' },
};
const keys = (k: string[], pad = false) => `<span class="dx-keys">${k.map(x => `<kbd${pad ? ' class="dx-pad"' : ''}>${x}</kbd>`).join('')}</span>`;

/** Troca {acao} pela tecla, pelo botão do controle ou pelo botão de toque que o jogador está usando agora. */
export function tipText(t: string, how: Input = inputNow()): string {
  // "o botão grande lança..." no começo da frase vira "O botão grande lança..."
  return t.replace(/(^|[.:!?]\s+)\{(\w+)\}/g, (_, pre: string, a: string) => pre + `{${a}}\u0001`).replace(/\{(\w+)\}/g, (_, a: string) => {
    const x = ACOES[a];
    if (!x) return a;
    if (how === 'pad' && x.pad) return keys(x.pad.map(b => glyph(b, padKind())), true);
    if (how === 'pad' && x.padTx) return `<b>${x.padTx}</b>`;
    if (how === 'touch') return `<b>${x.touch}</b>`;
    return keys(x.kb);
  }).replace(/(<b>)([a-zà-ú])([^<]*<\/b>)\u0001/g, (_, b: string, c: string, r: string) => b + c.toUpperCase() + r).replace(/\u0001/g, '');
}

const medalOf = (d: Dica, size: number) => `<span class="dx-med" style="--c:${d.cor ?? 'var(--gold)'}">${medal(d.icone, size)}</span>`;

// re-desenha o que estiver aberto quando o jogador troca teclado/toque/controle
let redraw: (() => void) | null = null;
new MutationObserver(() => redraw?.()).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-pad'] });

function layer(id: string) {
  let el = document.getElementById(id);
  if (!el) { el = document.createElement('div'); el.id = id; document.body.appendChild(el); }
  return el;
}

/** Teclas da tela aberta: chega antes do jogo (fase de captura) e não deixa o Esc abrir a pausa por trás. */
function grabKeys(fn: (code: string) => boolean) {
  const h = (e: KeyboardEvent) => { if (fn(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); } };
  window.addEventListener('keydown', h, true);
  return () => window.removeEventListener('keydown', h, true);
}

// ---------- 1. começo de fase ----------
/** true se há card novo para a fase (e as dicas estão ligadas). */
export function hasStageTips(stageName: string) {
  return !save.tipsOff() && (FASES[stageName] ?? []).some(id => BY_ID.has(id) && !save.seenTip(id));
}

/** Cards da primeira entrada na fase. Chama onDone ao terminar ou pular (na hora, se não há o que mostrar). */
export function stageIntro(stageName: string, onDone: () => void) {
  const list = (FASES[stageName] ?? []).filter(id => !save.seenTip(id)).map(id => BY_ID.get(id)!).filter(Boolean);
  if (save.tipsOff() || !list.length) { onDone(); return; }
  save.markTips(list.map(d => d.id)); // visto, mesmo pulando: não volta sozinho
  const el = layer('dicas');
  let i = 0;
  const draw = () => {
    const d = list[i], last = i === list.length - 1;
    el.innerHTML = `<div class="dx-card" role="dialog" aria-modal="true" aria-labelledby="dx-t" data-i="${i}">
      <div class="dx-top"><span class="eyebrow">Dica · ${stageName}</span>${list.length > 1 ? `<span class="dx-dots" aria-label="${i + 1} de ${list.length}">${list.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span>` : ''}</div>
      <div class="dx-body">${medalOf(d, 40)}<div class="dx-tx"><b id="dx-t">${d.titulo}</b><p>${tipText(d.texto)}</p></div></div>
      <div class="dx-foot">
        <button class="dx-off" id="dx-off">Não mostrar dicas</button>
        <span class="dx-btns">${list.length > 1 && !last ? `<button class="btn ghost sm" id="dx-skip">Pular${hint('Esc', 'b')}</button>` : ''}<button class="btn sm" id="dx-next">${last ? 'Jogar' : 'Próxima'}${hint('Enter', 'a')}</button></span>
      </div></div>`;
    (el.querySelector('#dx-next') as HTMLElement).onclick = next;
    (el.querySelector('#dx-skip') as HTMLElement | null)?.addEventListener('click', close);
    (el.querySelector('#dx-off') as HTMLElement).onclick = () => { save.setTipsOff(true); close(); };
    if (!document.body.classList.contains('touch')) (el.querySelector('#dx-next') as HTMLElement).focus({ preventScroll: true });
  };
  const next = () => { if (i < list.length - 1) { i++; draw(); } else close(); };
  const back = () => { if (i > 0) { i--; draw(); } };
  const release = grabKeys(c => {
    if (c === 'Enter' || c === 'Space' || c === 'ArrowRight' || c === 'KeyD') { next(); return true; }
    if (c === 'ArrowLeft' || c === 'KeyA') { back(); return true; }
    if (c === 'Escape') { close(); return true; }
    return c === 'Tab';
  });
  let done = false;
  function close() {
    if (done) return; done = true;
    release(); redraw = null;
    nav.clearBack();
    el.classList.remove('on');
    setTimeout(() => { if (!el.classList.contains('on')) el.innerHTML = ''; }, 200);
    onDone();
  }
  redraw = draw;
  draw();
  el.classList.add('on');
  // Esc, ○/B, botão de voltar e gesto do celular: pulam as dicas e voltam ao jogo
  nav.setBack('Jogo', close);
}

/** Dica de tecla no botão: teclado mostra a tecla, controle mostra o botão, toque não mostra nada. */
function hint(kb: string, b: Btn) {
  const how = inputNow();
  if (how === 'touch') return '';
  return ` <span class="kbd">${how === 'pad' ? glyph(b, padKind()) : kb}</span>`;
}

// ---------- 2. na hora certa ----------
const queue: Dica[] = [];
let showing = false;
let hideT = 0;

/** Primeira vez que algo acontece (ex.: 'efeito:veneno', 'inimigo:bomber', 'evento:bau'): card pequeno, sem pausar. */
export function trigger(when: string) {
  const d = BY_WHEN.get(when);
  if (!d || HIDDEN.has(d.id) || save.tipsOff() || save.seenTip(d.id) || queue.includes(d)) return;
  save.markTips([d.id]);
  queue.push(d);
  if (!showing) pop();
}

function pop() {
  const d = queue.shift();
  const el = layer('dica-mini');
  if (!d) { showing = false; el.classList.remove('on'); return; }
  showing = true;
  const draw = () => {
    el.innerHTML = `<button class="dx-mini" aria-live="polite" title="Fechar">${medalOf(d, 26)}<span class="dx-tx"><small class="eyebrow">Dica</small><b>${d.titulo}</b><span>${tipText(d.texto)}</span></span><i class="dx-time"></i></button>`;
    (el.firstElementChild as HTMLElement).onclick = () => { clearTimeout(hideT); hide(); };
  };
  draw();
  void el.offsetWidth;
  el.classList.add('on');
  clearTimeout(hideT);
  hideT = window.setTimeout(hide, 7500);
}
function hide() {
  const el = layer('dica-mini');
  el.classList.remove('on');
  hideT = window.setTimeout(pop, 450);
}

/** Some com o card pequeno (fim da fase, menu, etc.). */
export function clearHints() { queue.length = 0; clearTimeout(hideT); showing = false; document.getElementById('dica-mini')?.classList.remove('on'); }

// ---------- 3. menu Dicas ----------
let lastCat = CATS[0].id;

/** Tela com todas as dicas por assunto. Abre por cima do que estiver no #screen e volta com onBack. */
export function codex(onBack: () => void, to = 'Menu') {
  const scr = document.getElementById('screen')!;
  clearHints();
  const list = visible();
  const isNew = (d: Dica) => !save.seenTip(d.id);
  const newIn = (c: string) => list.filter(d => d.cat === c && isNew(d)).length;
  const draw = () => {
    const items = list.filter(d => d.cat === lastCat);
    const fresh = new Set(items.filter(isNew).map(d => d.id));
    scr.innerHTML = `<div class="panel sheet dx-codex" role="dialog" aria-labelledby="dx-ct">
      <div class="dx-head"><div class="title" id="dx-ct">Dicas</div></div>
      <div class="dx-cats" role="tablist">${CATS.filter(c => list.some(d => d.cat === c.id)).map(c => {
        const n = c.id === lastCat ? 0 : newIn(c.id);
        return `<button role="tab" aria-selected="${c.id === lastCat}" class="dx-cat${c.id === lastCat ? ' on' : ''}" data-c="${c.id}"><span>${c.nome}</span>${n ? `<i class="dx-new" title="${n} nova${n > 1 ? 's' : ''}"></i>` : ''}</button>`;
      }).join('')}</div>
      <div class="dx-list" data-tab="${lastCat}">${items.map(d => `<div class="dx-item">${medalOf(d, 28)}<div class="dx-tx"><b>${d.titulo}${fresh.has(d.id) ? ' <span class="dx-tag">Novo</span>' : ''}</b><p>${tipText(d.texto)}</p></div></div>`).join('')}</div>
    </div>`;
    scr.classList.remove('hub-on', 'wm-on');
    scr.classList.add('on');
    save.markTips([...fresh]);
    nav.setBack(to, close);
    nav.markDialog('Dicas');
    scr.querySelectorAll<HTMLElement>('.dx-cat').forEach(b => { b.onclick = () => { lastCat = b.dataset.c!; draw(); }; });
    scr.querySelector<HTMLElement>('.dx-cat.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const step = (k: number) => {
    const cs = CATS.filter(c => list.some(d => d.cat === c.id));
    const i = cs.findIndex(c => c.id === lastCat);
    lastCat = cs[(i + k + cs.length) % cs.length].id; draw();
  };
  const release = grabKeys(c => {
    if (c === 'ArrowRight' || c === 'KeyD' || c === 'KeyE') { step(1); return true; }
    if (c === 'ArrowLeft' || c === 'KeyA' || c === 'KeyQ') { step(-1); return true; }
    if (c === 'ArrowDown' || c === 'ArrowUp') { scr.querySelector('.dx-list')?.scrollBy({ top: c === 'ArrowDown' ? 80 : -80 }); return true; }
    return c === 'Tab';
  });
  let done = false;
  function close() { if (done) return; done = true; release(); redraw = null; onBack(); }
  redraw = draw;
  draw();
}

/** Marca como vista sem mostrar (ex.: a carta da relíquia já explicou). */
export function seen(...ids: string[]) { save.markTips(ids); }

/** Quantas dicas ainda não foram vistas (para a marca no botão Dicas). */
export const unseenCount = () => visible().filter(d => !save.seenTip(d.id)).length;

/** Os cards do começo da fase estão abertos? (o controle manda ✕/A, ○/B e setas para eles; o menu Dicas fica no #screen e usa a navegação normal das telas). */
export const introOpen = () => !!document.querySelector('#dicas.on');
