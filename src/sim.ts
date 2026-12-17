import { Afflict, ENEMY_AREA, MONSTERS, MonsterKind, PLAYER, SCORE } from './config';
import { HazEvent, onIce, spawnHazards, stepHazards } from './hazards';
import { canStand, getFloor, heightAt, inRect, isSolid, key, walkable, Floor } from './level';
import { difficulty, KIND_CAP, KIND_WEIGHT, levelsInStage, RELICS, RelicId, themeOf } from './progression';
import { equippedRelics, GameState, Monster, Player, RelHit, PuzzleState } from './state';
import { SchoolId } from './schools';
import { isMelee, MELEE, type MoveType } from './classes';
import { SHIELD_BLOCK, SHIELD_CLASSES } from './melee';
import { meleeBasic, moveRoot, onRuneHit, stepMoves } from './moves';
import { castCooldown, castSpell, classHitStatus, onShotEnd, onShotHit, playerTeleDamage, setOwner, updateSpells } from './spells';

export interface Input {
  moveX: number; moveY: number; // direção no mundo (células), normalizada
  fire: boolean; aimX: number; aimY: number;
  /** Esquiva (Espaço / LT / botão Esquiva): só no quadro em que apertou. */
  dodge?: boolean;
  /** Golpes da classe nas teclas 1, 2, 3 e a cura na 4 (só no quadro em que apertou). */
  moves?: boolean[];
  relic: Partial<Record<RelicId, boolean>>;
  /** Co-op: posição que o convidado já calculou na própria tela (o anfitrião só confia nela). */
  at?: { x: number; y: number; face: number; moving: boolean };
  /** Co-op: o mago está num menu (cartas, Grimório): fica protegido e parado. */
  busy?: boolean;
}

/** Quem gerou o evento: 0 = o mago desta tela, 1 = o parceiro. */
export type Who = { who?: 0 | 1 };

export type GameEvent = Who & (
  | { type: 'cast'; x: number; y: number; school: SchoolId; tier: number }
  | { type: 'spellHit'; school: SchoolId; x: number; y: number; h: number; tier: number; size: number; r?: number; freeze?: boolean; small?: boolean }
  | { type: 'chain'; pts: { x: number; y: number; h: number }[]; school: SchoolId; tier: number }
  | { type: 'explode'; x: number; y: number; h: number; r: number; tier: number; size: number }
  | { type: 'echo'; x: number; y: number; h: number }
  | { type: 'chestOpen'; x: number; y: number; h: number }
  | { type: 'hit'; x: number; y: number; h: number; enemy: boolean }
  | { type: 'block'; x: number; y: number; h: number; passive?: 1 }
  | { type: 'kill'; x: number; y: number; h: number; kind: MonsterKind }
  | { type: 'hurt'; x: number; y: number; h: number }
  | { type: 'burn'; x: number; y: number; h: number; leaf?: boolean }
  | { type: 'ghost'; x: number; y: number; h: number; on: boolean; enemy?: boolean }
  | { type: 'anchor'; x: number; y: number; h: number; r: number; pts: { x: number; y: number; h: number; id?: number }[]; enemy?: boolean }
  | { type: 'gear'; x: number; y: number; h: number; enemy?: boolean }
  | { type: 'nova'; x: number; y: number; h: number; r: number; school: SchoolId }
  | { type: 'pickup'; x: number; y: number; h: number }
  | { type: 'enemyCast'; x: number; y: number }
  | { type: 'stairOpen'; floor: number }
  | { type: 'newFloor'; floor: number; boss: boolean }
  | { type: 'checkpoint' }
  | { type: 'puzzleStep'; ok: boolean }
  | { type: 'puzzleSolved' }
  | { type: 'puzzleFail' }
  | { type: 'targetBroken'; x: number; y: number; h: number }
  | { type: 'mimic'; x: number; y: number; h: number }
  | { type: 'spike'; x: number; y: number }
  | { type: 'afflict'; fx: Afflict | 'gelo'; x: number; y: number; h: number; who: 0 | 1 }
  | HazEvent
  | { type: 'ambush'; on: boolean }
  | { type: 'reinforce' }
  | { type: 'drain'; x: number; y: number; tx: number; ty: number; h: number }
  | { type: 'enemyHeal'; x: number; y: number; tx: number; ty: number; h: number }
  | { type: 'bonk'; x: number; y: number; h: number }
  | { type: 'fuse'; x: number; y: number; h: number }
  | { type: 'potion'; fx: number; fy: number; fh: number; tx: number; ty: number; th: number; dur: number; school: SchoolId }
  | { type: 'impact'; x: number; y: number; h: number; r: number; kind: string; school?: SchoolId; arrow?: 1; quiet?: 1; bomb?: 1; drop?: 1; jail?: 1; mv?: number }
  | { type: 'move'; i: number; mtype: MoveType; x: number; y: number; h: number; ax: number; ay: number; dur: number }
  | { type: 'form'; wolf: boolean; x: number; y: number }
  | { type: 'melee'; kit: string; step: number; fin: boolean; hk: string; clip: string; ts: number; f: number; x: number; y: number; h: number; tx: number; ty: number; th: number; face: number; r: number; n: number; far?: 1 }
  | { type: 'wpickup'; x: number; y: number; h: number; back?: 1 }
  | { type: 'wdrop'; x: number; y: number; h: number; face: number }
  | { type: 'wquake'; x: number; y: number; h: number; r: number; school: SchoolId; look: string }
  | { type: 'moveHit'; mtype: MoveType; kind?: string; pts?: { x: number; y: number }[]; x: number; y: number; h: number; tx: number; ty: number; th: number; r: number; face: number }
  | { type: 'heal'; x: number; y: number; h: number; amount: number; fromX?: number; fromY?: number }
  | { type: 'blink'; fx: number; fy: number; tx: number; ty: number; h: number; enemy: boolean }
  | { type: 'shield'; on: boolean }
  /** relíquia usada: a tela toca o efeito da demo (herói em x,y; alvo em tx,ty; tid = inimigo alvo; foes = outros inimigos) */
  | { type: 'relic'; id: RelicId; x: number; y: number; h: number; tx: number; ty: number; th: number; tid?: number; foes: number[] }
  | { type: 'freeze' }
  | { type: 'bossRewind'; x: number; y: number }
  | { type: 'bossDefeated'; x: number; y: number; h: number }
  | { type: 'relicGet'; id: RelicId; had?: boolean }
  | { type: 'revive' }
  | { type: 'death' });

export const relicCd = (s: GameState, id: RelicId) => RELICS[id].cooldown * (s.player.stats.relicCdMul[id] ?? 1);
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export function aliveTargets(s: GameState, f: Floor): Set<string> {
  const set = new Set<string>();
  const pz = s.puzzles[f.index];
  if (f.puzzle?.kind === 'targets' && pz) f.puzzle.cells.forEach((c, i) => { if (!pz.active[i]) set.add(key(c.x, c.y)); });
  if (f.puzzle && pz) {
    // objetos sólidos dos puzzles novos: braseiros, alavanca, grade do baú, entulho e o bloco de empurrar
    const k = f.puzzle.kind, c = f.puzzle.cells, x = f.puzzle.extra ?? [];
    if (k === 'braseiros') c.forEach(q => set.add(key(q.x, q.y)));
    else if (k === 'alavanca') { set.add(key(c[0].x, c[0].y)); if (!pz.solved && x[0]) set.add(key(x[0].x, x[0].y)); }
    else if (k === 'parede' && !pz.solved) set.add(key(c[0].x, c[0].y));
    else if (k === 'bloco' && pz.bx != null) set.add(key(pz.bx, pz.by!));
  }
  return set;
}

export function monsterWalk(s: GameState, m: Monster) {
  const f = getFloor(m.floor);
  const t = aliveTargets(s, f);
  return (x: number, y: number) => isSolid(f, x, y) && !t.has(key(x, y));
}

// mapa de distâncias até o jogador (BFS pelas células), para os monstros
// contornarem buracos e acharem os corredores entre os cômodos
const flows = new Map<string, Int32Array>();
function flowField(s: GameState, f: Floor, p: Player): Int32Array {
  const tgt = aliveTargets(s, f);
  const k = `${f.stage}:${f.index}:${Math.floor(p.x)},${Math.floor(p.y)}:${tgt.size}`;
  const hit = flows.get(k);
  if (hit) return hit;
  const S = f.size;
  const d = new Int32Array(S * S).fill(-1);
  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < S && y < S && isSolid(f, f.ox + x, f.oy + y) && !tgt.has(key(f.ox + x, f.oy + y));
  const sx = Math.floor(p.x) - f.ox, sy = Math.floor(p.y) - f.oy;
  if (ok(sx, sy)) {
    const q = [sy * S + sx]; d[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const x = q[h] % S, y = (q[h] / S) | 0;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (!ok(nx, ny) || d[ny * S + nx] >= 0) continue;
        d[ny * S + nx] = d[q[h]] + 1; q.push(ny * S + nx);
      }
    }
  }
  if (flows.size > 3) flows.clear();
  flows.set(k, d);
  return d;
}

/** Direção para andar até o jogador seguindo o chão (null = ir reto). */
function navDir(s: GameState, f: Floor, m: Monster, p: Player): { x: number; y: number } | null {
  const d = flowField(s, f, p);
  const S = f.size;
  const cx = Math.floor(m.x) - f.ox, cy = Math.floor(m.y) - f.oy;
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < S && y < S ? d[y * S + x] : -1);
  const here = at(cx, cy);
  if (here < 0 || here <= 2) return null;
  let best = here, bx = 0, by = 0;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    if (!dx && !dy) continue;
    const v = at(cx + dx, cy + dy);
    if (v < 0 || v >= best) continue;
    if (dx && dy && (at(cx + dx, cy) < 0 || at(cx, cy + dy) < 0)) continue; // não corta quina
    best = v; bx = dx; by = dy;
  }
  if (best === here) return null;
  const tx = f.ox + cx + bx + 0.5 - m.x, ty = f.oy + cy + by + 0.5 - m.y;
  const l = Math.hypot(tx, ty) || 1;
  return { x: tx / l, y: ty / l };
}

/** Bots da sala de treinamento, por dificuldade. */
export const TRAIN_LEVELS = [
  { name: 'Desligado', n: 0, kinds: [] as string[], hp: 1, dmg: 0 },
  { name: 'Fácil', n: 3, kinds: ['minion'], hp: 1, dmg: 0.5 },
  { name: 'Médio', n: 5, kinds: ['minion', 'minion', 'warrior', 'rogue'], hp: 1.8, dmg: 1 },
  { name: 'Difícil', n: 8, kinds: ['minion', 'warrior', 'rogue', 'mage', 'charger', 'leaper', 'bomber', 'brute', 'healer', 'flyer'], hp: 3, dmg: 1.7 },
];
function stepTraining(s: GameState, dt: number) {
  const T = s.training!, L = TRAIN_LEVELS[T.level] ?? TRAIN_LEVELS[0];
  T.t -= dt;
  if (!L.n || T.t > 0 || s.monsters.filter(m => m.deadT <= 0).length >= L.n) return;
  const f = getFloor(0), theme = themeOf(s.stage), p = s.player;
  const ks = L.kinds.filter(k => ['minion', 'warrior', 'rogue', 'mage'].includes(k) || theme.monsterModels[k]);
  const kind = ks[Math.floor(Math.random() * ks.length)] as Exclude<MonsterKind, 'boss'>;
  const def = MONSTERS[kind], slot = theme.slots[kind] ?? {};
  for (let tries = 0; tries < 40; tries++) {
    const c = f.cells[Math.floor(Math.random() * f.cells.length)];
    const x = c.x + 0.5, y = c.y + 0.5, d = dist(x, y, p.x, p.y);
    if (d < 4 || d > 10 || !canStand((a, b) => isSolid(f, a, b), x, y, def.radius)) continue;
    const hp = Math.round(def.hp * L.hp), model = theme.monsterModels[kind] ?? def.model;
    s.monsters.push({
      id: s.nextId++, kind, model, x, y, floor: 0, hp, maxHp: hp, dmgMul: L.dmg,
      atkCd: 0.8 + Math.random(), atkT: 0, hurtT: 0, deadT: 0, spawnT: 0.7, frozenT: 0,
      face: Math.random() * 6.28, phase: Math.random() * 6, lungeT: 0, lvx: 0, lvy: 0, moving: false, scale: def.scale * (slot.scale ?? theme.monsterScale[model] ?? 1),
      ...(slot.fx ? { fx: slot.fx } : {}),
    });
    T.t = 0.6;
    return;
  }
}

export function radiusOf(m: Monster) {
  return m.kind === 'boss' ? 0.55 * m.scale : MONSTERS[m.kind].radius;
}

/** Teto de inimigos vivos por andar para o que nasce durante a luta (ninho, emboscada, reforço). O celular usa 12. */
export let LIVE_CAP = 18;
export function setLiveCap(n: number) { LIVE_CAP = n; }

function makeMonster(s: GameState, kind: Exclude<MonsterKind, 'boss'>, x: number, y: number, floor: number, extra: Partial<Monster> = {}): Monster {
  const f = getFloor(floor), p = f.params, theme = themeOf(s.stage), def = MONSTERS[kind];
  const slot = theme.slots[extra.pk ?? kind] ?? {}, model = extra.model ?? theme.monsterModels[kind] ?? def.model;
  const hp = Math.round(def.hp * (p?.hpMul ?? 1));
  const m: Monster = {
    id: s.nextId++, kind, model, x, y, floor, hp, maxHp: hp, dmgMul: p?.dmgMul ?? 1,
    atkCd: 0.8 + Math.random(), atkT: 0, hurtT: 0, deadT: 0, spawnT: 0.9 + Math.random() * 0.4, frozenT: 0,
    face: Math.random() * 6.28, phase: Math.random() * 6, lungeT: 0, lvx: 0, lvy: 0, moving: false, scale: def.scale * (slot.scale ?? theme.monsterScale[model] ?? 1),
    ...(slot.fx ? { fx: slot.fx } : {}), ...extra,
  };
  s.monsters.push(m);
  return m;
}

