import { RISE, STAIR_GAP, STAIR_WIDTH } from './config';
import { LevelParams, levelParams, levelsInStage, Placed, PuzzleKind, StructSpec, themeOf } from './progression';

export interface Rect { x0: number; y0: number; x1: number; y1: number }
export interface Cell { x: number; y: number }
export type RoomKind = 'pad' | 'fileiras' | 'centro' | 'nave' | 'deposito' | 'arena';
export interface Room extends Rect { kind: RoomKind; cx: number; cy: number }

export interface Floor {
  stage: number;
  index: number;
  isBoss: boolean;
  ox: number; oy: number; size: number;
  h: number; // altura do piso (unidades 3D)
  dir: 'x' | 'y';
  rect: Rect;
  stair: Rect | null;
  holes: Set<string>; // células sem chão
  blocked: Map<string, Placed>; // célula -> objeto que ocupa a célula
  walls: { x: number; y: number; rot: number; modelo: string; escala: number; canto?: boolean }[]; // paredes do fundo dos cômodos (só visual)
  decor: { x: number; y: number; rot: number; modelo: string; escala: number }[]; // enfeites que não bloqueiam
  lane: (x: number, y: number) => boolean; // trilha principal da entrada até a escada
  spikes: { x: number; y: number; phase: number }[];
  /** cells = casas que contam para resolver; extra = o outro objeto do puzzle (grade do baú, barril, bloco). */
  puzzle: { kind: PuzzleKind; cells: Cell[]; extra?: Cell[] } | null;
  params: LevelParams;
  entry: { x: number; y: number };
  rooms: Room[]; // cômodos em coordenadas do mundo
  cells: Cell[]; // células com chão e livres (para nascer monstros)
  hidden: (x: number, y: number) => boolean; // célula escondida atrás de uma peça alta (sem obstáculos)
}

export const key = (x: number, y: number) => `${Math.floor(x)},${Math.floor(y)}`;

export function seeded(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return s / 0xffffffff;
  };
}

let cacheStage = -1;
let cacheSeed = 0;
let cache: Floor[] = [];

/** Reinicia a geração de andares para uma nova etapa. */
let trainingMode = false;
/** training: o andar 0 vira uma arena livre (sala de treinamento), sem escada nem puzzles. */
export function setStage(stage: number, seed: number, training = false) {
  cacheStage = stage; cacheSeed = seed; cache = []; trainingMode = training;
}

export function getFloor(i: number): Floor {
  while (cache.length <= i) cache.push(makeFloor(cacheStage, cache.length));
  return cache[i];
}

export function inRect(r: Rect | null, x: number, y: number) {
  return !!r && x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1;
}

/**
 * Cada andar é uma área grande com vários cômodos de formatos diferentes
 * (retângulo, octógono, L, cruz, oval), ligados por corredores/pontes de 3 células.
 * Há sempre ligações extras, então o andar forma circuitos e não só um caminho.
 */
