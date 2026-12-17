import { PLAYER } from './config';
import { canStand, Floor, getFloor, heightAt, isSolid } from './level';
import { themeOf } from './progression';
import { GameState, Haz, Player } from './state';

/**
 * Mecânica própria de cada mapa: um perigo e uma interação que só existem nele.
 * Tudo que fere passa pelos avisos no chão (teles) do jogo, então também acerta os inimigos.
 * - Forja: jatos de lava que sobem em ritmo; barris que explodem ao levar um golpe.
 * - Abismo: estalactites que caem perto do herói e cômodos de gelo onde ele desliza; gelo fino que racha
 *   um instante depois de pisado e fere quem ainda estiver em cima.
 * - Cripta: lâminas de pêndulo que varrem o cômodo; sarcófagos que soltam caveiras quando o herói passa perto.
 * - Cemitério: névoa baixa que esconde quem está dentro; sino que, tocado, chama todos os inimigos em volta.
 * - Bosque: raízes que prendem por 1 segundo; mato alto que esconde inimigos; flor da lua que cura.
 * - Cidadela: feixe de luz que gira como um farol; runas que aceleram ou atrasam; portais entre cômodos.
 * - Porto: maré que cobre uma faixa do chão e deixa lento; canhões que marcam o alvo antes de atirar.
 * - Solar: as luzes apagam por 2 segundos; portas que levam cada vez a um lugar diferente.
 * - Mina: desmoronamento (três pedras); carrinho que vai e volta nos trilhos e atropela.
 * - Cratera: pilares de cristal soltam a Onda estelar (anel que cresce: só se passa esquivando por dentro);
 *   estrelas cadentes marcam o chão e deixam um fragmento que vale cristais.
 */
export type HazEvent =
  | { type: 'hazard'; kind: 'rock' | 'ice' | 'vent' | 'cart' | 'pend' | 'sarc' | 'bell' | 'root' | 'bloom' | 'beam' | 'rune' | 'portal' | 'ball' | 'flicker' | 'dark' | 'star' | 'wave' | 'shard'; x: number; y: number; h: number; t: number };

const mapOf = (s: GameState) => themeOf(s.stage).name.split(' ')[0];
const heroesOf = (s: GameState) => (s.ally ? [s.player, s.ally] : [s.player]).filter(h => !h.dead);
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

