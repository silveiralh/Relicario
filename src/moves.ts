// Golpes das classes (teclas 1, 2, 3) e a cura (tecla 4): regras do jogo, sem nada de desenho.
// O golpe começa (evento 'move', a animação toca), acerta depois de um instante (evento 'moveHit')
// e prende o herói um pouco no lugar, para o golpe ter peso.
import { PLAYER } from './config';
import { hitProps } from './hazards';
import { canStand, getFloor, heightAt, inRect, walkable } from './level';
import { ClassId, CLASSES, DODGE, isMelee, kit, MELEE, MOVE_INFO, MoveType } from './classes';
import { basicLevelMul, SCHOOLS } from './schools';
import { aliveTargets, damageMonster, GameEvent, Input, monsterWalk, radiusOf, strikeTargets } from './sim';
import { basicOf, classHitStatus, OWNER, pushShot } from './spells';
import { GameState, Monster, Player } from './state';
import { COMBO_WINDOW, isFinisher, kitFor } from './melee';

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export const heroKit = (p: Player) => (p.cls === 'licantropo' ? lycKit(p) : kit(p.cls ?? 'mago', p.kitSlots));
/** Posição da esquiva (Espaço) na lista de golpes: depois dos 3 golpes e da cura. */
export const DODGE_I = 4;
/** Golpes do kit + a esquiva da classe (índice DODGE_I). */
export const allMoves = (p: Player) => [...heroKit(p), DODGE[p.cls ?? 'mago']];

/** O que voa nos golpes de arremesso: a própria arma da classe (melee só ataca de longe arremessando a arma). */
const THROWN: Partial<Record<ClassId, 'dagger' | 'potion' | 'hammer' | 'axe'>> = { ladino: 'dagger', bruxa: 'potion', guardiao: 'hammer', licantropo: 'axe' };

/** Dano base dos golpes: segue a escola e o aprimoramento de Poder. */
const base = (p: Player) => SCHOOLS[p.school].dmg * 1.1 * p.stats.dmgMul;

function foes(s: GameState, p: Player, x: number, y: number, r: number) {
  return s.monsters.filter(m => m.deadT <= 0 && m.spawnT <= 0 && (m.floor === p.floor || m.floor === p.floor + 1) && dist(m.x, m.y, x, y) < r + radiusOf(m));
}

function nearestFoe(s: GameState, p: Player, x: number, y: number, r: number): Monster | null {
  let best: Monster | null = null, bd = Infinity;
  for (const m of foes(s, p, x, y, r)) { const d = dist(m.x, m.y, x, y); if (d < bd) { bd = d; best = m; } }
  return best;
}

function knock(s: GameState, m: Monster, fx: number, fy: number, k: number) {
  if (m.kind === 'boss' || m.hp <= 0) return;
  const d = dist(m.x, m.y, fx, fy) || 1;
  const nx = m.x + ((m.x - fx) / d) * k, ny = m.y + ((m.y - fy) / d) * k;
  if (canStand(monsterWalk(s, m), nx, ny, radiusOf(m))) { m.x = nx; m.y = ny; }
  m.atkT = 0; m.hurtT = 0.35;
}

/** Desliza o herói (esquiva/avanço) até onde der para pisar. */
function slide(s: GameState, p: Player, ang: number, len: number) {
  const stairOpen = s.openStairs > p.floor;
  const tgt = aliveTargets(s, getFloor(p.floor));
  const test = (x: number, y: number) => walkable(p.floor, stairOpen, x, y, tgt);
  let bx = p.x, by = p.y;
  for (let d = 0.2; d <= len; d += 0.2) {
    const nx = p.x + Math.cos(ang) * d, ny = p.y + Math.sin(ang) * d;
    if (canStand(test, nx, ny, PLAYER.radius)) { bx = nx; by = ny; } else break;
  }
  const fx = p.x, fy = p.y;
  p.x = bx; p.y = by;
  return { fx, fy };
}

/**
 * Onde o herói termina um golpe que o desloca (só para a tela: o boneco segue o caminho da demo
 * e precisa chegar onde o jogo vai pô-lo). Não muda o estado. null = o golpe não desloca.
 */
export function moveEnd(s: GameState, p: Player, i: number, ax: number, ay: number): { x: number; y: number } | null {
  const mv = allMoves(p)[i];
  if (!mv) return null;
  const k = mv.kind ?? mv.type, q = { ...p }, face = Math.atan2(ay - p.y, ax - p.x);
  const go = (ang: number, len: number) => { slide(s, q, ang, len); return { x: q.x, y: q.y }; };
  const toFoe = (r: number) => nearestFoe(s, p, ax, ay, 3) ?? nearestFoe(s, p, p.x, p.y, r);
  switch (k) {
    case 'leap': case 'tiger': { const m = toFoe(5.5); return m ? go(Math.atan2(m.y - p.y, m.x - p.x), Math.min(Math.max(0, dist(m.x, m.y, p.x, p.y) - 0.9), 5)) : go(face, 3); }
    case 'through': case 'windstep': case 'pounce': {
      const m = toFoe(5);
      if (!m) return go(face, 2.5);
      const dm = dist(m.x, m.y, p.x, p.y);
      return go(Math.atan2(m.y - p.y, m.x - p.x), Math.min(k === 'pounce' ? Math.max(0, dm - 0.55) : dm + (k === 'through' ? 0.85 : 0.95), 5.5));
    }
    case 'backthrow': return go(face + Math.PI, 2.4);
    case 'shieldbash': return go(face, 3.4);
    case 'clonedash': return go(face, 3.6);
  }
  return null;
}

/** Duração do Voo na vassoura (s). */
export const BROOM_T = 2.6;
/** Onde a Bruxa está no Voo na vassoura: posição no mapa, altura do chão e rumo (tangente do círculo). */
export function broomPos(b: NonNullable<Player['broom']>, t = b.t) {
  const k = Math.min(1, t / b.T), a = b.a0 + k * Math.PI * 2;
  // aproxima do alvo no meio da volta; sobe no começo e desce no fim
  const r = Math.max(1.2, b.r - Math.min(b.r - 1.2, 1.6) * Math.sin(k * Math.PI));
  const h = Math.min(1, k * 5) * Math.min(1, (1 - k) * 5) * 1.7;
  const x = b.cx + Math.cos(a) * r, y = b.cy + Math.sin(a) * r;
  return { x, y, h, face: a + Math.PI / 2, k };
}
/** Passo do voo: solta uma poção a cada 0,26 s no meio da volta e acaba devolvendo a Bruxa ao lugar. */
function stepBroom(s: GameState, p: Player, dt: number, ev: GameEvent[]) {
  const b = p.broom!;
  b.t += dt;
  const k = b.t / b.T;
  if (k > 0.22 && k < 0.82 && b.t > b.n * 0.26 + 0.6) {
    b.n++;
    const q = broomPos(b), fh = heightAt(p.floor, p.x, p.y);
    let tx = b.cx + (Math.random() - 0.5) * 1.8, ty = b.cy + (Math.random() - 0.5) * 1.8;
    if (!inRect(getFloor(p.floor).rect, tx, ty)) { tx = b.cx; ty = b.cy; }
    const fly = 0.35;
    s.teles.push({ id: s.nextId++, x: tx, y: ty, r: 1.1, t: fly, total: fly, dmg: b.dmg, floor: p.floor, kind: 'playerRune', school: p.school, drop: 1 });
    ev.push({ type: 'potion', fx: q.x, fy: q.y, fh: fh + q.h + 1, tx, ty, th: fh, dur: fly, school: p.school });
  }
  if (b.t >= b.T) p.broom = undefined;
}

/** Esquiva: para onde está andando; parado, para trás. */
export function dodgeAngle(p: Player, input: Input) {
  return input.moveX || input.moveY ? Math.atan2(input.moveY, input.moveX) : p.face + Math.PI;
}

/** Jogo em dupla (convidado): a esquiva desliza já na tela de quem apertou; o anfitrião confia na posição. */
export function predictDodge(s: GameState, input: Input) {
  const p = s.player;
  if (!input.dodge || p.dead || (p.mcd?.[DODGE_I] ?? 0) > 0) return;
  slide(s, p, dodgeAngle(p, input), dodgeLen(p));
  (p.mcd ??= [0, 0, 0, 0, 0])[DODGE_I] = MOVE_INFO.dodge.cd;
}

/** Quanto cada esquiva anda (casas): o tempero de cada herói tem um custo (doc da análise, 17/12). */
const DODGE_LEN: Partial<Record<ClassId, number>> = { cavaleiro: 1.8, patrulheiro: 2.2, necromante: 2.2, bruxa: 3.2, monge: 3.2, engenheiro: 2.4 };
export const dodgeLen = (p: Player) => (p.cls === 'licantropo' && p.wolf ? 3 : DODGE_LEN[p.cls ?? 'mago'] ?? 2.6);
const DODGE_CD: Partial<Record<ClassId, number>> = { barbaro: 2, druida: 2, guardiao: 2, ladino: 2.2 };
const DODGE_INV: Partial<Record<ClassId, number>> = { bruxa: 0.25, vampiro: 0.3 };
/** Ladino: 2 cargas de esquiva. */
const LADINO_CH = 2;