function makeFloor(stage: number, i: number): Floor {
  const rand = seeded(cacheSeed * 131 + stage * 977 + i * 7919 + 17);
  const ri = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
  const nLevels = levelsInStage(stage);
  const isBoss = trainingMode || i === nLevels;
  const params = levelParams(stage, Math.min(i, nLevels - 1), rand);
  const S = isBoss ? 24 : params.size;

  let ox = 0, oy = 0;
  if (i > 0) {
    const p = getFloor(i - 1);
    const off = (p.size - S) / 2;
    if (p.dir === 'x') { ox = p.ox - STAIR_GAP - S; oy = p.oy + off; }
    else { ox = p.ox + off; oy = p.oy - STAIR_GAP - S; }
  }
  const dir: 'x' | 'y' = i % 2 === 0 ? 'x' : 'y';
  const c = Math.floor((S - STAIR_WIDTH) / 2);
  const stair: Rect | null = isBoss ? null : dir === 'x'
    ? { x0: ox - STAIR_GAP, x1: ox, y0: oy + c, y1: oy + c + STAIR_WIDTH }
    : { x0: ox + c, x1: ox + c + STAIR_WIDTH, y0: oy - STAIR_GAP, y1: oy };

  // entrada: onde a escada anterior chega (no 1º andar, no meio do lado da frente)
  const prevDir: 'x' | 'y' = i > 0 ? getFloor(i - 1).dir : 'x';
  let entry = { x: ox + S - 0.7, y: oy + S / 2 };
  if (i > 0) {
    const p = getFloor(i - 1);
    entry = p.dir === 'x'
      ? { x: ox + S - 0.7, y: (p.stair!.y0 + p.stair!.y1) / 2 }
      : { x: (p.stair!.x0 + p.stair!.x1) / 2, y: oy + S - 0.7 };
  }
  const elx = Math.floor(entry.x - ox), ely = Math.floor(entry.y - oy);

  // ---------- grade de chão ----------
  const floor = new Uint8Array(S * S); // 1 = chão
  const roomOf = new Int16Array(S * S).fill(-1);
  const corridor = new Uint8Array(S * S);
  const idx = (x: number, y: number) => y * S + x;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < S && y < S;
  const isFloor = (x: number, y: number) => inside(x, y) && floor[idx(x, y)] === 1;

  const rooms: Room[] = []; // coordenadas locais
  const addRoom = (x0: number, y0: number, x1: number, y1: number, kind: RoomKind, shape: string) => {
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(S, x1); y1 = Math.min(S, y1);
    const w = x1 - x0, h = y1 - y0;
    const cx = Math.floor((x0 + x1) / 2), cy = Math.floor((y0 + y1) / 2);
    const id = rooms.length;
    const ch = Math.max(1, Math.floor(Math.min(w, h) / 4));
    const qx = Math.floor(w * 0.45), qy = Math.floor(h * 0.45), corner = ri(0, 3);
    const bw = Math.max(3, Math.floor(w * 0.4)), bh = Math.max(3, Math.floor(h * 0.4));
    for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) {
      const lx = x - x0, ly = y - y0;
      let ok = true;
      if (shape === 'oct') {
        const dx = Math.min(lx, w - 1 - lx), dy = Math.min(ly, h - 1 - ly);
        ok = dx + dy >= ch;
      } else if (shape === 'L') {
        const inX = corner & 1 ? lx >= w - qx : lx < qx;
        const inY = corner & 2 ? ly >= h - qy : ly < qy;
        ok = !(inX && inY);
      } else if (shape === 'cross') {
        ok = Math.abs(lx - (w - 1) / 2) <= bw / 2 + 0.6 || Math.abs(ly - (h - 1) / 2) <= bh / 2 + 0.6;
      } else if (shape === 'oval') {
        const nx = (lx + 0.5 - w / 2) / (w / 2), ny = (ly + 0.5 - h / 2) / (h / 2);
        ok = nx * nx + ny * ny <= 1.08;
      }
      if (!ok) continue;
      floor[idx(x, y)] = 1;
      if (roomOf[idx(x, y)] < 0) roomOf[idx(x, y)] = id;
    }
    rooms.push({ x0, y0, x1, y1, kind, cx, cy });
  };

  // plataformas de chegada e de saída (sempre retas, para a escada encaixar)
  if (prevDir === 'x') addRoom(S - 5, ely - 3, S, ely + 4, 'pad', 'rect');
  else addRoom(elx - 3, S - 5, elx + 4, S, 'pad', 'rect');
  if (!isBoss) {
    if (dir === 'x') addRoom(0, c - 1, 5, c + STAIR_WIDTH + 1, 'pad', 'rect');
    else addRoom(c - 1, 0, c + STAIR_WIDTH + 1, 5, 'pad', 'rect');
  }

  const theme = themeOf(stage);
  // ---------- corredores retos ----------
  const carve = (x0: number, y0: number, x1: number, y1: number) => {
    for (let x = Math.max(0, Math.min(x0, x1)); x <= Math.min(S - 1, Math.max(x0, x1)); x++)
      for (let y = Math.max(0, Math.min(y0, y1)); y <= Math.min(S - 1, Math.max(y0, y1)); y++) {
        if (!floor[idx(x, y)]) corridor[idx(x, y)] = 1;
        floor[idx(x, y)] = 1;
      }
  };
  // liga dois cômodos; se estão quase alinhados, o corredor é uma reta só
  const W2 = 2; // meia largura do corredor: 5 casas, para o grupo lutar sem engarrafar
  const link = (a: Room, b: Room) => {
    if (Math.abs(a.cy - b.cy) <= 2) { const y0 = Math.min(a.cy, b.cy) - W2, y1 = Math.max(a.cy, b.cy) + W2; carve(a.cx, y0, b.cx, y1); return; }
    if (Math.abs(a.cx - b.cx) <= 2) { const x0 = Math.min(a.cx, b.cx) - W2, x1 = Math.max(a.cx, b.cx) + W2; carve(x0, a.cy, x1, b.cy); return; }
    carve(a.cx, a.cy - W2, b.cx, a.cy + W2); carve(b.cx - W2, a.cy, b.cx + W2, b.cy);
  };

  if (isBoss) {
    addRoom(3, 3, S - 3, S - 3, 'arena', 'oct');
    link(rooms[0], rooms[1]);
  } else {
    // grade 3x3 de cômodos centrados: os vizinhos ficam alinhados e os corredores saem retos
    const g = 3, cs = S / g;
    const kinds = Object.entries(theme.rooms) as [RoomKind, number][];
    const totalW = kinds.reduce((t, k) => t + k[1], 0);
    const pickKind = (): RoomKind => { let r = rand() * totalW; for (const [k, w] of kinds) { if ((r -= w) < 0) return k; } return kinds[0][0]; };
    const slot = new Map<string, number>();
    const skip = new Set<string>();
    for (const [gx, gy] of [[0, 0], [2, 0], [0, 2], [2, 2]]) if (rand() < 0.3 && skip.size < 2) skip.add(`${gx},${gy}`);
    for (let gx = 0; gx < g; gx++) for (let gy = 0; gy < g; gy++) {
      if (skip.has(`${gx},${gy}`)) continue;
      const cx = Math.round((gx + 0.5) * cs), cy = Math.round((gy + 0.5) * cs);
      const maxS = Math.floor(cs) - 3, lo = 0.88; // cômodos ocupam quase toda a célula da grade
      const w = ri(Math.max(7, Math.floor(maxS * lo)), maxS), h = ri(Math.max(7, Math.floor(maxS * lo)), maxS);
      const r = rand();
      const shape = r < 0.55 ? 'rect' : r < 0.85 ? 'oct' : 'oval';
      slot.set(`${gx},${gy}`, rooms.length);
      addRoom(cx - Math.floor(w / 2), cy - Math.floor(h / 2), cx - Math.floor(w / 2) + w, cy - Math.floor(h / 2) + h, pickKind(), shape);
    }
    // plataformas ligam no cômodo da borda do meio
    link(rooms[0], rooms[slot.get(prevDir === 'x' ? '2,1' : '1,2')!]);
    link(rooms[1], rooms[slot.get(dir === 'x' ? '0,1' : '1,0')!]);
    // árvore com vizinhos da grade (pesos aleatórios) + 1 ou 2 atalhos
    const edges: [number, number, number][] = [];
    for (const [k, i0] of slot) {
      const [gx, gy] = k.split(',').map(Number);
      for (const [nx, ny] of [[gx + 1, gy], [gx, gy + 1]]) { const j = slot.get(`${nx},${ny}`); if (j !== undefined) edges.push([rand(), i0, j]); }
    }
    edges.sort((p, q) => p[0] - q[0]);
    const parent = rooms.map((_, i) => i);
    const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const extra: [number, number][] = [];
    for (const [, a, b] of edges) {
      if (find(a) !== find(b)) { parent[find(a)] = find(b); link(rooms[a], rooms[b]); }
      else extra.push([a, b]);
    }
    for (const [a, b] of extra.slice(0, ri(1, 2))) link(rooms[a], rooms[b]);
  }

  const holes = new Set<string>();
  for (let x = 0; x < S; x++) for (let y = 0; y < S; y++) if (!floor[idx(x, y)]) holes.add(key(ox + x, oy + y));

  // ---------- trilha principal (entrada -> escada) ----------
  const target = isBoss ? { x: rooms[rooms.length - 1].cx, y: rooms[rooms.length - 1].cy } : dir === 'x' ? { x: 0, y: c + 2 } : { x: c + 2, y: 0 };
  const laneSet = new Uint8Array(S * S);
  {
    const prev = new Int32Array(S * S).fill(-1);
    const q = [idx(elx, ely)]; prev[q[0]] = q[0];
    for (let h = 0; h < q.length; h++) {
      const cur = q[h]; const x = cur % S, y = (cur / S) | 0;
      if (x === target.x && y === target.y) break;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (!isFloor(nx, ny) || prev[idx(nx, ny)] >= 0) continue;
        prev[idx(nx, ny)] = cur; q.push(idx(nx, ny));
      }
    }
    let cur = idx(target.x, target.y);
    if (prev[cur] >= 0) while (true) {
      const x = cur % S, y = (cur / S) | 0;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (isFloor(x + dx, y + dy)) laneSet[idx(x + dx, y + dy)] = 1;
      if (prev[cur] === cur) break;
      cur = prev[cur];
    }
  }
  const lane = (x: number, y: number) => inside(x, y) && laneSet[idx(x, y)] === 1;

  // ---------- objetos ----------
  const blocked = new Map<string, Placed>();
  const used = new Set<string>();
  const nearEntry = (x: number, y: number) => Math.hypot(ox + x + 0.5 - entry.x, oy + y + 0.5 - entry.y) < 3;
  const okCell = (x: number, y: number) => isFloor(x, y) && !used.has(key(ox + x, oy + y)) && !lane(x, y)
    && !corridor[idx(x, y)] && !nearEntry(x, y) && roomOf[idx(x, y)] >= 0 && rooms[roomOf[idx(x, y)]].kind !== 'pad';
  // garante que nada bloqueado separa o andar em pedaços
  const total = () => { let n = 0; for (let k = 0; k < S * S; k++) if (floor[k] && !blocked.has(key(ox + (k % S), oy + ((k / S) | 0)))) n++; return n; };
  let freeCount = total();
  const connected = (removed: number) => {
    const seen = new Uint8Array(S * S);
    const q = [idx(elx, ely)]; seen[q[0]] = 1;
    for (let h = 0; h < q.length; h++) {
      const x = q[h] % S, y = (q[h] / S) | 0;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (!isFloor(nx, ny) || seen[idx(nx, ny)] || blocked.has(key(ox + nx, oy + ny))) continue;
        seen[idx(nx, ny)] = 1; q.push(idx(nx, ny));
      }
    }
    return q.length === freeCount - removed;
  };
  // ---------- o que cada peça alta esconde (câmera isométrica olhando de +x,+y) ----------
  // shade[c] = altura da peça mais alta que tapa a célula c; nada que fique escondido pode ser obstáculo
  const shade = new Float32Array(S * S);
  const heightOf = (p: Placed) => p.alto ?? (p.modelo === 'torch' ? 1 : p.estatua ? 3 : 1.5);
  const shadowOf = (cells: { x: number; y: number }[], H: number) => {
    const out = new Set<number>();
    const own = new Set(cells.map(c => idx(c.x, c.y)));
    const reach = H * 0.62; // em células, ao longo da diagonal (-1,-1)
    for (const c of cells) for (let s2 = 0.35; s2 <= reach; s2 += 0.25) for (const o of [-0.38, 0, 0.38]) {
      const x = Math.floor(c.x + 0.5 - s2 + o), y = Math.floor(c.y + 0.5 - s2 - o);
      if (!inside(x, y) || own.has(idx(x, y))) continue;
      out.add(idx(x, y));
    }
    return [...out];
  };
  const tryPlace = (cells: { x: number; y: number; p: Placed }[]) => {
    if (!cells.every(cc => okCell(cc.x, cc.y))) return false;
    const H = heightOf(cells[0].p);
    // não pode nascer escondido atrás de algo bem mais alto
    if (cells.some(cc => shade[idx(cc.x, cc.y)] > 0 && H < shade[idx(cc.x, cc.y)] * 0.8)) return false;
    // e não pode esconder um obstáculo mais baixo que já esteja ali atrás
    const sh = H > 1.2 ? shadowOf(cells, H) : [];
    for (const c of sh) {
      const b = blocked.get(key(ox + (c % S), oy + ((c / S) | 0)));
      if (b && heightOf(b) < H * 0.8) return false;
    }
    cells.forEach(cc => blocked.set(key(ox + cc.x, oy + cc.y), cc.p));
    if (!connected(cells.length)) { cells.forEach(cc => blocked.delete(key(ox + cc.x, oy + cc.y))); return false; }
    freeCount -= cells.length;
    cells.forEach(cc => used.add(key(ox + cc.x, oy + cc.y)));
    for (const c of sh) shade[c] = Math.max(shade[c], H);
    return true;
  };
  const placeGroup = (x0: number, y0: number, x1: number, y1: number, tries = 30, back = false) => {
    if (!theme.groups.length) return;
    const grp = theme.groups[ri(0, theme.groups.length - 1)];
    const rot = Math.floor(rand() * 4) * Math.PI / 2;
    for (let t = 0; t < tries; t++) {
      const ax = back && rand() < 0.5 ? x0 + 1 : ri(x0 + 1, x1 - 2);
      const ay = back && ax !== x0 + 1 ? y0 + 1 : ri(y0 + 1, y1 - 2);
      if (tryPlace(grp.map(pc => ({ x: ax + pc.dx, y: ay + pc.dy, p: { modelo: pc.modelo, escala: pc.escala, rot } })))) return;
    }
  };

  // peças grandes que ocupam várias células (desenhadas uma vez, no centro); q = giro em 90°
  const placeSpecAt = (st: StructSpec, ax: number, ay: number, q: number) => {
    const rot = q * Math.PI / 2;
    const W = q % 2 ? st.h : st.w, H = q % 2 ? st.w : st.h;
    const c = Math.cos(rot), sn = Math.sin(rot);
    const offX = (st.cx * c + st.cz * sn) / 2, offY = (-st.cx * sn + st.cz * c) / 2;
    const at = { x: ox + ax + W / 2 - offX, y: oy + ay + H / 2 - offY };
    const cells: { x: number; y: number; p: Placed }[] = [];
    for (let dx = 0; dx < W; dx++) for (let dy = 0; dy < H; dy++)
      cells.push({ x: ax + dx, y: ay + dy, p: { modelo: st.modelo, escala: st.escala, rot, hide: dx + dy > 0, at, altura: st.altura, alto: st.alto } });
    return tryPlace(cells);
  };
  const dims = (st: StructSpec, q: number) => (q % 2 ? [st.h, st.w] : [st.w, st.h]);
  const pick = <T,>(a: T[]) => a[ri(0, a.length - 1)];
  const decorAt = (x: number, y: number, d: { modelo: string; escala: number }) =>
    decor.push({ x: ox + x + 0.5, y: oy + y + 0.5, rot: rand() * Math.PI * 2, modelo: d.modelo, escala: d.escala });
  const decor: Floor['decor'] = [];

  rooms.forEach((r, ri2) => {
    if (r.kind === 'pad') return;
    const w = r.x1 - r.x0, h = r.y1 - r.y0;
    const inRoom = (x: number, y: number) => isFloor(x, y) && roomOf[idx(x, y)] === ri2;
    // tochas nos cantos do fundo
    for (const [tx, ty] of [[r.x0 + 1, r.y0 + 1], [r.x0 + 1, r.y1 - 2], [r.x1 - 2, r.y0 + 1]]) {
      if (inRoom(tx, ty) && rand() < 0.75) tryPlace([{ x: tx, y: ty, p: { modelo: 'torch', escala: 1, rot: 0 } }]);
    }
    if (isBoss) return; // arena do chefão fica livre
    if (r.kind === 'fileiras' && theme.rowItems.length) {
      // fileiras alinhadas (lápides, estantes, árvores...), todas viradas para o mesmo lado
      const q = theme.rowItems[0].w >= theme.rowItems[0].h ? 0 : 1;
      const alongX = w >= h;
      let row = 0;
      for (let b = 1; b < (alongX ? h : w) - 1; b += (dims(theme.rowItems[0], q)[alongX ? 1 : 0]) + 1, row++) {
        const st = theme.rowItems[row % theme.rowItems.length];
        const [W, H] = dims(st, q);
        const step = (alongX ? W : H) + (theme.rowGap ?? 0);
        // cômodo amplo: as fileiras ficam nas duas pontas e o meio fica livre para andar e lutar
        const span = alongX ? h : w, len = alongX ? w : h;
        if (span >= 9 && Math.abs(b + (alongX ? H : W) / 2 - span / 2) < span * 0.2) continue;
        for (let a2 = 1; a2 + (alongX ? W : H) <= (alongX ? w : h) - 1; a2 += step) {
          if (len >= 9 && Math.abs(a2 + (alongX ? W : H) / 2 - len / 2) < 1.6) continue; // corredor no meio da fileira
          const ax = alongX ? r.x0 + a2 : r.x0 + b, ay = alongX ? r.y0 + b : r.y0 + a2;
          placeSpecAt(st, ax, ay, q);
        }
      }
    } else if (r.kind === 'centro' && (theme.centerItems.length || theme.structures.length)) {
      // uma peça principal no meio, com enfeites simétricos nos quatro cantos dela
      const st = pick(theme.centerItems.length ? theme.centerItems : theme.structures);
      const q = ri(0, 3);
      const [W, H] = dims(st, q);
      const ax = r.cx - Math.floor(W / 2), ay = r.cy - Math.floor(H / 2);
      if (placeSpecAt(st, ax, ay, q) && theme.cornerDecor.length) {
        const d = pick(theme.cornerDecor);
        for (const [dx, dy] of [[-1, -1], [W, -1], [-1, H], [W, H]]) if (inRoom(ax + dx, ay + dy) && !lane(ax + dx, ay + dy)) decorAt(ax + dx, ay + dy, d);
      }
      if (theme.statues.modelos.length) for (const [x, y] of [[r.x0 + 2, r.cy], [r.x1 - 3, r.cy]])
        if (inRoom(x, y)) tryPlace([{ x, y, p: { modelo: pick(theme.statues.modelos), escala: 1.15, rot: x < r.cx ? Math.PI / 2 : -Math.PI / 2, estatua: true } }]);
    } else if (r.kind === 'nave' && theme.column.modelo && w >= 7 && h >= 7) {
      // duas fileiras de colunas formando uma nave, peça principal no fundo
      const alongX = w >= h;
      const len = alongX ? w : h;
      for (let t = 2; t < len - 2; t += 2) for (const off of [1, -2]) {
        const x = alongX ? r.x0 + t : (off > 0 ? r.x0 + 1 : r.x1 - 2);
        const y = alongX ? (off > 0 ? r.y0 + 1 : r.y1 - 2) : r.y0 + t;
        if (inRoom(x, y)) tryPlace([{ x, y, p: { modelo: theme.column.modelo, escala: theme.column.escala, rot: 0, alto: theme.column.alto } }]);
      }
      if (theme.centerItems.length) { const st = pick(theme.centerItems); placeSpecAt(st, alongX ? r.x0 + 2 : r.cx - 1, alongX ? r.cy - 1 : r.y0 + 2, alongX ? 1 : 0); }
    } else if (r.kind === 'deposito') {
      // objetos encostados nas paredes do fundo
      const n = Math.max(2, Math.floor((w + h) / 5));
      for (let k = 0; k < n; k++) placeGroup(r.x0, r.y0, r.x1, r.y1, 30, true);
    } else {
      // arena: só colunas nos cantos
      if (theme.column.modelo) for (const [x, y] of [[r.x0 + 2, r.y0 + 2], [r.x1 - 3, r.y0 + 2], [r.x0 + 2, r.y1 - 3], [r.x1 - 3, r.y1 - 3]])
        if (inRoom(x, y)) tryPlace([{ x, y, p: { modelo: theme.column.modelo, escala: theme.column.escala, rot: 0, alto: theme.column.alto } }]);
    }
  });

  // ---------- paredes no fundo dos cômodos (lados que a câmera não encara) ----------
  const walls: Floor['walls'] = [];
  if (theme.borders.modelos.length) {
    const B = theme.borders;
    const stairCell = (x: number, y: number) => !isBoss && (dir === 'x' ? x === 0 && y >= c && y < c + STAIR_WIDTH : y === 0 && x >= c && x < c + STAIR_WIDTH);
    const pickWall = () => B.modelos[ri(0, B.modelos.length - 1)];
    const roomCell = (x: number, y: number) => isFloor(x, y) && roomOf[idx(x, y)] >= 0 && !corridor[idx(x, y)];
    const westEdge = (x: number, y: number) => roomCell(x, y) && !isFloor(x - 1, y) && !stairCell(x, y);
    const northEdge = (x: number, y: number) => roomCell(x, y) && !isFloor(x, y - 1) && !stairCell(x, y);
    // borda "oeste" (x-1 vazio): parede girada, em pares de células; sobra vira meia parede
    for (let x = 0; x < S; x++) for (let y = 0; y < S; y++) {
      if (!westEdge(x, y)) continue;
      if (y + 1 < S && westEdge(x, y + 1)) { walls.push({ x: ox + x, y: oy + y + 1, rot: Math.PI / 2, modelo: pickWall(), escala: B.escala }); y++; }
      else if (B.meia) walls.push({ x: ox + x, y: oy + y + 1, rot: Math.PI / 2, modelo: B.meia, escala: B.escala });
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (!northEdge(x, y)) continue;
      if (x + 1 < S && northEdge(x + 1, y)) { walls.push({ x: ox + x + 1, y: oy + y, rot: 0, modelo: pickWall(), escala: B.escala }); x++; }
      else if (B.meia) walls.push({ x: ox + x, y: oy + y, rot: 0, modelo: B.meia, escala: B.escala });
    }
    // canto onde as duas paredes se encontram
    if (B.canto) for (let x = 0; x < S; x++) for (let y = 0; y < S; y++) {
      if (westEdge(x, y) && northEdge(x, y)) walls.push({ x: ox + x, y: oy + y, rot: 0, modelo: B.canto, escala: 1, canto: true });
    }
  }

  // ---------- enfeites: só junto às bordas do fundo (organizados, não espalhados) ----------
  for (const d of theme.decor) {
    for (let x = 0; x < S; x++) for (let y = 0; y < S; y++) {
      if (!isFloor(x, y) || used.has(key(ox + x, oy + y)) || lane(x, y) || corridor[idx(x, y)]) continue;
      if (isFloor(x - 1, y) && isFloor(x, y - 1)) continue;
      if (rand() > d.chance * 2.5) continue;
      decor.push({ x: ox + x + 0.25 + rand() * 0.5, y: oy + y + 0.25 + rand() * 0.5, rot: rand() * Math.PI * 2, modelo: d.modelo, escala: d.escala });
    }
  }

  // ---------- armadilhas e puzzle ----------
  const pickIn = (r: Room | null, avoidLane: boolean): Cell | null => {
    for (let t = 0; t < 120; t++) {
      const x = r ? ri(r.x0, r.x1 - 1) : ri(0, S - 1), y = r ? ri(r.y0, r.y1 - 1) : ri(0, S - 1);
      const k = key(ox + x, oy + y);
      if (!isFloor(x, y) || used.has(k) || nearEntry(x, y) || shade[idx(x, y)] > 0) continue;
      if (r && roomOf[idx(x, y)] !== rooms.indexOf(r)) continue;
      if (avoidLane && lane(x, y)) continue;
      if (roomOf[idx(x, y)] >= 0 && rooms[roomOf[idx(x, y)]].kind === 'pad') continue;
      used.add(k);
      return { x: ox + x, y: oy + y };
    }
    return null;
  };
  const spikes: Floor['spikes'] = [];
  if (!isBoss) for (let n = 0; n < params.spikes; n++) {
    const c2 = pickIn(null, false);
    if (c2) spikes.push({ x: c2.x, y: c2.y, phase: rand() * 3 });
  }

  let puzzle: Floor['puzzle'] = null;
  if (!isBoss && params.puzzle) {
    const count = params.puzzle === 'sequence' ? 3 + Math.min(2, Math.floor(stage / 2)) : params.puzzle === 'targets' ? 3 : 4;
    // placas e cristais ficam espalhados em cômodos diferentes; runas e placas rápidas, num cômodo só
    const order = rooms.filter(r => r.kind !== 'pad').sort((a, b) => Math.hypot(a.cx + ox - entry.x, a.cy + oy - entry.y) - Math.hypot(b.cx + ox - entry.x, b.cy + oy - entry.y));
    const spread = params.puzzle === 'plates' || params.puzzle === 'targets';
    const one = order[ri(0, Math.min(2, order.length - 1))] ?? null;
    const cells: Cell[] = [];
    const tmpTargets: string[] = [];
    let extra: Cell[] | undefined;
    // objeto sólido do puzzle (braseiro, alavanca, grade, entulho): não pode fechar nenhum canto do andar
    const solidPick = (room: Room | null): Cell | null => {
      for (let t = 0; t < 12; t++) {
        const c2 = pickIn(t < 6 ? room : null, true);
        if (!c2) continue;
        const k = key(c2.x, c2.y);
        blocked.set(k, { modelo: 'alvo', escala: 1, rot: 0 });
        if (connected(1)) { freeCount -= 1; tmpTargets.push(k); return c2; }
        blocked.delete(k);
      }
      return null;
    };
    const far = order[order.length - 1] ?? one, near = order[Math.min(1, order.length - 1)] ?? one;
    const kind = params.puzzle;
    if (kind === 'braseiros') { for (let n = 0; n < 3; n++) { const c2 = solidPick(one); if (c2) cells.push(c2); } }
    else if (kind === 'dupla') { for (const r of [near, far]) { const c2 = pickIn(r, true) ?? pickIn(null, true); if (c2) cells.push(c2); } }
    else if (kind === 'alavanca') { const lever = solidPick(far), cage = solidPick(near); if (lever && cage) { cells.push(lever); extra = [cage]; } }
    else if (kind === 'parede') { const rub = solidPick(near), keg = pickIn(far, true); if (rub && keg) { cells.push(rub); extra = [keg]; } }
    else if (kind === 'bloco') {
      // placa e bloco no mesmo cômodo, com o retângulo entre os dois (e uma casa em volta) livre para manobrar
      const freeAt = (gx: number, gy: number) => isFloor(gx - ox, gy - oy) && !blocked.has(key(gx, gy)) && !spikes.some(q => q.x === gx && q.y === gy);
      const ice = themeOf(stage).name.startsWith('Abismo');
      for (let t = 0; t < 40 && !cells.length; t++) {
        const pl = pickIn(t < 25 ? one : null, true);
        if (!pl) continue;
        const dx = (rand() < 0.5 ? -1 : 1) * ri(2, 4), dy = ice ? 0 : (rand() < 0.5 ? -1 : 1) * ri(1, 3);
        const bx = pl.x + (ice && rand() < 0.5 ? 0 : dx), by = pl.y + (ice && bx === pl.x ? dx : dy);
        let ok = !used.has(key(bx, by));
        for (let x = Math.min(pl.x, bx) - 1; ok && x <= Math.max(pl.x, bx) + 1; x++) for (let y = Math.min(pl.y, by) - 1; y <= Math.max(pl.y, by) + 1; y++) if (!freeAt(x, y)) { ok = false; break; }
        if (!ok) { used.delete(key(pl.x, pl.y)); continue; }
        used.add(key(bx, by)); cells.push(pl); extra = [{ x: bx, y: by }];
      }
    }
    const isNew = kind === 'braseiros' || kind === 'dupla' || kind === 'alavanca' || kind === 'parede' || kind === 'bloco';
    const need = kind === 'braseiros' ? 3 : kind === 'dupla' ? 2 : 1;
    if (isNew && cells.length < need) cells.length = 0; // não coube: o andar fica sem puzzle
    for (let n = 0; n < (isNew ? 0 : count); n++) {
      const room = spread ? order[(n * 2 + 1) % order.length] : one;
      let c2: Cell | null = null;
      for (let t = 0; t < 12 && !c2; t++) {
        c2 = pickIn(t < 6 ? room : null, params.puzzle === 'targets');
        if (c2 && params.puzzle === 'targets') {
          // o cristal bloqueia a célula até ser quebrado: não pode fechar nenhum canto do andar
          const k = key(c2.x, c2.y);
          blocked.set(k, { modelo: 'alvo', escala: 1, rot: 0 });
          const ok = connected(1);
          blocked.delete(k);
          if (!ok) c2 = null;
          if (ok) { blocked.set(k, { modelo: 'alvo', escala: 1, rot: 0 }); freeCount -= 1; tmpTargets.push(k); }
        }
      }
      if (c2) cells.push(c2);
    }
    for (const k of tmpTargets) { blocked.delete(k); freeCount += 1; }
    puzzle = isNew && !cells.length ? null : { kind: params.puzzle, cells, ...(extra ? { extra } : {}) };
  }

  const cells: Cell[] = [];
  for (let x = 0; x < S; x++) for (let y = 0; y < S; y++) {
    if (isFloor(x, y) && !blocked.has(key(ox + x, oy + y))) cells.push({ x: ox + x, y: oy + y });
  }

  return {
    stage, index: i, isBoss: isBoss && !trainingMode, ox, oy, size: S, h: i * RISE, dir,
    rect: { x0: ox, y0: oy, x1: ox + S, y1: oy + S },
    stair, holes, blocked, walls, decor, spikes, puzzle, params, entry, cells,
    hidden: (x: number, y: number) => { const lx = Math.floor(x) - ox, ly = Math.floor(y) - oy; return inside(lx, ly) && shade[idx(lx, ly)] > 0; },
    rooms: rooms.map(r => ({ ...r, x0: r.x0 + ox, x1: r.x1 + ox, y0: r.y0 + oy, y1: r.y1 + oy, cx: r.cx + ox, cy: r.cy + oy })),
    lane: (x: number, y: number) => lane(Math.floor(x) - ox, Math.floor(y) - oy),
  };
}
export function isSolid(f: Floor, x: number, y: number) {
  const k = key(x, y);
  return inRect(f.rect, x, y) && !f.holes.has(k) && !f.blocked.has(k);
}

