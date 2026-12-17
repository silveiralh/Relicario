// Regras das escolas de magia: disparo, acerto, fim do projétil, áreas, ecos e orbes.
import { PLAYER } from './config';
import { canStand, getFloor, heightAt, inRect, isSolid } from './level';
import { BASIC_BY_ID, basicLevelMul, defaultBasic, SCHOOLS, SchoolId } from './schools';
import { damageMonster, GameEvent, radiusOf } from './sim';
import { GameState, Monster, Shot, Zone } from './state';

export const SHOT_H = 1.35;
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
export const lv = (s: GameState, id: string) => s.player.up[id] ?? 0;
/** Ataque básico equipado (com valor padrão para jogos salvos antigos). */
export const basicOf = (s: GameState) => BASIC_BY_ID[s.player.basic] ?? BASIC_BY_ID[defaultBasic(s.player.school)];

/** Co-op: 1 enquanto as regras rodam para o segundo mago (s.player trocado por s.ally). */
export let OWNER: 0 | 1 = 0;
export function setOwner(o: 0 | 1) { OWNER = o; }
const mine = (o: { own?: 1 }) => (o.own ?? 0) === OWNER;
const tag = () => (OWNER ? { own: 1 as const } : {});

/** Quanto os aprimoramentos já mudaram o visual do poder. */
export function spellLook(s: GameState) {
  const u = s.player.up;
  let total = 0;
  for (const k of ['dmg', 'rate', 'multi', 'pierce']) total += u[k] ?? 0;
  for (const k of Object.keys(u)) if (k.startsWith(s.player.school.slice(0, 2) + '_')) total += u[k];
  const tier = Math.min(3, Math.floor(total / 2));
  const size = Math.min(2.6, 1 + 0.1 * (u.dmg ?? 0) + (s.player.school === 'fogo' ? 0.3 * (u.fo_big ?? 0) : 0) + tier * 0.08);
  return { tier, size };
}

export const castCooldown = (s: GameState) => Math.max(0.07, SCHOOLS[s.player.school].cd * basicOf(s).cdMul * s.player.stats.rateMul);
export const ORBIT_R = 1.35;
export const orbitAngle = (s: GameState, i: number, n: number) => s.t * 3.2 + (i / n) * Math.PI * 2;

function monstersNear(s: GameState, floor: number, x: number, y: number, r: number, skip?: Set<number>) {
  return s.monsters.filter(m => m.deadT <= 0 && m.spawnT <= 0 && (m.floor === floor || m.floor === floor + 1 || m.floor === floor - 1)
    && !(skip?.has(m.id)) && dist(m.x, m.y, x, y) < r + radiusOf(m));
}

export function pushShot(s: GameState, school: SchoolId, x: number, y: number, ang: number, floor: number, opt: Partial<Shot> = {}) {
  const sc = SCHOOLS[school], st = s.player.stats, look = spellLook(s), b = basicOf(s);
  const h = heightAt(floor, x, y) + (school === 'sombra' ? 0.15 : SHOT_H);
  const speed = (opt.small ? sc.speed * 0.9 : sc.speed) * b.speedMul;
  s.shots.push({
    id: s.nextId++, x: x + Math.cos(ang) * 0.45, y: y + Math.sin(ang) * 0.45, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
    h, life: sc.life * b.lifeMul, dmg: sc.dmg * st.dmgMul * b.dmgMul * basicLevelMul(s.player.basicLv ?? 0), enemy: false, pierce: sc.pierce + st.pierce + b.pierce, hits: [], floor, kind: 'bolt',
    school, size: look.size * b.sizeMul, bm: b.sizeMul, tier: look.tier, ox: x, oy: y, age: 0, ...tag(), ...opt,
  });
}