/** Recarga da esquiva logo depois de usar (o Ladino gasta uma carga e pode esquivar de novo logo). */
function dodgeCd(p: Player) {
  if (p.cls === 'ladino') {
    if ((p.dgCh ?? LADINO_CH) === LADINO_CH) p.dgRe = DODGE_CD.ladino!;
    p.dgCh = Math.max(0, (p.dgCh ?? LADINO_CH) - 1);
    return p.dgCh > 0 ? 0.3 : p.dgRe ?? DODGE_CD.ladino!;
  }
  return (DODGE_CD[p.cls ?? 'mago'] ?? MOVE_INFO.dodge.cd) * (p.stats.rateMul > 0 ? Math.max(0.6, p.stats.rateMul) : 1);
}

/** Cargas do Ladino voltando uma a uma. */
function dodgeCharges(p: Player, dt: number) {
  if (p.cls !== 'ladino' || (p.dgCh ?? LADINO_CH) >= LADINO_CH) return;
  p.dgRe = (p.dgRe ?? DODGE_CD.ladino!) - dt;
  if (p.dgRe <= 0) { p.dgCh = (p.dgCh ?? 0) + 1; p.dgRe = DODGE_CD.ladino!; }
  if ((p.dgCh ?? 0) === 0) p.mcd![DODGE_I] = Math.max(0, p.dgRe);
}

/**
 * Esquiva de cada herói: desliza (sem dano por um instante) e faz o tempero da classe.
 * O visual fica em render/kindfx.ts (dg_<classe>).
 */
function dodgeHero(s: GameState, p: Player, ax: number, ay: number, ev: GameEvent[]) {
  const ang = Math.atan2(ay - p.y, ax - p.x), ph = heightAt(p.floor, p.x, p.y), f = getFloor(p.floor);
  const cls = p.cls ?? 'mago';
  if (cls === 'licantropo' && p.wolf) p.fury = Math.max(0, (p.fury ?? 0) - 5);
  const { fx, fy } = slide(s, p, ang, dodgeLen(p));
  p.invT = Math.max(p.invT, DODGE_INV[cls] ?? 0.4); p.dashT = 0.25;
  const path = (r: number) => s.monsters.filter(m => {
    if (m.deadT > 0 || m.spawnT > 0 || m.floor !== p.floor) return false;
    const vx = p.x - fx, vy = p.y - fy, L2 = vx * vx + vy * vy || 1;
    const k = Math.max(0, Math.min(1, ((m.x - fx) * vx + (m.y - fy) * vy) / L2));
    return dist(m.x, m.y, fx + vx * k, fy + vy * k) < r + radiusOf(m);
  });
  const D = base(p);
  switch (cls) {
    case 'cavaleiro': p.shieldT = Math.max(p.shieldT, 0.4); break; // chega de escudo erguido
    case 'barbaro': for (const m of path(0.8)) knock(s, m, fx, fy, 1.1); break; // ombrada: empurra sem ferir
    case 'guardiao': { const m = path(0.9).sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0]; if (m) knock(s, m, fx, fy, 1.4); break; }
    case 'patrulheiro': p.dgPowT = 3; break; // próxima flecha carregada
    case 'druida': for (const m of foes(s, p, fx, fy, 1.6)) if (m.kind !== 'boss') { m.rootT = Math.max(m.rootT ?? 0, 0.5); m.atkT = 0; } break;
    case 'necromante': case 'ilusionista': {
      // eco (caveira) ou clone de vidro no ponto de saída: atrai os inimigos por 1 s; o clone estoura em cacos
      s.zones = s.zones.filter(z => !(z.kind === 'decoy' && (z.own ?? 0) === OWNER && z.total <= 1.2));
      if (inRect(f.rect, fx, fy)) s.zones.push({ id: s.nextId++, x: fx, y: fy, r: 0.1, t: 1, total: 1, dmg: cls === 'ilusionista' ? D * 0.8 : 0, floor: p.floor, kind: 'decoy', tick: 0, school: p.school, face: ang, ...(OWNER ? { own: 1 as const } : {}) });
      break;
    }
    case 'engenheiro': for (const m of foes(s, p, fx, fy, 2.2)) { m.atkT = 0; m.lungeT = 0; m.stunT = Math.max(m.stunT ?? 0, m.kind === 'boss' ? 0 : 0.6); } break; // fumaça: perdem o alvo
    default: break;
  }
  ev.push({ type: 'moveHit', mtype: 'dodge', kind: `dg_${cls}${cls === 'licantropo' && p.wolf ? '_lobo' : ''}`, x: fx, y: fy, h: ph, tx: p.x, ty: p.y, th: f.h, r: 0, face: ang });
}

/** Golpes de movimento do Ladino (recarga pela metade). */
const MOBILE = new Set(['leap', 'through', 'backthrow']);
/** Redemoinho de lâminas (Bárbaro): 5 giros andando através e em volta do alvo. */
export const WHIRL_T = 1.9;
function stepWhirl(s: GameState, p: Player, dt: number, ev: GameEvent[]) {
  const w = p.whirl!;
  w.t += dt; w.tick -= dt;
  // anda até o alvo, passa por ele e dá a volta
  const k = w.t / WHIRL_T, a = w.a0 + k * Math.PI * 1.6;
  const tx = w.cx + Math.cos(a) * 1.4 * Math.min(1, k * 3), ty = w.cy + Math.sin(a) * 1.4 * Math.min(1, k * 3);
  const d = dist(tx, ty, p.x, p.y);
  if (d > 0.05) slide(s, p, Math.atan2(ty - p.y, tx - p.x), Math.min(d, 6.5 * dt));
  if (w.tick <= 0) {
    w.tick = 0.38;
    const R = 3.4, ph = heightAt(p.floor, p.x, p.y);
    for (const m of foes(s, p, p.x, p.y, R)) { damageMonster(s, m, w.dmg, ev); classHitStatus(s, m, p.school, w.dmg * 0.5, ev); knock(s, m, p.x, p.y, 0.35); }
    strikeTargets(s, p.floor, p.x, p.y, R, 0, Math.PI, ev);
    ev.push({ type: 'moveHit', mtype: 'spin', kind: 'whirl', x: p.x, y: p.y, h: ph, tx: p.x, ty: p.y, th: getFloor(p.floor).h, r: R, face: p.face });
  }
  if (w.t >= WHIRL_T) p.whirl = undefined;
}

/** Recargas, início e acerto dos golpes. Roda depois do movimento, a cada passo. */
export function stepMoves(s: GameState, input: Input, dt: number, ev: GameEvent[]) {
  const p = s.player;
  p.mcd ??= [0, 0, 0, 0, 0];
  const cdt = dt * ((p.lagT ?? 0) > 0 ? 0.5 : 1);
  for (let i = 0; i <= DODGE_I; i++) p.mcd[i] = Math.max(0, (p.mcd[i] ?? 0) - cdt);
  dodgeCharges(p, cdt);
  if (p.dead) { p.act = undefined; p.whirl = undefined; return; }
  stepWeapon(s, p, dt, ev);
  if (p.whirl) stepWhirl(s, p, dt, ev);
  const moves = allMoves(p);
  if (p.broom) { stepBroom(s, p, dt, ev); p.act = undefined; return; }

  // esquiva (Espaço): corta o golpe em andamento, menos o Redemoinho
  const dodge = !!input.dodge && (p.mcd[DODGE_I] ?? 0) <= 0 && !p.whirl;
  if (dodge && p.act) p.act = undefined;
  // começa um golpe
  if (!p.act && (input.moves || dodge)) {
    const i = dodge ? DODGE_I : input.moves!.findIndex(Boolean);
    if (i >= 0 && i < moves.length && (p.mcd[i] ?? 0) <= 0 && formReady(p, moves[i].kind, ev)) {
      const mv = moves[i], info = MOVE_INFO[mv.type];
      let ax = input.aimX, ay = input.aimY;
      if (mv.type === 'dodge' || mv.type === 'dash') {
        // vai para onde está andando; parado, esquiva para trás e avança para frente
        const mx = input.moveX, my = input.moveY;
        const ang = mx || my ? Math.atan2(my, mx) : mv.type === 'dodge' ? p.face + Math.PI : p.face;
        ax = p.x + Math.cos(ang); ay = p.y + Math.sin(ang);
      }
      p.mcd[i] = info.cd * (mv.type === 'heal' ? 1 : p.stats.rateMul > 0 ? Math.max(0.6, p.stats.rateMul) : 1);
      // Ladino: golpes de movimento recarregam na metade do tempo (passiva)
      if (p.cls === 'ladino' && (mv.type === 'dash' || MOBILE.has(mv.kind ?? ''))) p.mcd[i] *= 0.5;
      if (i === DODGE_I) p.mcd[i] = dodgeCd(p);
      const dur = mv.kind === 'whirl' ? WHIRL_T : info.dur, hitAt = mv.kind === 'whirl' ? 0.05 : info.dur * info.hit;
      p.act = { i, t: 0, dur, hit: hitAt, done: false, ax, ay };
      if (mv.type !== 'dodge' && mv.type !== 'heal') p.face = Math.atan2(ay - p.y, ax - p.x);
      p.castId++;
      ev.push({ type: 'move', i, mtype: mv.type, x: p.x, y: p.y, h: heightAt(p.floor, p.x, p.y), ax, ay, dur: info.dur });
    }
  }

  const a = p.act;
  if (!a) return;
  a.t += dt;
  if (!a.done && a.t >= a.hit) {
    a.done = true;
    const mv = moves[a.i], hp0 = foeHp(s), hp1 = p.hp, n0 = s.nextId;
    if (a.i === DODGE_I) dodgeHero(s, p, a.ax, a.ay, ev);
    else if (!(mv.kind && hitKind(s, p, mv.kind, mv.type, a.ax, a.ay, ev))) hitMove(s, p, mv.type, a.ax, a.ay, ev);
    // marca o que o golpe criou: a tela esconde a marca genérica quando o efeito vem da demo
    const tag = p.castId * 2 + OWNER;
    for (const t of s.teles) if (t.id >= n0) t.mv = tag;
    for (const sh of s.shots) if (sh.id >= n0 && !sh.enemy) sh.mv = tag;
    afterHit(s, p, mv.kind, hp0 - foeHp(s), p.hp - hp1, ev);
  }
  if (a.t >= a.dur) p.act = undefined;
}