export function isTarget(f: Floor, x: number, y: number) {
  return f.puzzle?.kind === 'targets' && f.puzzle.cells.some(c => c.x === Math.floor(x) && c.y === Math.floor(y));
}

/** Pode pisar aqui, dado o andar atual e se a escada dele está aberta? */
export function walkable(floor: number, stairOpen: boolean, x: number, y: number, targetsAlive: Set<string>): boolean {
  const f = getFloor(floor);
  if (inRect(f.rect, x, y)) return isSolid(f, x, y) && !targetsAlive.has(key(x, y));
  if (stairOpen && f.stair) {
    if (inRect(f.stair, x, y)) return true;
    const n = getFloor(floor + 1);
    if (inRect(n.rect, x, y)) return isSolid(n, x, y);
  }
  return false;
}

export function canStand(test: (x: number, y: number) => boolean, x: number, y: number, r: number) {
  return test(x - r, y - r) && test(x + r, y - r) && test(x - r, y + r) && test(x + r, y + r);
}

/** Altura do chão em um ponto (unidades 3D). */
export function heightAt(floor: number, x: number, y: number): number {
  const f = getFloor(floor);
  if (f.stair && inRect(f.stair, x, y)) {
    const t = f.dir === 'x' ? (f.ox - x) / STAIR_GAP : (f.oy - y) / STAIR_GAP;
    return f.h + Math.max(0, Math.min(1, t)) * RISE;
  }
  if (f.stair) {
    const n = getFloor(floor + 1);
    if (inRect(n.rect, x, y)) return n.h;
  }
  return f.h;
}