/** Nasce um grupo perto de (x, y) durante a luta, já acordado. Respeita o teto de vivos do andar. */
function spawnWave(s: GameState, floor: number, x: number, y: number, n: number, spread: number, extra: Partial<Monster>, kinds?: Exclude<MonsterKind, 'boss'>[]) {
  const f = getFloor(floor), walk = (a: number, b: number) => isSolid(f, a, b), theme = themeOf(s.stage);
  const pool = kinds ?? ((f.params?.kinds ?? ['minion']).filter(k => ['minion', 'warrior', 'rogue', 'mage', 'leaper', 'charger'].includes(k) && (['minion', 'warrior', 'rogue', 'mage'].includes(k) || theme.monsterModels[k])) as Exclude<MonsterKind, 'boss'>[]);
  let alive = s.monsters.filter(m => m.floor === floor && m.deadT <= 0).length, made = 0;
  for (let k = 0; k < n && alive < LIVE_CAP; k++) {
    const kind = pool[Math.floor(Math.random() * pool.length)] ?? 'minion';
    for (let tries = 0; tries < 40; tries++) {
      const px = x + (Math.random() - 0.5) * 2 * spread, py = y + (Math.random() - 0.5) * 2 * spread;
      if (!canStand(walk, px, py, MONSTERS[kind].radius)) continue;
      if (heroes(s).some(h => !h.dead && h.floor === floor && dist(h.x, h.y, px, py) < 2.4)) continue;
      if (s.monsters.some(m => m.deadT <= 0 && dist(m.x, m.y, px, py) < 0.9)) continue;
      makeMonster(s, kind, px, py, floor, { aggro: true, spawnT: 0.9, ...extra });
      alive++; made++;
      break;
    }
  }
  return made;
}

/** Emboscadas do andar: fecham quando um herói pisa no meio do cômodo, soltam ondas curtas e deixam um baú. */
function stepAmbush(s: GameState, dt: number, ev: GameEvent[]) {
  for (const a of s.ambush ?? []) {
    if (a.st === 2) continue;
    const here = heroes(s).filter(h => !h.dead && h.floor === a.floor);
    if (a.st === 0) {
      if (!here.some(h => dist(h.x, h.y, a.cx, a.cy) < 2.2)) continue;
      a.st = 1; a.wave = 0; a.t = 0.7;
      ev.push({ type: 'ambush', on: true });
      continue;
    }
    if (!here.length) continue;
    a.t -= dt;
    const left = s.monsters.filter(m => m.amb === a.id && m.deadT <= 0).length;
    if (a.t > 0 || left > 1) continue;
    if (a.wave >= a.waves) {
      if (left > 0) continue;
      a.st = 2;
      s.chests.push({ id: s.nextId++, x: a.cx, y: a.cy, floor: a.floor, open: false });
      ev.push({ type: 'ambush', on: false });
      continue;
    }
    a.wave++; a.t = 1.5;
    const n = 3 + (difficulty(s.stage, a.floor) >= 2.4 ? 1 : 0);
    spawnWave(s, a.floor, a.cx, a.cy, n, Math.max(2.5, Math.min(a.x1 - a.x0, a.y1 - a.y0) * 0.42), { amb: a.id });
  }
}

/** Emboscada em luta: quem está dentro do cômodo não sai até a última onda. */
function ambushClamp(s: GameState, p: Player) {
  for (const a of s.ambush ?? []) {
    if (a.st !== 1 || a.floor !== p.floor) continue;
    if (p.x < a.x0 - 0.3 || p.x > a.x1 + 0.3 || p.y < a.y0 - 0.3 || p.y > a.y1 + 0.3) continue;
    p.x = Math.min(a.x1 - 0.35, Math.max(a.x0 + 0.35, p.x)); p.y = Math.min(a.y1 - 0.35, Math.max(a.y0 + 0.35, p.y));
  }
}

export function spawnFloor(s: GameState, i: number, ev: GameEvent[]) {
  const f = getFloor(i);
  s.floorsSpawned = i + 1;
  if (s.training) return;
  if (f.puzzle) {
    s.puzzles[i] = { kind: f.puzzle.kind, active: f.puzzle.cells.map(() => false), progress: 0, solved: false, timer: 0, showT: f.puzzle.kind === 'sequence' ? 1 + f.puzzle.cells.length * 0.8 : 0, lastCell: '', ...(f.puzzle.kind === 'bloco' && f.puzzle.extra ? { bx: f.puzzle.extra[0].x, by: f.puzzle.extra[0].y, pushT: 0, idleT: 0 } : {}) };
  }
  const theme = themeOf(s.stage);
  if (f.isBoss) {
    const d = difficulty(s.stage, levelsInStage(s.stage) - 1) + 0.6;
    const hp = Math.round(650 * (1 + d * 0.22));
    const b = theme.boss;
    s.monsters.push({
      id: s.nextId++, kind: 'boss', model: b.model, x: f.rooms[f.rooms.length - 1].cx + 0.5, y: f.rooms[f.rooms.length - 1].cy - 0.5, floor: i,
      hp, maxHp: hp, dmgMul: 1 + d * 0.07, atkCd: 2, atkT: 0, hurtT: 0, deadT: 0, spawnT: 1.6, frozenT: 0,
      face: Math.PI * 0.25, phase: 0, lungeT: 0, lvx: 0, lvy: 0, moving: false, scale: b.scale,
      boss: { relic: b.relic, name: b.name, t: 0, shieldT: 0, cdA: 3, cdB: 5, rewound: false, intro: 2.2 },
    });
    ev.push({ type: 'newFloor', floor: i, boss: true });
    return;
  }
  const p = f.params;
  const walk = (x: number, y: number) => isSolid(f, x, y);
  const first = i === 0 && s.stage === 0;
  let budget = first ? 3 : Math.min(p.monsters, LIVE_CAP);
  // tipos que este mapa tem (os 4 antigos sempre; os novos só com vaga no etapas.json), sorteados por peso
  const pool = p.kinds.filter(k => k !== 'boss' && (['minion', 'warrior', 'rogue', 'mage'].includes(k) || theme.monsterModels[k])) as Exclude<MonsterKind, 'boss'>[];
  const used: Partial<Record<MonsterKind, number>> = {};
  const pick = () => {
    const ok = pool.filter(k => (used[k] ?? 0) < (KIND_CAP[k] ?? 99));
    let r = Math.random() * ok.reduce((a, k) => a + (KIND_WEIGHT[k] ?? 1), 0);
    for (const k of ok) { r -= KIND_WEIGHT[k] ?? 1; if (r <= 0) return k; }
    return ok[0] ?? 'minion';
  };
  const firstOf = (...ks: Exclude<MonsterKind, 'boss'>[]) => ks.find(k => pool.includes(k)) ?? 'minion';
  type R = Floor['rooms'][number];
  /** Põe um monstro no cômodo (perto de (ax, ay) se vier) e devolve-o; null se não achou chão livre. */
  const put = (kind: Exclude<MonsterKind, 'boss'>, room: R | null, extra: Partial<Monster> = {}, ax?: number, ay?: number, spread = 1.6): Monster | null => {
    const def = MONSTERS[kind];
    for (let tries = 0; tries < 60; tries++) {
      const c = ax !== undefined && tries < 30 ? { x: Math.floor(ax + (Math.random() - 0.5) * 2 * spread), y: Math.floor(ay! + (Math.random() - 0.5) * 2 * spread) }
        : tries < 45 && room ? { x: room.x0 + Math.floor(Math.random() * (room.x1 - room.x0)), y: room.y0 + Math.floor(Math.random() * (room.y1 - room.y0)) }
        : f.cells[Math.floor(Math.random() * f.cells.length)];
      const x = c.x + 0.5, y = c.y + 0.5;
      if (!canStand(walk, x, y, def.radius)) continue;
      if (dist(x, y, f.entry.x, f.entry.y) < 7) continue;
      if (s.monsters.some(m => dist(m.x, m.y, x, y) < 1)) continue;
      const m = makeMonster(s, kind, x, y, i, extra);
      used[kind] = (used[kind] ?? 0) + 1; budget--;
      return m;
    }
    return null;
  };
  const d = difficulty(s.stage, i);
  // cômodos do mais perto ao mais longe da chegada; cada formato de horda ocupa um
  const rooms = f.rooms.filter(r => r.kind !== 'pad').sort((a, b) => dist(a.cx, a.cy, f.entry.x, f.entry.y) - dist(b.cx, b.cy, f.entry.x, f.entry.y));
  const free = rooms.filter(r => dist(r.cx, r.cy, f.entry.x, f.entry.y) > 9);
  const take = (r: R | undefined) => { if (r) free.splice(free.indexOf(r), 1); return r; };
  let grp = 1;
  s.ambush ??= [];
  if (!first && rooms.length >= 3) {
    // elite com escolta, no cômodo mais longe
    if (i >= 1 && free.length >= 2) {
      const r = take(free[free.length - 1])!, g = grp++;
      const e = put(firstOf('warrior', 'charger', 'rogue', 'minion'), r, { grp: g }, r.cx, r.cy, 1);
      if (e) {
        e.elite = (['veloz', 'blindado', 'explosivo'] as const)[Math.floor(Math.random() * 3)];
        e.hp = e.maxHp = Math.round(e.maxHp * 3); e.scale *= 1.45; e.dmgMul *= 1.25; budget -= 2;
        for (let n = 0; n < 2; n++) put('minion', r, { grp: g }, e.x, e.y, 2.2);
      }
    }
    // emboscada: um cômodo do meio fica vazio e fecha quando o herói pisa no centro
    if ((i >= 1 || d >= 2) && free.length >= 3) {
      const r = take(free[Math.floor((free.length - 1) / 2)])!;
      s.ambush.push({ id: s.nextId++, floor: i, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1, cx: r.cx + 0.5, cy: r.cy + 0.5, st: 0, wave: 0, waves: d >= 3 ? 3 : 2, t: 0 });
    }
    // ninho: solta pequenos até ser quebrado
    if (d >= 1.4 && free.length >= 2 && budget >= 5) {
      const r = take(free[free.length - 1])!;
      const n = put('minion', r, { nest: { t: 1.5 }, pk: 'leaper', model: theme.monsterModels.leaper ?? theme.monsterModels.minion ?? MONSTERS.minion.model }, r.cx, r.cy, 1);
      if (n) { n.hp = n.maxHp = Math.round(110 * p.hpMul); n.scale = 1.7; n.spawnT = 0.3; budget -= 2; }
    }
    // guarnição: pesado na frente (virado para a chegada), atiradores atrás e suporte no fundo
    if (d >= 1.2 && free.length >= 1 && budget >= 4) {
      const r = take([...free].sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0))[0])!, g = grp++;
      const ex = f.entry.x - r.cx, ey = f.entry.y - r.cy, el = Math.hypot(ex, ey) || 1, ux = ex / el, uy = ey / el;
      put(firstOf('brute', 'warrior', 'minion'), r, { grp: g }, r.cx + ux * 2, r.cy + uy * 2, 0.8);
      put('mage', r, { grp: g }, r.cx - ux * 1 - uy * 2, r.cy - uy * 1 + ux * 2, 0.8);
      put('mage', r, { grp: g }, r.cx - ux * 1 + uy * 2, r.cy - uy * 1 - ux * 2, 0.8);
      if (pool.includes('healer')) put('healer', r, { grp: g }, r.cx - ux * 3, r.cy - uy * 3, 0.8);
    }
    // patrulhas: 3 ou 4 andando em roda no cômodo
    while (free.length && budget >= 3) {
      const r = take(free[0])!, g = grp++, n = Math.min(budget, 3 + (Math.random() < 0.5 ? 1 : 0));
      const rad = Math.max(1.6, Math.min(r.x1 - r.x0, r.y1 - r.y0) * 0.28), k = pick();
      for (let j = 0; j < n; j++) {
        const a = (j / n) * 0.9;
        put(j === 0 ? k : pick(), r, { grp: g, patrol: { cx: r.cx + 0.5, cy: r.cy + 0.5, r: rad, a } }, r.cx + Math.cos(a) * rad, r.cy + Math.sin(a) * rad, 0.8);
      }
    }
  }
  // o que sobrou do orçamento: soltos pelos cômodos, longe da chegada
  for (let n = 0, guard = budget; n < guard && budget > 0; n++) put(pick(), rooms.length ? rooms[n % rooms.length] : null);
  spawnHazards(s, f, i);
  placeChest(s, f, i);
  if (i > 0) ev.push({ type: 'newFloor', floor: i, boss: false });
}

export /** Baú de poder: aparece em boa parte dos andares, escondido num cômodo longe da chegada. */
function placeChest(s: GameState, f: Floor, i: number) {
  if (i === 0 && s.stage === 0) return;
  if (Math.random() > 0.7) return;
  const walk = (x: number, y: number) => isSolid(f, x, y);
  const puzzle = new Set((f.puzzle?.cells ?? []).map(c => key(c.x, c.y)));
  const spikes = new Set(f.spikes.map(c => key(c.x, c.y)));
  const rooms = f.rooms.filter(r => r.kind !== 'pad').sort((a, b) => dist(b.cx, b.cy, f.entry.x, f.entry.y) - dist(a.cx, a.cy, f.entry.x, f.entry.y));
  for (let tries = 0; tries < 80; tries++) {
    const room = rooms[Math.min(rooms.length - 1, Math.floor(tries / 20))];
    if (!room) return;
    const x = room.x0 + Math.floor(Math.random() * (room.x1 - room.x0)) + 0.5, y = room.y0 + Math.floor(Math.random() * (room.y1 - room.y0)) + 0.5;
    if (!canStand(walk, x, y, 0.45) || puzzle.has(key(x, y)) || spikes.has(key(x, y)) || f.lane(x, y) || f.hidden(x, y)) continue;
    if (dist(x, y, f.entry.x, f.entry.y) < 6) continue;
    // às vezes o baú é um mímico: treme de leve e vira inimigo quando o herói chega perto
    s.chests.push({ id: s.nextId++, x, y, floor: i, open: false, ...(difficulty(s.stage, i) >= 1.2 && Math.random() < 0.2 ? { mimic: 1 as const } : {}) });
    return;
  }
}