// ---------- recursos das classes: chi do Monge, Fúria e forma de lobo do Licantropo, sangue do Vampiro ----------
const CHI_GAIN: Record<string, number> = { combo: 1, kickup: 1, spinkick: 1, tiger: 1, palmshot: 1, windstep: 1, chiwave: 1, flurry: 2 };
export const WOLF_MOVES = new Set(['claws', 'howl', 'pounce', 'wspin', 'wbite', 'pack', 'frenzy', 'hop']);
export const HUMAN_MOVES = new Set(['wslash', 'wthrow', 'boomer']);
const foeHp = (s: GameState) => s.monsters.reduce((t, m) => t + (m.deadT <= 0 ? Math.max(0, m.hp) : 0), 0);
function setWolf(p: Player, on: boolean, ev: GameEvent[]) {
  if (!!p.wolf === on) return;
  p.wolf = on;
  ev.push({ type: 'form', wolf: on, x: p.x, y: p.y });
}
/** Golpe de lobo pede Fúria (vira lobo sozinho se tiver); golpe humano volta à forma humana. */
function formReady(p: Player, kind: string | undefined, ev: GameEvent[]) {
  if (p.cls !== 'licantropo' || !kind) return true;
  if (WOLF_MOVES.has(kind)) {
    if ((p.fury ?? 0) < 10) return false;
    setWolf(p, true, ev);
  } else if (HUMAN_MOVES.has(kind)) setWolf(p, false, ev);
  else if (kind === 'shift' && !p.wolf && (p.fury ?? 0) < 10) return false;
  return true;
}
/** Transformar e voltar a humano: uivo com dano e empurrão em área grande. */
const HOWL_R = 6.5;
function howlBlast(s: GameState, p: Player, D: number, ev: GameEvent[]) {
  for (const m of foes(s, p, p.x, p.y, HOWL_R)) { damageMonster(s, m, D, ev); classHitStatus(s, m, p.school, D * 0.5, ev); knock(s, m, p.x, p.y, 1.6); }
}
/** Licantropo: humano só tem golpes de humano e o lobo só de lobo; Transformar aparece nas duas formas. */
const LYC_HUMAN_DEF = ['wslash', 'wthrow', 'boomer'], LYC_WOLF_DEF = ['claws', 'pounce', 'howl', 'wspin', 'wbite'];
function lycKit(p: Player) {
  const c = CLASSES.licantropo, sl = kit('licantropo', p.kitSlots).slice(0, 3);
  const fits = (k?: string) => !!k && (p.wolf ? WOLF_MOVES : HUMAN_MOVES).has(k);
  const pick = sl.filter(m => fits(m.kind));
  for (const k of p.wolf ? LYC_WOLF_DEF : LYC_HUMAN_DEF) { if (pick.length >= 2) break; const m = c.moves.find(x => x.kind === k); if (m && !pick.includes(m)) pick.push(m); }
  return [...pick.slice(0, 2), c.moves.find(x => x.kind === 'shift')!, c.heal];
}

function afterHit(s: GameState, p: Player, kind: string | undefined, dealt: number, healed: number, ev: GameEvent[]) {
  if (!kind) return;
  if (p.cls === 'monge' && dealt > 0 && CHI_GAIN[kind]) p.chi = Math.min(5, (p.chi ?? 0) + CHI_GAIN[kind]);
  if (p.cls === 'licantropo') {
    if (HUMAN_MOVES.has(kind)) p.fury = Math.min(100, (p.fury ?? 0) + 34);
    if (WOLF_MOVES.has(kind)) { p.fury = Math.max(0, (p.fury ?? 0) - 10); if (p.fury <= 0 && p.wolf) { setWolf(p, false, ev); howlBlast(s, p, base(p) * MOVE_INFO.nova.mul, ev); ev.push({ type: 'moveHit', mtype: 'nova', kind: 'howl', x: p.x, y: p.y, h: heightAt(p.floor, p.x, p.y), tx: p.x, ty: p.y, th: getFloor(p.floor).h, r: HOWL_R, face: p.face }); } }
  }
  // mordidas: parte do dano volta como vida
  if ((kind === 'bite' || kind === 'wbite') && dealt > 0) {
    const amount = Math.round(dealt * 0.35);
    if (amount > 0 && healed <= 0) { p.hp = Math.min(p.maxHp, p.hp + amount); ev.push({ type: 'heal', x: p.x, y: p.y, h: heightAt(p.floor, p.x, p.y), amount }); }
  }
}

/** Quanto o herói anda enquanto golpeia (1 = livre). */
export function moveRoot(p: Player) {
  if (p.broom) return 0;
  if (!p.act || p.dead) return 1;
  return MOVE_INFO[allMoves(p)[p.act.i].type].root;
}