/** Ataque principal da escola do jogador. */
export function castSpell(s: GameState, ax: number, ay: number, ev: GameEvent[]) {
  const p = s.player, school = p.school;
  const a = Math.atan2(ay - p.y, ax - p.x);
  const b = basicOf(s);
  const n = p.stats.multi + (b.shots - 1) + (school === 'sombra' ? lv(s, 'so_tent') : 0);
  let spread = school === 'sombra' ? 0.32 : b.spread;
  if (n * spread > 1.9) spread = 1.9 / n;
  const n0 = s.shots.length;
  for (let k = 0; k < n; k++) pushShot(s, school, p.x, p.y, a + (k - (n - 1) / 2) * spread, p.floor);
  // Patrulheiro: o tiro logo depois da esquiva sai carregado
  if ((p.dgPowT ?? 0) > 0) { p.dgPowT = 0; for (let k = n0; k < s.shots.length; k++) { s.shots[k].dmg *= 1.8; s.shots[k].size = (s.shots[k].size ?? 1) * 1.4; s.shots[k].pierce = (s.shots[k].pierce ?? 0) + 1; } }
  p.castN++;
  if (school === 'tempo' && lv(s, 'te_echo')) s.echoes.push({ t: 0.38, x: p.x, y: p.y, ang: a, floor: p.floor, left: lv(s, 'te_echo'), ...tag() });
  if (school === 'raio' && lv(s, 'ra_storm') && p.castN % 4 === 0) {
    const targets = monstersNear(s, p.floor, p.x, p.y, 8).sort(() => Math.random() - 0.5).slice(0, lv(s, 'ra_storm'));
    for (const m of targets) s.teles.push({ id: s.nextId++, x: m.x, y: m.y, r: 1.1, t: 0.3, total: 0.3, dmg: SCHOOLS.raio.dmg * 2 * p.stats.dmgMul, floor: m.floor, kind: 'storm' });
  }
  ev.push({ type: 'cast', x: p.x, y: p.y, school, tier: spellLook(s).tier });
}

/**
 * Golpe de classe: aplica só o status da própria escola do jogador, mais fraco que o do tiro básico.
 * Chefes resistem (metade do tempo, sem atordoar).
 */
export function classHitStatus(s: GameState, m: Monster, school: SchoolId, dmg: number, ev: GameEvent[]) {
  if (m.hp <= 0 || m.deadT > 0) return;
  const boss = m.kind === 'boss';
  const slow = (t: number, k: number) => {
    m.slowK = (m.slowT ?? 0) > 0 ? Math.min(m.slowK ?? 1, k) : k;
    m.slowT = Math.max(m.slowT ?? 0, boss ? t * 0.5 : t);
  };
  switch (school) {
    case 'fogo':
      m.burnT = boss ? 1.6 : 3; m.burnDps = Math.max(m.burnDps ?? 0, dmg * 0.3); m.burnTick = Math.min(m.burnTick ?? 0.5, 0.5);
      break;
    case 'gelo': slow(1.6, 0.55); break;
    case 'agua': slow(1.2, 0.72); break;
    case 'tempo': slow(1.8, 0.4); break;
    case 'raio': if (!boss && Math.random() < 0.35) { m.stunT = Math.max(m.stunT ?? 0, 0.4); m.atkT = 0; m.lungeT = 0; } break;
    case 'sombra': case 'almas': { const p = s.player; p.hp = Math.min(p.maxHp, p.hp + 1); break; }
    case 'natureza': leafWound(m, dmg * 0.25, boss ? 1.6 : 3); break;
    default: break;
  }
}

