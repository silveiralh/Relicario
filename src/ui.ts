import { Btn, glyph, PadKind } from './controle';
import { isPassiveRelic, levelsInStage, RELIC_KEYS, RELICS, RelicId, THEMES, themeOf, cycleOf } from './progression';
import { BASIC_BY_ID, BASICS, basicsOf, SCHOOL_LIST, SCHOOLS, SchoolId, Upgrade, upgradesFor } from './schools';
import { loadBest, setVolumePref } from './save';
import * as save from './save';
import * as dicas from './dicas';
import { ClassId, CLASSES, CLASS_LIST, schoolFor } from './classes';
import { LIVES } from './state';
import { unlockStage, unlockText } from './herois';
import { icon, medal } from './icons';
import { IntroRelics } from './render/intro';
import type { SkillRef } from './render/skillpreview';
import { GAME_LOGO, GAME_NAME, GAME_TAGLINE } from './config';
import { getVolumes, setVolumes, uiSfx, spellSfx } from './sfx';
import { fill, morph, pulse } from './movimento';
import * as nav from './nav';

const $ = (id: string) => document.getElementById(id)!;
const screen = () => $('screen');

const RELIC_ICON: Record<RelicId, string> = { estelar: 'bright-explosion', tempo: 'rotate-ccw-clock', escudo: 'energy-shield', passo: 'star-swirl', brasa: 'flame', gelo: 'snowflake', ampulheta: 'hourglass', raizes: 'sprout', fantasma: 'spectre', ancora: 'anchor', engrenagem: 'cog' };
export { RELIC_ICON, icon, medal };

// um formatador só: toLocaleString cria um novo a cada chamada e pesa no celular
const NUM = new Intl.NumberFormat('pt-BR');
const fmt = (n: number) => NUM.format(n);
const isTouch = () => document.body.classList.contains('touch');

// ícones fixos dos botões de toque
document.getElementById('btn-fire')!.innerHTML = medal('sparkles', 40);
document.getElementById('btn-pause')!.innerHTML = icon('pause', 20, 2);
document.getElementById('grim-ic')!.innerHTML = icon('book-open', 18, 2);
document.querySelector('#btn-grim .gem-ic')!.innerHTML = icon('gem', 14);

function show(html: string, sheet = false, again = false) {
  const s = screen();
  const cls = `panel${sheet ? ' sheet' : ''}`;
  const old = s.firstElementChild;
  if (again && old?.classList.contains('panel')) { old.className = cls; morph(old, html); }
  else s.innerHTML = `<div class="${cls}">${html}</div>`;
  s.classList.remove('hub-on', 'wm-on');
  s.classList.add('on');
  // cada tela diz de novo para onde volta (nav.setBack); sem isso, ela é obrigatória
  if (!again) nav.clearBack();
  const t = s.querySelector('.title, .eyebrow');
  nav.markDialog(t?.textContent?.trim() || 'Tela');
}
export function hideScreen() { nav.clearBack(); screen().classList.remove('on', 'hub-on', 'loading', 'wm-on'); screen().removeAttribute('role'); screen().innerHTML = ''; }


// sons da interface em todos os botões (passar o mouse e clicar)
let lastHover: Element | null = null;
document.addEventListener('pointerover', e => {
  const b = (e.target as HTMLElement).closest('button, .card, .school, .node');
  if (b && b !== lastHover && (e as PointerEvent).pointerType === 'mouse') uiSfx.hover();
  lastHover = b;
});
document.addEventListener('click', e => { if ((e.target as HTMLElement).closest('button:not(.sound-btn), .card, .node')) uiSfx.click(); });

let intro: IntroRelics | null = null;
/** Abertura: relíquias 3D girando em volta do nome, que surge aos poucos. */
export function loading(done: number, total: number) {
  if (!screen().querySelector('#load-bar')) {
    show(`<canvas class="ld-3d" id="ld-3d"></canvas><div class="ld">
      <div class="logo logo-gold ld-name"><span class="ld-mask"><span class="lg-name">${GAME_NAME}</span></span><span class="lg-orn"><i></i><b></b><i></i></span></div>
      <div class="ld-foot"><div class="bar" role="progressbar" aria-label="Carregando"><div id="load-bar"></div></div><div class="small" id="load-text" aria-live="polite">Preparando o mundo…</div></div></div>`);
    try { intro = new IntroRelics($('ld-3d') as HTMLCanvasElement); } catch { intro = null; /* sem WebGL: fica só o nome */ }
  }
  fill($('load-bar'), done / total);
  $('load-text').textContent = `Preparando o mundo… ${Math.round((done / total) * 100)}%`;
}
/** Tudo carregado: troca a barra pelo botão Começar. O menu só abre depois do clique. */
export function loadingReady(onStart: () => void) {
  const foot = screen().querySelector('.ld-foot');
  if (!foot) return onStart();
  foot.innerHTML = `<button class="btn ld-start" id="ld-start">Começar</button>`;
  let go = false;
  const start = () => { if (go) return; go = true; window.removeEventListener('keydown', key); intro?.dispose(); intro = null; onStart(); };
  const key = (e: KeyboardEvent) => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); start(); } };
  $('ld-start').onclick = start;
  window.addEventListener('keydown', key);
}

// ---------- menu principal (mago 3D no centro) ----------
function showHub(html: string, cls = '', again = false) {
  const s = screen();
  const old = s.firstElementChild;
  if (again && old?.classList.contains('hub')) { old.className = `hub ${cls}`; morph(old, html); }
  else s.innerHTML = `<div class="hub ${cls}">${html}</div>`;
  s.classList.remove('wm-on');
  s.classList.add('on', 'hub-on');
  if (!again) nav.clearBack();
  s.removeAttribute('role');
}

export interface HubInfo {
  school: SchoolId; basic: string; basicLv: number; mastery: number;
  saved: { where: string; when: string } | null;
}

function masteryBar(school: SchoolId, m: number) {
  const next = basicsOf(school).find(b => b.unlock > m);
  const prev = [...basicsOf(school)].reverse().find(b => b.unlock <= m)?.unlock ?? 0;
  const frac = next ? (m - prev) / (next.unlock - prev) : 1;
  return `<div class="mastery"><div class="m-row"><span class="m-next">${icon('laurels', 14)} ${next ? next.name : 'Todos os ataques'}</span></div>
    <div class="m-bar"><div style="transform:scaleX(${Math.min(1, frac).toFixed(3)})"></div></div></div>`;
}

export function hub(info: HubInfo, on: { cont: () => void; play: () => void; school: () => void; help: () => void; train: () => void; menu?: () => void }) {
  // voltar de Opções/Dicas redesenha o menu inteiro (com Conta e save e os botões de dupla)
  const again = () => (on.menu ? on.menu() : hub(info, on));
  const best = loadBest();
  const sc = SCHOOLS[info.school], b = BASIC_BY_ID[info.basic];
  showHub(`
    <div class="hub-logo"><span class="lg-tx"><span class="lg-small">${GAME_LOGO.small}</span><span class="lg-name">${GAME_LOGO.big}</span><span class="lg-orn"><i></i><b></b><i></i></span><span class="lg-tag">${GAME_TAGLINE}</span></span></div>
    <nav class="hub-nav glass" aria-label="Menu principal">
      ${info.saved ? `<button class="nav-btn primary" id="h-cont"><span><b>Continuar</b><small>${info.saved.where} · ${info.saved.when}</small></span></button>` : ''}
      <button class="nav-btn${info.saved ? '' : ' primary'}" id="h-play"><span><b>Nova jornada</b></span></button>
      <button class="nav-btn" id="h-school"><span><b>Herói</b></span></button>
      <button class="nav-btn" id="h-train"><span><b>Arena de treino</b></span></button>
      <button class="nav-btn" id="h-opts"><span><b>Opções</b></span></button>
      <button class="nav-btn" id="h-tips"><span><b>Dicas${dicas.unseenCount() ? '<i class="dx-new" aria-label="Dicas novas"></i>' : ''}</b></span></button>
      ${best ? `<div class="record" title="Recorde">${icon('trophy', 16)} <b class="num">${fmt(best.score)}</b></div>` : ''}
    </nav>
    <button class="hub-card hc-clean" id="h-card" style="--c:${sc.css}">
      <b class="hc-name"><i></i>${sc.name}</b>
      <span class="hc-line">${b.name}</span>
      ${masteryBar(info.school, info.mastery)}
    </button>`, 'hub-home');
  if (info.saved) $('h-cont').onclick = on.cont;
  let armed = !info.saved;
  $('h-play').onclick = () => {
    if (armed) return on.play();
    armed = true; // pede um segundo toque para não apagar a jornada sem querer
    $('h-play').classList.add('confirm');
    const sp = $('h-play').querySelector('span')!;
    if (!sp.querySelector('small')) sp.insertAdjacentHTML('beforeend', '<small>Toque de novo para apagar a jornada salva</small>');
  };
  $('h-school').onclick = on.school;
  $('h-card').onclick = on.school;
  $('h-tips').onclick = () => dicas.codex(again);
  $('h-opts').onclick = () => options(again);
  $('h-train').onclick = on.train;
  menuKeys();
  nav.focusFirst(screen().querySelector('.hub-nav'));
}