function hitMove(s: GameState, p: Player, type: MoveType, ax: number, ay: number, ev: GameEvent[]) {
  const ph = heightAt(p.floor, p.x, p.y);
  const D = base(p) * MOVE_INFO[type].mul;
  const face = Math.atan2(ay - p.y, ax - p.x);
  const out = (tx: number, ty: number, r: number) => ev.push({ type: 'moveHit', mtype: type, x: p.x, y: p.y, h: ph, tx, ty, th: getFloor(p.floor).h, r, face });
  const f = getFloor(p.floor);
  const clampAim = (maxD: number) => {
    let d = dist(ax, ay, p.x, p.y);
    const k = d > maxD ? maxD / d : 1;
    let tx = p.x + (ax - p.x) * k, ty = p.y + (ay - p.y) * k;
    if (!inRect(f.rect, tx, ty)) { tx = p.x; ty = p.y; d = 0; }
    return { tx, ty };
  };
  switch (type) {
    case 'proj': case 'throw': case 'arrow': {
      const look = type === 'arrow' ? (p.cls === 'engenheiro' ? 'bolt' : 'arrow') : type === 'throw' ? THROWN[p.cls ?? 'mago'] ?? 'dagger' : undefined;
      const sc = SCHOOLS[p.school];
      const speed = type === 'arrow' ? 20 : type === 'throw' ? 13 : sc.speed * 1.1;
      pushShot(s, p.school, p.x, p.y, face, p.floor, {
        dmg: D, size: type === 'proj' ? 1.6 : 1, bm: 1.4, vx: Math.cos(face) * speed, vy: Math.sin(face) * speed,
        life: type === 'arrow' ? 0.6 : 0.75, pierce: type === 'arrow' ? 3 : type === 'proj' ? 1 : 0, look,
      });
      out(p.x, p.y, 0);
      break;
    }
    case 'beam': {
      const m = nearestFoe(s, p, ax, ay, 3) ?? nearestFoe(s, p, p.x, p.y, 7);
      const { tx, ty } = m ? { tx: m.x, ty: m.y } : clampAim(6);
      for (let k = 0; k < 3; k++) s.teles.push({ id: s.nextId++, x: tx, y: ty, r: 1.0, t: 0.12 + k * 0.26, total: 0.12 + k * 0.26, dmg: D, floor: p.floor, kind: 'playerRune', school: p.school, ...(p.cls === 'necromante' ? { drain: 1 as const } : {}) });
      out(tx, ty, 1);
      break;
    }
    case 'summon': {
      // melee não lança magia longe: o que ele invoca (matilha, chão sagrado) aparece perto dele
      const reach = isMelee(p.cls) ? 3.5 : 6;
      const m0 = nearestFoe(s, p, ax, ay, 2.5), m = m0 && dist(m0.x, m0.y, p.x, p.y) <= reach + 0.5 ? m0 : null;
      const { tx, ty } = m ? { tx: m.x, ty: m.y } : clampAim(reach);
      s.teles.push({ id: s.nextId++, x: tx, y: ty, r: 1.8, t: 0.45, total: 0.45, dmg: D, floor: p.floor, kind: p.cls === 'druida' ? 'playerRoots' : 'playerRune', school: p.school });
      out(tx, ty, 1.8);
      break;
    }
    case 'rain': {
      const { tx, ty } = clampAim(7);
      for (let k = 0; k < 9; k++) {
        const ang = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 1.7;
        const x = tx + Math.cos(ang) * d, y = ty + Math.sin(ang) * d;
        if (!inRect(f.rect, x, y)) continue;
        s.teles.push({ id: s.nextId++, x, y, r: 0.85, t: 0.3 + k * 0.05, total: 0.3 + k * 0.05, dmg: D, floor: p.floor, kind: 'playerRune', school: p.school, arrow: 1 });
      }
      out(tx, ty, 1.9);
      break;
    }
    case 'nova': {
      const R = 3.2;
      for (const m of foes(s, p, p.x, p.y, R)) { damageMonster(s, m, D, ev); classHitStatus(s, m, p.school, D, ev); knock(s, m, p.x, p.y, 1.2); }
      for (const sh of s.shots) if (sh.enemy && dist(sh.x, sh.y, p.x, p.y) < R) sh.life = 0;
      out(p.x, p.y, R);
      break;
    }
    case 'slash': {
      const R = 2.5;
      for (const m of foes(s, p, p.x, p.y, R)) {
        let d = Math.atan2(m.y - p.y, m.x - p.x) - face;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        if (Math.abs(d) < 1.25 || dist(m.x, m.y, p.x, p.y) < 0.8) { damageMonster(s, m, D, ev); classHitStatus(s, m, p.school, D, ev); knock(s, m, p.x, p.y, 0.5); }
      }
      out(p.x + Math.cos(face) * 1.2, p.y + Math.sin(face) * 1.2, R);
      break;
    }
    case 'slam': {
      const tx = p.x + Math.cos(face) * 1.5, ty = p.y + Math.sin(face) * 1.5;
      for (const m of foes(s, p, tx, ty, 1.7)) { damageMonster(s, m, D, ev); classHitStatus(s, m, p.school, D, ev); knock(s, m, tx, ty, 0.9); }
      out(tx, ty, 1.7);
      break;
    }
    case 'spin': {
      const R = 2.5;
      for (const m of foes(s, p, p.x, p.y, R)) { damageMonster(s, m, D, ev); classHitStatus(s, m, p.school, D, ev); knock(s, m, p.x, p.y, 0.6); }
      s.teles.push({ id: s.nextId++, x: p.x, y: p.y, r: R, t: 0.3, total: 0.3, dmg: D * 0.8, floor: p.floor, kind: 'playerRune', school: p.school, quiet: 1 });
      out(p.x, p.y, R);
      break;
    }
    case 'shield': {
      p.shieldT = Math.max(p.shieldT, 2.6);
      ev.push({ type: 'shield', on: true });
      out(p.x, p.y, 1.2);
      break;
    }
    case 'dodge': case 'dash': {
      const ang = Math.atan2(ay - p.y, ax - p.x);
      const { fx, fy } = slide(s, p, ang, type === 'dash' ? 3.2 : dodgeLen(p));
      p.invT = Math.max(p.invT, 0.4); p.dashT = 0.25;
      if (type === 'dash') {
        // fere quem estava no caminho
        for (const m of s.monsters) {
          if (m.deadT > 0 || m.spawnT > 0 || m.floor !== p.floor) continue;
          const vx = p.x - fx, vy = p.y - fy, L2 = vx * vx + vy * vy || 1;
          const k = Math.max(0, Math.min(1, ((m.x - fx) * vx + (m.y - fy) * vy) / L2));
          if (dist(m.x, m.y, fx + vx * k, fy + vy * k) < 0.9 + radiusOf(m)) { damageMonster(s, m, D, ev); classHitStatus(s, m, p.school, D, ev); }
        }
      }
      ev.push({ type: 'moveHit', mtype: type, x: fx, y: fy, h: ph, tx: p.x, ty: p.y, th: getFloor(p.floor).h, r: 0, face: ang });
      break;
    }
    case 'turret': {
      // uma torreta por vez, um passo à frente do herói
      s.zones = s.zones.filter(z => !(z.kind === 'turret' && (z.own ?? 0) === (p === s.player ? 0 : 1)));
      let tx = p.x + Math.cos(face) * 1.1, ty = p.y + Math.sin(face) * 1.1;
      if (!inRect(f.rect, tx, ty) || !walkable(p.floor, false, tx, ty, aliveTargets(s, f))) { tx = p.x; ty = p.y; }
      s.zones.push({ id: s.nextId++, x: tx, y: ty, r: 0.1, t: 8, total: 8, dmg: D, floor: p.floor, kind: 'turret', tick: 0, cd: 0.4, school: p.school, ...(OWNER ? { own: 1 as const } : {}) });
      out(tx, ty, 0.8);
      break;
    }
    case 'bomb': {
      const m = nearestFoe(s, p, ax, ay, 2.5);
      const { tx, ty } = m ? { tx: m.x, ty: m.y } : clampAim(6);
      s.teles.push({ id: s.nextId++, x: tx, y: ty, r: 2.0, t: 0.45, total: 0.45, dmg: D, floor: p.floor, kind: 'playerRune', school: p.school, bomb: 1 });
      out(tx, ty, 2);
      break;
    }
    case 'heal': {
      const amount = Math.round(p.maxHp * 0.25);
      p.hp = Math.min(p.maxHp, p.hp + amount);
      const m = p.cls === 'necromante' ? nearestFoe(s, p, p.x, p.y, 7) : null;
      if (m) { damageMonster(s, m, base(p) * 1.2, ev); classHitStatus(s, m, p.school, base(p), ev); }
      ev.push({ type: 'heal', x: p.x, y: p.y, h: ph, amount, fromX: m?.x, fromY: m?.y });
      out(m?.x ?? p.x, m?.y ?? p.y, 1.1);
      break;
    }
  }
}

/**
 * Golpes próprios da demo de classes (campo kind). Devolve false quando o golpe ainda usa a regra comum.
 * Muralha que avança: parede da escola que corre à frente e empurra todos.
 * Chuva da escola: duas gotas da escola caem em cada inimigo (até 4).
 * Prisão em grupo: o efeito corre pelo chão e prende até 4 inimigos quando chega neles.
 * Círculo / Chão consagrado: 3 pulsos grandes no alvo.
 */