/** Efeito da escola quando o projétil acerta um inimigo (o dano direto já foi aplicado). */
export function onShotHit(s: GameState, sh: Shot, m: Monster, ev: GameEvent[]) {
  const school = sh.school ?? 'arcano';
  const p = s.player;
  const h = heightAt(m.floor, m.x, m.y) + 1.1 * m.scale;
  const tier = sh.tier ?? 0, size = sh.size ?? 1;
  // arma do herói arremessada: só o elemento no impacto; martelo e espada fazem tremer o chão em volta do alvo
  if (sh.wpn) {
    classHitStatus(s, m, school, sh.dmg * 0.5, ev);
    if (sh.quake) {
      const r = sh.qr ?? 3;
      for (const o of s.monsters) if (o !== m && o.deadT <= 0 && o.spawnT <= 0 && o.floor === m.floor && Math.hypot(o.x - m.x, o.y - m.y) < r + radiusOf(o)) { damageMonster(s, o, sh.quake, ev); classHitStatus(s, o, school, sh.quake * 0.5, ev); }
      ev.push({ type: 'wquake', x: m.x, y: m.y, h: getFloor(m.floor).h, r, school, look: sh.look ?? 'axe' });
      sh.quake = 0;
    }
    return;
  }
  switch (school) {
    case 'arcano': {
      const L = lv(s, 'ar_rune');
      if (L) {
        const r = 0.9 + 0.35 * L;
        for (const o of monstersNear(s, m.floor, m.x, m.y, r, new Set([m.id]))) damageMonster(s, o, sh.dmg * 0.5, ev);
        ev.push({ type: 'spellHit', school, x: m.x, y: m.y, h, tier, size, r });
      } else ev.push({ type: 'spellHit', school, x: m.x, y: m.y, h, tier, size });
      break;
    }
    case 'fogo': explode(s, sh, m.x, m.y, m.floor, ev, m.id); break;
    case 'gelo': {
      m.slowT = Math.max(m.slowT ?? 0, 1.6); m.slowK = 0.5;
      const freeze = Math.random() < 0.2 * lv(s, 'ge_freeze') + (basicOf(s).freeze ?? 0);
      if (freeze && m.kind !== 'boss') { m.frozenT = Math.max(m.frozenT, 1.4); m.atkT = 0; m.lungeT = 0; }
      ev.push({ type: 'spellHit', school, x: m.x, y: m.y, h, tier, size, freeze });
      const sp = lv(s, 'ge_spread');
      if (sp && !sh.small) {
        const pts = [{ x: m.x, y: m.y, h }];
        for (const o of monstersNear(s, m.floor, m.x, m.y, 1.4 + 0.5 * sp, new Set([m.id])).slice(0, 2 + sp)) {
          o.slowT = Math.max(o.slowT ?? 0, 1.6); o.slowK = 0.5;
          damageMonster(s, o, sh.dmg * 0.35, ev);
          pts.push({ x: o.x, y: o.y, h: heightAt(o.floor, o.x, o.y) + 1 });
        }
        if (pts.length > 1) ev.push({ type: 'chain', pts, school, tier });
      }
      const sl = lv(s, 'ge_split');
      if (sl && !sh.small) {
        const base = Math.atan2(sh.vy, sh.vx);
        for (let k = 0; k < sl * 2; k++) {
          const ang = base + (k - (sl * 2 - 1) / 2) * 0.55;
          s.shots.push({ ...sh, id: s.nextId++, x: m.x, y: m.y, vx: Math.cos(ang) * 11, vy: Math.sin(ang) * 11, life: 0.4, dmg: sh.dmg * 0.45, pierce: 0, hits: [m.id], small: true, size: (sh.size ?? 1) * 0.6 });
        }
      }
      break;
    }
    case 'raio': {
      const hops = Math.max(0, 1 + lv(s, 'ra_chain') + (basicOf(s).chain ?? 0));
      const hit = new Set([m.id, ...sh.hits]);
      const pts = [{ x: m.x, y: m.y, h }];
      let cur: Monster = m;
      for (let k = 0; k < hops; k++) {
        const nx = monstersNear(s, cur.floor, cur.x, cur.y, 3.6, hit).sort((a, b) => dist(a.x, a.y, cur.x, cur.y) - dist(b.x, b.y, cur.x, cur.y))[0];
        if (!nx) break;
        hit.add(nx.id);
        damageMonster(s, nx, sh.dmg * 0.8, ev);
        stun(s, nx);
        pts.push({ x: nx.x, y: nx.y, h: heightAt(nx.floor, nx.x, nx.y) + 1.1 * nx.scale });
        cur = nx;
      }
      stun(s, m);
      ev.push({ type: 'spellHit', school, x: m.x, y: m.y, h, tier, size });
      if (pts.length > 1) ev.push({ type: 'chain', pts, school, tier });
      break;
    }
    case 'sombra': {
      const d = lv(s, 'so_drain');
      if (d) p.hp = Math.min(p.maxHp, p.hp + d);
      ev.push({ type: 'spellHit', school, x: m.x, y: m.y, h, tier, size, small: true });
      break;
    }
    case 'agua': {
      // empurra na direção do jato, encharca (lento) e pode respingar e deixar poça
      const sp = Math.hypot(sh.vx, sh.vy) || 1;
      if (m.kind !== 'boss') {
        const f = getFloor(m.floor), push = (0.45 + 0.3 * lv(s, 'ag_push')) * (sh.small ? 0.5 : 1);
        for (let k = 0; k < 4; k++) {
          const nx = m.x + (sh.vx / sp) * push / 4, ny = m.y + (sh.vy / sp) * push / 4;
          if (!canStand((x, y) => isSolid(f, x, y), nx, ny, radiusOf(m))) break;
          m.x = nx; m.y = ny;
        }
      }
      m.slowK = (m.slowT ?? 0) > 0 ? Math.min(m.slowK ?? 1, 0.7) : 0.7; m.slowT = Math.max(m.slowT ?? 0, 1.2);
      const S = lv(s, 'ag_splash');
      const r = S ? 1 + 0.3 * S : undefined;
      if (r) for (const o of monstersNear(s, m.floor, m.x, m.y, r, new Set([m.id]))) damageMonster(s, o, sh.dmg * 0.45, ev);
      const P = lv(s, 'ag_pool');
      if (P && !sh.small && !s.zones.some(z => z.kind === 'pool' && z.floor === m.floor && dist(z.x, z.y, m.x, m.y) < 1.2)) {
        const t = 2.2 + 0.5 * P;
        s.zones.push({ id: s.nextId++, x: m.x, y: m.y, r: 1.1 + 0.2 * P, t, total: t, dmg: 5 + 3 * P, floor: m.floor, kind: 'pool', tick: 0, ...tag() });
      }
      ev.push({ type: 'spellHit', school, x: m.x, y: m.y, h, tier, size, r, small: sh.small });
      break;
    }
    case 'natureza': {
      const L = lv(s, 'na_thorn');
      leafWound(m, sh.dmg * 0.3, (m.kind === 'boss' ? 1.6 : 3) + L);
      const sp = lv(s, 'na_spread');
      if (sp && !sh.small) for (const o of monstersNear(s, m.floor, m.x, m.y, 2, new Set([m.id])).slice(0, sp)) leafWound(o, sh.dmg * 0.2, 2.5);
      ev.push({ type: 'spellHit', school, x: m.x, y: m.y, h, tier, size, small: sh.small });
      break;
    }
    case 'almas': {
      p.hp = Math.min(p.maxHp, p.hp + 1 + lv(s, 'al_drain'));
      const w = lv(s, 'al_wisp');
      if (w && !sh.small) {
        const pts = [{ x: m.x, y: m.y, h }];
        for (const o of monstersNear(s, m.floor, m.x, m.y, 3.2, new Set([m.id])).slice(0, w)) { damageMonster(s, o, sh.dmg * 0.5, ev); pts.push({ x: o.x, y: o.y, h: heightAt(o.floor, o.x, o.y) + 1 }); }
        if (pts.length > 1) ev.push({ type: 'chain', pts, school, tier });
      }
      const F = lv(s, 'al_flame');
      if (F && !sh.small && !s.zones.some(z => z.kind === 'soulfire' && z.floor === m.floor && dist(z.x, z.y, m.x, m.y) < 1.2)) {
        const t = 2 + 0.5 * F;
        s.zones.push({ id: s.nextId++, x: m.x, y: m.y, r: 0.9 + 0.2 * F, t, total: t, dmg: 5 + 3 * F, floor: m.floor, kind: 'soulfire', tick: 0, ...tag() });
      }
      ev.push({ type: 'spellHit', school, x: m.x, y: m.y, h, tier, size, small: sh.small });
      break;
    }
    case 'tempo': {
      const L = lv(s, 'te_slow');
      const k = basicOf(s).slowMul ?? 1;
      m.slowT = Math.max(m.slowT ?? 0, (1.8 + 0.6 * L) * k);
      m.slowK = Math.max(0.1, (0.5 - 0.08 * L) / k);
      ev.push({ type: 'spellHit', school, x: m.x, y: m.y, h, tier, size });
      break;
    }
  }
}