/** Menu como nos jogos: setas para cima/baixo escolhem, Enter confirma, o mouse também marca. */
let navKeyHandler: ((e: KeyboardEvent) => void) | null = null;
function menuKeys() {
  const items = () => Array.from(screen().querySelectorAll<HTMLElement>('.hub-nav .nav-btn'));
  const mark = (el: HTMLElement, focus = false) => { items().forEach(b => b.classList.toggle('sel', b === el)); if (focus) el.focus({ preventScroll: true }); };
  let sel = items()[0];
  if (sel) mark(sel);
  screen().querySelector('.hub-nav')?.addEventListener('pointerover', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.nav-btn');
    if (b && b !== sel) { sel = b; mark(b); }
  });
  if (navKeyHandler) window.removeEventListener('keydown', navKeyHandler);
  navKeyHandler = e => {
    const list = items();
    if (!list.length || !screen().querySelector('.hub-home')) { window.removeEventListener('keydown', navKeyHandler!); navKeyHandler = null; return; }
    const i = Math.max(0, list.indexOf(sel));
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { sel = list[(i + 1) % list.length]; mark(sel, true); uiSfx.hover(); e.preventDefault(); }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { sel = list[(i - 1 + list.length) % list.length]; mark(sel, true); uiSfx.hover(); e.preventDefault(); }
    else if ((e.code === 'Enter' || e.code === 'Space') && !nav.focusedControl()) { e.preventDefault(); sel?.click(); }
  };
  window.addEventListener('keydown', navKeyHandler);
}

// ---------- escola: roupa, ataques básicos e aprimoramentos ----------
export interface SchoolScreenOpts {
  mode: 'start' | 'browse' | 'run';
  school: SchoolId;
  mastery: (s: SchoolId) => number;
  equipped: (s: SchoolId) => string;
  unlocked: (s: SchoolId, id: string) => boolean;
  level: (id: string) => number;
  testUnlock: boolean;
  up?: Record<string, number>; // aprimoramentos da jornada atual
  onPreview: (s: SchoolId) => void;
  onEquip: (s: SchoolId, id: string) => void;
  onTestUnlock: (on: boolean) => void;
  onConfirm: (s: SchoolId) => void;
  onBack: () => void;
  /** Texto do botão de confirmar e do cabeçalho (jogo em dupla: "Entrar na sala"). */
  okLabel?: string;
  heading?: string;
  /** Classe do herói e golpes nas teclas 1, 2 e 3. */
  cls?: ClassId;
  kit?: (c: ClassId) => number[];
  onClass?: (c: ClassId) => void;
  onKit?: (c: ClassId, slots: number[]) => void;
  /** Prévia das habilidades no pedestal (só fora da jornada, onde o herói 3D aparece). */
  skill?: SkillCtl;
  /** Relíquias já conquistadas (as outras aparecem trancadas, sem prévia). */
  relics?: RelicId[];
  /** Heróis liberados por progresso: os trancados aparecem com cadeado e a condição. */
  heroOpen?: (c: ClassId) => boolean;
  heroNew?: (c: ClassId) => boolean;
  /** Olhar um herói trancado: mostra no pedestal sem escolher (null = volta ao escolhido). */
  onPeek?: (c: ClassId | null) => void;
}

/** Controle da prévia de habilidade (o jogo desenha; a tela só pede). */
export interface SkillCtl { play(ref: SkillRef): boolean; again(): void; loop(on: boolean): void; stop(): void }
let pvLoop = true; // lembra a escolha de "Repetir" entre uma prévia e outra

/** Marca de "toque para ver" no canto da habilidade (a que está passando diz "Vendo"). */
const pvTag = (on: boolean) => `<span class="pv-tag">${icon('play', 11)}${on ? 'Vendo' : ''}</span>`;

const ALL_B = BASICS.map(b => {
  const sc = SCHOOLS[b.school];
  return { b, dmg: sc.dmg * b.dmgMul * b.shots, rate: 1 / (sc.cd * b.cdMul), reach: sc.speed * b.speedMul * sc.life * b.lifeMul };
});
const MAXS = { dmg: Math.max(...ALL_B.map(x => x.dmg)), rate: Math.max(...ALL_B.map(x => x.rate)), reach: Math.max(...ALL_B.map(x => x.reach)) };
const bar = (label: string, v: number) => `<span class="st"><span>${label}</span><i><em style="width:${Math.max(8, v * 100)}%"></em></i></span>`;

/** Nome curto do tipo de golpe, para o jogador entender sem ler a descrição. */
const MOVE_KIND: Record<string, string> = {
  proj: 'Projétil', arrow: 'Flecha', throw: 'Arremesso', beam: 'Raio contínuo', summon: 'Área no chão', nova: 'Explosão em volta',
  slash: 'Corte', slam: 'Golpe no chão', spin: 'Giro', rain: 'Chuva', shield: 'Defesa', dodge: 'Esquiva', dash: 'Investida',
  heal: 'Cura', turret: 'Torre', bomb: 'Bomba',
};
type HeroTab = 'escola' | 'golpes' | 'ataque' | 'mais';
let lastTab: HeroTab = 'escola';

/**
 * Tela do herói: classes numa coluna à esquerda, personagem livre no centro e um painel à direita
 * com abas (Escola, Golpes, Ataque básico, Mais). Só o conteúdo da aba rola; título e botões ficam fixos.
 */