function hitKind(s: GameState, p: Player, kind: string, type: MoveType, ax: number, ay: number, ev: GameEvent[], vis = kind): boolean {
  const ph = heightAt(p.floor, p.x, p.y), f = getFloor(p.floor);
  const D = base(p) * MOVE_INFO[type].mul;
  const face = Math.atan2(ay - p.y, ax - p.x);
  const near4 = (r: number) => foes(s, p, p.x, p.y, r).sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y)).slice(0, 4);
  const out = (tx: number, ty: number, r: number, pts?: { x: number; y: number }[]) => ev.push({ type: 'moveHit', mtype: type, kind: vis, pts, x: p.x, y: p.y, h: ph, tx, ty, th: f.h, r, face });
  switch (kind) {
    case 'smokebomb': {
      // bomba de fumaça: o dobro da área de uma bomba comum
      const m = nearestFoe(s, p, ax, ay, 2.5);
      let tx = m ? m.x : ax, ty = m ? m.y : ay;
      if (!m && (dist(tx, ty, p.x, p.y) > 6 || !inRect(f.rect, tx, ty))) { tx = p.x + Math.cos(face) * 4; ty = p.y + Math.sin(face) * 4; if (!inRect(f.rect, tx, ty)) { tx = p.x; ty = p.y; } }
      s.teles.push({ id: s.nextId++, x: tx, y: ty, r: 4, t: 0.45, total: 0.45, dmg: D, floor: p.floor, kind: 'playerRune', school: p.school, bomb: 1 });
      out(tx, ty, 4);
      return true;
    }
    case 'whirl': {
      const m = nearestFoe(s, p, ax, ay, 3) ?? nearestFoe(s, p, p.x, p.y, 6);
      const cx = m ? m.x : p.x + Math.cos(face) * 2.5, cy = m ? m.y : p.y + Math.sin(face) * 2.5;
      p.whirl = { t: 0, tick: 0, cx, cy, a0: Math.atan2(p.y - cy, p.x - cx) + Math.PI, dmg: D * 0.55 };
      return true;
    }
    case 'tthrow': {
      // Cavaleiro: arremessa a espada (ou a lança), dano em área no impacto; ela fica cravada no chão
      if (p.wDrop || (p.wOut ?? 0) > 0) return true;
      const m = nearestFoe(s, p, ax, ay, 3.5) ?? nearestFoe(s, p, p.x, p.y, 9);
      const a = m ? Math.atan2(m.y - p.y, m.x - p.x) : face, d = m ? dist(m.x, m.y, p.x, p.y) : 5, sp = 16;
      p.face = a;
      pushShot(s, p.school, p.x, p.y, a, p.floor, { dmg: D * 1.2, size: 1.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: (d + 1.35) / sp, pierce: 6, look: 'sword', wpn: 'crava', quake: D * 0.9, qr: 3.2 });
      p.wOut = (d + 1.35) / sp + 0.1;
      out(m ? m.x : p.x + Math.cos(a) * d, m ? m.y : p.y + Math.sin(a) * d, 3.2);
      return true;
    }
    case 'tidewave': {
      // melee: a onda sai do golpe da arma no chão e anda pouco; ranged: muralha longa
      const L = isMelee(p.cls) ? 3.8 : 6.5, W = 2.2, dx = Math.cos(face), dy = Math.sin(face);
      for (const m of foes(s, p, p.x, p.y, L + 1)) {
        const along = (m.x - p.x) * dx + (m.y - p.y) * dy, lat = Math.abs(-(m.x - p.x) * dy + (m.y - p.y) * dx);
        if (along < -0.5 || along > L || lat > W + radiusOf(m)) continue;
        damageMonster(s, m, D * 1.1, ev); classHitStatus(s, m, p.school, D, ev);
        knock(s, m, m.x - dx, m.y - dy, Math.max(0.6, (L - along) * 0.45));
      }
      for (const sh of s.shots) if (sh.enemy) { const along = (sh.x - p.x) * dx + (sh.y - p.y) * dy; if (along > 0 && along < L && Math.abs(-(sh.x - p.x) * dy + (sh.y - p.y) * dx) < W) sh.life = 0; }
      out(p.x + dx * L, p.y + dy * L, W);
      return true;
    }
    case 'schoolrain': {
      const ms = near4(8);
      const pts = ms.length ? ms.map(m => ({ x: m.x, y: m.y })) : [{ x: ax, y: ay }].filter(q => inRect(f.rect, q.x, q.y));
      pts.forEach((q, i) => {
        for (let j = 0; j < 2; j++) {
          const t = 0.45 + (i * 2 + j) * 0.12;
          s.teles.push({ id: s.nextId++, x: q.x, y: q.y, r: j ? 0.8 : 1.2, t, total: t, dmg: D * (j ? 0.6 : 1), floor: p.floor, kind: 'playerRune', school: p.school, drop: 1, ...(j ? { quiet: 1 as const } : {}) });
        }
      });
      out(ax, ay, 1.2, pts);
      return true;
    }
    case 'bubbles': {
      const ms = near4(isMelee(p.cls) ? 3.5 : 7);
      if (!ms.length) return false;
      const pts = ms.map(m => ({ x: m.x, y: m.y }));
      for (const m of ms) {
        const t = 0.15 + dist(m.x, m.y, p.x, p.y) / 9;
        s.teles.push({ id: s.nextId++, x: m.x, y: m.y, r: 0.9, t, total: t, dmg: D * 0.6, floor: p.floor, kind: 'playerRune', school: p.school, jail: 1, quiet: 1 });
      }
      out(p.x, p.y, 1, pts);
      return true;
    }
    case 'shift': {
      // Transformar: vira lobo (com Fúria) ou volta a humano, com um uivo que empurra
      setWolf(p, !p.wolf, ev);
      howlBlast(s, p, D, ev);
      out(p.x, p.y, HOWL_R);
      return true;
    }
    case 'palm': {
      // Palma do dragão: gasta todo o chi; cada orbe soma dano
      const chi = p.chi ?? 0, tx = p.x + Math.cos(face) * 1.5, ty = p.y + Math.sin(face) * 1.5;
      for (const m of foes(s, p, tx, ty, 1.9)) { damageMonster(s, m, D * (1 + chi * 1.25), ev); classHitStatus(s, m, p.school, D, ev); knock(s, m, tx, ty, 1 + chi * 0.4); }
      p.chi = 0;
      out(tx, ty, 1.7 + chi * 0.15);
      return true;
    }
    case 'judgment': {
      // Martelo do julgamento: o Guardião arremessa o martelo, que cai no alvo (até 5 m) com um impacto em área
      const m0 = nearestFoe(s, p, ax, ay, 2.5), m = m0 && dist(m0.x, m0.y, p.x, p.y) <= 5.5 ? m0 : null;
      let tx = m ? m.x : p.x + Math.cos(face) * Math.min(5, dist(ax, ay, p.x, p.y)), ty = m ? m.y : p.y + Math.sin(face) * Math.min(5, dist(ax, ay, p.x, p.y));
      if (!inRect(f.rect, tx, ty)) { tx = p.x + Math.cos(face) * 1.5; ty = p.y + Math.sin(face) * 1.5; }
      // o martelo voa até o alvo no mesmo tempo em que o martelo gigante da escola cai do céu (0,75 s)
      const ang = Math.atan2(ty - p.y, tx - p.x), d = Math.max(0.6, dist(tx, ty, p.x, p.y)), fly = 0.7, sp = d / fly;
      pushShot(s, p.school, p.x, p.y, ang, p.floor, { dmg: 0, size: 1, bm: 1.4, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: fly, pierce: 0, look: 'hammer', vis: 1 });
      s.teles.push({ id: s.nextId++, x: tx, y: ty, r: 2.3, t: 0.75, total: 0.75, dmg: D * 1.4, floor: p.floor, kind: 'playerRune', school: p.school, quiet: 1 });
      out(tx, ty, 2.3);
      return true;
    }
    case 'meditate': p.chi = Math.min(5, (p.chi ?? 0) + 1); return false;
    case 'mist': { p.ghostT = Math.max(p.ghostT ?? 0, 1.2); return false; }
    case 'howl': {
      // Uivo do medo: inimigos em volta fogem (empurrados para longe e lentos)
      for (const m of foes(s, p, p.x, p.y, 5)) { knock(s, m, p.x, p.y, 2.4); if (m.kind !== 'boss') { m.slowT = Math.max(m.slowT ?? 0, 2.5); m.slowK = 0.4; } damageMonster(s, m, D * 0.4, ev); }
      out(p.x, p.y, 5);
      return true;
    }
    case 'bats': {
      // Enxame de morcegos: um morcego de sangue para cada inimigo perto (até 5)
      const ms = near4(8).concat(foes(s, p, p.x, p.y, 8)).filter((m, i, a) => a.indexOf(m) === i).slice(0, 5);
      const angs = ms.length ? ms.map(m => Math.atan2(m.y - p.y, m.x - p.x)) : [-0.5, -0.25, 0, 0.25, 0.5].map(d => face + d);
      for (const ang of angs) pushShot(s, p.school, p.x, p.y, ang, p.floor, { dmg: D * 0.55, size: 0.8, small: true, vx: Math.cos(ang) * 11, vy: Math.sin(ang) * 11, life: 0.9 });
      out(p.x, p.y, 0);
      return true;
    }
    // ---------- Patrulheiro ----------
    case 'multi': {
      for (const d of [-0.22, 0, 0.22]) pushShot(s, p.school, p.x, p.y, face + d, p.floor, { dmg: D * 0.7, vx: Math.cos(face + d) * 20, vy: Math.sin(face + d) * 20, life: 0.6, pierce: 1, look: 'arrow' });
      out(p.x, p.y, 0);
      return true;
    }
    case 'power': {
      pushShot(s, p.school, p.x, p.y, face, p.floor, { dmg: D * 1.7, size: 1.6, bm: 1.6, vx: Math.cos(face) * 27, vy: Math.sin(face) * 27, life: 0.7, pierce: 6, look: 'arrow' });
      out(p.x, p.y, 0);
      return true;
    }
    // ---------- saltos: Ladino, Monge (tigre), Licantropo (salto entre presas) ----------
    case 'leap': case 'tiger': {
      const m = nearestFoe(s, p, ax, ay, 3) ?? nearestFoe(s, p, p.x, p.y, 5.5);
      const ang = m ? Math.atan2(m.y - p.y, m.x - p.x) : face, L = m ? Math.max(0, dist(m.x, m.y, p.x, p.y) - 0.9) : 3;
      const { fx, fy } = slide(s, p, ang, Math.min(L, 5)); p.invT = Math.max(p.invT, 0.35); p.face = ang;
      for (const o of foes(s, p, p.x, p.y, 1.9)) { damageMonster(s, o, D * 1.15, ev); classHitStatus(s, o, p.school, D, ev); knock(s, o, p.x, p.y, 0.8); }
      ev.push({ type: 'moveHit', mtype: type, kind, x: fx, y: fy, h: ph, tx: p.x, ty: p.y, th: f.h, r: 1.9, face: ang });
      return true;
    }
    case 'hop': {
      // salta de presa em presa (até 3), mordendo cada uma
      const hit: Monster[] = [];
      let cx = p.x, cy = p.y;
      for (let k = 0; k < 3; k++) {
        const m = foes(s, p, cx, cy, 5).filter(o => !hit.includes(o)).sort((a, b) => dist(a.x, a.y, cx, cy) - dist(b.x, b.y, cx, cy))[0];
        if (!m) break;
        hit.push(m); damageMonster(s, m, D * 0.8, ev); classHitStatus(s, m, p.school, D, ev); cx = m.x; cy = m.y;
      }
      const pts = hit.map(m => ({ x: m.x, y: m.y }));
      if (hit.length) { const last = hit[hit.length - 1], a = Math.atan2(last.y - p.y, last.x - p.x); slide(s, p, a, Math.max(0, dist(last.x, last.y, p.x, p.y) - 0.9)); p.invT = Math.max(p.invT, 0.4); }
      out(p.x, p.y, 1, pts);
      return true;
    }
    case 'backthrow': {
      // recua e solta um leque de adagas para frente
      slide(s, p, face + Math.PI, 2.4); p.invT = Math.max(p.invT, 0.3);
      for (const d of [-0.36, -0.18, 0, 0.18, 0.36]) pushShot(s, p.school, p.x, p.y, face + d, p.floor, { dmg: D * 0.55, vx: Math.cos(face + d) * 15, vy: Math.sin(face + d) * 15, life: 0.55, pierce: 0, look: 'dagger' });
      out(p.x, p.y, 0);
      return true;
    }
    // ---------- golpes que levam o herói até o alvo, como na demo (o boneco segue o caminho da demo) ----------
    case 'through': case 'windstep': case 'pounce': {
      // Atravessar: passa pelo alvo cortando e sai 0,85 do outro lado. Passo do vento: para 0,95 atrás do alvo.
      // Bote: cai a 0,55 antes do alvo. Sem alvo, avança 2,5 na direção da mira.
      if (kind === 'through') p.ghostT = Math.max(p.ghostT ?? 0, 0.5);
      const m = nearestFoe(s, p, ax, ay, 3) ?? nearestFoe(s, p, p.x, p.y, 5);
      const ang = m ? Math.atan2(m.y - p.y, m.x - p.x) : face, dm = m ? dist(m.x, m.y, p.x, p.y) : 0;
      const L = !m ? 2.5 : kind === 'pounce' ? Math.max(0, dm - 0.55) : dm + (kind === 'through' ? 0.85 : 0.95);
      const { fx, fy } = slide(s, p, ang, Math.min(L, 5.5)); p.invT = Math.max(p.invT, 0.4); p.face = ang;
      const mul = kind === 'through' ? 1.3 : kind === 'pounce' ? 1.2 : 1;
      for (const o of s.monsters) {
        if (o.deadT > 0 || o.spawnT > 0 || o.floor !== p.floor) continue;
        const vx = p.x - fx, vy = p.y - fy, L2 = vx * vx + vy * vy || 1;
        const k = Math.max(0, Math.min(1, ((o.x - fx) * vx + (o.y - fy) * vy) / L2));
        if (dist(o.x, o.y, fx + vx * k, fy + vy * k) < 1.1 + radiusOf(o)) { damageMonster(s, o, D * mul, ev); classHitStatus(s, o, p.school, D, ev); }
      }
      ev.push({ type: 'moveHit', mtype: type, kind: vis, x: fx, y: fy, h: ph, tx: p.x, ty: p.y, th: f.h, r: 1.2, face: ang });
      return true;
    }
    // ---------- Druida ----------
    case 'creep': {
      // raízes rastejam pelo chão em linha e prendem quem estiver no caminho
      for (let k = 1; k <= 8; k++) {
        const x = p.x + Math.cos(face) * k * 0.9, y = p.y + Math.sin(face) * k * 0.9;
        if (!inRect(f.rect, x, y)) break;
        s.teles.push({ id: s.nextId++, x, y, r: 0.9, t: 0.1 + k * 0.09, total: 0.1 + k * 0.09, dmg: D * 0.4, floor: p.floor, kind: 'playerRoots', school: p.school });
      }
      out(p.x + Math.cos(face) * 7, p.y + Math.sin(face) * 7, 0.9);
      return true;
    }
    // ---------- invocações ----------
    case 'minions': case 'pack': {
      const look = kind === 'pack' ? 'wolf' : 'skel', n = kind === 'pack' ? 2 : 3;
      s.zones = s.zones.filter(z => !(z.kind === 'minion' && z.look === look && (z.own ?? 0) === OWNER));
      for (let k = 0; k < n; k++) {
        const a = face + (k - (n - 1) / 2) * 0.9;
        let x = p.x + Math.cos(a) * 1.2, y = p.y + Math.sin(a) * 1.2;
        if (!inRect(f.rect, x, y)) { x = p.x; y = p.y; }
        s.zones.push({ id: s.nextId++, x, y, r: 0.1, t: 7, total: 7, dmg: D * (look === 'wolf' ? 0.55 : 0.4), floor: p.floor, kind: 'minion', tick: 0, cd: 0.5, school: p.school, look, face: a, ...(OWNER ? { own: 1 as const } : {}) });
      }
      out(p.x, p.y, 1.2);
      return true;
    }
    case 'drone': {
      s.zones = s.zones.filter(z => !(z.kind === 'drone' && (z.own ?? 0) === OWNER));
      s.zones.push({ id: s.nextId++, x: p.x, y: p.y, r: 0.1, t: 10, total: 10, dmg: D * 0.3, floor: p.floor, kind: 'drone', tick: 0, cd: 0.6, school: p.school, ang: face, ...(OWNER ? { own: 1 as const } : {}) });
      out(p.x, p.y, 0.8);
      return true;
    }
    case 'mortar': {
      s.zones = s.zones.filter(z => !(z.kind === 'mortar' && (z.own ?? 0) === OWNER));
      let tx = p.x + Math.cos(face) * 1.1, ty = p.y + Math.sin(face) * 1.1;
      if (!inRect(f.rect, tx, ty)) { tx = p.x; ty = p.y; }
      s.zones.push({ id: s.nextId++, x: tx, y: ty, r: 0.1, t: 12, total: 12, dmg: D * 0.7, floor: p.floor, kind: 'mortar', tick: 0, cd: 0.6, school: p.school, left: 8, face, ...(OWNER ? { own: 1 as const } : {}) });
      out(tx, ty, 0.8);
      return true;
    }
    case 'mines': {
      const m = nearestFoe(s, p, ax, ay, 3);
      const cx = m ? m.x : p.x + Math.cos(face) * 3, cy = m ? m.y : p.y + Math.sin(face) * 3, pts: { x: number; y: number }[] = [];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2, x = cx + Math.cos(a) * 1.4, y = cy + Math.sin(a) * 1.4;
        if (!inRect(f.rect, x, y)) continue;
        pts.push({ x, y });
        s.zones.push({ id: s.nextId++, x, y, r: 0.1, t: 14, total: 14, dmg: D * 0.9, floor: p.floor, kind: 'mine', tick: 0, school: p.school, ...(OWNER ? { own: 1 as const } : {}) });
      }
      out(cx, cy, 1.4, pts);
      return true;
    }
    case 'ricochet': {
      pushShot(s, p.school, p.x, p.y, face, p.floor, { dmg: D * 0.85, vx: Math.cos(face) * 20, vy: Math.sin(face) * 20, life: 0.6, pierce: 4, bounce: 4, look: 'bolt' });
      out(p.x, p.y, 0);
      return true;
    }
    // ---------- Guardião ----------
    case 'shieldbash': {
      // investida com escudo: atordoa e joga longe quem estiver no caminho
      const { fx, fy } = slide(s, p, face, 3.4); p.invT = Math.max(p.invT, 0.4); p.dashT = 0.25;
      for (const m of foes(s, p, p.x, p.y, 4)) {
        const vx = p.x - fx, vy = p.y - fy, L2 = vx * vx + vy * vy || 1, k = Math.max(0, Math.min(1, ((m.x - fx) * vx + (m.y - fy) * vy) / L2));
        if (dist(m.x, m.y, fx + vx * k, fy + vy * k) < 1.1 + radiusOf(m)) { damageMonster(s, m, D, ev); knock(s, m, p.x - Math.cos(face), p.y - Math.sin(face), 1.8); if (m.kind !== 'boss') m.stunT = Math.max(m.stunT ?? 0, 1); }
      }
      ev.push({ type: 'moveHit', mtype: type, kind, x: fx, y: fy, h: ph, tx: p.x, ty: p.y, th: f.h, r: 1.1, face });
      return true;
    }
    case 'chain': {
      // corrente: prende o inimigo, puxa para perto, golpe no chão e o joga de volta (a corrente alcança 4,5 m)
      const m0 = nearestFoe(s, p, ax, ay, 3) ?? nearestFoe(s, p, p.x, p.y, 4.5), m = m0 && dist(m0.x, m0.y, p.x, p.y) <= 5 ? m0 : null;
      if (!m) return false;
      const from = { x: m.x, y: m.y }, a = Math.atan2(m.y - p.y, m.x - p.x);
      if (m.kind !== 'boss') { const nx = p.x + Math.cos(a) * 1.2, ny = p.y + Math.sin(a) * 1.2; if (canStand(monsterWalk(s, m), nx, ny, radiusOf(m))) { m.x = nx; m.y = ny; } }
      damageMonster(s, m, D * 1.3, ev); classHitStatus(s, m, p.school, D, ev);
      for (const o of foes(s, p, m.x, m.y, 1.6)) if (o !== m) damageMonster(s, o, D * 0.6, ev);
      knock(s, m, p.x, p.y, 2.2);
      out(m.x, m.y, 1.6, [from]);
      return true;
    }
    // ---------- Ilusionista ----------
    case 'mirror': {
      // dois espelhos voam lado a lado
      const sx = -Math.sin(face) * 0.45, sy = Math.cos(face) * 0.45;
      for (const k of [-1, 1]) pushShot(s, p.school, p.x + sx * k, p.y + sy * k, face, p.floor, { dmg: D * 0.7, size: 1.1, vx: Math.cos(face) * 15, vy: Math.sin(face) * 15, life: 0.75, pierce: 1, look: 'mirror' });
      out(p.x, p.y, 0);
      return true;
    }
    case 'swap': {
      const m = nearestFoe(s, p, ax, ay, 3) ?? nearestFoe(s, p, p.x, p.y, 7.5);
      if (!m || m.kind === 'boss') return false;
      const from = { x: p.x, y: p.y };
      if (canStand(monsterWalk(s, m), p.x, p.y, radiusOf(m))) { const px = p.x, py = p.y; p.x = m.x; p.y = m.y; m.x = px; m.y = py; }
      m.stunT = Math.max(m.stunT ?? 0, 1.2); m.atkT = 0; p.invT = Math.max(p.invT, 0.5);
      damageMonster(s, m, D * 0.6, ev);
      ev.push({ type: 'moveHit', mtype: type, kind, pts: [from], x: from.x, y: from.y, h: ph, tx: p.x, ty: p.y, th: f.h, r: 1, face });
      return true;
    }
    case 'decoy': {
      const { x, y } = (() => { const d = Math.min(5, dist(ax, ay, p.x, p.y)); const k = d / (dist(ax, ay, p.x, p.y) || 1); const tx = p.x + (ax - p.x) * k, ty = p.y + (ay - p.y) * k; return inRect(f.rect, tx, ty) ? { x: tx, y: ty } : { x: p.x, y: p.y }; })();
      s.zones = s.zones.filter(z => !(z.kind === 'decoy' && (z.own ?? 0) === OWNER));
      s.zones.push({ id: s.nextId++, x, y, r: 0.1, t: 4, total: 4, dmg: D * 1.2, floor: p.floor, kind: 'decoy', tick: 0, school: p.school, face, ...(OWNER ? { own: 1 as const } : {}) });
      out(x, y, 1);
      return true;
    }
    case 'clonebomb': {
      const m = nearestFoe(s, p, ax, ay, 3) ?? nearestFoe(s, p, p.x, p.y, 6);
      const x = m ? m.x : p.x + Math.cos(face) * 3, y = m ? m.y : p.y + Math.sin(face) * 3;
      s.teles.push({ id: s.nextId++, x, y, r: 2.2, t: 0.8, total: 0.8, dmg: D * 1.4, floor: p.floor, kind: 'playerRune', school: p.school, quiet: 1 });
      out(x, y, 2.2);
      return true;
    }
    case 'clonedash': {
      // corre deixando clones que estouram em sequência
      const { fx, fy } = slide(s, p, face, 3.6); p.invT = Math.max(p.invT, 0.45); p.dashT = 0.3;
      const pts: { x: number; y: number }[] = [];
      for (let k = 0; k < 3; k++) { const x = fx + (p.x - fx) * (k / 3), y = fy + (p.y - fy) * (k / 3); pts.push({ x, y }); s.teles.push({ id: s.nextId++, x, y, r: 1.4, t: 0.45 + k * 0.15, total: 0.45 + k * 0.15, dmg: D * 0.6, floor: p.floor, kind: 'playerRune', school: p.school, quiet: 1 }); }
      ev.push({ type: 'moveHit', mtype: type, kind, pts, x: fx, y: fy, h: ph, tx: p.x, ty: p.y, th: f.h, r: 1.4, face });
      return true;
    }
    case 'reflect': { p.reflectT = Math.max(p.reflectT ?? 0, 3); return false; }
    case 'confuse': {
      for (const m of foes(s, p, p.x, p.y, 4.5)) { if (m.kind !== 'boss') { m.confT = Math.max(m.confT ?? 0, 3.5); m.atkT = 0; } damageMonster(s, m, D * 0.4, ev); }
      out(p.x, p.y, 4.5);
      return true;
    }
    case 'mirrorRing': {
      // sala de espelhos: 6 espelhos em volta cortam e destroem projéteis
      for (const m of foes(s, p, p.x, p.y, 3.6)) { damageMonster(s, m, D, ev); classHitStatus(s, m, p.school, D, ev); knock(s, m, p.x, p.y, 1); }
      for (const sh of s.shots) if (sh.enemy && dist(sh.x, sh.y, p.x, p.y) < 4) sh.life = 0;
      p.reflectT = Math.max(p.reflectT ?? 0, 1.5);
      out(p.x, p.y, 3.6);
      return true;
    }
    case 'shardrain': return hitKind(s, p, 'schoolrain', type, ax, ay, ev, 'shardrain');
    // ---------- Monge e Licantropo ----------
    case 'palmshot': {
      // Palmas do vento: três palmas que empurram o ar a até 3 m na frente (o Monge não tem arma para arremessar)
      const tx = p.x + Math.cos(face) * 1.6, ty = p.y + Math.sin(face) * 1.6;
      for (let k = 0; k < 3; k++) s.teles.push({ id: s.nextId++, x: tx, y: ty, r: 1.5, t: 0.02 + k * 0.14, total: 0.02 + k * 0.14, dmg: D * 0.5, floor: p.floor, kind: 'playerRune', school: p.school, quiet: 1 });
      out(tx, ty, 1.5);
      return true;
    }
    case 'kickup': {
      const tx = p.x + Math.cos(face) * 1.4, ty = p.y + Math.sin(face) * 1.4;
      for (const m of foes(s, p, tx, ty, 1.6)) { damageMonster(s, m, D, ev); classHitStatus(s, m, p.school, D, ev); if (m.kind !== 'boss') m.stunT = Math.max(m.stunT ?? 0, 0.8); }
      out(tx, ty, 1.6);
      return true;
    }
    case 'frenzy': {
      // três rasgos seguidos na frente
      const tx = p.x + Math.cos(face) * 1.3, ty = p.y + Math.sin(face) * 1.3;
      for (let k = 0; k < 3; k++) s.teles.push({ id: s.nextId++, x: tx, y: ty, r: 1.5, t: 0.02 + k * 0.16, total: 0.02 + k * 0.16, dmg: D * 0.5, floor: p.floor, kind: 'playerRune', school: p.school, quiet: 1 });
      out(tx, ty, 1.5);
      return true;
    }
    case 'boomer': {
      pushShot(s, p.school, p.x, p.y, face, p.floor, { dmg: D * 0.8, size: 1.2, vx: Math.cos(face) * 14, vy: Math.sin(face) * 14, life: 0.95, pierce: 4, look: 'axe', boomer: 1 });
      out(p.x, p.y, 0);
      return true;
    }
    case 'broom': {
      // voo na vassoura (demo de classes): sobe na vassoura, dá uma volta no alvo soltando poções e volta ao lugar
      const m = nearestFoe(s, p, ax, ay, 3) ?? nearestFoe(s, p, p.x, p.y, 7);
      let cx = m ? m.x : p.x + Math.cos(face) * 2.5, cy = m ? m.y : p.y + Math.sin(face) * 2.5;
      if (!inRect(f.rect, cx, cy)) { cx = p.x; cy = p.y; }
      const R = Math.min(4, Math.max(1.8, dist(p.x, p.y, cx, cy)));
      const T = BROOM_T;
      p.broom = { cx, cy, r: R, a0: Math.atan2(p.y - cy, p.x - cx), t: 0, T, n: 0, dmg: D * 0.45, ox: p.x, oy: p.y };
      p.invT = Math.max(p.invT, T + 0.15);
      out(cx, cy, 1.8);
      return true;
    }
    case 'consecrate': {
      const m = nearestFoe(s, p, ax, ay, 3);
      let tx = m ? m.x : ax, ty = m ? m.y : ay;
      if (isMelee(p.cls)) { tx = p.x; ty = p.y; } // melee consagra o chão em volta de si
      else if (dist(tx, ty, p.x, p.y) > 7 || !inRect(f.rect, tx, ty)) { tx = p.x + Math.cos(face) * 3; ty = p.y + Math.sin(face) * 3; if (!inRect(f.rect, tx, ty)) { tx = p.x; ty = p.y; } }
      for (let k = 0; k < 3; k++) s.teles.push({ id: s.nextId++, x: tx, y: ty, r: 2.6, t: 0.3 + k * 0.5, total: 0.3 + k * 0.5, dmg: D * 0.55, floor: p.floor, kind: 'playerRune', school: p.school, quiet: 1 });
      out(tx, ty, 2.6);
      return true;
    }
  }
  return false;
}