/** Natureza: corte de folhas que fere aos poucos (usa o mesmo relógio da queimadura, mas com folhas). */
function leafWound(m: Monster, dps: number, t: number) {
  m.burnT = Math.max(m.burnT ?? 0, t); m.burnDps = Math.max(m.burnDps ?? 0, dps); m.burnTick = Math.min(m.burnTick ?? 0.5, 0.5); m.burnLeaf = true;
}

function stun(s: GameState, m: Monster) {
  if (m.kind !== 'boss' && Math.random() < 0.25 * lv(s, 'ra_stun')) { m.stunT = Math.max(m.stunT ?? 0, 0.5); m.atkT = 0; }
}

function explode(s: GameState, sh: Shot, x: number, y: number, floor: number, ev: GameEvent[], skip?: number) {
  const big = 1 + 0.3 * lv(s, 'fo_big');
  const r = 1.25 * big * Math.max(0.6, sh.bm ?? 1);
  for (const o of monstersNear(s, floor, x, y, r, new Set(skip ? [skip] : []))) damageMonster(s, o, sh.dmg * 0.6, ev);
  const h = getFloor(floor).h;
  ev.push({ type: 'explode', x, y, h, r, tier: sh.tier ?? 0, size: sh.size ?? 1 });
  const b = lv(s, 'fo_burn');
  if (b) s.zones.push({ id: s.nextId++, x, y, r: 0.9 + 0.25 * b, t: 2 + 0.6 * b, total: 2 + 0.6 * b, dmg: 6 + 4 * b, floor, kind: 'burn', tick: 0, ...tag() });
  const e = lv(s, 'fo_ember');
  const f = getFloor(floor);
  for (let k = 0; k < e * 2; k++) {
    const a = Math.random() * Math.PI * 2, d = 0.8 + Math.random() * 1.6;
    const ex = x + Math.cos(a) * d, ey = y + Math.sin(a) * d;
    if (!inRect(f.rect, ex, ey)) continue;
    s.teles.push({ id: s.nextId++, x: ex, y: ey, r: 0.75, t: 0.35 + k * 0.06, total: 0.35 + k * 0.06, dmg: sh.dmg * 0.45, floor, kind: 'ember' });
  }
}