export function schoolScreen(o: SchoolScreenOpts) {
  let cur = o.school;
  let cl: ClassId = o.cls ?? 'mago';
  let tab: HeroTab = o.mode === 'run' && lastTab === 'escola' ? 'ataque' : lastTab;
  let slotSel = 0; // tecla escolhida na aba Golpes
  let peek: ClassId | null = null; // herói trancado sendo olhado
  const open = (c: ClassId) => o.heroOpen?.(c) ?? true;
  let pvKey = ''; // habilidade passando na prévia ('move:2', 'heal', 'basic:fo_bola', 'relic:brasa')
  const pvOn = (k: string) => (pvKey === k ? ' pv-cur' : '');
  const schoolsOf = (c: ClassId) => SCHOOL_LIST.filter(x => CLASSES[c].schools.includes(x.id));
  if (o.mode !== 'run' && !CLASSES[cl].schools.includes(cur)) { cur = schoolFor(cl, cur); o.onPreview(cur); }
  let drawn = false;
  const render = () => {
    const sc = SCHOOLS[cur], m = o.mastery(cur), eq = o.equipped(cur);
    const C = CLASSES[cl], slots = o.kit?.(cl) ?? [...C.slots];
    const tabs: [HeroTab, string][] = [];
    if (o.mode !== 'run') tabs.push(['escola', 'Escola']);
    if (o.kit) tabs.push(['golpes', 'Golpes']);
    tabs.push(['ataque', 'Ataque básico'], ['mais', 'Mais']);
    if (!tabs.some(t => t[0] === tab)) tab = tabs[0][0];

    const classCol = o.mode === 'run' || !o.onClass ? '' : `<aside class="hero-classes">
      <div class="hc-label">Classe</div>
      <div class="hc-scroll">${[...CLASS_LIST.filter(c => open(c.id)), ...CLASS_LIST.filter(c => !open(c.id)).sort((x, y) => (unlockStage(x.id) ?? 0) - (unlockStage(y.id) ?? 0))].map(c => {
        const lk = !open(c.id), on = c.id === (peek ?? cl);
        return `<button class="cl-item${on ? ' on' : ''}${lk ? ' locked' : ''}" data-cl="${c.id}" title="${lk ? unlockText(c.id) : c.desc}">${icon(lk ? 'lock' : c.icon, 18)}<span>${c.name}</span>${!lk && o.heroNew?.(c.id) ? '<em class="cl-new">Novo</em>' : ''}</button>`;
      }).join('')}</div>
    </aside>`;
    if (peek) {
      // herói trancado: só o nome, o jeito de jogar e o que falta para liberar
      const P = CLASSES[peek];
      const html = `${classCol}
      <section class="hero-panel hp-locked">
        <header class="hp-head">
          <div class="eyebrow">Herói trancado</div>
          <div class="hp-title"><b>${P.name}</b></div>
        </header>
        <div class="hp-body">
          <p class="hint">${P.desc}</p>
          <div class="lock-goal">${medal('lock', 26)}<span><b>${unlockText(peek)}</b><small>Vença uma vez e ${P.name} fica livre para sempre.</small></span></div>
        </div>
        <footer class="hp-foot"><button class="btn" id="pk-back">Voltar para ${CLASSES[cl].name}</button></footer>
      </section>`;
      showHub(html, 'hub-school hero', drawn);
      drawn = true;
      bindClasses();
      $('pk-back').onclick = () => { peek = null; o.onPeek?.(null); uiSfx.swap(); render(); };
      arm();
      return;
    }

    let body = '';
    if (tab === 'escola') {
      body = `<p class="hint">${C.desc}</p>
        <div class="sc-grid">${schoolsOf(cl).map((x, i) => `<button class="sc-item${x.id === cur ? ' on' : ''}" data-id="${x.id}" style="--c:${x.css}"><span class="dot"></span><span class="tx"><b>${x.name}</b><small>${x.tagline}</small></span>${isTouch() ? '' : `<kbd>${i + 1}</kbd>`}</button>`).join('')}</div>
        ${masteryBar(cur, m)}`;
    } else if (tab === 'golpes') {
      const slotHtml = [0, 1, 2].map(k => { const mv = C.moves[slots[k]]; return `<button class="slot${k === slotSel ? ' sel' : ''}${pvOn(`move:${slots[k]}`)}" data-slot="${k}"><kbd>${k + 1}</kbd><b>${mv.name}</b><small>${MOVE_KIND[mv.type] ?? ''}</small></button>`; }).join('')
        + (o.skill ? `<button class="slot fixed${pvOn('heal')}" data-pv="heal"><kbd>4</kbd><b>${C.heal.name}</b><small>Cura</small></button>` : `<div class="slot fixed"><kbd>4</kbd><b>${C.heal.name}</b><small>Cura</small></div>`);
      const list = C.moves.map((mv, i) => {
        const at = slots.indexOf(i), k = `move:${i}`, cur = pvKey === k;
        // com prévia: tocar só mostra o golpe; "Usar na tecla" troca a tecla escolhida (a lista não muda de lugar)
        const use = o.skill && cur && at !== slotSel ? `<button class="btn sm mv-use" data-use="${i}">Usar na tecla ${slotSel + 1}</button>` : '';
        return `<div class="mv-row"><button class="mv${at === slotSel ? ' on' : ''}${pvOn(k)}" data-mv="${i}">${icon(mv.icon, 18)}<span class="tx"><b>${mv.name}</b><small>${MOVE_KIND[mv.type] ?? ''}</small></span>${o.skill ? pvTag(cur) : ''}${at >= 0 ? `<kbd>${at + 1}</kbd>` : ''}</button>${use}</div>`;
      }).join('');
      body = `<div class="slots">${slotHtml}</div>
        <div class="sec">Golpe da tecla ${slotSel + 1}</div>
        ${o.skill ? '<p class="hint">Toque num golpe para ver como ele é.</p>' : ''}
        <div class="mv-list">${list}</div>`;
    } else if (tab === 'ataque') {
      const melee = CLASSES[cl].range === 'near';
      body = `<p class="hint">${melee ? `${CLASSES[cl].name} luta de perto: o ataque básico é um golpe da arma em arco, com o efeito da escola. O ataque escolhido muda a força e o ritmo do golpe.` : 'Sai sozinho ao mirar ou com o botão grande.'} Mais ataques abrem com a maestria.</p>` + basicsOf(cur).map(b => {
        const st = ALL_B.find(x => x.b === b)!;
        const open = o.unlocked(cur, b.id), on = b.id === eq, lv = o.level(b.id);
        const pk = `basic:${b.id}`;
        return `<div class="atk${on ? ' on' : ''}${open ? '' : ' locked'}${open && o.skill ? ' pv-ok' : ''}${pvOn(pk)}"${open && o.skill ? ` data-pv="${pk}"` : ''}>
          <span class="tx"><b>${open ? '' : icon('lock', 14)}${b.name}</b>${open ? ` <span class="lv">Nv ${lv + 1}</span>` : ''}<small>${b.desc}</small>
            <span class="stats3">${bar('Dano', st.dmg / MAXS.dmg)}${bar('Ritmo', st.rate / MAXS.rate)}${bar('Alcance', st.reach / MAXS.reach)}</span></span>
          <span class="atk-act">${open && o.skill ? pvTag(pvKey === pk) : ''}${on ? `<span class="tag">Equipado</span>` : open ? `<button class="btn sm" data-eq="${b.id}">Equipar</button>` : `<span class="tag dim">Maestria ${fmt(b.unlock)}</span>`}</span>
        </div>`;
      }).join('');
    } else {
      const ups = upgradesFor(cur).filter(u => u.school || (o.up && o.up[u.id]));
      const own = new Set<RelicId>(['tempo', ...(o.relics ?? [])]);
      const rel = o.skill ? `<div class="sec">Relíquias</div>
        <p class="hint">Toque numa relíquia conquistada para ver o poder dela.</p>
        <div class="pv-relics">${(Object.keys(RELICS) as RelicId[]).map(r => own.has(r)
          ? `<button class="pv-rel${pvOn(`relic:${r}`)}" data-pv="relic:${r}" title="Ver ${RELICS[r].name}" style="--c:${RELICS[r].color}"><img src="${UI_IMG}reliquias/${r}.webp" alt=""><span>${RELICS[r].name}</span></button>`
          : `<span class="pv-rel locked" title="Ainda não conquistada">${icon('lock', 16)}<span>${RELICS[r].name}</span></span>`).join('')}</div>` : '';
      body = `${rel}<div class="sec">Aprimoramentos ${o.up ? 'desta jornada' : 'da escola'}</div>
        <p class="hint">Aparecem como cartas nos checkpoints e no Grimório.</p>
        <div class="ups">${ups.map(u => { const l = o.up?.[u.id] ?? 0; return `<span class="chip${l ? ' got' : ''}" title="${u.desc}">${u.name}${l ? ` <b>${l}</b>` : ''}</span>`; }).join('')}</div>
        <div class="sec">Teste</div>
        <label class="test"><input type="checkbox" id="sc-test"${o.testUnlock ? ' checked' : ''}> Liberar todos os ataques e heróis</label>`;
    }
    const confirm = o.mode === 'start' ? `<button class="btn" id="sc-ok">${o.okLabel ?? 'Começar'}</button>` : '';
    const html = `${classCol}
      <section class="hero-panel" style="--c:${sc.css}">
        <header class="hp-head">
          <div class="eyebrow">${o.heading ?? (o.mode === 'start' ? 'Nova jornada' : o.mode === 'run' ? 'Nesta jornada' : 'Seu herói')}</div>
          <div class="hp-title"><b>${C.name}</b><span class="hp-school"><i></i>${sc.name}</span></div>
        </header>
        <nav class="hp-tabs" role="tablist" aria-label="Seções do herói">${tabs.map(([id, n]) => `<button role="tab" aria-selected="${id === tab}" class="${id === tab ? 'on' : ''}" data-tab="${id}">${n}</button>`).join('')}</nav>
        <div class="hp-body" role="tabpanel" data-tab="${tab}">${body}</div>
        ${confirm ? `<footer class="hp-foot">${confirm}</footer>` : ''}
      </section>`;
    // depois do primeiro desenho, só o que mudou é trocado: nada pisca e a rolagem fica onde estava
    if (o.mode === 'run') show(`<div class="hub inrun hero">${html}</div>`, false, drawn);
    else showHub(html, 'hub-school hero', drawn);
    // o corpo da aba leva data-tab: ao trocar de aba ele é um elemento novo (começa no topo e entra com fade curto)
    drawn = true;
    screen().querySelectorAll<HTMLElement>('[data-tab]').forEach(el => { if (el.tagName === 'BUTTON') el.onclick = () => { tab = lastTab = el.dataset.tab as HeroTab; uiSfx.swap(); render(); }; });
    screen().querySelectorAll<HTMLElement>('.sc-item').forEach(el => el.onclick = () => pick(el.dataset.id as SchoolId));
    bindClasses();
    const assign = (i: number) => {
      const k = slotSel, next = [...slots];
      const was = next.indexOf(i);
      if (was >= 0) next[was] = next[k]; // já estava em outra tecla: troca de lugar
      next[k] = i;
      o.onKit?.(cl, next);
      if (!o.skill) slotSel = (k + 1) % 3; // sem prévia: passa para a próxima tecla
      uiSfx.equip();
      render();
    };
    // tecla 1-3: escolhe a tecla e mostra o golpe dela
    screen().querySelectorAll<HTMLElement>('[data-slot]').forEach(el => el.onclick = () => { slotSel = Number(el.dataset.slot); if (o.skill) showSkill(`move:${slots[slotSel]}`); else render(); });
    screen().querySelectorAll<HTMLElement>('[data-mv]').forEach(el => el.onclick = () => { const i = Number(el.dataset.mv); if (o.skill) showSkill(`move:${i}`); else assign(i); });
    screen().querySelectorAll<HTMLElement>('[data-use]').forEach(el => el.onclick = e => { e.stopPropagation(); assign(Number(el.dataset.use)); });
    screen().querySelectorAll<HTMLElement>('[data-eq]').forEach(el => el.onclick = e => { e.stopPropagation(); o.onEquip(cur, el.dataset.eq!); render(); });
    screen().querySelectorAll<HTMLElement>('[data-pv]').forEach(el => el.onclick = e => { e.stopPropagation(); showSkill(el.dataset.pv!); });
    const t = document.getElementById('sc-test') as HTMLInputElement | null;
    if (t) t.onchange = e => { o.onTestUnlock((e.target as HTMLInputElement).checked); render(); };
    if (confirm) $('sc-ok').onclick = () => done(() => o.onConfirm(cur));
    arm();
  };
  /** Voltar em camadas: fecha a prévia, depois sai do herói trancado, depois sai da tela. */
  const dest = o.mode === 'run' ? 'Pausa' : 'Menu';
  const arm = () => {
    if (document.getElementById('pv-bar')) nav.setBack('Fechar prévia', () => closeSkill());
    else if (peek) nav.setBack(CLASSES[cl].name, () => { peek = null; o.onPeek?.(null); uiSfx.swap(); render(); });
    else nav.setBack(dest, () => done(o.onBack));
  };
  /** Abre a prévia: a habilidade fica marcada na lista e a barra ao lado do painel tem "De novo", "Repetir" e "Fechar". */
  const showSkill = (key: string) => {
    if (!o.skill) return;
    const [k, v] = key.split(':'), C = CLASSES[cl];
    let ref: SkillRef, name: string, sub: string;
    if (k === 'move') { const mv = C.moves[Number(v)]; ref = { k: 'move', cls: cl, school: cur, i: Number(v) }; name = mv.name; sub = MOVE_KIND[mv.type] ?? ''; }
    else if (k === 'heal') { ref = { k: 'heal', cls: cl, school: cur }; name = C.heal.name; sub = 'Cura'; }
    else if (k === 'basic') { const b = BASIC_BY_ID[v]; if (!b || !o.unlocked(cur, v)) return; ref = { k: 'basic', cls: cl, school: cur, id: v }; name = b.name; sub = 'Ataque básico'; }
    else { const r = v as RelicId; if (r !== 'tempo' && !(o.relics ?? []).includes(r)) return; ref = { k: 'relic', cls: cl, school: cur, id: r }; name = RELICS[r].name; sub = 'Relíquia'; }
    if (!o.skill.play(ref)) return;
    uiSfx.swap();
    o.skill.loop(pvLoop);
    pvKey = key;
    render();
    document.getElementById('pv-bar')?.remove();
    const bar = document.createElement('div');
    bar.id = 'pv-bar'; bar.className = 'pv-bar'; bar.style.setProperty('--c', SCHOOLS[cur].css);
    const loopLbl = () => `${icon('rotate-ccw', 16)} Repetir: ${pvLoop ? 'sim' : 'não'}`;
    bar.innerHTML = `<div class="pv-tx"><small>${sub}</small><b>${name}</b></div>
      <button class="btn ghost sm" id="pv-again">${icon('play', 16)} De novo</button>
      <button class="btn ghost sm${pvLoop ? ' on' : ''}" id="pv-loop">${loopLbl()}</button>
      <button class="btn sm" id="pv-close">${icon('x', 16)} Fechar</button>`;
    screen().appendChild(bar);
    screen().classList.add('pv-on');
    placeBar();
    arm();
    $('pv-again').onclick = () => o.skill!.again();
    $('pv-loop').onclick = e => { pvLoop = !pvLoop; o.skill!.loop(pvLoop); const b = e.currentTarget as HTMLElement; b.innerHTML = loopLbl(); b.classList.toggle('on', pvLoop); };
    $('pv-close').onclick = () => closeSkill();
  };
  const closeSkill = (redraw = true) => {
    if (!document.getElementById('pv-bar')) return;
    document.getElementById('pv-bar')?.remove();
    screen().classList.remove('pv-on');
    o.skill?.stop();
    pvKey = '';
    if (redraw) render(); else arm();
  };
  /** A barra fica no meio do espaço livre à esquerda do painel (onde a cena aparece). */
  const placeBar = () => {
    const bar = document.getElementById('pv-bar'), p = screen().querySelector('.hero-panel');
    if (!bar || !p) return;
    const r = p.getBoundingClientRect();
    bar.style.left = `${Math.max(bar.offsetWidth / 2 + 8, r.left / 2)}px`;
  };
  function bindClasses() {
    screen().querySelectorAll<HTMLElement>('.cl-item').forEach(el => el.onclick = () => {
      const id = el.dataset.cl as ClassId;
      if (!open(id)) { if (peek === id) return; closeSkill(false); peek = id; o.onPeek?.(id); uiSfx.swap(); render(); return; }
      const wasPeek = peek; peek = null;
      if (id === cl) { if (wasPeek) { o.onPeek?.(null); render(); } return; }
      closeSkill(false); cl = id; slotSel = 0; o.onClass?.(id);
      if (!CLASSES[id].schools.includes(cur)) pick(schoolFor(id, cur)); else render();
    });
  }
  const pick = (id: SchoolId) => { if (id === cur) return; closeSkill(false); cur = id; o.onPreview(id); render(); };
  const onKey = (e: KeyboardEvent) => {
    if (document.getElementById('pv-bar')) return;
    if (peek) { if (e.code === 'Enter') { e.preventDefault(); peek = null; o.onPeek?.(null); render(); } return; }
    if (o.mode === 'run' || tab !== 'escola') return;
    const i = Number(e.key) - 1;
    const L = schoolsOf(cl);
    if (i >= 0 && i < L.length) pick(L[i].id);
    if (e.code === 'Enter' && o.mode === 'start' && !nav.focusedControl()) done(() => o.onConfirm(cur));
  };
  const done = (f: () => void) => { window.removeEventListener('keydown', onKey); window.removeEventListener('resize', placeBar); closeSkill(false); f(); };
  window.addEventListener('keydown', onKey);
  window.addEventListener('resize', placeBar);
  render();
  nav.focusFirst(screen().querySelector('.hero-panel'));
}