export function damageMonster(s: GameState, m: Monster, dmg: number, ev: GameEvent[]) {
  if (m.deadT > 0 || m.spawnT > 0) return false;
  const h = heightAt(m.floor, m.x, m.y) + 1.2 * m.scale;
  if (m.boss && (m.boss.shieldT > 0 || m.boss.intro > 0)) { ev.push({ type: 'block', x: m.x, y: m.y, h }); return true; }
  m.hp -= m.elite === 'blindado' ? dmg * 0.5 : dmg;
  m.aggro = true;
  m.hurtT = m.kind === 'boss' ? 0.08 : 0.22;
  ev.push({ type: 'hit', x: m.x, y: m.y, h, enemy: false });
  if (m.boss && m.boss.relic === 'ampulheta' && !m.boss.rewound && m.hp < m.maxHp * 0.35 && m.hp > 0) {
    m.boss.rewound = true;
    m.hp = Math.round(m.maxHp * 0.75);
    ev.push({ type: 'bossRewind', x: m.x, y: m.y });
  }
  if (m.hp <= 0) {
    m.hp = 0;
    m.deadT = m.kind === 'boss' ? 2.5 : 1.1;
    if (m.kind === 'bomber' || m.elite === 'explosivo') armBlast(s, m, m.elite ? 0.8 : 0.5);
    if (m.elite || m.loot) s.chests.push({ id: s.nextId++, x: m.x, y: m.y, floor: m.floor, open: false });
    m.chg = undefined; m.leap = undefined;
    s.kills++;
    const p = s.player;
    if (p.stats.leech) p.hp = Math.min(p.maxHp, p.hp + p.stats.leech);
    const f = getFloor(m.floor);
    ev.push({ type: 'kill', x: m.x, y: m.y, h: f.h, kind: m.kind });
    if (m.kind === 'boss') {
      s.score += SCORE.bossBase * (s.stage + 1);
      s.bossesDefeated++;
      s.relicDrop = { x: m.x, y: m.y, id: m.boss!.relic };
      ev.push({ type: 'bossDefeated', x: m.x, y: m.y, h: f.h });
      s.shots = s.shots.filter(sh => !sh.enemy);
      s.teles = s.teles.filter(t => playerTeleDamage(t.kind));
    } else {
      const def = MONSTERS[m.kind];
      if (m.mini || m.nest) { if (m.nest) for (const o of s.monsters) if (o.mini === m.id && o.deadT <= 0) damageMonster(s, o, 999, ev); return true; } // pequenos de ninho não dão ponto nem cristal; ninho quebrado leva os seus
      s.score += Math.round(def.score * (1 + difficulty(s.stage, m.floor) * 0.1));
      const walk = monsterWalk(s, m);
      // voador morto sobre buraco ou lava: os cristais caem no chão livre mais perto
      let ox = m.x, oy = m.y;
      if (!walk(ox, oy)) {
        let bd = Infinity;
        for (const c of f.cells) { const dd = Math.hypot(c.x + 0.5 - m.x, c.y + 0.5 - m.y); if (dd < bd) { bd = dd; ox = c.x + 0.5; oy = c.y + 0.5; } }
      }
      for (let k = 0; k < def.gems; k++) {
        const a = Math.random() * Math.PI * 2;
        const r = def.gems > 1 ? 0.45 : 0;
        let gx = ox + Math.cos(a) * r, gy = oy + Math.sin(a) * r;
        if (!walk(gx, gy)) { gx = ox; gy = oy; }
        s.gems.push({ id: s.nextId++, x: gx, y: gy, floor: m.floor, phase: Math.random() * 6 });
      }
    }
  }
  return true;
}

/** Acende um braseiro. O primeiro aceso liga o relógio: todos precisam acender antes de ele apagar. */
function lightBrazier(pz: PuzzleState, i: number, ev: GameEvent[]) {
  pz.active[i] = true;
  if (pz.timer <= 0) pz.timer = 4 + pz.active.length * 2;
  ev.push({ type: 'puzzleStep', ok: true });
}

/** Golpe de perto (melee) também quebra os alvos do puzzle de alvos que estiverem no alcance. */
export function strikeTargets(s: GameState, floor: number, x: number, y: number, r: number, face: number, arc: number, ev: GameEvent[]) {
  const sf = getFloor(floor), pz = s.puzzles[sf.index];
  if ((sf.puzzle?.kind !== 'targets' && sf.puzzle?.kind !== 'braseiros') || !pz || pz.solved) return;
  const braz = sf.puzzle.kind === 'braseiros';
  sf.puzzle.cells.forEach((c, i) => {
    if (pz.active[i]) return;
    const cx = c.x + 0.5, cy = c.y + 0.5, d = Math.hypot(cx - x, cy - y);
    let da = Math.atan2(cy - y, cx - x) - face;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    if (d < r + 0.5 && (Math.abs(da) < arc || d < 1)) { if (braz) lightBrazier(pz, i, ev); else { pz.active[i] = true; ev.push({ type: 'targetBroken', x: cx, y: cy, h: sf.h + 1.2 }); } }
  });
}

export function hurtPlayer(s: GameState, dmg: number, ev: GameEvent[], p: Player = s.player): boolean {
  if (p.dead || p.invT > 0 || (p.ghostT ?? 0) > 0) return false;
  const who = p === s.player ? 0 : 1;
  const h = heightAt(p.floor, p.x, p.y) + 1.2;
  if (p.shieldT > 0) { ev.push({ type: 'block', x: p.x, y: p.y, h }); return false; }
  // passiva do escudo (Cavaleiro, Guardião): bloqueia 40% dos ataques e nunca deixa passar 3 seguidos
  if (p.cls && SHIELD_CLASSES.has(p.cls)) {
    if ((p.blockMiss ?? 0) >= 2 || Math.random() < SHIELD_BLOCK) { p.blockMiss = 0; p.invT = Math.max(p.invT, 0.35); ev.push({ type: 'block', x: p.x, y: p.y, h, passive: 1 }); return false; }
    p.blockMiss = (p.blockMiss ?? 0) + 1;
  }
  // melee luta colado: armadura leva parte do dano
  p.hp = Math.max(0, p.hp - Math.round(dmg * (isMelee(p.cls) ? MELEE.armor : 1)));
  p.invT = PLAYER.invulnAfterHit;
  p.hurtT = 0.25;
  ev.push({ type: 'hurt', x: p.x, y: p.y, h, who });
  if (p.hp <= 0 && s.training) p.hp = p.maxHp; // no treino ninguém morre
  if (p.hp <= 0) { p.dead = true; p.reviveT = 0; ev.push({ type: 'death', who }); }
  return true;
}

/** Golpe de inimigo: dano e, se passou, o efeito da vaga (lento, veneno, queimar, empurrão a partir de (fx, fy)). */
export function enemyHit(s: GameState, p: Player, dmg: number, fx: Afflict | undefined, fromX: number, fromY: number, ev: GameEvent[]) {
  const marked = (p.markT ?? 0) > 0;
  if (!hurtPlayer(s, marked ? dmg * 1.5 : dmg, ev, p)) return;
  if (marked) p.markT = 0; // a marca arcana gasta no golpe que acertou
  if (!fx || p.dead) return;
  const push = (v: number) => {
    const dx = p.x - fromX, dy = p.y - fromY, d = Math.hypot(dx, dy) || 1;
    p.pushT = 0.22; p.pvx = (dx / d) * v; p.pvy = (dy / d) * v;
  };
  const stun = (t: number) => { if ((p.stunCd ?? 0) > 0) return false; p.stunT = t; p.stunCd = t + 1.6; p.act = undefined; return true; };
  let shown: Afflict | 'gelo' = fx;
  if (fx === 'lento') {
    p.slowT = Math.max(p.slowT, 2);
    p.chillN = (p.chillT ?? 0) > 0 ? (p.chillN ?? 0) + 1 : 1; p.chillT = 3.5;
    if (p.chillN >= 3) { p.chillN = 0; if (stun(0.5)) { p.iceT = 0.5; shown = 'gelo'; } }
  }
  else if (fx === 'veneno') p.poisonT = 4;
  else if (fx === 'queimar') p.burnT = 2.2;
  else if (fx === 'escuro') p.darkT = 2;
  else if (fx === 'marca') p.markT = 4;
  else if (fx === 'atraso') p.lagT = 3;
  else if (fx === 'choque') stun(0.35);
  else if (fx === 'encharcado') { p.slowT = Math.max(p.slowT, 1.6); push(5); }
  else if (fx === 'dreno') {
    // o golpe devolve vida ao inimigo ferido mais perto de onde ele veio
    let best: Monster | null = null, bd = 7;
    for (const m of s.monsters) {
      if (m.deadT > 0 || m.floor !== p.floor || m.hp >= m.maxHp) continue;
      const d = dist(m.x, m.y, fromX, fromY);
      if (d < bd) { bd = d; best = m; }
    }
    if (best) {
      best.hp = Math.min(best.maxHp, best.hp + Math.max(6, dmg * 0.8));
      ev.push({ type: 'drain', x: p.x, y: p.y, tx: best.x, ty: best.y, h: heightAt(p.floor, p.x, p.y) + 1 });
    }
  }
  else push(9);
  ev.push({ type: 'afflict', fx: shown, x: p.x, y: p.y, h: heightAt(p.floor, p.x, p.y) + 1, who: p === s.player ? 0 : 1 });
}

/** Explosivo morto antes do pavio: ainda explode, com meio segundo de aviso. */
function armBlast(s: GameState, m: Monster, t: number) {
  if (s.teles.some(o => o.boom && o.cx === m.id)) return;
  s.teles.push({ id: s.nextId++, x: m.x, y: m.y, r: ENEMY_AREA.blast, t, total: t, dmg: MONSTERS.bomber.damage * m.dmgMul, floor: m.floor, kind: 'blast', boom: 1, fx: m.fx ?? 'empurrao', cx: m.id });
}

function fireShot(s: GameState, from: Monster, angle: number, speed: number, dmg: number, fx?: Afflict) {
  const h = heightAt(from.floor, from.x, from.y) + 1.3 * from.scale;
  s.shots.push({
    id: s.nextId++, x: from.x + Math.cos(angle) * 0.5, y: from.y + Math.sin(angle) * 0.5,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, h, life: 3, dmg, enemy: true, pierce: 0, hits: [], floor: from.floor, kind: 'orb',
    ...(fx ? { fx } : {}),
  });
}

function findFree(walk: (x: number, y: number) => boolean, x: number, y: number, r: number, around: { x: number; y: number }, minD: number, maxD: number) {
  for (let t = 0; t < 30; t++) {
    const a = Math.random() * Math.PI * 2;
    const d = minD + Math.random() * (maxD - minD);
    const nx = around.x + Math.cos(a) * d, ny = around.y + Math.sin(a) * d;
    if (canStand(walk, nx, ny, r)) return { x: nx, y: ny };
  }
  return { x, y };
}