/** Recarga do golpe básico do melee (mais lento que o tiro da escola). */
export const meleeCooldown = (s: GameState) =>
  Math.max(MELEE.minCd, SCHOOLS[s.player.school].cd * basicOf(s).cdMul * s.player.stats.rateMul * MELEE.cd);

/** Ângulo entre a frente do herói e o inimigo está dentro do arco? */
const inArc = (p: Player, m: Monster, face: number, arc: number) => {
  let d = Math.atan2(m.y - p.y, m.x - p.x) - face;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d) < arc || dist(m.x, m.y, p.x, p.y) < 0.8;
};

/**
 * Ataque básico do melee (clique): golpe da arma, nunca magia. Cada arma tem o seu combo (melee.ts):
 * os golpes se emendam enquanto a janela está aberta e o último é o finalizador (mais dano, área e empurrão).
 * O elemento da escola só aparece no impacto. O Bárbaro longe do alvo arremessa o machado (ele volta);
 * o 5º golpe do Guardião arremessa o martelo com terremoto no alvo. Devolve a recarga do golpe.
 */
export function meleeBasic(s: GameState, ax: number, ay: number, ev: GameEvent[]): number {
  const p = s.player, b = basicOf(s), sc = SCHOOLS[p.school], k = kitFor(p);
  let face = Math.atan2(ay - p.y, ax - p.x);
  hitProps(s, p.floor, p.x + Math.cos(face) * 1.1, p.y + Math.sin(face) * 1.1, 1.2); // barris da Forja
  const c = p.combo;
  const step = c && c.k === k.id && (c.t > 0 || k.seq || k.simple) ? (c.step + 1) % k.hits.length : 0;
  const h = k.hits[step], fin = isFinisher(k, step);
  const avg = k.hits.reduce((t, x) => t + x.d, 0) / k.hits.length;
  const D0 = sc.dmg * p.stats.dmgMul * b.dmgMul * Math.max(1, b.shots) * basicLevelMul(p.basicLv ?? 0) * MELEE.dmg;
  const D = D0 * (h.d / avg);
  const R0 = (MELEE.reach + 0.3 * p.stats.pierce) * (k.reach / 1.7), arc0 = Math.min(Math.PI, MELEE.arc + 0.2 * (p.stats.multi - 1));
  const ph = heightAt(p.floor, p.x, p.y), th = getFloor(p.floor).h;
  const cdBase = meleeCooldown(s);
  const cd = Math.max(MELEE.minCd, cdBase * (k.seq ? 0.55 : k.simple ? 0.7 : fin ? 1.3 : 0.75));
  const lock = nearestFoe(s, p, ax, ay, 2.5) ?? nearestFoe(s, p, p.x, p.y, R0 + 0.4);
  if (lock) face = Math.atan2(lock.y - p.y, lock.x - p.x);
  p.face = face;
  const push = (x: Partial<Extract<GameEvent, { type: 'melee' }>> = {}) => { p.mclip = x.clip ?? h.c; p.mts = x.ts ?? h.ts; ev.push({ type: 'melee', kit: k.id, step, fin, hk: h.k, clip: h.c, ts: h.ts, f: h.f, x: p.x, y: p.y, h: ph, tx: p.x + Math.cos(face) * 1.1, ty: p.y + Math.sin(face) * 1.1, th, face, r: R0, n: 0, ...x }); };
  p.combo = { step, t: cd + COMBO_WINDOW, k: k.id };

  // Bárbaro longe do alvo: o clique arremessa o machado, que acerta e volta
  if (k.far && !nearestFoe(s, p, p.x, p.y, R0 + 1.4)) {
    const far = nearestFoe(s, p, ax, ay, 3.5) ?? nearestFoe(s, p, p.x, p.y, 9);
    if (far && dist(far.x, far.y, p.x, p.y) < 9.5) {
      face = Math.atan2(far.y - p.y, far.x - p.x); p.face = face;
      const d = dist(far.x, far.y, p.x, p.y), sp = 15;
      pushShot(s, p.school, p.x, p.y, face, p.floor, { dmg: D0 * 0.9, size: 1.3, vx: Math.cos(face) * sp, vy: Math.sin(face) * sp, life: d / sp + 0.4 + 0.1, pierce: 3, look: 'axe2', boomer: 1, wpn: 'volta' });
      p.wOut = 2 * d / sp + 0.5;
      p.combo = undefined;
      push({ hk: 'hthrow', clip: 'Throw', ts: 1.35, f: 0.47, fin: false, step: 0, far: 1 });
      return Math.max(cdBase * 1.1, 0.7);
    }
  }
  // Guardião: o 5º golpe arremessa o martelo (terremoto no alvo e volta para a mão)
  if (h.k === 'hthrow') {
    const t = lock ?? nearestFoe(s, p, p.x, p.y, 8);
    const d = t ? dist(t.x, t.y, p.x, p.y) : 5, sp = 15;
    pushShot(s, p.school, p.x, p.y, face, p.floor, { dmg: D, size: 1.3, vx: Math.cos(face) * sp, vy: Math.sin(face) * sp, life: Math.min(0.9, d / sp + 0.4) + 0.05, pierce: 3, look: 'hammer', boomer: 1, wpn: 'volta', quake: D * 0.6, qr: 3 });
    p.wOut = 2 * d / sp + 0.6;
    push();
    return cd;
  }

  // área do golpe pelo tipo de impacto
  let R = R0, arc = arc0, kb = 0.3;
  switch (h.k) {
    case 'cleave': R *= 1.25; arc *= 1.3; kb = 0.7; break;
    case 'fissure': kb = 0.9; break;
    case 'thrust': R *= 1.35; arc = 0.45; break;
    case 'lunge': R *= 1.8; arc = 0.45; kb = 1.1; break;
    case 'sweep': arc *= 1.5; kb = 0.25; break;
    case 'smash': kb = 0.15; break;
    case 'bash': kb = 0.4; break;
    case 'punch': kb = 0.12; break;
    case 'kick': kb = 1.2; break;
    case 'pounce': { const t = lock; if (t && dist(t.x, t.y, p.x, p.y) > 1.3) slide(s, p, face, Math.min(1.6, dist(t.x, t.y, p.x, p.y) - 1.05)); kb = 0.8; R *= 1.2; break; }
  }
  if (fin) kb = Math.max(kb, 0.7);
  const hit = foes(s, p, p.x, p.y, R).filter(m => inArc(p, m, face, arc));
  // racha o chão em linha até atrás do alvo
  if (h.k === 'fissure') for (const m of foes(s, p, p.x, p.y, 5.2)) {
    const dx = m.x - p.x, dy = m.y - p.y, along = dx * Math.cos(face) + dy * Math.sin(face), side = Math.abs(-dx * Math.sin(face) + dy * Math.cos(face));
    if (along > 0 && along < 5 && side < 0.9 + radiusOf(m) && !hit.includes(m)) hit.push(m);
  }
  // pancada do martelo: onda curta no chão em volta do alvo
  if (h.k === 'smash' && lock) for (const m of foes(s, p, lock.x, lock.y, 1.2)) if (!hit.includes(m)) hit.push(m);
  hit.sort((a, b2) => dist(a.x, a.y, p.x, p.y) - dist(b2.x, b2.y, p.x, p.y));
  hit.forEach((m, i) => { const kk = i ? MELEE.cleave : 1; damageMonster(s, m, D * kk, ev); classHitStatus(s, m, p.school, D * kk * 0.5, ev); knock(s, m, p.x, p.y, kb); });
  strikeTargets(s, p.floor, p.x, p.y, R, face, arc, ev);
  if (p.cls === 'monge' && hit.length && (h.k === 'punch' || h.k === 'kick')) p.chi = Math.min(5, (p.chi ?? 0) + 1);
  const T = lock && hit.includes(lock) ? lock : hit[0];
  push({ r: R * 0.85, n: hit.length, ...(T ? { tx: T.x, ty: T.y } : {}) });
  return cd;
}

/** Espada cravada: passa por cima para pegar; arma no ar volta sozinha. Combo esfria. */
function stepWeapon(s: GameState, p: Player, dt: number, ev: GameEvent[]) {
  if (p.combo) { p.combo.t -= dt; if (p.combo.t < -1.5) p.combo = undefined; }
  if ((p.wOut ?? 0) > 0) { p.wOut! -= dt; if (p.wOut! <= 0) { p.wOut = 0; if (!p.wDrop) ev.push({ type: 'wpickup', x: p.x, y: p.y, h: heightAt(p.floor, p.x, p.y), back: 1 }); } }
  const w = p.wDrop;
  if (w && w.floor === p.floor && dist(w.x, w.y, p.x, p.y) < 0.95) { p.wDrop = undefined; ev.push({ type: 'wpickup', x: w.x, y: w.y, h: heightAt(p.floor, w.x, w.y) }); }
}

/** Dano extra das áreas dos golpes: o Drenar vida do Necromante cura um pouco a cada pulso. */
export function onRuneHit(s: GameState, p: Player, drain: boolean, hits: number) {
  if (drain && hits) p.hp = Math.min(p.maxHp, p.hp + 2 * hits);
}