/** Telinha de instruções: tudo o que antes ficava espalhado na tela. */
/** `to`: para onde volta (Menu, Pausa); sem ele, o botão é "Começar" (primeira jornada). */
export function help(school: SchoolId, touch: boolean, onOk: () => void, pad: PadKind | null = null, to?: string) {
  const sc = SCHOOLS[school];
  const k = (...keys: string[]) => keys.map(x => `<kbd>${x}</kbd>`).join('');
  const g = (...b: Btn[]) => k(...b.map(x => glyph(x, pad ?? 'xbox')));
  const rows: [string, string, string][] = pad ? [
    ['move', 'Andar', 'Analógico esquerdo'],
    [sc.icon, `Magia de ${sc.name}`, 'Analógico direito: mira e ataca'],
    ['dodging', 'Esquiva', g('a')],
    ['sword-slice', 'Golpes da classe', `${g('rb', 'rt', 'lb')} cura ${g('lt')}`],
    ['sparkles', 'Relíquias (3 equipadas)', g('b', 'x', 'y')],
    ['book-open', 'Grimório', `${g('select')} gaste cristais`],
    ['pause', 'Pausa', g('start')],
  ] : touch ? [
    ['move', 'Andar', 'Arraste à esquerda'],
    [sc.icon, `Magia de ${sc.name}`, 'Botão grande (mira sozinha)'],
    ['dodging', 'Esquiva', 'Botão Esquiva'],
    ['sword-slice', 'Golpes da classe', 'Botões 1, 2, 3 e cura'],
    ['rotate-ccw-clock', 'Voltar no tempo', 'Ampulheta, até ao cair'],
    ['book-open', 'Grimório', 'Livro no topo: gaste cristais'],
    ['gift', 'Baú de poder', 'Siga a luz dourada'],
  ] : [
    ['move', 'Andar', k('W', 'A', 'S', 'D')],
    [sc.icon, `Magia de ${sc.name}`, 'Clique (mira no mouse)'],
    ['dodging', 'Esquiva', `${k('Espaço')} ou botão direito`],
    ['sword-slice', 'Golpes da classe', `${k('1', '2', '3')} cura ${k('4')}`],
    ['rotate-ccw-clock', 'Voltar no tempo', `${k('Q')} até ao cair`],
    ['sparkles', 'Relíquias (3 equipadas)', k('Q', 'E', 'R')],
    ['book-open', 'Grimório', `${k('Tab')} gaste cristais`],
    ['gift', 'Baú de poder', 'Siga a luz dourada'],
  ];
  show(`
    <div class="eyebrow" style="color:${sc.css}">${sc.name}</div>
    <div class="title">Como jogar</div>
    <div class="help">${rows.map(([ic, a, b]) => `<div class="row"><span class="ic">${medal(ic, 20)}</span><span class="a">${a}</span><span class="b">${b}</span></div>`).join('')}</div>
    <div class="small">Limpe o andar para abrir a escada. No topo, o chefão guarda uma relíquia.</div>
    <div class="actions"><button class="btn" id="ok">${to ? 'Entendi' : 'Começar'}</button></div>`, true);
  let gone = false;
  const go = () => { if (gone) return; gone = true; window.removeEventListener('keydown', onKey); onOk(); };
  const onKey = (e: KeyboardEvent) => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); go(); } };
  window.addEventListener('keydown', onKey);
  $('ok').onclick = go;
  nav.setBack(to ?? 'Mapa', go);
  nav.focusFirst();
}