/** Monta os perigos do andar. Chamado quando o andar nasce. */
export function spawnHazards(s: GameState, f: Floor, i: number) {
  s.haz ??= [];
  if (f.isBoss || s.training || (i === 0 && s.stage === 0)) return;
  const map = mapOf(s), walk = (x: number, y: number) => isSolid(f, x, y);
  const rooms = f.rooms.filter(r => r.kind !== 'pad');
  const used: { x: number; y: number }[] = [];
  const cell = (far: number, gap: number, lane = false) => {
    for (let t = 0; t < 80; t++) {
      const r = rooms[Math.floor(Math.random() * rooms.length)];
      if (!r) return null;
      const x = r.x0 + 1 + Math.floor(Math.random() * Math.max(1, r.x1 - r.x0 - 2)) + 0.5, y = r.y0 + 1 + Math.floor(Math.random() * Math.max(1, r.y1 - r.y0 - 2)) + 0.5;
      if (!canStand(walk, x, y, 0.45) || dist(x, y, f.entry.x, f.entry.y) < far || (!lane && f.lane(x, y))) continue;
      if (used.some(u => dist(u.x, u.y, x, y) < gap)) continue;
      if (f.puzzle?.cells.some(c => dist(c.x + 0.5, c.y + 0.5, x, y) < 1.6)) continue;
      used.push({ x, y });
      return { x, y };
    }
    return null;
  };
  const add = (h: Omit<Haz, 'id' | 'floor'>) => s.haz!.push({ id: s.nextId++, floor: i, ...h });
  if (map === 'Forja') {
    for (let n = 0; n < 5 + Math.min(4, i); n++) { const c = cell(7, 3.2, true); if (c) add({ kind: 'vent', ...c, t: 1.5 + Math.random() * 4 }); }
    for (let n = 0; n < 4; n++) { const c = cell(6, 2.5); if (c) add({ kind: 'barrel', ...c, t: 0 }); }
  } else if (map === 'Abismo') {
    const far = rooms.filter(r => dist(r.cx, r.cy, f.entry.x, f.entry.y) > 9).sort(() => Math.random() - 0.5).slice(0, 2);
    for (const r of far) add({ kind: 'ice', x: r.cx + 0.5, y: r.cy + 0.5, t: 0, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 });
    add({ kind: 'fall', x: 0, y: 0, t: 5 });
    for (let n = 0; n < 5 + Math.min(3, i); n++) { const c = cell(6, 3, true); if (c) add({ kind: 'thin', ...c, t: 0, k: 0 }); }
  } else if (map === 'Cripta') {
    // pêndulo: varre o lado curto de um cômodo, num vai e vem sem parar
    const big = rooms.filter(r => dist(r.cx, r.cy, f.entry.x, f.entry.y) > 8).sort(() => Math.random() - 0.5).slice(0, 2 + Math.min(2, i));
    for (const r of big) {
      const alongX = r.x1 - r.x0 < r.y1 - r.y0, c = (alongX ? r.cy : r.cx) + 0.5 + (Math.random() < 0.5 ? -2 : 2);
      const m0 = (alongX ? r.cx : r.cy) + 0.5, a0 = Math.max((alongX ? r.x0 : r.y0) + 1.5, m0 - 3.5), a1 = Math.min((alongX ? r.x1 : r.y1) - 1.5, m0 + 3.5);
      add({ kind: 'pend', x: alongX ? m0 : c, y: alongX ? c : m0, t: Math.random() * 6, x0: alongX ? a0 : c, y0: alongX ? c : a0, x1: alongX ? a1 : c, y1: alongX ? c : a1 });
    }
    for (let n = 0; n < 2 + Math.min(2, i); n++) { const c = cell(8, 5); if (c) add({ kind: 'sarc', ...c, t: 0, k: 0 }); }
  } else if (map === 'Cemitério') {
    for (let n = 0; n < 3 + Math.min(2, i); n++) { const c = cell(8, 7, true); if (c) add({ kind: 'fog', ...c, t: 0, x0: 3.4 }); }
    const c = cell(9, 4); if (c) add({ kind: 'bell', ...c, t: 0, k: 0 });
  } else if (map === 'Bosque') {
    for (let n = 0; n < 2; n++) { const c = cell(9, 8); if (c) add({ kind: 'flower', ...c, t: 0, k: 0 }); }
    for (let n = 0; n < 5 + Math.min(3, i); n++) { const c = cell(6, 3, true); if (c) add({ kind: 'root', ...c, t: 0, k: 0 }); }
    for (let n = 0; n < 3 + Math.min(2, i); n++) { const c = cell(7, 6, true); if (c) add({ kind: 'grass', ...c, t: 0, x0: 2.8 }); }
  } else if (map === 'Cidadela') {
    const big = rooms.filter(r => dist(r.cx, r.cy, f.entry.x, f.entry.y) > 9 && r.x1 - r.x0 >= 9 && r.y1 - r.y0 >= 9).sort(() => Math.random() - 0.5).slice(0, 1 + Math.min(2, i));
    for (const r of big) { used.push({ x: r.cx + 0.5, y: r.cy + 0.5 }); add({ kind: 'beam', x: r.cx + 0.5, y: r.cy + 0.5, t: Math.random() * 6, x0: Math.min(6, (Math.min(r.x1 - r.x0, r.y1 - r.y0) - 2) / 2) }); }
    for (let n = 0; n < 4 + Math.min(2, i); n++) { const c = cell(6, 3.5, true); if (c) add({ kind: 'rune', ...c, t: 0, k: 0, dir: n % 2 ? -1 : 1 }); }
    for (let n = 0; n < 2; n++) { const c = cell(n ? 16 : 7, 10); if (c) add({ kind: 'portal', ...c, t: 0, k: 0 }); }
  } else if (map === 'Porto') {
    // maré: uma faixa de 3 casas atravessando o lado curto do cômodo
    const wet = rooms.filter(r => dist(r.cx, r.cy, f.entry.x, f.entry.y) > 8).sort(() => Math.random() - 0.5).slice(0, 2 + Math.min(2, i));
    for (const r of wet) {
      const alongX = r.x1 - r.x0 < r.y1 - r.y0, c = alongX ? r.cy : r.cx;
      add({ kind: 'tide', x: r.cx + 0.5, y: r.cy + 0.5, t: Math.random() * 10, x0: alongX ? r.x0 : c - 1, y0: alongX ? c - 1 : r.y0, x1: alongX ? r.x1 : c + 2, y1: alongX ? c + 2 : r.y1 });
    }
    for (let n = 0; n < 2 + Math.min(1, i); n++) { const c = cell(9, 9); if (c) add({ kind: 'cannon', ...c, t: 3 + Math.random() * 3, dir: 0 }); }
  } else if (map === 'Solar') {
    add({ kind: 'dark', x: 0, y: 0, t: 9, k: 0 });
    for (let n = 0; n < 3; n++) { const c = cell(7, 9); if (c) add({ kind: 'portal', ...c, t: 0, k: 0 }); }
  } else if (map === 'Cratera') {
    // pilares de cristal: o anel nasce neles e cresce até WAVE_R casas
    for (let n = 0; n < 2 + Math.min(2, i); n++) { const c = cell(8, 7); if (c) add({ kind: 'star', ...c, t: 2.5 + n * 1.7 + Math.random() * 2, k: -1, dir: 0 }); }
    add({ kind: 'fall', x: 0, y: 0, t: 7 });
  } else if (map === 'Mina') {
    add({ kind: 'fall', x: 0, y: 0, t: 6 });
    // carrinho: vai e volta pela linha do meio do maior cômodo livre
    const r = [...rooms].filter(q => dist(q.cx, q.cy, f.entry.x, f.entry.y) > 8).sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0))[0];
    if (r) {
      const alongX = r.x1 - r.x0 >= r.y1 - r.y0;
      const a0 = (alongX ? r.x0 : r.y0) + 1.5, a1 = (alongX ? r.x1 : r.y1) - 1.5, c = (alongX ? r.cy : r.cx) + 0.5;
      add({ kind: 'cart', x: alongX ? a0 : c, y: alongX ? c : a0, t: 0, x0: alongX ? a0 : c, y0: alongX ? c : a0, x1: alongX ? a1 : c, y1: alongX ? c : a1, dir: 1 });
    }
  }
}