function updateBoss(s: GameState, m: Monster, dt: number, ev: GameEvent[], p: Player) {
  const b = m.boss!;
  const f = getFloor(m.floor);
  const walk = monsterWalk(s, m);
  const r = radiusOf(m);
  const dx = p.x - m.x, dy = p.y - m.y;
  const d = Math.hypot(dx, dy) || 1;
  const toP = Math.atan2(dy, dx);
  b.t += dt;
  b.cdA -= dt; b.cdB -= dt;
  b.shieldT = Math.max(0, b.shieldT - dt);
  const enraged = m.hp < m.maxHp * 0.5;
  const rate = enraged ? 1.35 : 1;
  let want = 0; // 1 aproxima, -1 afasta
  let speed = 2.4;

  switch (b.relic) {
    case 'escudo':
      want = d > 1.6 ? 1 : 0;
      if (b.cdA <= 0) { b.shieldT = 2.5; b.cdA = 7 / rate; ev.push({ type: 'shield', on: true }); }
      if (b.cdB <= 0 && d < 4.5) {
        s.teles.push({ id: s.nextId++, x: m.x, y: m.y, r: 2.7, t: 0.9, total: 0.9, dmg: 24 * m.dmgMul, floor: m.floor, kind: 'slam' });
        b.cdB = 4.5 / rate; m.atkT = 0.9;
      }
      break;
    case 'fantasma': {
      // vira fantasma (intocável e rápido), atravessa o salão até o mago e reaparece com um golpe em volta
      const g = (b.ghostT ?? 0) > 0;
      want = g ? (d > 1.2 ? 1 : 0) : d > 5 ? 1 : d < 3 ? -1 : 0;
      speed = g ? 6 : 2.4;
      if (g) {
        b.ghostT = Math.max(0, b.ghostT! - dt); b.shieldT = Math.max(b.shieldT, b.ghostT);
        if (b.ghostT === 0) {
          ev.push({ type: 'ghost', x: m.x, y: m.y, h: f.h, on: false, enemy: true });
          s.teles.push({ id: s.nextId++, x: m.x, y: m.y, r: 2.8, t: 0.7, total: 0.7, dmg: 24 * m.dmgMul, floor: m.floor, kind: 'slam' });
          m.atkT = 0.7; b.cdB = 1.2;
        }
      } else if (b.cdA <= 0) {
        b.ghostT = enraged ? 2.6 : 2; b.cdA = 7.5 / rate;
        ev.push({ type: 'ghost', x: m.x, y: m.y, h: f.h, on: true, enemy: true });
      } else if (b.cdB <= 0) {
        const n = enraged ? 5 : 3;
        for (let k = 0; k < n; k++) fireShot(s, m, toP + (k - (n - 1) / 2) * 0.25, 6, 11 * m.dmgMul);
        b.cdB = 2.4 / rate; m.atkT = 0.45; ev.push({ type: 'enemyCast', x: m.x, y: m.y });
      }
      break;
    }
    case 'ancora': {
      // lança a âncora e arrasta o mago para perto; quando a corrente recolhe, bate no chão em volta
      const pulling = (b.pullT ?? 0) > 0;
      want = pulling ? 0 : d > 2.2 ? 1 : 0; speed = 2.3;
      if (pulling) {
        b.pullT = Math.max(0, b.pullT! - dt);
        if (!p.dead && (p.ghostT ?? 0) <= 0 && p.shieldT <= 0 && d > 1.6) {
          const tg = aliveTargets(s, f), open = s.openStairs > p.floor;
          const ok = (x: number, y: number) => canStand((a, c) => walkable(p.floor, open, a, c, tg), x, y, PLAYER.radius);
          const k = (enraged ? 3.4 : 2.9) * dt;
          const nx = p.x - (dx / d) * k, ny = p.y - (dy / d) * k;
          if (ok(nx, p.y)) p.x = nx;
          if (ok(p.x, ny)) p.y = ny;
        }
        if (b.pullT === 0) {
          s.teles.push({ id: s.nextId++, x: m.x, y: m.y, r: 3.1, t: 0.65, total: 0.65, dmg: 26 * m.dmgMul, floor: m.floor, kind: 'slam' });
          m.atkT = 0.65; b.cdB = Math.max(b.cdB, 1.4);
        }
      } else if (b.cdA <= 0 && d < 11) {
        b.pullT = enraged ? 2 : 1.6; b.cdA = 7 / rate; m.atkT = 0.5;
        ev.push({ type: 'anchor', x: m.x, y: m.y, h: f.h, r: d, pts: [{ x: p.x, y: p.y, h: heightAt(p.floor, p.x, p.y) }], enemy: true });
      } else if (b.cdB <= 0 && d > 3) {
        // tiros de canhão em leque
        const n = enraged ? 5 : 3;
        for (let k = 0; k < n; k++) fireShot(s, m, toP + (k - (n - 1) / 2) * 0.3, 7, 13 * m.dmgMul);
        b.cdB = 2.8 / rate; m.atkT = 0.45; ev.push({ type: 'enemyCast', x: m.x, y: m.y });
      }
      break;
    }
    case 'engrenagem': {
      // gira parado soltando fileiras de faíscas em espiral; entre um giro e outro, investe rolando
      const spin = (b.spinT ?? 0) > 0;
      want = spin ? 0 : d > 2 ? 1 : 0; speed = 2.5;
      if (spin) {
        b.spinT = Math.max(0, b.spinT! - dt);
        const step = 0.22;
        if (Math.floor(b.t / step) !== Math.floor((b.t - dt) / step)) {
          const arms = enraged ? 5 : 4;
          for (let k = 0; k < arms; k++) fireShot(s, m, b.t * 1.5 + (k / arms) * Math.PI * 2, 5.2, 10 * m.dmgMul);
        }
        m.atkT = Math.max(m.atkT, 0.1);
      } else if (b.cdA <= 0) {
        b.spinT = enraged ? 3.6 : 2.8; b.cdA = 8.5 / rate; b.cdB = Math.max(b.cdB, b.spinT + 0.8);
        ev.push({ type: 'gear', x: m.x, y: m.y, h: f.h, enemy: true });
      } else if (b.cdB <= 0 && d < 8 && d > 2 && m.lungeT <= 0) {
        m.lungeT = 0.55; m.lvx = (dx / d) * 10.5; m.lvy = (dy / d) * 10.5; b.cdB = 3.4 / rate; m.atkT = 0.55;
      }
      break;
    }
    case 'passo':
      want = d < 3.5 ? -1 : d > 6 ? 1 : 0;
      if (b.cdA <= 0) {
        const to = findFree(walk, m.x, m.y, r, p, 3, 4.5);
        ev.push({ type: 'blink', fx: m.x, fy: m.y, tx: to.x, ty: to.y, h: f.h, enemy: true });
        m.x = to.x; m.y = to.y; b.cdA = 3.6 / rate; b.cdB = 0.45;
      }
      if (b.cdB <= 0 && b.cdB > -dt * 1.5) {
        const a0 = Math.atan2(p.y - m.y, p.x - m.x);
        const n = enraged ? 7 : 5;
        for (let k = 0; k < n; k++) fireShot(s, m, a0 + (k - (n - 1) / 2) * 0.22, 6.5, 12 * m.dmgMul);
        m.atkT = 0.45; ev.push({ type: 'enemyCast', x: m.x, y: m.y });
      }
      break;
    case 'brasa':
      want = d > 1.8 ? 1 : 0; speed = 2.2;
      if (b.cdA <= 0) {
        const n = enraged ? 6 : 4;
        for (let k = 0; k < n; k++) {
          const off = k === 0 ? { x: p.x, y: p.y } : findFree((x, y) => inRect(f.rect, x, y), p.x, p.y, 0, p, 1, 3.5);
          s.teles.push({ id: s.nextId++, x: off.x, y: off.y, r: 1.4, t: 1.1 + k * 0.12, total: 1.1 + k * 0.12, dmg: 22 * m.dmgMul, floor: m.floor, kind: 'meteor' });
        }
        b.cdA = 4 / rate; m.atkT = 0.6; ev.push({ type: 'enemyCast', x: m.x, y: m.y });
      }
      break;
    case 'gelo':
      want = d > 1.5 ? 1 : 0; speed = 2.6;
      if (b.cdA <= 0) {
        s.teles.push({ id: s.nextId++, x: p.x, y: p.y, r: 2, t: 0.95, total: 0.95, dmg: 12 * m.dmgMul, floor: m.floor, kind: 'frost' });
        b.cdA = 5.5 / rate; ev.push({ type: 'enemyCast', x: m.x, y: m.y });
      }
      if (b.cdB <= 0 && d < 6 && m.lungeT <= 0) {
        m.lungeT = 0.45; m.lvx = (dx / d) * 10; m.lvy = (dy / d) * 10; b.cdB = 3 / rate; m.atkT = 0.45;
      }
      break;
    case 'raizes': {
      want = d < 3 ? -1 : d > 6.5 ? 1 : 0; speed = 2.5;
      if (b.cdA <= 0) {
        // fileira de raízes que corre do chefão até o jogador
        const n = enraged ? 8 : 6;
        for (let k = 1; k <= n; k++) {
          const q = k / n * Math.min(d + 1.5, 9);
          const x = m.x + (dx / d) * q, y = m.y + (dy / d) * q;
          if (!inRect(f.rect, x, y)) break;
          s.teles.push({ id: s.nextId++, x, y, r: 1.15, t: 0.7 + k * 0.09, total: 0.7 + k * 0.09, dmg: 15 * m.dmgMul, floor: m.floor, kind: 'roots' });
        }
        b.cdA = 3.4 / rate; m.atkT = 0.6; ev.push({ type: 'enemyCast', x: m.x, y: m.y });
      }
      if (b.cdB <= 0) {
        // anel de raízes em volta do jogador: fuja pelo vão
        const n = enraged ? 9 : 7, gap = Math.floor(b.t * 3) % n;
        for (let k = 0; k < n; k++) {
          if (k === gap) continue;
          const a = k / n * Math.PI * 2;
          const x = p.x + Math.cos(a) * 2.6, y = p.y + Math.sin(a) * 2.6;
          if (inRect(f.rect, x, y)) s.teles.push({ id: s.nextId++, x, y, r: 1.1, t: 1.1, total: 1.1, dmg: 14 * m.dmgMul, floor: m.floor, kind: 'roots' });
        }
        s.teles.push({ id: s.nextId++, x: p.x, y: p.y, r: 1.2, t: 1.25, total: 1.25, dmg: 18 * m.dmgMul, floor: m.floor, kind: 'roots' });
        b.cdB = 6.5 / rate;
      }
      break;
    }
    case 'estelar': {
      // Arauto da Supernova: Novas em volta de si, 1 anel, depois 2, depois 3 (conforme perde vida); estilhaços em leque
      // entre elas. Abaixo de 35%, carrega a Supernova: um círculo que cobre quase o salão todo. Só passa quem esquiva na hora.
      const rings = m.hp > m.maxHp * 0.66 ? 1 : m.hp > m.maxHp * 0.35 ? 2 : 3;
      const charging = (b.chargeT ?? 0) > 0;
      want = charging ? 0 : d < 3 ? -1 : d > 6.5 ? 1 : 0; speed = 2.3;
      if (charging) {
        b.chargeT = Math.max(0, b.chargeT! - dt); m.atkT = Math.max(m.atkT, 0.1);
        if (b.chargeT === 0) b.cdA = Math.max(b.cdA, 1.6);
      } else if (rings === 3 && (b.novas ?? 0) >= 2 && b.cdA <= 0) {
        b.novas = 0; b.chargeT = 2; b.cdB = Math.max(b.cdB, 3);
        s.teles.push({ id: s.nextId++, x: m.x, y: m.y, r: 9, t: 2, total: 2, dmg: 34 * m.dmgMul, floor: m.floor, kind: 'nova', fx: 'escuro' });
        ev.push({ type: 'enemyCast', x: m.x, y: m.y });
      } else if (b.cdA <= 0) {
        for (let k = 0; k < rings; k++) {
          const t = 0.9 + k * 0.55;
          s.teles.push({ id: s.nextId++, x: m.x, y: m.y, r: 2.6 + k * 1.9, t, total: t, dmg: (20 - k * 3) * m.dmgMul, floor: m.floor, kind: 'nova', fx: k === rings - 1 ? 'empurrao' : undefined });
        }
        b.novas = (b.novas ?? 0) + 1;
        b.cdA = (4.2 + rings * 0.4) / rate; m.atkT = 0.7; ev.push({ type: 'enemyCast', x: m.x, y: m.y });
      } else if (b.cdB <= 0 && d > 2.5) {
        const n = rings + 2;
        for (let k = 0; k < n; k++) fireShot(s, m, toP + (k - (n - 1) / 2) * 0.24, 6.2, 11 * m.dmgMul, 'escuro');
        b.cdB = 2.6 / rate; m.atkT = 0.45; ev.push({ type: 'enemyCast', x: m.x, y: m.y });
      }
      break;
    }
    case 'ampulheta':
    default:
      want = d < 4 ? -1 : d > 7 ? 1 : 0;
      if (b.cdA <= 0) {
        const n = enraged ? 14 : 10;
        const off = b.t;
        for (let k = 0; k < n; k++) fireShot(s, m, off + (k / n) * Math.PI * 2, 5, 11 * m.dmgMul);
        b.cdA = 2.6 / rate; m.atkT = 0.5; ev.push({ type: 'enemyCast', x: m.x, y: m.y });
      }
      if (b.cdB <= 0) {
        const to = findFree(walk, m.x, m.y, r, { x: f.rooms[f.rooms.length - 1].cx + 0.5, y: f.rooms[f.rooms.length - 1].cy + 0.5 }, 1, 4.5);
        ev.push({ type: 'blink', fx: m.x, fy: m.y, tx: to.x, ty: to.y, h: f.h, enemy: true });
        m.x = to.x; m.y = to.y; b.cdB = 5 / rate;
      }
      break;
  }

  // ataque corpo a corpo comum
  if (m.atkCd <= 0 && d < r + 1.3 && b.relic !== 'ampulheta' && b.relic !== 'passo' && b.relic !== 'raizes' && b.relic !== 'fantasma' && !(b.pullT ?? 0) && !(b.spinT ?? 0) && !(b.chargeT ?? 0)) {
    m.atkCd = 1.6 / rate; m.atkT = 0.55;
    s.teles.push({ id: s.nextId++, x: m.x + (dx / d) * 1, y: m.y + (dy / d) * 1, r: 1.3, t: 0.5, total: 0.5, dmg: 20 * m.dmgMul, floor: m.floor, kind: 'slam' });
  }

  if (m.lungeT > 0) {
    m.lungeT -= dt;
    const nx = m.x + m.lvx * dt, ny = m.y + m.lvy * dt;
    if (canStand(walk, nx, m.y, r)) m.x = nx;
    if (canStand(walk, m.x, ny, r)) m.y = ny;
    if (dist(m.x, m.y, p.x, p.y) < r + 0.5) hurtPlayer(s, 18 * m.dmgMul, ev, p);
    m.moving = true;
  } else if (want !== 0) {
    const sp = speed * rate * dt * want;
    const nx = m.x + (dx / d) * sp, ny = m.y + (dy / d) * sp;
    if (canStand(walk, nx, m.y, r)) m.x = nx;
    if (canStand(walk, m.x, ny, r)) m.y = ny;
    m.moving = true;
  } else m.moving = false;
  m.face = (b.spinT ?? 0) > 0 ? b.t * 9 : toP;
}

/** Roda as regras do mago para o segundo jogador: troca s.player por s.ally enquanto fn executa. */
export function withAlly<T>(s: GameState, fn: () => T): T {
  const a = s.ally!, p = s.player;
  s.player = a; s.ally = p; setOwner(1);
  try { return fn(); } finally { s.player = p; s.ally = a; setOwner(0); }
}

/** Magos vivos (o primeiro e, no co-op, o segundo). */
export function heroes(s: GameState): Player[] {
  return s.ally ? [s.player, s.ally] : [s.player];
}