/** Botão de ataque (toque) e cor de destaque seguem a escola escolhida. */
export function setSchool(school: SchoolId) {
  previewSchool = school;
  const sc = SCHOOLS[school];
  const fire = $('btn-fire');
  fire.innerHTML = medal(sc.icon, 40);
  fire.style.setProperty('--fc', sc.css);
}

/** Nível em marcas: losangos cheios = nível atual, o aceso = o que esta escolha dá. */
const lvTag = (n: number) => `<span class="lv-m" title="Nível ${n + 1}">${'<i></i>'.repeat(n)}<i class="nx"></i></span>`;

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const roman = (n: number) => ROMAN[n - 1] ?? String(n);
const UI_IMG = import.meta.env.BASE_URL + 'ui/';
// ponto da prévia do mapa que fica no centro do card (% horizontal), por chefão
const PREVIEW_X: Record<string, number> = { ky096_BlackKnight: 45, ky129_FrostGolem: 50, qm004_Orc: 45, ke021_Skeleton_Golem: 55, ky172_PlantWarrior: 50, qm003_Demon: 30, ke020_Necromancer: 50, cr_cthulhu: 50, ky139_Lorekeeper: 55, ky183_Hoarder: 35, ky136_Clanker: 50, kz002_Mannequin_Large: 40 };
const SKULL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C6.5 2 3 5.8 3 10.5c0 2.6 1.2 4.4 3 5.6V20h3v-2h2v2h2v-2h2v2h3v-3.9c1.8-1.2 3-3 3-5.6C21 5.8 17.5 2 12 2zm-3.5 12a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4zm7 0a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4z"/></svg>';
let wmKey: ((e: KeyboardEvent) => void) | null = null;

/**
 * Tela de fases: as etapas do ciclo em painéis altos (acordeão). O painel aberto mostra a prévia do mapa,
 * o chefão em 3D, a relíquia que ele guarda e o tamanho da fase. Sem rótulos: ícone, cor e posição dizem o que é.
 */
export function worldMap(stage: number, relics: RelicId[], score: number, onGo: () => void, equip: RelicId[] = [], onEquip?: (r: RelicId) => void, onJump?: (i: number) => void, canJump: (i: number) => boolean = () => true, onBack?: { to: string; go: () => void }) {
  const cycle = cycleOf(stage), first = cycle * THEMES.length, cur = stage - first;
  let open = cur;
  let drawn = false;
  const draw = () => {
    const cards = THEMES.map((t, i) => {
      const st = first + i, s = st < stage ? 'done' : st === stage ? 'cur' : onJump && canJump(i) ? 'alc' : 'lock'; // alc: já alcançada noutra jornada (atalho)
      const m = t.boss.model, r = t.boss.relic, c = RELICS[r].color;
      const floors = levelsInStage(st);
      const act = i === cur ? `<button class="wm-go" id="go" data-autofocus>Entrar${isTouch() ? '' : ' <kbd>Enter</kbd>'}</button>`
        : onJump && canJump(i) ? `<button class="wm-jump" data-jump="${i}">Começar aqui</button>` : '';
      return `<div class="wm-cd ${s}${i === open ? ' big' : ''}" data-i="${i}" style="--c:${c};--px:${PREVIEW_X[m] ?? 50}%" role="button" tabindex="0">
        <div class="wm-art" style="background-image:url(${UI_IMG}fases/${m}.webp)"></div>
        <div class="wm-boss"><img src="${UI_IMG}chefes/${m}.webp" alt=""></div>
        <div class="wm-num">${roman(i + 1)}</div>
        <div class="wm-rel"><img src="${UI_IMG}reliquias/${r}.webp" alt=""></div>
        <div class="wm-tx"><div class="wm-tt">${t.name}</div>${s === 'lock' ? '' : `<div class="wm-bs">${t.boss.name}</div><div class="wm-fl">${t.subtitle}</div>`}
          <div class="wm-pips">${'<i></i>'.repeat(floors)}${SKULL}</div>${act}</div></div>`;
    }).join('');
    const eq = relics.map(r => {
      const k = equip.indexOf(r), passive = isPassiveRelic(r);
      return `<button class="wm-sock${k >= 0 || passive ? ' on' : ''}" data-r="${r}" title="${RELICS[r].name}" style="--c:${RELICS[r].color}"${passive || !onEquip ? ' disabled' : ''}><img src="${UI_IMG}reliquias/${r}.webp" alt="${RELICS[r].name}">${passive ? '' : `<kbd>${k >= 0 ? RELIC_KEYS[k] : '+'}</kbd>`}</button>`;
    }).join('');
    const s = screen();
    const inner = `<div class="wm-top"><div class="wm-cyc"><span>Ciclo ${roman(cycle + 1)}</span><div class="wm-dots">${THEMES.map((t, i) => `<i class="${i < cur ? 'd' : i === cur ? 'c' : ''}" style="--c:${RELICS[t.boss.relic].color}"></i>`).join('')}</div></div>
        <div class="wm-eq">${eq}<div class="wm-gems">${icon('gem', 16)}<span class="num">${fmt(score)}</span></div></div></div>
      <div class="wm-acc">${cards}</div>`;
    const bg = `--bg:url(${UI_IMG}fases/${THEMES[open].boss.model}.webp)`;
    const old = s.querySelector(':scope > .wm');
    // ao trocar de fase o card abre deslizando (os mesmos elementos continuam na tela)
    const fresh = !(drawn && old);
    if (!fresh) { old!.setAttribute('style', bg); morph(old!, inner); }
    else s.innerHTML = `<div class="wm" style="${bg}">${inner}</div>`;
    drawn = true;
    s.classList.remove('hub-on'); s.classList.add('on', 'wm-on');
    if (fresh) {
      nav.markDialog('Mapa das fases');
      if (onBack) nav.setBack(onBack.to, () => { window.removeEventListener('keydown', wmKey!); wmKey = null; onBack.go(); }); else nav.clearBack();
      nav.focusFirst(s.querySelector('.wm-acc'));
    }
    const go = document.getElementById('go'); if (go) go.onclick = e => { e.stopPropagation(); onGo(); };
    s.querySelectorAll<HTMLElement>('.wm-cd').forEach(el => el.onclick = e => {
      if ((e.target as HTMLElement).closest('button')) return;
      const i = Number(el.dataset.i); if (i !== open) { open = i; draw(); }
    });
    s.querySelectorAll<HTMLElement>('.wm-jump').forEach(b => b.onclick = e => { e.stopPropagation(); onJump!(Number(b.dataset.jump)); });
    if (onEquip) s.querySelectorAll<HTMLButtonElement>('.wm-sock:not([disabled])').forEach(b => { b.onclick = () => onEquip(b.dataset.r as RelicId); });
  };
  draw();
  if (wmKey) window.removeEventListener('keydown', wmKey);
  wmKey = (e: KeyboardEvent) => {
    if (!document.querySelector('#screen .wm')) { window.removeEventListener('keydown', wmKey!); wmKey = null; return; }
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !(nav.focusedControl() && document.activeElement?.tagName === 'BUTTON')) { e.preventDefault(); window.removeEventListener('keydown', wmKey!); wmKey = null; onGo(); }
    else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { open = Math.max(0, Math.min(THEMES.length - 1, open + (e.code === 'ArrowRight' ? 1 : -1))); draw(); }
  };
  window.addEventListener('keydown', wmKey);
}