/** O projétil acabou (bateu na parede ou perdeu força). */
export function onShotEnd(s: GameState, sh: Shot, ev: GameEvent[]) {
  if (sh.enemy) return;
  // espada arremessada: fica cravada onde parou (o herói pega passando por cima)
  if (sh.wpn === 'crava') { s.player.wDrop = { x: sh.x, y: sh.y, floor: sh.floor }; s.player.wOut = 0; ev.push({ type: 'wdrop', x: sh.x, y: sh.y, h: getFloor(sh.floor).h, face: Math.atan2(sh.vy, sh.vx) }); return; }
  if (sh.wpn) return;
  if (sh.school === 'fogo' && !sh.hits.length) explode(s, sh, sh.x - sh.vx * 0.02, sh.y - sh.vy * 0.02, sh.floor, ev);
  else if (sh.school === 'sombra' && !sh.small) {
    const L = lv(s, 'so_vortex');
    const r = 1.5 + 0.45 * L, t = 1.3 + 0.4 * L;
    s.zones.push({ id: s.nextId++, x: sh.x, y: sh.y, r, t, total: t, dmg: 8 + 3 * L, floor: sh.floor, kind: 'vortex', tick: 0, ...tag() });
  }
}

/**
 * Invocações das classes: lacaios (Necromante, matilha do Licantropo) que correm e mordem,
 * torreta morteiro, minas, drone que acompanha o herói e a isca de espelho que atrai os inimigos.
 */