/** Mago vivo mais perto do monstro no mesmo andar (null = ninguém no andar). */
function targetOf(s: GameState, m: Monster): Player | null {
  let best: Player | null = null, bd = Infinity;
  for (const p of heroes(s)) {
    if (p.dead || p.floor !== m.floor) continue;
    const d = dist(p.x, p.y, m.x, m.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

/**
 * Movimento do mago (e subida de andar e teleporte).
 * local = convidado prevendo o próprio passo na tela dele: não cria andares nem eventos de etapa.
 */
export function movePlayer(s: GameState, input: Input, dt: number, ev: GameEvent[], local = false) {
  const p = s.player;
  if (p.dead) return;
  const f = getFloor(p.floor);
  const tgt = aliveTargets(s, f);
  const stairOpen = s.openStairs > p.floor;
  const solid = (x: number, y: number) => walkable(p.floor, stairOpen, x, y, tgt);
  // fantasma atravessa pilares e obstáculos, mas não sai do chão do andar
  const ghost = (p.ghostT ?? 0) > 0;
  const test = ghost ? (x: number, y: number) => solid(x, y) || (inRect(f.rect, x, y) && !f.holes.has(key(x, y))) : solid;
  if (input.at) {
    // o convidado já andou na tela dele: só confia na posição
    p.x = input.at.x; p.y = input.at.y; p.face = input.at.face; p.moving = input.at.moving;
  } else if (p.shade) {
    // Estrela Sombria: o herói pula de inimigo em inimigo no ritmo do efeito da demo
    const sh = p.shade, n = sh.pts.length, i = Math.floor((sh.t - 0.75) / 0.5);
    p.moving = false;
    if (sh.t >= 0.75 + n * 0.5 + 0.14) { p.x = sh.x0; p.y = sh.y0; }
    else if (sh.t >= 0.75 && i < n) {
      p.x = sh.pts[i].x; p.y = sh.pts[i].y;
      const m = s.monsters.find(o => o.id === sh.ids[i]);
      if (m) p.face = Math.atan2(m.y - p.y, m.x - p.x);
    }
  } else {
    const stun = (p.stunT ?? 0) > 0 && !ghost;
    const speed = PLAYER.speed * p.stats.speedMul * (p.slowT > 0 && !ghost ? 0.5 : 1) * ((p.hasteT ?? 0) > 0 ? 1.4 : 1) * (ghost ? 1.25 : 1) * moveRoot(p);
    p.moving = !input.busy && !stun && (input.moveX !== 0 || input.moveY !== 0);
    // no gelo a velocidade muda devagar: o herói demora a arrancar e a parar
    const ice = !ghost && onIce(s, p), wx2 = p.moving ? input.moveX * speed : 0, wy2 = p.moving ? input.moveY * speed : 0;
    const ik = ice ? Math.min(1, dt * 2.4) : 1;
    p.ivx = (p.ivx ?? 0) + (wx2 - (p.ivx ?? 0)) * ik; p.ivy = (p.ivy ?? 0) + (wy2 - (p.ivy ?? 0)) * ik;
    if (p.moving || (ice && Math.hypot(p.ivx, p.ivy) > 0.2)) {
      const nx = p.x + p.ivx * dt;
      if (canStand(test, nx, p.y, PLAYER.radius)) p.x = nx; else p.ivx = 0;
      const ny = p.y + p.ivy * dt;
      if (canStand(test, p.x, ny, PLAYER.radius)) p.y = ny; else p.ivy = 0;
      if (p.moving && p.castT <= 0 && !p.act) p.face = Math.atan2(input.moveY, input.moveX);
    }
    // empurrão de inimigo (pesado, investida, explosão)
    if ((p.pushT ?? 0) > 0 && !ghost) {
      const k = Math.min(1, p.pushT! / 0.22), nx = p.x + (p.pvx ?? 0) * k * dt, ny = p.y + (p.pvy ?? 0) * k * dt;
      if (canStand(test, nx, p.y, PLAYER.radius)) p.x = nx;
      if (canStand(test, p.x, ny, PLAYER.radius)) p.y = ny;
      if (local) p.pushT = Math.max(0, p.pushT! - dt);
    }
  }
  ambushClamp(s, p);

  // subiu ao próximo andar? (o anterior deixa de ser pisável: só se sobe)
  if (f.stair) {
    const n = getFloor(p.floor + 1);
    if (inRect(n.rect, p.x, p.y) && canStand((x, y) => inRect(n.rect, x, y), p.x, p.y, PLAYER.radius)) {
      p.floor++;
      if (!local) {
        if (s.floorsSpawned <= p.floor) spawnFloor(s, p.floor, ev);
        if (p.floor % 2 === 0 && !n.isBoss) ev.push({ type: 'checkpoint' });
      }
    }
  }

  // Estrela Sombria (relíquia Passo): quem anda é quem calcula
  if (p.shade) { p.shade.t += dt; if (p.shade.t >= 0.75 + p.shade.pts.length * 0.5 + 0.14) p.shade = undefined; }
  if (equippedRelics(s).includes('passo') && (p.cds.passo ?? 0) <= 0 && input.relic.passo && !input.busy && !p.shade) {
    const foes = relicFoes(s, p, 7.5).filter(m => m.floor === p.floor).slice(0, 4);
    if (foes.length) {
      // como na demo: some na fumaça, reaparece atrás de cada inimigo dando um corte e volta
      const pts = foes.map((m, i) => {
        const a = i * 2.1, r = radiusOf(m) + 0.45;
        for (const da of [0, 0.8, -0.8, 1.6, -1.6, Math.PI]) {
          const x = m.x + Math.cos(a + da) * r, y = m.y + Math.sin(a + da) * r;
          if (canStand(test, x, y, PLAYER.radius)) return { x, y };
        }
        return { x: m.x, y: m.y };
      });
      p.shade = { t: 0, ids: foes.map(m => m.id), pts, x0: p.x, y0: p.y };
      relicEv(s, p, 'passo', foes, ev);
      foes.forEach((m, i) => relQ(p, { t: 0.95 + i * 0.5, dmg: 34 * p.stats.dmgMul, id: m.id, floor: m.floor }));
      p.invT = Math.max(p.invT, 0.75 + foes.length * 0.5 + 0.3);
    } else if (!input.at) {
      // sem ninguém perto: teleporte curto na direção do movimento
      let dx = input.moveX, dy = input.moveY;
      if (!dx && !dy) { dx = Math.cos(p.face); dy = Math.sin(p.face); }
      let bx = p.x, by = p.y;
      for (let d = 0.25; d <= 3.6; d += 0.25) {
        const nx = p.x + dx * d, ny = p.y + dy * d;
        if (canStand(test, nx, ny, PLAYER.radius)) { bx = nx; by = ny; } else if (d > 1) break;
      }
      ev.push({ type: 'blink', fx: p.x, fy: p.y, tx: bx, ty: by, h: heightAt(p.floor, p.x, p.y), enemy: false });
      p.x = bx; p.y = by;
      p.invT = Math.max(p.invT, 0.35); p.dashT = 0.25;
    }
    p.cds.passo = relicCd(s, 'passo');
  }
}

/** Inimigos vivos no andar do herói (ou no de cima) até R de distância, do mais perto ao mais longe. */
function relicFoes(s: GameState, p: Player, R: number): Monster[] {
  return s.monsters.filter(m => m.deadT <= 0 && m.spawnT <= 0 && (m.floor === p.floor || m.floor === p.floor + 1) && dist(m.x, m.y, p.x, p.y) < R)
    .sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y));
}

/** Avisa a tela para tocar a relíquia da demo: alvo = inimigo mais perto (ou um ponto à frente), mais até 3 inimigos. */
function relicEv(s: GameState, p: Player, id: RelicId, foes: Monster[], ev: GameEvent[]) {
  const t = foes[0];
  const tx = t ? t.x : p.x + Math.cos(p.face) * 2.7, ty = t ? t.y : p.y + Math.sin(p.face) * 2.7;
  ev.push({ type: 'relic', id, x: p.x, y: p.y, h: heightAt(p.floor, p.x, p.y), tx, ty, th: t ? heightAt(t.floor, t.x, t.y) : heightAt(p.floor, p.x, p.y), tid: t?.id, foes: foes.slice(1, 4).map(m => m.id) });
  return { tx, ty };
}

/** Marca um golpe de relíquia para daqui a h.t segundos. */
function relQ(p: Player, h: RelHit) { (p.rq ??= []).push(h); }

/** Golpe de relíquia que chegou na hora: num inimigo (id), numa área (x, y, r) ou em volta do herói (own). */
function relicHit(s: GameState, p: Player, h: RelHit, ev: GameEvent[]) {
  const cx = h.own ? p.x : h.x ?? 0, cy = h.own ? p.y : h.y ?? 0, fl = h.own ? p.floor : h.floor;
  const hit = h.id !== undefined ? s.monsters.filter(m => m.id === h.id)
    : s.monsters.filter(m => (m.floor === fl || m.floor === fl + 1) && dist(m.x, m.y, cx, cy) < (h.r ?? 1) + radiusOf(m));
  for (const m of hit) {
    if (m.deadT > 0 || m.spawnT > 0) continue;
    if (h.dmg > 0) damageMonster(s, m, h.dmg, ev);
    if (m.hp <= 0 || !h.fx) continue;
    const d = m.kind === 'boss' ? Math.min(h.dur ?? 2, 1.2) : h.dur ?? 2;
    if (h.fx === 'root') m.rootT = Math.max(m.rootT ?? 0, d);
    else if (h.fx === 'freeze') m.frozenT = Math.max(m.frozenT, d);
    else m.stunT = Math.max(m.stunT ?? 0, d);
    m.atkT = 0; m.lungeT = 0;
  }
}

/** Tudo o que o mago faz no passo: recargas, movimento, magias e relíquias. */
function stepPlayer(s: GameState, input: Input, dt: number, ev: GameEvent[]) {
  const p = s.player;
  const st = p.stats;

  // ---------- recargas ----------
  const cdt = dt * ((p.lagT ?? 0) > 0 ? 0.5 : 1); // atraso: as recargas correm pela metade
  p.boltCd = Math.max(0, p.boltCd - cdt);
  p.novaCd = Math.max(0, p.novaCd - cdt);
  p.castT = Math.max(0, p.castT - dt);
  p.invT = Math.max(0, p.invT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.slowT = Math.max(0, p.slowT - dt);
  for (const k of ['darkT', 'markT', 'stunT', 'stunCd', 'holdT', 'hasteT', 'lagT', 'chillT', 'iceT'] as const) if ((p[k] ?? 0) > 0) p[k] = Math.max(0, p[k]! - dt);
  if ((p.pushT ?? 0) > 0) p.pushT = Math.max(0, p.pushT! - dt);
  if ((p.poisonT ?? 0) > 0 || (p.burnT ?? 0) > 0) {
    // veneno e queimadura: dano pequeno a cada meio segundo, nunca mata sozinho
    p.poisonT = Math.max(0, (p.poisonT ?? 0) - dt); p.burnT = Math.max(0, (p.burnT ?? 0) - dt);
    p.dotTick = (p.dotTick ?? 0.5) - dt;
    if (p.dotTick <= 0) {
      p.dotTick = 0.5;
      const mul = getFloor(p.floor).params?.dmgMul ?? 1;
      const dmg = Math.round(((p.poisonT > 0 ? 1.5 : 0) + (p.burnT > 0 ? 2.5 : 0)) * mul);
      if (dmg > 0 && p.shieldT <= 0 && !((p.ghostT ?? 0) > 0) && !s.training) p.hp = Math.max(1, p.hp - dmg);
    }
  }
  p.dashT = Math.max(0, p.dashT - dt);
  if (p.shieldT > 0) { p.shieldT -= dt; if (p.shieldT <= 0) ev.push({ type: 'shield', on: false }); }
  if ((p.reflectT ?? 0) > 0) p.reflectT = Math.max(0, p.reflectT! - dt);
  for (const k of Object.keys(p.cds) as RelicId[]) if (k !== 'tempo') p.cds[k] = Math.max(0, (p.cds[k] ?? 0) - dt);
  if (p.rq?.length) {
    for (const h of p.rq) h.t -= dt;
    const due = p.rq.filter(h => h.t <= 0);
    if (due.length) { p.rq = p.rq.filter(h => h.t > 0); for (const h of due) relicHit(s, p, h, ev); }
  }

  if (p.dead) return;
  if (input.busy) p.invT = Math.max(p.invT, 0.3); // escolhendo carta no co-op: protegido

  movePlayer(s, input, dt, ev);
  if (input.busy) { p.act = undefined; return; }
  if ((p.stunT ?? 0) > 0 && !((p.ghostT ?? 0) > 0)) return; // travado por choque ou gelo: sem golpes
  stepMoves(s, input, dt, ev);
  const ph = heightAt(p.floor, p.x, p.y);

  // ---------- magias ----------
  if (input.fire && p.boltCd <= 0 && !p.act && !p.broom && !p.shade) {
    const melee = isMelee(p.cls);
    if (melee) p.boltCd = meleeBasic(s, input.aimX, input.aimY, ev); else { castSpell(s, input.aimX, input.aimY, ev); p.boltCd = castCooldown(s); }
    if (!melee) p.face = Math.atan2(input.aimY - p.y, input.aimX - p.x);
    if (p.castT <= 0 || melee) p.castId++;
    p.castT = melee ? Math.max(0.35, p.boltCd) : PLAYER.castTime;
  }
  // ---------- relíquias ----------
  const eq = equippedRelics(s);
  const ready = (id: RelicId) => eq.includes(id) && (p.cds[id] ?? 0) <= 0 && input.relic[id];
  // Núcleo Estelar: a antiga Nova do Espaço, agora relíquia ganha no chefão da Cratera
  if (ready('estelar')) {
    p.cds.estelar = relicCd(s, 'estelar');
    const R = PLAYER.novaRadius * (st.novaMul > 1 ? 1 + (st.novaMul - 1) * 0.6 : 1);
    ev.push({ type: 'nova', x: p.x, y: p.y, h: ph, r: R, school: p.school });
    for (const m of s.monsters) {
      if (m.floor !== p.floor && m.floor !== p.floor + 1) continue;
      const d = dist(m.x, m.y, p.x, p.y);
      if (d < R + radiusOf(m)) {
        damageMonster(s, m, PLAYER.novaDamage * st.novaMul * st.dmgMul, ev);
        if (m.kind !== 'boss' && m.hp > 0) {
          const k = (R - d) * 0.6 + 0.5;
          const walk = monsterWalk(s, m);
          const nx = m.x + ((m.x - p.x) / (d || 1)) * k, ny = m.y + ((m.y - p.y) / (d || 1)) * k;
          if (canStand(walk, nx, ny, radiusOf(m))) { m.x = nx; m.y = ny; }
          m.atkT = 0; m.hurtT = 0.35;
        }
      }
    }
    for (const sh of s.shots) if (sh.enemy && dist(sh.x, sh.y, p.x, p.y) < R) sh.life = 0;
  }

  if (ready('fantasma')) { relicEv(s, p, 'fantasma', [], ev); p.ghostT = 3.5; p.cds.fantasma = relicCd(s, 'fantasma'); ev.push({ type: 'ghost', x: p.x, y: p.y, h: ph, on: true }); }
  if ((p.ghostT ?? 0) > 0) {
    p.ghostT = Math.max(0, p.ghostT! - dt);
    if (p.ghostT === 0) {
      // voltou a ser sólido: se parou dentro de um obstáculo, sai para o chão livre mais perto
      const f = getFloor(p.floor), tgt = aliveTargets(s, f), open = s.openStairs > p.floor;
      const ok = (x: number, y: number) => canStand((a, b) => walkable(p.floor, open, a, b, tgt), x, y, PLAYER.radius);
      if (!ok(p.x, p.y)) {
        search: for (let r = 0.25; r <= 6; r += 0.25) for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
          if (ok(x, y)) { p.x = x; p.y = y; break search; }
        }
      }
      ev.push({ type: 'ghost', x: p.x, y: p.y, h: heightAt(p.floor, p.x, p.y), on: false });
    }
  }
  if (ready('ancora')) {
    const R = 8.5, pts: { x: number; y: number; h: number; id?: number }[] = [];
    for (const m of s.monsters) {
      if (m.deadT > 0 || m.spawnT > 0 || (m.floor !== p.floor && m.floor !== p.floor + 1)) continue;
      const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 1;
      if (d > R) continue;
      pts.push({ x: m.x, y: m.y, h: heightAt(m.floor, m.x, m.y), id: m.id });
      damageMonster(s, m, 38 * st.dmgMul, ev);
      if (m.hp <= 0) continue;
      m.slowT = Math.max(m.slowT ?? 0, m.kind === 'boss' ? 1.5 : 2.6); m.slowK = 0.4;
      if (m.kind !== 'boss' && m.floor === p.floor && d > 1.7) {
        const T = 0.42, go = d - 1.5;
        m.pull = { t: T, vx: (dx / d) * go / T, vy: (dy / d) * go / T }; m.lungeT = 0; m.atkT = 0; m.aggro = true;
      }
    }
    p.cds.ancora = relicCd(s, 'ancora');
    p.castId++; p.castT = PLAYER.castTime;
    ev.push({ type: 'anchor', x: p.x, y: p.y, h: ph, r: R, pts });
    relicEv(s, p, 'ancora', [], ev);
  }
  if (ready('engrenagem')) { relicEv(s, p, 'engrenagem', [], ev); p.gearT = 5; p.cds.engrenagem = relicCd(s, 'engrenagem'); ev.push({ type: 'gear', x: p.x, y: p.y, h: ph }); }
  if ((p.gearT ?? 0) > 0) {
    const t0 = p.gearT!, R = 2.4;
    p.gearT = Math.max(0, t0 - dt);
    if (Math.floor(t0 / 0.25) !== Math.floor(p.gearT / 0.25)) {
      for (const m of s.monsters) if (m.deadT <= 0 && m.spawnT <= 0 && (m.floor === p.floor || m.floor === p.floor + 1) && dist(m.x, m.y, p.x, p.y) < R + radiusOf(m)) damageMonster(s, m, 13 * st.dmgMul, ev);
    }
    for (const sh of s.shots) if (sh.enemy && dist(sh.x, sh.y, p.x, p.y) < R) { sh.life = 0; ev.push({ type: 'block', x: sh.x, y: sh.y, h: sh.h }); }
  }
  if (ready('escudo')) {
    // cúpula dourada (demo): bloqueia e rebate os ataques e solta 3 pulsos que acertam todos em volta
    p.shieldT = 3.4; p.reflectT = Math.max(p.reflectT ?? 0, 3.4); p.cds.escudo = relicCd(s, 'escudo'); ev.push({ type: 'shield', on: true });
    relicEv(s, p, 'escudo', relicFoes(s, p, 9), ev);
    for (let i = 0; i < 3; i++) relQ(p, { t: 0.74 + i * 0.85, dmg: 16 * st.dmgMul, r: 3.4, own: 1, floor: p.floor });
    p.castId++; p.castT = PLAYER.castTime;
  }
  if (ready('brasa')) {
    // chuva de meteoros com aviso no chão (um em cada inimigo do grupo) e um meteoro gigante no fim
    const foes = relicFoes(s, p, 9).slice(0, 4);
    const { tx, ty } = relicEv(s, p, 'brasa', foes, ev);
    foes.forEach((m, i) => relQ(p, { t: 0.75 + i * 0.25, dmg: 40 * st.dmgMul, x: m.x, y: m.y, r: 1.1, floor: m.floor }));
    relQ(p, { t: 2.8, dmg: 70 * st.dmgMul, x: tx, y: ty, r: 2.6, floor: foes[0]?.floor ?? p.floor });
    p.cds.brasa = relicCd(s, 'brasa');
    p.castId++; p.castT = PLAYER.castTime;
  }
  if (ready('gelo')) {
    // pedrona de gelo cai sobre o grupo e prende todos; 2,2 s depois tudo estilhaça
    const foes = relicFoes(s, p, 9);
    const { tx, ty } = relicEv(s, p, 'gelo', foes, ev);
    const fl = foes[0]?.floor ?? p.floor;
    s.shots = s.shots.filter(sh => !sh.enemy);
    relQ(p, { t: 0.9, dmg: 14 * st.dmgMul, x: tx, y: ty, r: 4.5, floor: fl, fx: 'freeze', dur: 2.3 });
    relQ(p, { t: 3.1, dmg: 45 * st.dmgMul, x: tx, y: ty, r: 4.5, floor: fl });
    p.cds.gelo = relicCd(s, 'gelo');
    p.castId++; p.castT = PLAYER.castTime;
    ev.push({ type: 'freeze' });
  }
  if (ready('ampulheta')) {
    // para o tempo de quem está em volta, guarda 3 golpes e solta tudo de uma vez quando o tempo volta
    const foes = relicFoes(s, p, 7);
    relicEv(s, p, 'ampulheta', foes, ev);
    relQ(p, { t: 0.3, dmg: 0, r: 7, own: 1, floor: p.floor, fx: 'stop', dur: 2.2 });
    for (let k = 0; k < 3; k++) relQ(p, { t: 2.5 + k * 0.09, dmg: 15 * st.dmgMul, r: 7, own: 1, floor: p.floor });
    p.cds.ampulheta = relicCd(s, 'ampulheta');
    p.castId++; p.castT = PLAYER.castTime;
  }
  if (ready('raizes')) {
    // luz da lua desce no herói, cura um pouco e os cipós correm até os inimigos
    const foes = relicFoes(s, p, 8).slice(0, 4);
    relicEv(s, p, 'raizes', foes, ev);
    const heal = Math.min(30, p.maxHp - p.hp);
    if (heal > 0) { p.hp += heal; ev.push({ type: 'heal', x: p.x, y: p.y, h: ph, amount: heal }); }
    foes.forEach((m, i) => relQ(p, { t: 0.54 + 0.75 + i * 0.1, dmg: 40 * st.dmgMul, id: m.id, floor: m.floor, fx: 'root', dur: 2.2 }));
    p.cds.raizes = relicCd(s, 'raizes');
    p.castId++; p.castT = PLAYER.castTime;
  }
}

/** Roda fn como o dono do projétil/área (o segundo mago usa os próprios aprimoramentos). */
function asOwner(s: GameState, o: { own?: 1 }, fn: () => void) {
  if (o.own && s.ally) withAlly(s, fn); else fn();
}

/**
 * Um passo do jogo. allyInput = comandos do segundo mago (co-op, só no anfitrião).
 * Eventos do segundo mago saem marcados com who: 1.
 */
export function step(s: GameState, input: Input, dt: number, allyInput?: Input | null): GameEvent[] {
  const ev: GameEvent[] = [];
  s.t += dt;
  if (s.floorsSpawned === 0) spawnFloor(s, 0, ev);
  if (s.training) stepTraining(s, dt);
  stepAmbush(s, dt, ev);
  stepHazards(s, dt, ev, (floor, x, y) => {
    const lm = themeOf(s.stage).monsterModels.leaper;
    spawnWave(s, floor, x, y, 2, 1.5, { mini: -1, pk: 'leaper', hp: 1, maxHp: 1, scale: 0.6, aggro: true, ...(lm ? { model: lm } : {}) }, ['minion']);
  });

  stepPlayer(s, input, dt, ev);
  if (s.ally) {
    const aev: GameEvent[] = [];
    withAlly(s, () => stepPlayer(s, allyInput ?? { moveX: 0, moveY: 0, fire: false, aimX: 0, aimY: 0, relic: {} }, dt, aev));
    for (const e of aev) { if (e.who === undefined) e.who = 1; else e.who = e.who ? 0 : 1; ev.push(e); }
  }
  const all = heroes(s);
  const alive = all.filter(h => !h.dead);
  const who = (h: Player) => (h === s.player ? 0 : 1);

  // ---------- monstros ----------
  const aliveOn = new Map<number, number>();
  for (const m of s.monsters) if (m.deadT <= 0 && !m.boss) aliveOn.set(m.floor, (aliveOn.get(m.floor) ?? 0) + 1);
  const hot = new Set<string>(); // grupos de horda que já viram o herói
  for (const m of s.monsters) if (m.grp && m.aggro && m.deadT <= 0) hot.add(m.floor + ':' + m.grp);
  for (const m of s.monsters) {
    if (m.deadT > 0) { m.deadT -= dt; continue; }
    m.phase += dt;
    m.hurtT = Math.max(0, m.hurtT - dt);
    if ((m.burnT ?? 0) > 0) {
      m.burnT = Math.max(0, m.burnT! - dt); m.burnTick = (m.burnTick ?? 0.5) - dt;
      if (m.burnTick <= 0) {
        m.burnTick = 0.5;
        if (m.spawnT <= 0) { damageMonster(s, m, (m.burnDps ?? 4) * 0.5, ev); ev.push({ type: 'burn', x: m.x, y: m.y, h: heightAt(m.floor, m.x, m.y) + 1.2 * m.scale, ...(m.burnLeaf ? { leaf: true } : {}) }); }
      }
      if (m.burnT === 0) { m.burnDps = 0; m.burnLeaf = false; }
      if (m.deadT > 0) continue;
    }
    if (m.slowT) m.slowT = Math.max(0, m.slowT - dt);
    const slowMul = (m.slowT ? (m.slowK ?? 0.5) : 1) * (m.elite === 'veloz' ? 1.4 : 1) * (m.mini ? 1.25 : 1);
    if (m.spawnT > 0) { m.spawnT -= dt; continue; }
    if (m.frozenT > 0) { m.frozenT -= dt; m.moving = false; continue; }
    if ((m.stunT ?? 0) > 0) { m.stunT! -= dt; m.moving = false; continue; } // atordoado pelo Raio (sem bloco de gelo)
    if (m.pull && !m.boss) {
      // arrastado pela Âncora: não ataca enquanto é puxado
      const walk = monsterWalk(s, m), r = radiusOf(m);
      const nx = m.x + m.pull.vx * dt, ny = m.y + m.pull.vy * dt;
      if (canStand(walk, nx, m.y, r)) m.x = nx;
      if (canStand(walk, m.x, ny, r)) m.y = ny;
      m.pull.t -= dt; m.moving = true; m.atkT = 0;
      if (m.pull.t <= 0) m.pull = undefined;
      continue;
    }
    if ((m.rootT ?? 0) > 0) { m.rootT! -= dt; m.moving = false; continue; }
    if ((m.confT ?? 0) > 0 || (m.lure && m.lure.t > 0)) {
      // confuso anda à toa; atraído vai até a isca. Nenhum dos dois ataca
      const walk = monsterWalk(s, m), r = radiusOf(m);
      let ax: number, ay: number;
      if (m.lure && m.lure.t > 0) { m.lure.t -= dt; ax = m.lure.x - m.x; ay = m.lure.y - m.y; if (Math.hypot(ax, ay) < 0.9) { ax = 0; ay = 0; } }
      else { m.confT! -= dt; const a = m.phase * 1.7 + m.id; ax = Math.cos(a); ay = Math.sin(a * 1.3); }
      const L = Math.hypot(ax, ay);
      if (L > 0) { const sp = 2.2 * slowMul * dt / L, nx = m.x + ax * sp, ny = m.y + ay * sp; if (canStand(walk, nx, m.y, r)) m.x = nx; if (canStand(walk, m.x, ny, r)) m.y = ny; m.face = Math.atan2(ay, ax); }
      m.moving = L > 0; m.atkT = 0;
      if (m.lure && m.lure.t <= 0) m.lure = undefined;
      continue;
    }
    m.atkCd = Math.max(0, m.atkCd - dt);
    const p = targetOf(s, m);
    if (m.boss) {
      if (m.boss.intro > 0) { m.boss.intro -= dt; continue; }
      if (!p) continue;
      if (m.atkT > 0) m.atkT = Math.max(0, m.atkT - dt);
      updateBoss(s, m, dt * (slowMul < 1 ? 0.5 + slowMul * 0.5 : 1), ev, p);
      continue;
    }
    if (!p) { m.moving = false; continue; }
    const f = getFloor(m.floor);
    const def = MONSTERS[m.kind as Exclude<MonsterKind, 'boss'>];
    const dx = p.x - m.x, dy = p.y - m.y;
    const d = Math.hypot(dx, dy) || 1;
    // voador passa por cima de buracos, lava e obstáculos: só não sai da área do andar
    const walk = m.kind === 'flyer' ? (x: number, y: number) => inRect(f.rect, x, y) : monsterWalk(s, m);

    // saltador no ar: arco até o círculo marcado (o dano vem do aviso no chão)
    if (m.leap) {
      const L = m.leap; L.t += dt;
      const k = Math.min(1, L.t / L.T);
      m.x = L.x0 + (L.x1 - L.x0) * k; m.y = L.y0 + (L.y1 - L.y0) * k;
      m.face = Math.atan2(L.y1 - L.y0, L.x1 - L.x0); m.moving = true;
      if (k >= 1) { m.leap = undefined; m.atkCd = def.attackCd; m.hurtT = 0.3; }
      continue;
    }
    // investida longa: mira (faixa no chão) e depois corre em linha reta
    if (m.chg) {
      const c = m.chg; c.t -= dt * slowMul;
      m.face = Math.atan2(c.vy, c.vx);
      if (!c.run) {
        m.moving = false;
        if (c.t <= 0) { c.run = 1; c.t = (c.len ?? ENEMY_AREA.laneLen) / ENEMY_AREA.dash; }
        continue;
      }
      const sp = ENEMY_AREA.dash * dt * slowMul, nx = m.x + c.vx * sp, ny = m.y + c.vy * sp;
      if (canStand(walk, nx, ny, def.radius)) { m.x = nx; m.y = ny; m.moving = true; }
      else { m.chg = undefined; m.atkCd = def.attackCd; m.stunT = 1.3; ev.push({ type: 'bonk', x: m.x, y: m.y, h: heightAt(m.floor, m.x, m.y) + 1.6 * m.scale }); continue; }
      if (!c.hit) for (const h of heroes(s)) if (!h.dead && h.floor === m.floor && dist(h.x, h.y, m.x, m.y) < def.radius + PLAYER.radius + 0.2) { c.hit = 1; enemyHit(s, h, def.damage * m.dmgMul, m.fx ?? 'empurrao', m.x - c.vx, m.y - c.vy, ev); }
      if (c.t <= 0) { m.chg = undefined; m.atkCd = def.attackCd; }
      continue;
    }
    // explosivo com o pavio aceso: fica parado piscando até estourar
    if (m.fuse !== undefined) {
      m.fuse -= dt; m.moving = false;
      if (m.fuse <= 0) { m.fuse = undefined; damageMonster(s, m, m.hp + 1, ev); }
      continue;
    }

    // ataque com preparação (dá tempo de desviar)
    if (m.atkT > 0) {
      m.atkT -= dt * slowMul;
      m.face = Math.atan2(dy, dx);
      if (m.atkT <= 0) {
        m.atkT = 0;
        if (m.kind === 'mage') { fireShot(s, m, Math.atan2(dy, dx), 6.5, def.damage * m.dmgMul, m.fx); ev.push({ type: 'enemyCast', x: m.x, y: m.y }); }
        else if (m.kind === 'healer') {
          // cura o aliado mais ferido por perto; sem ninguém ferido, atira fraco
          let best: Monster | null = null, bk = 0.9;
          for (const o of s.monsters) if (o !== m && !o.boss && o.deadT <= 0 && o.floor === m.floor && dist(o.x, o.y, m.x, m.y) < 7.5 && o.hp / o.maxHp < bk) { bk = o.hp / o.maxHp; best = o; }
          if (best) {
            best.hp = Math.min(best.maxHp, best.hp + Math.round(best.maxHp * 0.3));
            ev.push({ type: 'enemyHeal', x: m.x, y: m.y, tx: best.x, ty: best.y, h: heightAt(m.floor, m.x, m.y) + 1.2 });
          } else { fireShot(s, m, Math.atan2(dy, dx), 6, def.damage * m.dmgMul, m.fx); ev.push({ type: 'enemyCast', x: m.x, y: m.y }); }
        }
        else if (m.kind === 'brute') { /* o golpe do pesado é a área marcada no chão */ }
        else if (d < def.range + def.radius + PLAYER.radius + 0.25) enemyHit(s, p, def.damage * m.dmgMul, m.fx, m.x, m.y, ev);
      }
      m.moving = false;
      continue;
    }
    if (m.lungeT > 0) {
      m.lungeT -= dt;
      const nx = m.x + m.lvx * dt, ny = m.y + m.lvy * dt;
      if (canStand(walk, nx, m.y, def.radius)) m.x = nx;
      if (canStand(walk, m.x, ny, def.radius)) m.y = ny;
      if (d < def.radius + PLAYER.radius + 0.2) { enemyHit(s, p, def.damage * m.dmgMul, m.fx, m.x, m.y, ev); m.lungeT = 0; }
      m.moving = true;
      continue;
    }

    // só persegue depois de ver o jogador (ou quando sobram poucos no andar)
    if (!m.aggro) {
      if (d < 9 || (aliveOn.get(m.floor) ?? 0) <= 3 || (m.grp && hot.has(m.floor + ':' + m.grp))) m.aggro = true;
      else if (m.patrol) {
        // patrulha: anda em roda no cômodo até ver o herói
        const P = m.patrol, a = P.a * Math.PI * 2 + m.phase * 0.55, tx = P.cx + Math.cos(a) * P.r - m.x, ty = P.cy + Math.sin(a) * P.r - m.y, tl = Math.hypot(tx, ty);
        if (tl > 0.15) {
          const sp = Math.min(tl, def.speed * 0.55 * dt * slowMul), nx = m.x + (tx / tl) * sp, ny = m.y + (ty / tl) * sp;
          if (canStand(walk, nx, m.y, def.radius)) m.x = nx;
          if (canStand(walk, m.x, ny, def.radius)) m.y = ny;
          m.face = Math.atan2(ty, tx);
        }
        m.moving = tl > 0.15; continue;
      }
      else { m.moving = false; continue; }
    }
    if (m.nest) {
      // ninho: não anda nem ataca; solta 3 pequenos a cada 4 s (no máximo 10 vivos)
      m.moving = false; m.nest.t -= dt;
      if (m.nest.t <= 0) {
        m.nest.t = 4;
        const mine = s.monsters.filter(o => o.mini === m.id && o.deadT <= 0).length;
        if (mine < 10) {
          const lm = themeOf(s.stage).monsterModels.leaper;
          if (spawnWave(s, m.floor, m.x, m.y, Math.min(3, 10 - mine), 1.8, { mini: m.id, pk: 'leaper', hp: 1, maxHp: 1, scale: 0.6, ...(lm ? { model: lm } : {}) }, ['minion'])) ev.push({ type: 'fuse', x: m.x, y: m.y, h: heightAt(m.floor, m.x, m.y) + 1 });
        }
      }
      continue;
    }
    if (m.kind === 'flyer') {
      // circula o herói no alto e, com a recarga pronta, mergulha em linha (faixa no chão antes)
      if (m.atkCd <= 0 && d < def.range) {
        const len = d + 1.5;
        m.chg = { t: def.windup, vx: dx / d, vy: dy / d, run: 0, len };
        s.teles.push({ id: s.nextId++, x: m.x, y: m.y, r: ENEMY_AREA.laneW * 0.8, t: def.windup, total: def.windup, dmg: 0, floor: m.floor, kind: 'lane', warn: 1, ang: Math.atan2(dy, dx), len });
        m.moving = false; continue;
      }
      const a = m.phase * 0.9 + m.id, tx = p.x + Math.cos(a) * 3.6 - m.x, ty = p.y + Math.sin(a) * 3.6 - m.y, tl = Math.hypot(tx, ty) || 1;
      const sp = def.speed * dt * slowMul * (m.hurtT > 0 ? 0.4 : 1), nx = m.x + (tx / tl) * sp, ny = m.y + (ty / tl) * sp;
      if (canStand(walk, nx, m.y, def.radius)) m.x = nx;
      if (canStand(walk, m.x, ny, def.radius)) m.y = ny;
      m.face = Math.atan2(dy, dx); m.moving = true;
      continue;
    }
    const nav = d > 2 ? navDir(s, f, m, p) : null;
    let wx = 0, wy = 0;
    if (m.kind === 'mage' || m.kind === 'healer') {
      const far = m.kind === 'healer' ? 6.5 : 5.5, near = m.kind === 'healer' ? 4.5 : 3.5;
      const dir = d > far ? 1 : d < near ? -1 : 0;
      const side = nav ? 0 : Math.sin(m.phase * 0.8) * 0.6;
      if (nav && dir === 1) { wx = nav.x; wy = nav.y; } else {
        wx = (dx / d) * dir + (-dy / d) * side;
        wy = (dy / d) * dir + (dx / d) * side;
      }
      if (m.atkCd <= 0 && d < def.range + 1.5) { m.atkCd = def.attackCd; m.atkT = def.windup; }
    } else {
      wx = nav ? nav.x : dx / d; wy = nav ? nav.y : dy / d;
      if (m.kind === 'rogue' && m.atkCd <= 0 && d < 4 && d > 1.5) {
        m.atkCd = def.attackCd; m.lungeT = 0.35; m.lvx = (dx / d) * 9; m.lvy = (dy / d) * 9;
      } else if (m.kind === 'charger' && m.atkCd <= 0 && d < ENEMY_AREA.laneLen - 0.5 && d > 2.2) {
        const ang = Math.atan2(dy, dx);
        m.chg = { t: def.windup, vx: dx / d, vy: dy / d, run: 0 };
        s.teles.push({ id: s.nextId++, x: m.x, y: m.y, r: ENEMY_AREA.laneW, t: def.windup, total: def.windup, dmg: 0, floor: m.floor, kind: 'lane', warn: 1, ang, len: ENEMY_AREA.laneLen });
        m.moving = false; continue;
      } else if (m.kind === 'leaper' && m.atkCd <= 0 && d < def.range && d > 1.6 && canStand(walk, p.x, p.y, def.radius)) {
        m.leap = { x0: m.x, y0: m.y, x1: p.x, y1: p.y, t: 0, T: def.windup };
        s.teles.push({ id: s.nextId++, x: p.x, y: p.y, r: ENEMY_AREA.leap, t: def.windup, total: def.windup, dmg: def.damage * m.dmgMul, floor: m.floor, kind: 'leap', ...(m.fx ? { fx: m.fx } : {}) });
        m.atkCd = def.attackCd; continue;
      } else if (m.kind === 'bomber') {
        if (d < def.range) { m.fuse = def.windup; armBlast(s, m, def.windup); ev.push({ type: 'fuse', x: m.x, y: m.y, h: heightAt(m.floor, m.x, m.y) + 1 }); m.moving = false; continue; }
      } else if (m.kind === 'brute' && m.atkCd <= 0 && d < def.range + def.radius + PLAYER.radius) {
        m.atkCd = def.attackCd; m.atkT = def.windup;
        s.teles.push({ id: s.nextId++, x: m.x, y: m.y, r: ENEMY_AREA.slam, t: def.windup, total: def.windup, dmg: def.damage * m.dmgMul, floor: m.floor, kind: 'slam', fx: m.fx ?? 'empurrao' });
      } else if (m.kind !== 'brute' && m.kind !== 'leaper' && m.kind !== 'charger' && m.atkCd <= 0 && d < def.range + def.radius + PLAYER.radius) {
        m.atkCd = def.attackCd; m.atkT = def.windup;
      }
    }
    for (const o of s.monsters) {
      if (o === m || o.deadT > 0 || o.floor !== m.floor) continue;
      const ox = m.x - o.x, oy = m.y - o.y, od = Math.hypot(ox, oy);
      if (od < 0.9 && od > 0.001) { wx += (ox / od) * (0.9 - od) * 3; wy += (oy / od) * (0.9 - od) * 3; }
    }
    const sp = def.speed * dt * slowMul * (m.hurtT > 0 ? 0.25 : 1);
    const nx = m.x + wx * sp, ny = m.y + wy * sp;
    let moved = false;
    if (canStand(walk, nx, m.y, def.radius)) { m.x = nx; moved = true; }
    if (canStand(walk, m.x, ny, def.radius)) { m.y = ny; moved = true; }
    m.moving = moved && (Math.abs(wx) + Math.abs(wy) > 0.1);
    m.face = Math.atan2(dy, dx);
  }

  // ---------- projéteis ----------
  for (const sh of s.shots) {
    if (sh.life <= 0) continue;
    sh.life -= dt;
    if (sh.boomer && !sh.back && sh.life < 0.4) {
      // machado bumerangue: no fim do voo, volta para o herói (e pode acertar de novo)
      const o = s.player, sp = Math.hypot(sh.vx, sh.vy), a = Math.atan2(o.y - sh.y, o.x - sh.x);
      sh.back = 1; sh.vx = Math.cos(a) * sp; sh.vy = Math.sin(a) * sp; sh.hits = []; sh.life = Math.min(1.2, dist(o.x, o.y, sh.x, sh.y) / sp); sh.pierce = 3;
    }
    sh.x += sh.vx * dt; sh.y += sh.vy * dt;
    const sf = getFloor(sh.floor);
    const k = key(sh.x, sh.y);
    if (sh.school === 'sombra' && !isSolid(sf, sh.x, sh.y) && !(sf.stair && inRect(sf.stair, sh.x, sh.y))) { sh.life = 0; continue; }
    if (inRect(sf.rect, sh.x, sh.y) && sf.blocked.has(k)) { sh.life = 0; ev.push({ type: 'hit', x: sh.x, y: sh.y, h: sh.h, enemy: sh.enemy }); continue; }
    if (!sh.vis && sf.puzzle?.kind === 'braseiros') {
      const pz = s.puzzles[sf.index], idx = sf.puzzle.cells.findIndex(c => key(c.x, c.y) === k);
      if (pz && idx >= 0) { if (!sh.enemy && !pz.active[idx] && !pz.solved) lightBrazier(pz, idx, ev); sh.life = 0; continue; }
    }
    if (!sh.enemy && !sh.vis && sf.puzzle?.kind === 'targets') {
      const pz = s.puzzles[sf.index];
      const idx = sf.puzzle.cells.findIndex(c => key(c.x, c.y) === k);
      if (pz && idx >= 0 && !pz.active[idx]) {
        pz.active[idx] = true; sh.life = 0;
        ev.push({ type: 'targetBroken', x: sf.puzzle.cells[idx].x + 0.5, y: sf.puzzle.cells[idx].y + 0.5, h: sf.h + 1.2 });
        continue;
      }
    }
    if (sh.enemy) {
      for (const p of alive) if (dist(sh.x, sh.y, p.x, p.y) < PLAYER.radius + 0.25) {
        if ((p.reflectT ?? 0) > 0) {
          // Espelho que rebate: o projétil volta mais forte para quem atirou
          sh.enemy = false; sh.vx *= -1.2; sh.vy *= -1.2; sh.hits = []; sh.life = 1; sh.dmg *= 1.5; sh.school = p.school; sh.pierce = 0;
          ev.push({ type: 'block', x: sh.x, y: sh.y, h: sh.h });
          break;
        }
        sh.life = 0; enemyHit(s, p, sh.dmg, sh.fx, sh.x - sh.vx * 0.1, sh.y - sh.vy * 0.1, ev); break;
      }
    } else if (!sh.vis) {
      asOwner(s, sh, () => {
        for (const m of s.monsters) {
          if (m.deadT > 0 || m.spawnT > 0 || sh.hits.includes(m.id)) continue;
          if (dist(sh.x, sh.y, m.x, m.y) < radiusOf(m) + 0.22) {
            damageMonster(s, m, sh.dmg, ev);
            sh.hits.push(m.id);
            onShotHit(s, sh, m, ev);
            if (sh.bounce && sh.bounce > 0) {
              // ricochete: segue para o inimigo vivo mais perto que ainda não levou
              const nx = s.monsters.filter(o => o.deadT <= 0 && o.spawnT <= 0 && !sh.hits.includes(o.id) && dist(o.x, o.y, sh.x, sh.y) < 6).sort((a, b) => dist(a.x, a.y, sh.x, sh.y) - dist(b.x, b.y, sh.x, sh.y))[0];
              if (nx) { const sp = Math.hypot(sh.vx, sh.vy), a = Math.atan2(nx.y - sh.y, nx.x - sh.x); sh.vx = Math.cos(a) * sp; sh.vy = Math.sin(a) * sp; sh.life = 0.6; sh.bounce--; ev.push({ type: 'block', x: sh.x, y: sh.y, h: sh.h }); break; }
            }
            if (sh.pierce-- <= 0) { sh.life = 0; break; }
          }
        }
      });
    }
  }
  for (const sh of s.shots.slice()) if (sh.life <= 0 && !sh.vis) asOwner(s, sh, () => onShotEnd(s, sh, ev));
  s.shots = s.shots.filter(sh => sh.life > 0);
  updateSpells(s, dt, ev);
  if (s.ally) withAlly(s, () => updateSpells(s, dt, ev));

  // ---------- áreas marcadas (meteoros, golpes, gelo) ----------
  for (const t of s.teles) {
    t.t -= dt;
    if (t.t > 0) continue;
    const th = getFloor(t.floor).h;
    if (t.warn) continue; // só aviso (faixa da investida): o golpe vem do próprio inimigo
    ev.push({ type: 'impact', x: t.x, y: t.y, h: th, r: t.r, kind: t.kind, school: t.school, arrow: t.arrow, quiet: t.quiet, bomb: t.bomb, drop: t.drop, jail: t.jail, mv: t.mv });
    if (playerTeleDamage(t.kind)) {
      let hits = 0;
      for (const m of s.monsters) if (m.deadT <= 0 && dist(m.x, m.y, t.x, t.y) < t.r + radiusOf(m)) {
        damageMonster(s, m, t.dmg, ev); hits++;
        if (t.kind === 'playerRune' && t.school && !t.bomb) classHitStatus(s, m, t.school, t.dmg, ev);
        if (t.bomb && m.hp > 0) { m.slowT = Math.max(m.slowT ?? 0, 2.5); m.slowK = 0.45; }
        if (t.jail && m.hp > 0) { if (m.kind === 'boss') { m.slowT = Math.max(m.slowT ?? 0, 1.2); m.slowK = 0.5; } else { m.rootT = Math.max(m.rootT ?? 0, 2.2); m.lungeT = 0; m.atkT = 0; } }
        if (t.kind === 'playerRoots' && m.hp > 0) { m.rootT = Math.max(m.rootT ?? 0, m.kind === 'boss' ? 0.9 : 2.2); m.lungeT = 0; m.atkT = 0; }
      }
      if (t.drain) onRuneHit(s, s.player, true, hits);
    } else {
      for (const p of alive) if (p.floor === t.floor && dist(p.x, p.y, t.x, t.y) < t.r + PLAYER.radius) {
        enemyHit(s, p, t.dmg, t.fx, t.x, t.y, ev);
        if ((t.kind === 'frost' || t.kind === 'roots') && p.shieldT <= 0) p.slowT = t.kind === 'roots' ? 1.6 : 2.5;
      }
      // explosão: fere os inimigos em volta também (e pode estourar outros explosivos)
      if (t.boom) for (const m of s.monsters) if (m.id !== t.cx && !m.boss && m.deadT <= 0 && m.floor === t.floor && dist(m.x, m.y, t.x, t.y) < t.r + radiusOf(m)) damageMonster(s, m, t.dmg * 1.5, ev);
    }
  }
  s.teles = s.teles.filter(t => t.t > 0);
  s.monsters = s.monsters.filter(m => !(m.deadT < 0));

  // ---------- espinhos ----------
  for (const p of alive) {
    for (const sp of getFloor(p.floor).spikes) {
      const up = ((s.t + sp.phase) % 3) < 1.1;
      if (up && Math.floor(p.x) === sp.x && Math.floor(p.y) === sp.y) hurtPlayer(s, 14 * getFloor(p.floor).params.dmgMul, ev, p);
    }
  }

  // ---------- cristais (vão para quem estiver mais perto) ----------
  for (const g of s.gems) {
    g.phase += dt;
    let near: Player | null = null, nd = Infinity;
    for (const p of alive) { const d = dist(g.x, g.y, p.x, p.y); if (d < p.stats.magnetMul * PLAYER.magnet && d < nd) { nd = d; near = p; } }
    if (near) { g.x += ((near.x - g.x) / (nd || 1)) * dt * 9; g.y += ((near.y - g.y) / (nd || 1)) * dt * 9; }
  }
  s.gems = s.gems.filter(g => {
    for (const p of alive) {
      if (dist(g.x, g.y, p.x, p.y) >= 0.45) continue;
      ev.push({ type: 'pickup', x: g.x, y: g.y, h: heightAt(p.floor, p.x, p.y) + 0.6, who: who(p) });
      s.gems_++; p.crystals++; s.score += Math.round(SCORE.gem * p.stats.gemScoreMul);
      return false;
    }
    return true;
  });

  // ---------- puzzle e escada (em cada andar onde há um mago) ----------
  const floors = [...new Set(alive.map(p => p.floor))];
  for (const fi of floors) {
    const f = getFloor(fi);
    const pz = s.puzzles[fi];
    if (pz && !pz.solved && f.puzzle) {
      const cells = f.puzzle.cells;
      if (pz.showT > 0) pz.showT -= dt;
      for (const p of alive) {
        if (p.floor !== fi) continue;
        const second = p !== s.player;
        const here = key(p.x, p.y);
        const idx = cells.findIndex(c => key(c.x, c.y) === here);
        const last = (second ? pz.lastCellB : pz.lastCell) ?? '';
        if (pz.kind === 'plates' || pz.kind === 'timed') {
          if (idx >= 0 && !pz.active[idx]) {
            pz.active[idx] = true; ev.push({ type: 'puzzleStep', ok: true });
            if (pz.kind === 'timed' && pz.timer <= 0) pz.timer = 4 + cells.length * 1.6;
          }
        } else if (pz.kind === 'sequence' && pz.showT <= 0) {
          if (idx >= 0 && here !== last && !pz.active[idx]) {
            if (idx === pz.progress) { pz.active[idx] = true; pz.progress++; ev.push({ type: 'puzzleStep', ok: true }); }
            else { pz.active = pz.active.map(() => false); pz.progress = 0; pz.showT = 1 + cells.length * 0.8; ev.push({ type: 'puzzleFail' }); }
          }
        }
        else if (pz.kind === 'dupla') {
          // as duas placas precisam ficar apertadas juntas: sozinho, a primeira segura só o tempo de correr até a outra
          if (idx >= 0 && !pz.active[idx]) {
            pz.active[idx] = true; ev.push({ type: 'puzzleStep', ok: true });
            pz.timer = 2 + dist(cells[0].x, cells[0].y, cells[1].x, cells[1].y) / PLAYER.speed * 1.4;
          }
        } else if (pz.kind === 'alavanca') {
          if (!pz.active[0] && dist(p.x, p.y, cells[0].x + 0.5, cells[0].y + 0.5) < 1.35) { pz.active[0] = true; ev.push({ type: 'puzzleStep', ok: true }); }
        } else if (pz.kind === 'parede' && f.puzzle.extra) {
          const keg = f.puzzle.extra[0], me = second ? 1 : 0;
          if (pz.who == null && dist(p.x, p.y, keg.x + 0.5, keg.y + 0.5) < 0.9) { pz.who = me; ev.push({ type: 'puzzleStep', ok: true }); }
          else if (pz.who === me && dist(p.x, p.y, cells[0].x + 0.5, cells[0].y + 0.5) < 1.7) {
            pz.active[0] = true; pz.who = undefined;
            ev.push({ type: 'targetBroken', x: cells[0].x + 0.5, y: cells[0].y + 0.5, h: f.h + 0.8 });
          }
        } else if (pz.kind === 'bloco' && pz.bx != null) {
          // ele anda uma casa por empurrão (no Abismo, desliza até bater)
          const cx = pz.bx + 0.5, cy = pz.by! + 0.5, dx = cx - p.x, dy = cy - p.y;
          const sx = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0, sy = sx ? 0 : Math.sign(dy);
          // andar encostado nele, alinhado, empurra para o lado oposto ao do herói
          const lined = Math.abs(sx ? dy : dx) < 0.45 && Math.abs(sx ? dx : dy) < 0.5 + PLAYER.radius + 0.14;
          if (p.moving && !p.act && lined) {
            pz.pushT = (pz.pushT ?? 0) + dt; pz.idleT = 0;
            if (pz.pushT >= 0.28) {
              pz.pushT = 0;
              const ice = themeOf(s.stage).name.startsWith('Abismo');
              let moved = false;
              for (let n = 0; n < (ice ? 30 : 1); n++) {
                const nx: number = pz.bx! + sx, ny: number = pz.by! + sy;
                if (!isSolid(f, nx + 0.5, ny + 0.5) || f.spikes.some(q => q.x === nx && q.y === ny) || s.monsters.some(m => m.floor === fi && m.deadT <= 0 && key(m.x, m.y) === key(nx, ny))) break;
                pz.bx = nx; pz.by = ny; moved = true;
                if (nx === cells[0].x && ny === cells[0].y) break; // a placa segura o bloco
              }
              if (moved) ev.push({ type: 'puzzleStep', ok: true });
              if (pz.bx === cells[0].x && pz.by === cells[0].y) pz.active[0] = true;
            }
          }
        }
        if (second) pz.lastCellB = idx >= 0 ? here : ''; else pz.lastCell = idx >= 0 ? here : '';
      }
      if (pz.kind === 'parede' && pz.who != null && (pz.who ? !s.ally || s.ally.dead || s.ally.floor !== fi : s.player.dead || s.player.floor !== fi)) pz.who = undefined; // quem carregava caiu: o barril volta
      if (pz.kind === 'bloco' && pz.bx != null && f.puzzle.extra) {
        // preso num canto: depois de 20 s parado, o bloco volta para onde começou
        const st = f.puzzle.extra[0];
        pz.idleT = (pz.idleT ?? 0) + dt; pz.pushT = Math.max(0, (pz.pushT ?? 0) - dt * 0.3);
        if (pz.idleT > 20 && (pz.bx !== st.x || pz.by !== st.y) && !alive.some(h => h.floor === fi && dist(h.x, h.y, st.x + 0.5, st.y + 0.5) < 1.2)) { pz.bx = st.x; pz.by = st.y; pz.idleT = 0; ev.push({ type: 'puzzleFail' }); }
      }
      if ((pz.kind === 'timed' || pz.kind === 'dupla' || pz.kind === 'braseiros') && pz.timer > 0 && !pz.active.every(Boolean)) {
        pz.timer -= dt;
        if (pz.timer <= 0) { pz.active = pz.active.map(() => false); pz.timer = 0; ev.push({ type: 'puzzleFail' }); }
      }
      if (pz.active.every(Boolean)) {
        pz.solved = true; pz.timer = 0; s.score += SCORE.puzzle; ev.push({ type: 'puzzleSolved' });
        // alavanca abre a grade do baú; a explosão revela o baú escondido atrás do entulho
        const prize = pz.kind === 'alavanca' ? f.puzzle.extra?.[0] : pz.kind === 'parede' ? cells[0] : null;
        if (prize) s.chests.push({ id: s.nextId++, x: prize.x + 0.5, y: prize.y + 0.5, floor: fi, open: false });
        // reforço final: uma onda pequena chega pela entrada do andar
        if (difficulty(s.stage, fi) >= 1.2 && spawnWave(s, fi, f.entry.x, f.entry.y, 3, 2.6, {})) ev.push({ type: 'reinforce' });
      }
    }
    // escada abre quando o andar está limpo e o puzzle resolvido
    if (f.stair && s.openStairs <= fi) {
      const clear = !s.monsters.some(m => m.floor === fi && m.deadT <= 0);
      const solved = !pz || pz.solved;
      if (clear && solved) { s.openStairs = fi + 1; s.score += SCORE.levelClear; ev.push({ type: 'stairOpen', floor: fi }); }
    }
  }

  // ---------- baú de poder (quem abre ganha) ----------
  let gone = false;
  for (const c of s.chests) {
    if (c.open) continue;
    if (c.mimic) {
      if (!alive.some(h => h.floor === c.floor && dist(c.x, c.y, h.x, h.y) <= 1.7)) continue;
      c.open = true; gone = true;
      makeMonster(s, 'brute', c.x, c.y, c.floor, { loot: 1, aggro: true, spawnT: 0.5 });
      ev.push({ type: 'mimic', x: c.x, y: c.y, h: getFloor(c.floor).h });
      continue;
    }
    const p = alive.find(h => h.floor === c.floor && dist(c.x, c.y, h.x, h.y) <= 0.95);
    if (!p) continue;
    c.open = true;
    ev.push({ type: 'chestOpen', x: c.x, y: c.y, h: getFloor(c.floor).h, who: who(p) });
  }
  if (gone) s.chests = s.chests.filter(c => !(c.mimic && c.open));

  // ---------- relíquia do chefão ----------
  if (s.relicDrop && !s.monsters.some(m => m.kind === 'boss')) {
    const p = alive.find(h => dist(s.relicDrop!.x, s.relicDrop!.y, h.x, h.y) < 0.9);
    if (p) {
      const id = s.relicDrop.id;
      s.relicDrop = null;
      ev.push({ type: 'relicGet', id, who: who(p) });
    }
  }

  // ---------- co-op: o parceiro reergue quem caiu ficando ao lado ----------
  for (const d of all) {
    if (!d.dead || all.length < 2) continue;
    const helper = alive.find(h => h.floor === d.floor && dist(h.x, h.y, d.x, d.y) < 1.5);
    d.reviveT = helper ? (d.reviveT ?? 0) + dt : Math.max(0, (d.reviveT ?? 0) - dt * 0.5);
    if (d.reviveT >= REVIVE_TIME) {
      d.dead = false; d.hp = Math.round(d.maxHp * 0.4); d.invT = 2; d.reviveT = 0;
      ev.push({ type: 'revive', who: who(d) });
    }
  }

  return ev;
}

/** Segundos ao lado do parceiro caído para reerguê-lo. */
export const REVIVE_TIME = 2.2;

export function monstersLeft(s: GameState) {
  return s.monsters.filter(m => m.floor === s.player.floor && m.deadT <= 0).length;
}