export function upgradeChoice(options: Upgrade[], title: string, levels: Record<string, number>, school: SchoolId, onPick: (u: Upgrade) => void) {
  const sc = SCHOOLS[school];
  show(`
    <div class="eyebrow">${title}</div>
    <div class="title">Escolha um aprimoramento</div>
    <div class="cards">${options.map((u, i) => `<button class="card${u.school ? ' own' : ''}" data-i="${i}" style="--c:${sc.css}"><div class="ic">${medal(u.icon, 32)}</div><div class="nm">${u.name} ${lvTag(levels[u.id] ?? 0)}</div><div class="ds">${u.desc}</div>${isTouch() ? '' : `<kbd class="key">${i + 1}</kbd>`}</button>`).join('')}</div>`);
  const pick = (i: number) => { window.removeEventListener('keydown', onKey); onPick(options[i]); };
  const onKey = (e: KeyboardEvent) => { const i = Number(e.key) - 1; if (i >= 0 && i < options.length) pick(i); };
  window.addEventListener('keydown', onKey);
  screen().querySelectorAll('.card').forEach(c => (c as HTMLElement).onclick = () => pick(Number((c as HTMLElement).dataset.i)));
  nav.focusFirst();
}

/** Grimório: todos os aprimoramentos, comprados com cristais, sem limite. */
export function grimoire(list: Upgrade[], levels: Record<string, number>, crystals: number, school: SchoolId, cost: (lv: number) => number, onBuy: (u: Upgrade) => void, onClose: () => void) {
  const sc = SCHOOLS[school];
  show(`
    <div class="grim-head"><div><div class="title">Grimório</div></div>
      <div class="purse">${icon('gem', 18)} <b class="num">${fmt(crystals)}</b></div></div>
    <div class="grim" id="grim">${list.map((u, i) => {
      const lv = levels[u.id] ?? 0, c = cost(lv), ok = crystals >= c;
      return `<button class="g-item${u.school ? ' own' : ''}${ok ? '' : ' off'}" data-i="${i}" style="--c:${sc.css}"><span class="ic">${medal(u.icon, 22)}</span><span class="tx"><span class="nm">${u.name} ${lv ? `<span class="lv-m" title="Nível ${lv}">${'<i></i>'.repeat(lv)}</span>` : ''}</span><span class="ds">${u.desc}</span></span><span class="cost">${icon('gem', 13)} ${c}</span></button>`;
    }).join('')}</div>
    <div class="actions"><button class="btn ghost" id="close">Fechar${isTouch() ? '' : ' <span class="kbd">Tab</span>'}</button></div>`, true);
  screen().querySelector('.panel')!.classList.add('wide');
  screen().querySelectorAll('.g-item').forEach(c => (c as HTMLElement).onclick = () => onBuy(list[Number((c as HTMLElement).dataset.i)]));
  $('close').onclick = onClose;
  nav.setBack('Jogo', onClose);
}

export function relicGained(id: RelicId, upgraded: boolean, onOk: () => void) {
  const r = RELICS[id];
  show(`
    <div class="eyebrow">${upgraded ? 'Relíquia fortalecida' : 'Relíquia conquistada'}</div>
    <div class="relic-big" style="--c:${r.color}">${medal(RELIC_ICON[id], 60)}</div>
    <div class="title">${r.name}</div>
    <div class="subtitle">${upgraded ? 'Recarga 25% mais rápida.' : r.desc}</div>
    ${!upgraded && r.key !== '—' && !isTouch() ? `<div class="keychip">Equipe até 3 relíquias: teclas <kbd>Q</kbd> <kbd>E</kbd> <kbd>R</kbd></div>` : ''}
    <div class="actions"><button class="btn" id="ok">Continuar</button></div>`, true);
  $('ok').onclick = onOk;
  nav.focusFirst();
}

/** Herói liberado por um chefão (aparece depois da relíquia, antes da carta de aprimoramento). */
export function heroUnlocked(c: ClassId, onOk: () => void) {
  const C = CLASSES[c];
  show(`
    <div class="eyebrow">Novo herói</div>
    <div class="relic-big hero-big" style="--c:var(--gold)">${medal(C.icon, 60)}</div>
    <div class="title">${C.name}</div>
    <div class="subtitle">${C.desc}</div>
    <div class="keychip">Escolha na tela do herói, na próxima jornada.</div>
    <div class="actions"><button class="btn" id="ok">Continuar</button></div>`, true);
  $('ok').onclick = onOk;
  nav.focusFirst();
}

export function gameOver(score: number, stage: number, floor: number, kills: number, gems: number, record: boolean, onRetry: () => void, onMenu: () => void) {
  const best = loadBest();
  show(`
    <div class="title">Fim da jornada</div>
    <div class="where-ended">${themeOf(stage).name} · ${roman(floor + 1)}</div>
    <div class="stats">
      <div class="stat" title="Pontos">${icon('crown', 18)}<b>${fmt(score)}</b></div>
      <div class="stat" title="Monstros">${icon('skull', 18)}<b>${fmt(kills)}</b></div>
      <div class="stat" title="Cristais">${icon('gem', 18)}<b>${fmt(gems)}</b></div>
    </div>
    ${record ? `<div class="record big">${icon('trophy', 18)} Novo recorde!</div>` : best ? `<div class="record">${icon('trophy', 16)} Recorde <b class="num">${fmt(best.score)}</b></div>` : ''}
    <div class="actions"><button class="btn" id="retry">Tentar de novo${isTouch() ? '' : ' <span class="kbd">Enter</span>'}</button><button class="btn ghost" id="menu">Menu</button></div>`, true);
  $('retry').onclick = onRetry;
  $('menu').onclick = onMenu;
  nav.setBack('Menu', onMenu);
  nav.focusFirst();
}