/** O herói está sobre gelo escorregadio? */
export function onIce(s: GameState, p: Player) {
  for (const h of s.haz ?? []) if (h.kind === 'ice' && h.floor === p.floor && p.x >= h.x0! && p.x < h.x1! && p.y >= h.y0! && p.y < h.y1!) return true;
  return false;
}

/** Névoa do Cemitério e mato alto do Bosque: quem está dentro some, até um herói chegar perto. */
export function hiddenAt(s: GameState, floor: number, x: number, y: number) {
  let inside = false;
  for (const h of s.haz ?? []) if ((h.kind === 'fog' || h.kind === 'grass') && h.floor === floor && dist(h.x, h.y, x, y) < h.x0!) { inside = true; break; }
  return inside && !heroesOf(s).some(p => p.floor === floor && dist(p.x, p.y, x, y) < 4.2);
}

/** Até onde o anel da Onda estelar cresce, em casas. */
export const WAVE_R = 6;

const blast = (s: GameState, floor: number, x: number, y: number, r: number, t: number, dmg: number, fx?: 'queimar' | 'lento' | 'empurrao' | 'marca' | 'escuro', quiet = false) => {
  const mul = getFloor(floor).params?.dmgMul ?? 1;
  s.teles.push({ id: s.nextId++, x, y, r, t, total: t, dmg: dmg * mul, floor, kind: 'blast', boom: 1, ...(fx ? { fx } : {}), ...(quiet ? { quiet: 1 as const } : {}) });
};

/** Um golpe do herói perto de um barril (corpo a corpo, tiro ou explosão) faz ele estourar. */
export function hitProps(s: GameState, floor: number, x: number, y: number, r: number) {
  for (const h of s.haz ?? []) if (h.kind === 'barrel' && h.floor === floor && h.t === 0 && dist(h.x, h.y, x, y) < r + 0.5) {
    h.t = 0.45; // pavio curto
    blast(s, floor, h.x, h.y, 2.3, 0.45, 26, 'queimar');
  }
  for (const h of s.haz ?? []) if (h.kind === 'bell' && h.floor === floor && !(h.k! > 0) && dist(h.x, h.y, x, y) < r + 0.6) h.t = 1; // toca no próximo passo
}