function stepSummon(s: GameState, z: Zone, dt: number, ev: GameEvent[]) {
  const p = s.player, f = getFloor(z.floor), h = f.h;
  z.t -= dt; z.cd = (z.cd ?? 0) - dt;
  const near = (r: number, x = z.x, y = z.y) => monstersNear(s, z.floor, x, y, r).sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))[0];
  switch (z.kind) {
    case 'minion': {
      const m = near(9);
      if (!m) break;
      const d = dist(m.x, m.y, z.x, z.y), r = radiusOf(m) + 0.55;
      z.face = Math.atan2(m.y - z.y, m.x - z.x);
      if (d > r) { const k = Math.min(d - r, 5.5 * dt); const nx = z.x + Math.cos(z.face) * k, ny = z.y + Math.sin(z.face) * k; if (inRect(f.rect, nx, ny)) { z.x = nx; z.y = ny; } }
      else if (z.cd <= 0) { z.cd = 0.7; z.hit = (z.hit ?? 0) + 1; damageMonster(s, m, z.dmg, ev); if (z.school) classHitStatus(s, m, z.school, z.dmg, ev); ev.push({ type: 'impact', x: m.x, y: m.y, h, r: 0.5, kind: 'playerRune', school: z.school, quiet: 1 }); }
      break;
    }
    case 'mortar': {
      // atira uma bomba em arco no inimigo mais perto
      const m = near(10);
      if (m && z.cd <= 0 && (z.left ?? 0) > 0) {
        z.cd = 1; z.left!--; z.face = Math.atan2(m.y - z.y, m.x - z.x);
        s.teles.push({ id: s.nextId++, x: m.x, y: m.y, r: 1.5, t: 0.7, total: 0.7, dmg: z.dmg, floor: z.floor, kind: 'playerRune', school: z.school, bomb: 1, drop: 1 });
        ev.push({ type: 'impact', x: z.x, y: z.y, h, r: 0, kind: 'turretShot', school: z.school, quiet: 1 });
      }
      if ((z.left ?? 0) <= 0 && z.cd <= -0.8) z.t = 0;
      break;
    }
    case 'mine': {
      if ((z.total - z.t) < 0.5) break; // arma depois de meio segundo
      if (near(0.9)) { z.t = 0; s.teles.push({ id: s.nextId++, x: z.x, y: z.y, r: 1.8, t: 0.01, total: 0.01, dmg: z.dmg, floor: z.floor, kind: 'playerRune', school: z.school }); }
      break;
    }
    case 'drone': {
      // gira em volta do herói e atira no inimigo mais perto
      z.ang = (z.ang ?? 0) + dt * 2.2;
      z.x = p.x + Math.cos(z.ang) * 1.3; z.y = p.y + Math.sin(z.ang) * 1.3; z.floor = p.floor;
      const m = near(7.5);
      if (m && z.cd <= 0) {
        z.cd = 0.45; const ang = Math.atan2(m.y - z.y, m.x - z.x), sp = 18; z.face = ang;
        pushShot(s, z.school ?? p.school, z.x, z.y, ang, z.floor, { dmg: z.dmg, size: 0.6, small: true, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0.5, pierce: 0, look: 'bolt' });
      }
      break;
    }
    case 'decoy': {
      // isca de espelho: chama os inimigos em volta; no fim, estoura
      for (const m of monstersNear(s, z.floor, z.x, z.y, 7)) if (m.kind !== 'boss') m.lure = { x: z.x, y: z.y, t: Math.min(0.4, z.t) };
      if (z.t <= 0) s.teles.push({ id: s.nextId++, x: z.x, y: z.y, r: 2, t: 0.01, total: 0.01, dmg: z.dmg, floor: z.floor, kind: 'playerRune', school: z.school, bomb: 1 });
      break;
    }
  }
}