/** Ajustes da sala de treinamento dentro da pausa: assim o controle e o teclado chegam neles (o painel do canto é só de mouse/toque). */
export interface TrainPause {
  levels: string[]; level: () => number; onLevel: (i: number) => void;
  stages: string[]; stage: () => number; onStage: (i: number) => void;
  relics: RelicId[]; equipped: () => RelicId[]; onEquip: (r: RelicId) => void;
}

export function pause(onResume: () => void, onQuit: () => void, onHelp: () => void, onSchool: () => void, onMenu: () => void, training = false, train?: TrainPause) {
  const tr = train ? `<div class="opt-sec">Bonecos de treino</div><div class="actions tr-lv">${train.levels.map((n, i) => `<button class="btn ghost" data-lv="${i}">${n}</button>`).join('')}</div>
    <div class="opt-sec">Fase</div><div class="actions"><button class="btn ghost" id="tr-stage"></button></div>
    <div class="opt-sec">Relíquias equipadas (até ${RELIC_KEYS.length})</div><div class="actions tr-rel">${train.relics.filter(r => !isPassiveRelic(r)).map(r => `<button class="btn ghost" data-r="${r}" style="--c:${RELICS[r].color}">${icon(RELIC_ICON[r], 16)} ${RELICS[r].name}<kbd></kbd></button>`).join('')}</div>` : '';
  show(`<div class="title pause-t">Pausa${training ? '' : ` <span class="saved" title="Progresso salvo">${icon('save', 16)}</span>`}</div>
    <div class="actions pause-actions"><button class="btn" id="resume">Continuar</button><button class="btn ghost" id="school">Escola e ataques</button><button class="btn ghost" id="tips">Dicas</button>${training
      ? '<button class="btn ghost" id="menu">Sair do treino</button>'
      : '<button class="btn ghost" id="menu">Salvar e sair</button><button class="btn ghost danger" id="quit">Desistir</button>'}</div>
    ${tr}
    <div class="vol-box"><label>Música<input type="range" id="vol-music" min="0" max="100"></label><label>Efeitos<input type="range" id="vol-sfx" min="0" max="100"></label></div>`, true);
  if (train) {
    const sync = () => {
      if (!document.getElementById('tr-stage')) return; // a pausa fechou (troca de fase)
      document.querySelectorAll<HTMLElement>('#screen [data-lv]').forEach(b => { const on = +b.dataset.lv! === train.level(); b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on)); });
      $('tr-stage').textContent = `${train.stages[train.stage()]} ›`;
      const eq = train.equipped();
      document.querySelectorAll<HTMLElement>('#screen .tr-rel [data-r]').forEach(b => { const k = eq.indexOf(b.dataset.r as RelicId); b.classList.toggle('sel', k >= 0); b.setAttribute('aria-pressed', String(k >= 0)); b.querySelector('kbd')!.textContent = k >= 0 ? RELIC_KEYS[k] : '+'; });
    };
    document.querySelectorAll<HTMLElement>('#screen [data-lv]').forEach(b => b.onclick = () => { train.onLevel(+b.dataset.lv!); sync(); });
    $('tr-stage').onclick = () => { train.onStage((train.stage() + 1) % train.stages.length); sync(); };
    document.querySelectorAll<HTMLElement>('#screen .tr-rel [data-r]').forEach(b => b.onclick = () => { train.onEquip(b.dataset.r as RelicId); sync(); });
    sync();
  }
  volumeSliders();
  $('resume').onclick = onResume;
  $('school').onclick = onSchool;
  $('menu').onclick = onMenu;
  $('tips').onclick = () => dicas.codex(() => pause(onResume, onQuit, onHelp, onSchool, onMenu, training, train), 'Pausa');
  document.getElementById('quit')?.addEventListener('click', onQuit);
  nav.setBack('Jogo', onResume);
  nav.focusFirst();
}

/** Opções do jogo: uma folha só, com seções. */
export function options(onBack: () => void, to = 'Menu') {
  show(`<div class="eyebrow">Opções</div>
    <div class="opt-sec">Som</div>
    <div class="vol-box"><label>Música<input type="range" id="vol-music" min="0" max="100"></label><label>Efeitos<input type="range" id="vol-sfx" min="0" max="100"></label></div>
    <p class="opt-hint">A tecla M ou o botão de som no canto liga e desliga tudo.</p>
    <div class="opt-sec">Dicas</div>
    <div class="actions opt-tips"><button class="btn ghost" id="opt-tips" aria-pressed="${!save.tipsOff()}">Dicas automáticas: ${save.tipsOff() ? 'desligadas' : 'ligadas'}</button><button class="btn ghost" id="opt-tips-reset">Mostrar todas de novo</button></div>
    <p class="opt-hint" id="opt-tips-hint">Aparecem no começo de cada fase e na primeira vez que algo novo acontece. Todas ficam no menu Dicas.</p>
    <div class="opt-sec">Tela</div>
    <div class="actions"><button class="btn ghost" id="opt-fs">Tela cheia</button></div>
    <div class="actions"><button class="btn" id="opt-back">Voltar</button></div>`, true);
  volumeSliders();
  $('opt-fs').onclick = () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen?.().catch(() => {}); };
  $('opt-back').onclick = onBack;
  $('opt-tips').onclick = () => { save.setTipsOff(!save.tipsOff()); options(onBack, to); };
  $('opt-tips-reset').onclick = () => { save.resetTips(); $('opt-tips-hint').textContent = 'Pronto: as dicas vão aparecer de novo.'; $('opt-tips').textContent = 'Dicas automáticas: ligadas'; };
  nav.setBack(to, onBack);
  nav.focusFirst();
}

/** Liga os controles de volume (música e efeitos) da tela aberta. */
function volumeSliders() {
  const v = getVolumes();
  const m = $('vol-music') as HTMLInputElement, f = $('vol-sfx') as HTMLInputElement;
  m.value = String(Math.round(v.music * 100)); f.value = String(Math.round(v.sfx * 100));
  const save = () => { const nv = { music: +m.value / 100, sfx: +f.value / 100 }; setVolumes(nv); setVolumePref(nv); };
  m.oninput = save; f.oninput = save;
  f.onchange = () => spellSfx.cast(getSchoolForPreview());
}
let previewSchool: SchoolId = 'arcano';
const getSchoolForPreview = () => previewSchool;

/** Painel da sala de treinamento: liga os bots e escolhe a dificuldade. */
export function trainPanel(levels: string[] | null, cur = 0, onPick?: (i: number) => void, stages?: { names: string[]; cur: number; onPick: (i: number) => void }) {
  const el = $('train');
  el.classList.toggle('hidden', !levels);
  if (!levels) { el.innerHTML = ''; return; }
  el.innerHTML = `<span class="tr-t">Bonecos de treino${isTouch() ? '' : ` <small>${document.body.classList.contains('pad') ? 'L3' : 'B'}</small>`}</span>` + levels.map((n, i) => `<button class="tr-b${i === cur ? ' on' : ''}" data-i="${i}">${n}</button>`).join('')
    + (stages ? `<span class="tr-t tr-f">Fase</span><select class="tr-s">${stages.names.map((n, i) => `<option value="${i}"${i === stages.cur ? ' selected' : ''}>${n}</option>`).join('')}</select>` : '');
  const sel = el.querySelector<HTMLSelectElement>('.tr-s');
  if (sel && stages) { sel.onpointerdown = e => e.stopPropagation(); sel.onchange = () => { sel.blur(); stages.onPick(+sel.value); }; }
  el.querySelectorAll<HTMLElement>('.tr-b').forEach(b => { b.onpointerdown = e => { e.stopPropagation(); onPick?.(+b.dataset.i!); }; });
}

// ---------- HUD ----------
let bannerTimer = 0;
export function banner(title: string, sub = '', ms = 2400) {
  const b = $('banner');
  b.querySelector('.b-title')!.textContent = title;
  b.querySelector('.b-sub')!.textContent = sub;
  b.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => b.classList.remove('show'), ms);
}

let toastTimer = 0;
/** Aviso curto no alto da tela (controle conectado, etc.). */
export function toast(text: string, ms = 2200) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t!.classList.remove('show'), ms);
}

export function centerMsg(text: string, color = '#fff') {
  const c = $('center-msg');
  c.textContent = text;
  c.style.color = color;
}