export function stepHazards(s: GameState, dt: number, ev: { push(e: HazEvent): unknown }, spawnSkulls: (floor: number, x: number, y: number) => void) {
  if (!s.haz?.length) return;
  const heroes = heroesOf(s), floors = new Set(heroes.map(h => h.floor));
  let gone = false;
  for (const h of s.haz) {
    if (!floors.has(h.floor)) continue;
    const f = getFloor(h.floor);
    if (h.kind === 'vent') {
      h.t -= dt;
      if (h.t <= 0) { h.t = 4.5; blast(s, h.floor, h.x, h.y, 1.25, 1, 13, 'queimar'); ev.push({ type: 'hazard', kind: 'vent', x: h.x, y: h.y, h: f.h, t: 1 }); }
    } else if (h.kind === 'barrel') {
      if (h.t > 0) { h.t -= dt; if (h.t <= 0) { h.dead = 1; gone = true; } continue; }
      // tiro do herói que passa perto, ou explosão vizinha prestes a estourar
      if (s.shots.some(sh => !sh.enemy && !sh.vis && sh.floor === h.floor && dist(sh.x, sh.y, h.x, h.y) < 0.75)
        || s.teles.some(t => !t.warn && t.floor === h.floor && t.t <= 0.06 && dist(t.x, t.y, h.x, h.y) < t.r + 0.5)) hitProps(s, h.floor, h.x, h.y, 0.3);
    } else if (h.kind === 'thin') {
      // racha 0,9 s depois de pisado (herói ou monstro), estoura e leva 6 s para congelar de novo
      if (h.k! > 0) { h.k! -= dt; continue; }
      if (h.t > 0) { h.t -= dt; if (h.t <= 0) { h.t = 0; h.k = 6; } continue; }
      if (heroes.some(p => p.floor === h.floor && dist(p.x, p.y, h.x, h.y) < 0.95) || s.monsters.some(m => m.floor === h.floor && m.deadT <= 0 && !m.boss && m.kind !== 'flyer' && dist(m.x, m.y, h.x, h.y) < 0.8)) {
        h.t = 0.9; blast(s, h.floor, h.x, h.y, 1.2, 0.9, 14, 'lento');
      }
    } else if (h.kind === 'pend') {
      // vai e vem em 3,9 s; fere e empurra quem estiver no caminho da lâmina
      h.t += dt;
      const k = (Math.sin(h.t * 1.6) + 1) / 2;
      h.x = h.x0! + (h.x1! - h.x0!) * k; h.y = h.y0! + (h.y1! - h.y0!) * k;
      h.k = (h.k ?? 0) - dt;
      if (h.k <= 0 && heroes.some(p => p.floor === h.floor && dist(p.x, p.y, h.x, h.y) < 0.85 + PLAYER.radius)) {
        h.k = 0.6; blast(s, h.floor, h.x, h.y, 0.95, 0.01, 15, 'empurrao', true);
        ev.push({ type: 'hazard', kind: 'pend', x: h.x, y: h.y, h: f.h, t: 0 });
      }
    } else if (h.kind === 'sarc') {
      // abre uma vez só: a tampa treme meio segundo e saem as caveiras
      if (h.k) continue;
      if (h.t > 0) { h.t -= dt; if (h.t <= 0) { h.k = 1; spawnSkulls(h.floor, h.x, h.y); ev.push({ type: 'hazard', kind: 'sarc', x: h.x, y: h.y, h: f.h, t: 0 }); } continue; }
      if (heroes.some(p => p.floor === h.floor && dist(p.x, p.y, h.x, h.y) < 2.6)) h.t = 0.6;
    } else if (h.kind === 'bell') {
      if (h.k! > 0) { h.k! -= dt; h.t = 0; continue; }
      if (h.t <= 0 && s.shots.some(sh => !sh.enemy && !sh.vis && sh.floor === h.floor && dist(sh.x, sh.y, h.x, h.y) < 0.9)) h.t = 1;
      if (h.t > 0) {
        h.t = 0; h.k = 10;
        for (const m of s.monsters) if (m.floor === h.floor && m.deadT <= 0 && !m.nest && dist(m.x, m.y, h.x, h.y) < 14) { m.aggro = true; m.patrol = undefined; }
        ev.push({ type: 'hazard', kind: 'bell', x: h.x, y: h.y, h: f.h, t: 0 });
      }
    } else if (h.kind === 'root') {
      // armadilha de raízes: brota 0,7 s depois de pisada, prende 1 s e descansa 7 s
      if (h.k! > 0) { h.k! -= dt; continue; }
      if (h.t > 0) {
        h.t -= dt;
        if (h.t <= 0) {
          h.t = 0; h.k = 7;
          for (const p of heroes) if (p.floor === h.floor && dist(p.x, p.y, h.x, h.y) < 1.25 && !((p.ghostT ?? 0) > 0) && p.shieldT <= 0 && p.invT <= 0) { p.stunT = Math.max(p.stunT ?? 0, 1); p.holdT = 1; p.act = undefined; }
          for (const m of s.monsters) if (m.floor === h.floor && m.deadT <= 0 && !m.boss && m.kind !== 'flyer' && dist(m.x, m.y, h.x, h.y) < 1.25) { m.rootT = Math.max(m.rootT ?? 0, 1.6); m.lungeT = 0; }
          ev.push({ type: 'hazard', kind: 'root', x: h.x, y: h.y, h: f.h, t: 1 });
        }
        continue;
      }
      if (heroes.some(p => p.floor === h.floor && dist(p.x, p.y, h.x, h.y) < 0.95) || s.monsters.some(m => m.floor === h.floor && m.deadT <= 0 && !m.boss && m.kind !== 'flyer' && dist(m.x, m.y, h.x, h.y) < 0.8)) {
        h.t = 0.7; s.teles.push({ id: s.nextId++, x: h.x, y: h.y, r: 1.25, t: 0.7, total: 0.7, dmg: 0, floor: h.floor, kind: 'roots', warn: 1 });
      }
    } else if (h.kind === 'flower') {
      // flor da lua: cura 18% da vida de quem encosta ferido e leva 25 s para abrir de novo
      if (h.k! > 0) { h.k! -= dt; continue; }
      const p = heroes.find(q => q.floor === h.floor && q.hp < q.maxHp && dist(q.x, q.y, h.x, h.y) < 1);
      if (p) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.18); h.k = 25; ev.push({ type: 'hazard', kind: 'bloom', x: h.x, y: h.y, h: f.h, t: 0 }); }
    } else if (h.kind === 'beam') {
      // farol: uma volta a cada 8 s; marca e fere quem o feixe encosta
      h.t += dt * 0.8;
      h.k = (h.k ?? 0) - dt;
      if (h.k > 0) continue;
      const ex = h.x + Math.cos(h.t) * h.x0!, ey = h.y + Math.sin(h.t) * h.x0!;
      for (const p of heroes) {
        if (p.floor !== h.floor) continue;
        const u = Math.max(0.12, Math.min(1, ((p.x - h.x) * (ex - h.x) + (p.y - h.y) * (ey - h.y)) / (h.x0! * h.x0!)));
        if (dist(p.x, p.y, h.x + (ex - h.x) * u, h.y + (ey - h.y) * u) > 0.45 + PLAYER.radius) continue;
        h.k = 0.9; blast(s, h.floor, p.x, p.y, 0.6, 0.01, 12, 'marca', true);
        ev.push({ type: 'hazard', kind: 'beam', x: p.x, y: p.y, h: f.h, t: 0 });
        break;
      }
    } else if (h.kind === 'rune') {
      // runa dourada acelera por 3 s; runa violeta deixa lento por 2 s. Descansa 4 s.
      if (h.k! > 0) { h.k! -= dt; continue; }
      const p = heroes.find(q => q.floor === h.floor && dist(q.x, q.y, h.x, h.y) < 0.9);
      if (p) {
        if (h.dir! > 0) p.hasteT = 3; else if (p.shieldT <= 0) p.slowT = Math.max(p.slowT, 2);
        h.k = 4; ev.push({ type: 'hazard', kind: 'rune', x: h.x, y: h.y, h: f.h, t: h.dir! });
      } else if (h.dir! < 0) {
        const m = s.monsters.find(q => q.floor === h.floor && q.deadT <= 0 && !q.boss && q.kind !== 'flyer' && dist(q.x, q.y, h.x, h.y) < 0.8);
        if (m) { m.slowT = Math.max(m.slowT ?? 0, 2.5); m.slowK = 0.5; h.k = 4; ev.push({ type: 'hazard', kind: 'rune', x: h.x, y: h.y, h: f.h, t: -1 }); }
      }
    } else if (h.kind === 'portal') {
      if (h.k! > 0) { h.k! -= dt; continue; }
      const p = heroes.find(q => q.floor === h.floor && !q.act && dist(q.x, q.y, h.x, h.y) < 0.75);
      if (!p) continue;
      const others = s.haz.filter(o => o.kind === 'portal' && o.floor === h.floor && o !== h);
      const to = others[Math.floor(Math.random() * others.length)];
      if (!to) continue;
      ev.push({ type: 'hazard', kind: 'portal', x: h.x, y: h.y, h: f.h, t: 0 });
      p.x = to.x; p.y = to.y; p.ivx = p.ivy = 0;
      h.k = 1.5; to.k = 2.5; // dá tempo de sair de cima antes de valer de novo
      ev.push({ type: 'hazard', kind: 'portal', x: to.x, y: to.y, h: f.h, t: 1 });
    } else if (h.kind === 'tide') {
      // ciclo de 10 s: 5 seco, 1,5 subindo (aviso), 3,5 cheio. Cheio, deixa lento quem está dentro.
      h.t = (h.t + dt) % 10;
      if (h.t < 6.5) continue;
      const inside = (x: number, y: number) => x >= h.x0! && x < h.x1! && y >= h.y0! && y < h.y1!;
      for (const p of heroes) if (p.floor === h.floor && inside(p.x, p.y) && !((p.ghostT ?? 0) > 0) && p.shieldT <= 0) p.slowT = Math.max(p.slowT, 0.4);
      for (const m of s.monsters) if (m.floor === h.floor && m.deadT <= 0 && !m.boss && m.kind !== 'flyer' && inside(m.x, m.y)) { m.slowT = Math.max(m.slowT ?? 0, 0.4); m.slowK = 0.5; }
    } else if (h.kind === 'cannon') {
      h.t -= dt;
      if (h.t > 0) continue;
      h.t = 5 + Math.random() * 1.5;
      const p = heroes.filter(q => q.floor === h.floor && dist(q.x, q.y, h.x, h.y) < 13 && dist(q.x, q.y, h.x, h.y) > 2 && dist(q.x, q.y, f.entry.x, f.entry.y) > 5)[0];
      if (!p) continue;
      h.dir = Math.atan2(p.y - h.y, p.x - h.x);
      blast(s, h.floor, p.x, p.y, 1.5, 1.3, 18, 'empurrao');
      ev.push({ type: 'hazard', kind: 'ball', x: p.x, y: p.y, h: heightAt(h.floor, p.x, p.y), t: 1.3 });
    } else if (h.kind === 'dark') {
      h.t -= dt;
      if (h.t <= 1.2 && !h.k) { h.k = 1; ev.push({ type: 'hazard', kind: 'flicker', x: 0, y: 0, h: 0, t: 0 }); }
      if (h.t > 0) continue;
      h.t = 13 + Math.random() * 4; h.k = 0;
      for (const p of heroes) if (p.floor === h.floor) p.darkT = Math.max(p.darkT ?? 0, 2.2);
      ev.push({ type: 'hazard', kind: 'dark', x: 0, y: 0, h: 0, t: 0 });
    } else if (h.kind === 'star') {
      // Onda estelar: o pilar acende 1,2 s, solta um anel que cresce 3,4 casas/s até WAVE_R. Ferem quem a frente do anel
      // encostar sem estar no meio de uma esquiva; empurra para fora e ofusca 1 s. Cada anel acerta cada herói uma vez.
      if (h.k! < 0) {
        h.t -= dt;
        if (h.t <= 1.2 && !h.dir) { h.dir = 1; ev.push({ type: 'hazard', kind: 'star', x: h.x, y: h.y, h: f.h, t: 1.2 }); }
        if (h.t <= 0) { h.k = 0.4; h.x1 = 0; ev.push({ type: 'hazard', kind: 'wave', x: h.x, y: h.y, h: f.h, t: 0 }); }
        continue;
      }
      h.k! += 3.4 * dt;
      if (h.k! > WAVE_R) { h.k = -1; h.t = 5.5 + Math.random() * 2; h.dir = 0; continue; }
      heroes.forEach((p, n) => {
        const bit = 1 << n, d = dist(p.x, p.y, h.x, h.y);
        if (p.floor !== h.floor || (h.x1! & bit) || Math.abs(d - h.k!) > 0.45 + PLAYER.radius * 0.5) return;
        h.x1 = h.x1! | bit;
        if (p.invT > 0 || (p.ghostT ?? 0) > 0) return; // esquivou por dentro do anel
        const ux = (p.x - h.x) / (d || 1), uy = (p.y - h.y) / (d || 1);
        blast(s, h.floor, p.x - ux * 0.35, p.y - uy * 0.35, 0.6, 0.01, 13, 'empurrao', true);
        if (p.shieldT <= 0) p.darkT = Math.max(p.darkT ?? 0, 1);
      });
    } else if (h.kind === 'shard') {
      // fragmento caído: chega com a estrela (t), fica k segundos e vira cristais quando um herói encosta
      if (h.t > 0) { h.t -= dt; continue; }
      h.k! -= dt;
      const p = heroes.find(q => q.floor === h.floor && dist(q.x, q.y, h.x, h.y) < 0.95);
      if (p) {
        for (let n = 0; n < 3; n++) s.gems.push({ id: s.nextId++, x: h.x + Math.cos(n * 2.1) * 0.5, y: h.y + Math.sin(n * 2.1) * 0.5, floor: h.floor, phase: Math.random() * 6 });
        ev.push({ type: 'hazard', kind: 'shard', x: h.x, y: h.y, h: f.h, t: 0 });
        h.dead = 1; gone = true;
      } else if (h.k! <= 0) { h.dead = 1; gone = true; }
    } else if (h.kind === 'fall') {
      h.t -= dt;
      if (h.t > 0) continue;
      const here = heroes.filter(p => p.floor === h.floor && dist(p.x, p.y, f.entry.x, f.entry.y) > 6);
      const ice = mapOf(s) === 'Abismo', star = mapOf(s) === 'Cratera';
      h.t = (ice ? 4.5 : star ? 7 : 6) + Math.random() * 2;
      const p = here[Math.floor(Math.random() * here.length)];
      if (!p) continue;
      if (star) {
        // estrela cadente: cai perto do herói (nunca em cima), fere embaixo e deixa o fragmento
        for (let tries = 0; tries < 8; tries++) {
          const a = Math.random() * 6.28, d = 1.8 + Math.random() * 1.8, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
          if (!canStand((a2, b2) => isSolid(f, a2, b2), x, y, 0.45)) continue;
          blast(s, h.floor, x, y, 1.35, 1.4, 16, 'escuro');
          ev.push({ type: 'hazard', kind: 'star', x, y, h: heightAt(h.floor, x, y), t: -1.4 });
          s.haz.push({ id: s.nextId++, floor: h.floor, kind: 'shard', x, y, t: 1.4, k: 9 });
          break;
        }
        continue;
      }
      for (let n = 0; n < (ice ? 1 : 3); n++) {
        const a = Math.random() * 6.28, d = n === 0 ? 0.4 : 1.6 + Math.random() * 1.4, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, t = 1.15 + n * 0.25;
        if (!isSolid(f, x, y)) continue;
        blast(s, h.floor, x, y, ice ? 1.15 : 1.3, t, ice ? 15 : 17, ice ? 'lento' : undefined);
        ev.push({ type: 'hazard', kind: ice ? 'ice' : 'rock', x, y, h: heightAt(h.floor, x, y), t });
      }
    } else if (h.kind === 'cart') {
      // anda 6 casas por segundo, para um instante em cada ponta e atropela quem estiver na frente
      if (h.t > 0) { h.t -= dt; continue; }
      const tx = h.dir! > 0 ? h.x1! : h.x0!, ty = h.dir! > 0 ? h.y1! : h.y0!, d = dist(h.x, h.y, tx, ty), sp = 6 * dt;
      if (d <= sp) { h.x = tx; h.y = ty; h.dir = -h.dir!; h.t = 1.4; continue; }
      h.x += ((tx - h.x) / d) * sp; h.y += ((ty - h.y) / d) * sp;
      h.k = (h.k ?? 0) - dt;
      if (h.k <= 0 && (heroes.some(p => p.floor === h.floor && dist(p.x, p.y, h.x, h.y) < 0.9 + PLAYER.radius) || s.monsters.some(m => m.floor === h.floor && m.deadT <= 0 && !m.boss && dist(m.x, m.y, h.x, h.y) < 1.2))) {
        h.k = 0.3; blast(s, h.floor, h.x, h.y, 0.95, 0.01, 16, 'empurrao', true);
        ev.push({ type: 'hazard', kind: 'cart', x: h.x, y: h.y, h: f.h, t: 0 });
      }
    }
  }
  if (gone) s.haz = s.haz.filter(h => !h.dead);
}