/** Orbes, ecos, áreas no chão e projéteis teleguiados: roda todo passo. */
export function updateSpells(s: GameState, dt: number, ev: GameEvent[]) {
  const p = s.player;
  // projétil teleguiado (arcano)
  const seek = lv(s, 'ar_seek');
  for (const sh of s.shots) {
    if (!mine(sh)) continue;
    sh.age = (sh.age ?? 0) + dt;
    if (sh.enemy || !seek || sh.school !== 'arcano') continue;
    let best: Monster | null = null, bd = 4 + seek;
    for (const m of s.monsters) {
      if (m.deadT > 0 || m.spawnT > 0 || sh.hits.includes(m.id) || Math.abs(m.floor - sh.floor) > 1) continue;
      const d = dist(m.x, m.y, sh.x, sh.y);
      if (d < bd) { bd = d; best = m; }
    }
    if (!best) continue;
    const sp = Math.hypot(sh.vx, sh.vy);
    const want = Math.atan2(best.y - sh.y, best.x - sh.x);
    let cur = Math.atan2(sh.vy, sh.vx);
    let d = want - cur;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    cur += Math.max(-1, Math.min(1, d)) * Math.min(1, dt * (5 + seek * 2));
    sh.vx = Math.cos(cur) * sp; sh.vy = Math.sin(cur) * sp;
    sh.life = Math.max(sh.life, 0.15);
  }

  // orbes orbitais (arcano)
  const orbs = lv(s, 'ar_orb');
  if (!OWNER) for (const m of s.monsters) if (m.orbCd) m.orbCd = Math.max(0, m.orbCd - dt);
  if (orbs && !p.dead) {
    for (let i = 0; i < orbs; i++) {
      const a = orbitAngle(s, i, orbs);
      const ox = p.x + Math.cos(a) * ORBIT_R, oy = p.y + Math.sin(a) * ORBIT_R;
      for (const m of monstersNear(s, p.floor, ox, oy, 0.45)) {
        if ((m.orbCd ?? 0) > 0) continue;
        m.orbCd = 0.45;
        damageMonster(s, m, SCHOOLS.arcano.dmg * 0.7 * p.stats.dmgMul, ev);
        ev.push({ type: 'spellHit', school: 'arcano', x: m.x, y: m.y, h: heightAt(m.floor, m.x, m.y) + 1, tier: 0, size: 0.7, small: true });
      }
    }
  }

  // ecos (tempo)
  for (const e of s.echoes) {
    if (!mine(e)) continue;
    e.t -= dt;
    if (e.t > 0) continue;
    const n = p.stats.multi;
    for (let k = 0; k < n; k++) pushShot(s, 'tempo', e.x, e.y, e.ang + (k - (n - 1) / 2) * 0.16, e.floor);
    ev.push({ type: 'echo', x: e.x, y: e.y, h: heightAt(e.floor, e.x, e.y) });
    e.left--;
    e.t = e.left > 0 ? 0.3 : 0;
  }
  s.echoes = s.echoes.filter(e => e.left > 0 || !mine(e));

  // áreas no chão
  for (const z of s.zones) {
    if (!mine(z)) continue;
    if (z.kind === 'minion' || z.kind === 'mortar' || z.kind === 'mine' || z.kind === 'drone' || z.kind === 'decoy') { stepSummon(s, z, dt, ev); continue; }
    if (z.kind === 'turret') {
      // torreta do Engenheiro: atira sozinha no inimigo mais perto
      z.t -= dt; z.cd = (z.cd ?? 0) - dt;
      if (z.cd <= 0) {
        const m = monstersNear(s, z.floor, z.x, z.y, 7).sort((a, b) => dist(a.x, a.y, z.x, z.y) - dist(b.x, b.y, z.x, z.y))[0];
        if (m) {
          z.cd = 0.5;
          const sp = 16, ang = Math.atan2(m.y - z.y, m.x - z.x);
          pushShot(s, z.school ?? p.school, z.x, z.y, ang, z.floor, { dmg: z.dmg, size: 0.8, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0.6, pierce: 0, look: 'bolt' });
          ev.push({ type: 'impact', x: z.x, y: z.y, h: heightAt(z.floor, z.x, z.y), r: 0, kind: 'turretShot', school: z.school, quiet: 1 });
        }
      }
      continue;
    }
    z.t -= dt; z.tick -= dt;
    const tick = z.tick <= 0;
    if (tick) z.tick = 0.3;
    for (const m of monstersNear(s, z.floor, z.x, z.y, z.r)) {
      if (z.kind === 'vortex' && m.kind !== 'boss') {
        const d = dist(m.x, m.y, z.x, z.y) || 1;
        const k = Math.min(d, dt * 3.2);
        const nx = m.x + ((z.x - m.x) / d) * k, ny = m.y + ((z.y - m.y) / d) * k;
        const f = getFloor(m.floor);
        if (canStand((x, y) => isSolid(f, x, y), nx, ny, radiusOf(m))) { m.x = nx; m.y = ny; }
      }
      if (z.kind === 'pool') { m.slowK = (m.slowT ?? 0) > 0 ? Math.min(m.slowK ?? 1, 0.6) : 0.6; m.slowT = Math.max(m.slowT ?? 0, 0.4); }
      if (tick) damageMonster(s, m, z.dmg * 0.3 * p.stats.dmgMul, ev);
    }
  }
  s.zones = s.zones.filter(z => z.t > 0);
}

/** Dano de raios do céu e brasas (áreas marcadas do jogador). */
export function playerTeleDamage(kind: string) { return kind === 'playerMeteor' || kind === 'playerRune' || kind === 'playerRoots' || kind === 'ember' || kind === 'storm'; }

export { PLAYER };