export function fx(id: 'rewind' | 'hurt' | 'dying', opacity: number) {
  ($(`fx-${id}`) as HTMLElement).style.opacity = String(opacity);
}

export function showHud(on: boolean) { $('hud').classList.toggle('hidden', !on); if (!on) $('train').classList.add('hidden'); }

export interface HudData {
  hp: number; maxHp: number; lives?: number; where: string; objective: string; score: number; best: number; crystals: number; canBuy: boolean;
  boss: { name: string; frac: number } | null;
  slots: { icon: string; key: string; code: string; color: string; frac: number }[];
  relics: RelicId[]; equip?: RelicId[]; canEquip?: boolean;
  /** Recurso da classe: chi do Monge (orbes) ou Fúria do Licantropo (barra). */
  res?: { label: string; v: number; max: number; dots?: boolean };
  /** Efeitos ativos no herói (losango na cor do efeito + nome) e escuridão nas bordas da tela (0 a 1). */
  status?: { name: string; color: string }[];
  dark?: number;
}

let lastSlotsKey = '';
let lastRelics = '';
// O HUD é chamado a cada quadro: cada valor só é escrito na página quando muda,
// para o navegador não refazer estilo e layout à toa durante a luta.
const hudEl: Record<string, HTMLElement> = {};
const hudLast: Record<string, string> = {};
const he = (id: string) => hudEl[id] ??= $(id);
function txt(id: string, v: string) { if (hudLast[id] !== v) { hudLast[id] = v; he(id).textContent = v; } }
function htm(id: string, v: string) { if (hudLast[id] !== v) { hudLast[id] = v; he(id).innerHTML = v; } }
function tog(id: string, cls: string, on: boolean) { const k = id + '.' + cls, v = on ? '1' : ''; if (hudLast[k] !== v) { hudLast[k] = v; he(id).classList.toggle(cls, on); } }
export function updateHud(d: HudData) {
  fill(he('hp-fill'), d.hp / d.maxHp);
  txt('hp-text', `${Math.ceil(d.hp)} / ${d.maxHp}`);
  const stKey = (d.status ?? []).map(x => x.name).join('|');
  if (hudLast.status !== stKey) {
    hudLast.status = stKey;
    let st = document.getElementById('st-row');
    if (!st) { st = document.createElement('div'); st.id = 'st-row'; st.className = 'st-row'; $('hp-text').closest('.hp')!.after(st); }
    st.replaceChildren(...(d.status ?? []).map(x => { const e = document.createElement('span'); e.className = 'st'; const i = document.createElement('i'); i.style.background = x.color; i.style.boxShadow = `0 0 6px ${x.color}`; e.append(i, x.name); return e; }));
  }
  const dk = (d.dark ?? 0) > 0 ? (d.dark! >= 1 ? '1' : d.dark!.toFixed(1)) : '';
  if (hudLast.dark !== dk) {
    hudLast.dark = dk;
    let v = document.getElementById('dark-vig');
    if (!v && dk) { v = document.createElement('div'); v.id = 'dark-vig'; $('hud').prepend(v); }
    if (v) v.style.opacity = dk || '0';
  }
  let res = document.getElementById('res');
  if (d.res && !res) { res = document.createElement('div'); res.id = 'res'; res.className = 'res'; $('hp-text').closest('.hp')!.after(res); }
  if (res) {
    if (res.classList.contains('hidden') === !!d.res) res.classList.toggle('hidden', !d.res);
    if (d.res) {
      const k = `${d.res.label}|${d.res.v}`;
      if (res.dataset.k !== k) {
        const bar = !d.res.dots && res.querySelector('.res-bar b');
        if (bar && res.dataset.l === d.res.label) { fill(bar, d.res.v / d.res.max); res.querySelector('.res-n')!.textContent = String(Math.round(d.res.v)); }
        else res.innerHTML = `<span class="res-l">${d.res.label}</span>` + (d.res.dots
          ? `<span class="res-dots">${Array.from({ length: d.res.max }, (_, i) => `<i class="${i < d.res!.v ? 'on' : ''}"></i>`).join('')}</span>`
          : `<span class="res-bar"><b style="transform:scaleX(${(d.res.v / d.res.max).toFixed(3)})"></b></span><span class="res-n num">${Math.round(d.res.v)}</span>`);
        res.dataset.k = k; res.dataset.l = d.res.label;
      }
    }
  }
  const lv = he('lives');
  const lk = d.lives === undefined ? '' : String(d.lives);
  if (lv && lv.dataset.k !== lk) {
    const lost = lv.dataset.k && lk && +lk < +lv.dataset.k;
    lv.dataset.k = lk;
    lv.classList.toggle('hidden', !lk);
    lv.innerHTML = lk ? Array.from({ length: LIVES }, (_, i) => `<i class="${i < d.lives! ? 'on' : ''}${lost && i === d.lives ? ' gone' : ''}"></i>`).join('') : '';
    lv.title = lk ? `${lk} ${lk === '1' ? 'vida' : 'vidas'}` : '';
  }
  txt('where', d.where);
  htm('objective', d.objective);
  if (hudLast.scoreN !== String(d.score)) { hudLast.scoreN = String(d.score); txt('score', fmt(d.score)); }
  txt('crys', String(d.crystals));
  tog('btn-grim', 'glow', d.canBuy);
  const best = Math.max(d.best, d.score);
  if (hudLast.bestN !== String(best)) { hudLast.bestN = String(best); txt('best', `Recorde: ${fmt(best)}`); }
  tog('bossbar', 'hidden', !d.boss);
  if (d.boss) { txt('boss-name', d.boss.name); fill(he('boss-fill'), d.boss.frac); }
  const key = d.slots.map(s => s.key + s.icon).join('|');
  const bar = $('hotbar');
  if (key !== lastSlotsKey) {
    lastSlotsKey = key;
    // grupos para o celular: habilidades em fila à esquerda do ataque, relíquias em arco acima dele
    let nSk = 0, nRl = 0;
    bar.innerHTML = d.slots.map(s => { const rel = s.code.startsWith('Key'); const g = rel ? 'relic' : 'skill', gi = rel ? nRl++ : nSk++; return `<div class="slot g-${g}" data-code="${s.code}" style="--c:${s.color};--i:${gi}">${medal(s.icon, 32)}<div class="cd"></div><div class="k">${s.key === 'ESPAÇO' ? 'Esp' : s.key === 'ESQUIVA' ? '' : s.key}</div></div>`; }).join('');
  }
  d.slots.forEach((s, i) => {
    const el = bar.children[i] as HTMLElement;
    if (!el) return;
    // recarga em passos de 1%: o círculo só é redesenhado quando muda de verdade
    const p = `${Math.round((1 - s.frac) * 100)}%`;
    if (el.dataset.p !== p) { el.dataset.p = p; (el.querySelector('.cd') as HTMLElement).style.setProperty('--p', p); }
    const ready = s.frac >= 1;
    const seen = !!el.dataset.seen;
    el.dataset.seen = '1';
    if (ready === el.classList.contains('ready')) return;
    el.classList.toggle('ready', ready);
    // ficou pronta: pulso curto pela API de animação, sem forçar layout (antes: offsetWidth)
    if (ready && seen) pulse(el);
  });
  const eq = d.equip ?? d.relics;
  const rk = d.relics.join(',') + '|' + eq.join(',') + (d.canEquip ? '!' : '');
  if (rk !== lastRelics) {
    lastRelics = rk;
    $('relics-owned').classList.toggle('pick', !!d.canEquip);
    $('relics-owned').innerHTML = d.relics.map(r => `<div class="r${eq.includes(r) || isPassiveRelic(r) ? '' : ' off'}" data-r="${r}" title="${RELICS[r].name}" style="--c:${RELICS[r].color}">${medal(RELIC_ICON[r], 16)}</div>`).join('');
  }
}

/** Na sala de treinamento, tocar numa relíquia do canto equipa ou tira. */
export function onRelicPick(fn: (r: RelicId) => void) {
  $('relics-owned').addEventListener('pointerdown', e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.r');
    if (!el || !$('relics-owned').classList.contains('pick')) return;
    e.stopPropagation(); fn(el.dataset.r as RelicId);
  });
}
