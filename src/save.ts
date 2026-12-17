// Tudo salvo só neste navegador (localStorage), sem login:
// recorde, perfil do mago (escola, ataques, maestria) e a jornada em andamento.
import { basicLevel, basicsOf, defaultBasic, SCHOOL_LIST, SchoolId } from './schools';
import type { GameState } from './state';
import { ClassId, CLASSES, CLASS_LIST, isClass, schoolFor } from './classes';
import { bossKey, heroesOfBoss, unlockStage } from './herois';
import { PREVIEW, THEMES } from './progression';

const KEY = 'magoquest.recorde.v1';
const PROFILE = 'magoquest.perfil.v1';
const RUN = 'magoquest.jornada.v1';

const read = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const RUN_END = 'magoquest.jornada.fim'; // quando a última jornada acabou (morte ou desistência)
const PROG = 'magoquest.progresso.v1'; // progresso permanente (não some quando a jornada acaba)
const SYNCED = new Set([KEY, PROFILE, RUN, RUN_END, PROG]);

/** Avisado sempre que algo do save muda (a nuvem usa para subir a cópia). */
let changed: (() => void) | null = null;
export function onSaveChange(cb: (() => void) | null) { changed = cb; }

// ---------- mapa novo no meio do ciclo (17/12) ----------
/**
 * A Cratera da Estrela Caída entrou como 2ª fase: toda fase salva por número (recorde, jornada,
 * progresso) a partir da 2ª anda uma casa. Os objetos migrados ganham m2 = 1 (migra uma vez só,
 * também os que chegam da nuvem ou de um código de exportar).
 */
const OLD_N = 9, CRATERA = 1;
export const shiftStage = (st: number) => { const c = Math.floor(st / OLD_N), i = st % OLD_N; return c * (OLD_N + 1) + (i >= CRATERA ? i + 1 : i); };
type M2 = { m2?: 1 };
function migrateBlobParts<T extends { recorde?: Record_ | null; jornada?: SavedRun | null; progresso?: Progress | null }>(b: T): T {
  const r = b.recorde as (Record_ & M2) | null | undefined;
  if (r && !r.m2) { r.stage = shiftStage(r.stage ?? 0); r.m2 = 1; }
  const j = b.jornada as (SavedRun & M2) | null | undefined;
  if (j?.state && !j.m2) {
    j.state.stage = shiftStage(j.state.stage ?? 0); j.m2 = 1;
    // presente: quem já passou da Cratera ganha o Núcleo Estelar (a Nova que tinha no Espaço)
    const rel = j.state.relics as string[] | undefined;
    if (rel && j.state.stage > CRATERA && !rel.includes('estelar')) rel.push('estelar');
  }
  const p = b.progresso as (Progress & M2) | null | undefined;
  if (p && !p.m2) { p.etapaMax = shiftStage(p.etapaMax ?? 0); p.fases = (p.fases ?? []).map(f => (f >= CRATERA ? f + 1 : f)); p.m2 = 1; }
  return b;
}
function migrateLocal() {
  const got = { recorde: read<Record_>(KEY), jornada: read<SavedRun>(RUN), progresso: read<Progress>(PROG) };
  const before = JSON.stringify(got);
  migrateBlobParts(got);
  if (JSON.stringify(got) === before) return;
  try {
    if (got.recorde) localStorage.setItem(KEY, JSON.stringify(got.recorde));
    if (got.jornada) localStorage.setItem(RUN, JSON.stringify(got.jornada));
    if (got.progresso) localStorage.setItem(PROG, JSON.stringify(got.progresso));
  } catch { /* sem espaço */ }
}

const write = (k: string, v: unknown) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { return false; }
  if (SYNCED.has(k)) changed?.();
  return true;
};

export interface Record_ { score: number; stage: number; floor: number; date: string; m2?: 1 }

migrateLocal();

export function loadBest(): Record_ | null { return read<Record_>(KEY); }

/** Salva se for recorde. Devolve true quando bateu o recorde anterior. */
export function submitScore(score: number, stage: number, floor: number): boolean {
  const best = loadBest();
  if (best && best.score >= score) return false;
  write(KEY, { score, stage, floor, date: new Date().toISOString(), m2: 1 });
  return true;
}

// ---------- perfil ----------
export interface Profile {
  v: 1;
  school: SchoolId; // última escola escolhida
  basic: Partial<Record<SchoolId, string>>; // ataque básico equipado em cada escola
  mastery: Partial<Record<SchoolId, number>>; // pontos de maestria de cada escola
  basicXp: Record<string, number>; // abates com cada ataque básico
  testUnlock?: boolean; // modo de teste: todos os ataques liberados
  seenHelp?: boolean;
  muted?: boolean;
  vol?: { music: number; sfx: number }; // volumes de 0 a 1
  cls?: ClassId; // última classe escolhida
  kits?: Partial<Record<ClassId, number[]>>; // golpes nas teclas 1, 2 e 3 de cada classe
  nick?: string; // apelido mostrado ao parceiro no jogo em dupla
  at?: string; // quando o perfil mudou pela última vez
  chefoes?: string[]; // fases cujo chefão já foi vencido alguma vez (nome do lugar): liberam heróis
  novos?: ClassId[]; // heróis liberados que o jogador ainda não abriu (marca "Novo")
  dicas?: string[]; // cards de dica já vistos (não aparecem de novo sozinhos)
  dicasOff?: boolean; // jogador desligou as dicas automáticas (o menu Dicas continua)
}

const loadProfile = (): Profile => {
  const p = read<Profile>(PROFILE);
  const base: Profile = { v: 1, school: 'arcano', basic: {}, mastery: {}, basicXp: {} };
  if (!p || p.v !== 1) return base;
  // escola ou classe em prévia não vale fora do modo prévia
  const school = SCHOOL_LIST.some(s => s.id === p.school) ? p.school : base.school;
  return { ...base, ...p, school, basic: { ...p.basic }, mastery: { ...p.mastery }, basicXp: { ...p.basicXp } };
};
let profile: Profile = loadProfile();

/** Quem já jogava antes dos heróis bloqueados: o recorde e a jornada salva mostram até onde chegou. */
function creditPastProgress(p: Profile) {
  const reach = Math.max(read<Record_>(KEY)?.stage ?? 0, read<SavedRun>(RUN)?.state?.stage ?? 0);
  if (reach <= 0) return;
  const got = new Set(p.chefoes ?? []);
  for (let k = 0; k < Math.min(reach, THEMES.length); k++) got.add(bossKey(k));
  p.chefoes = [...got];
}
creditPastProgress(profile);

export const getProfile = () => profile;
export function saveProfile() { profile.at = new Date().toISOString(); write(PROFILE, profile); }

export const NICK_MAX = 16;
export const cleanNick = (n: unknown) => (typeof n === 'string' ? n.replace(/[\u0000-\u001f<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, NICK_MAX) : '');
export const getNick = () => cleanNick(profile.nick);
export function setNick(n: string) { profile.nick = cleanNick(n) || undefined; saveProfile(); }

export function setSchool(s: SchoolId) { profile.school = s; saveProfile(); }
// ---------- heróis liberados por progresso ----------
/** Aberto desde o começo, liberado por um chefão vencido, ou tudo aberto na prévia/teste. */
export function isHeroOpen(c: ClassId): boolean {
  const i = unlockStage(c);
  return i == null || PREVIEW || !!profile.testUnlock || (profile.chefoes ?? []).includes(bossKey(i));
}
export const isHeroNew = (c: ClassId) => (profile.novos ?? []).includes(c);
export function seeHero(c: ClassId) { if (isHeroNew(c)) { profile.novos = profile.novos!.filter(x => x !== c); saveProfile(); } }
/** Marca o chefão da fase como vencido. Devolve os heróis que acabaram de ser liberados. */
export function beatBoss(stage: number): ClassId[] {
  const key = bossKey(stage);
  if ((profile.chefoes ?? []).includes(key)) return [];
  const before = heroesOfBoss(key).filter(isHeroOpen);
  profile.chefoes = [...(profile.chefoes ?? []), key];
  const fresh = heroesOfBoss(key).filter(c => !before.includes(c));
  if (fresh.length) profile.novos = [...new Set([...(profile.novos ?? []), ...fresh])];
  saveProfile();
  return fresh;
}

export const getClass = (): ClassId => (isClass(profile.cls) && CLASS_LIST.some(c => c.id === profile.cls) && isHeroOpen(profile.cls) ? profile.cls : 'mago');
export function setClass(c: ClassId) { if (!isHeroOpen(c)) return; profile.cls = c; profile.school = schoolFor(c, profile.school); saveProfile(); }
// cada classe tem as suas escolas: um perfil antigo pode ter uma escola que a classe não usa
profile.school = schoolFor(getClass(), profile.school);
export const kitSlots = (c: ClassId): number[] => {
  const k = profile.kits?.[c];
  return k && k.length === 3 && k.every(i => i >= 0 && i < CLASSES[c].moves.length) ? k : [...CLASSES[c].slots];
};
export function setKitSlots(c: ClassId, slots: number[]) { (profile.kits ??= {})[c] = slots; saveProfile(); }
export const mastery = (s: SchoolId) => profile.mastery[s] ?? 0;
export const isUnlocked = (s: SchoolId, id: string) => {
  const b = basicsOf(s).find(x => x.id === id);
  return !!b && (profile.testUnlock || mastery(s) >= b.unlock);
};
export function equippedBasic(s: SchoolId): string {
  const id = profile.basic[s];
  return id && isUnlocked(s, id) ? id : defaultBasic(s);
}
export function equipBasic(s: SchoolId, id: string) { if (isUnlocked(s, id)) { profile.basic[s] = id; saveProfile(); } }
export const basicXp = (id: string) => profile.basicXp[id] ?? 0;
export const basicLv = (id: string) => basicLevel(basicXp(id));

/** Soma maestria (abates e chefões). Devolve os ataques que acabaram de ser liberados. */
export function addMastery(s: SchoolId, basic: string, pts: number): string[] {
  const before = mastery(s);
  profile.mastery[s] = before + pts;
  profile.basicXp[basic] = basicXp(basic) + pts;
  saveProfile();
  if (profile.testUnlock) return [];
  return basicsOf(s).filter(b => b.unlock > before && b.unlock <= before + pts).map(b => b.id);
}

export function setTestUnlock(on: boolean) { profile.testUnlock = on; saveProfile(); }
export function setMutedPref(m: boolean) { profile.muted = m; saveProfile(); }
export function setVolumePref(v: { music: number; sfx: number }) { profile.vol = v; saveProfile(); }
export function setSeenHelp() { profile.seenHelp = true; saveProfile(); }
// ---------- cards de dica ----------
export const seenTip = (id: string) => (profile.dicas ?? []).includes(id);
export function markTips(ids: string[]) {
  const fresh = ids.filter(id => !seenTip(id));
  if (!fresh.length) return;
  profile.dicas = [...(profile.dicas ?? []), ...fresh];
  saveProfile();
}
export function resetTips() { profile.dicas = []; profile.dicasOff = false; saveProfile(); }
export const tipsOff = () => !!profile.dicasOff;
export function setTipsOff(off: boolean) { profile.dicasOff = off; saveProfile(); }

// ---------- progresso permanente ----------
/**
 * O que fica de uma jornada para outra (morreu, volta do zero, mas isto continua).
 * É o gancho para liberar heróis e atalhos: leia com getProgress() e escute com onProgress().
 * - etapaMax: maior etapa já alcançada (0 = só a primeira; 3 = já chegou na quarta)
 * - fases: índices das fases (em THEMES) cujo chefão já foi vencido pelo menos uma vez
 * - chefoes: chefões vencidos somando todas as jornadas
 * - jornadas: jornadas começadas; mortes: jornadas que acabaram sem vidas; quedas: vidas perdidas
 */
export interface Progress { v: 1; m2?: 1; etapaMax: number; fases: number[]; chefoes: number; jornadas: number; mortes: number; quedas: number; at?: string }

const emptyProgress = (): Progress => ({ v: 1, etapaMax: 0, fases: [], chefoes: 0, jornadas: 0, mortes: 0, quedas: 0, m2: 1 } as Progress);
const loadProgress = (): Progress => {
  const p = read<Progress>(PROG);
  return p && p.v === 1 ? { ...emptyProgress(), ...p, fases: [...(p.fases ?? [])] } : emptyProgress();
};
let progress = loadProgress();
const progListeners = new Set<(p: Progress) => void>();

export const getProgress = (): Readonly<Progress> => progress;
/** Avisa quando o progresso muda (ex.: a tela de heróis libera um herói novo). Devolve a função para parar de ouvir. */
export function onProgress(cb: (p: Progress) => void) { progListeners.add(cb); return () => progListeners.delete(cb); }
function bump(f: (p: Progress) => void) {
  f(progress);
  progress.at = new Date().toISOString();
  write(PROG, progress);
  for (const cb of progListeners) cb(progress);
}
export const progressRunStarted = () => bump(p => { p.jornadas++; });
export const progressStageReached = (stage: number) => { if (stage > progress.etapaMax) bump(p => { p.etapaMax = stage; }); };
export const progressBossBeaten = (themeIndex: number) => bump(p => { p.chefoes++; if (!p.fases.includes(themeIndex)) p.fases.push(themeIndex); });
export const progressLifeLost = () => bump(p => { p.quedas++; });
export const progressRunLost = () => bump(p => { p.mortes++; });

// ---------- jornada em andamento ----------
export interface SavedRun { v: 1; savedAt: string; at: 'map' | 'play'; timeCd: number; state: GameState }

export function saveRun(state: GameState, at: 'map' | 'play', timeCd: number) {
  if (state.player.dead) return;
  write(RUN, { v: 1, savedAt: new Date().toISOString(), at, timeCd, state, m2: 1 } satisfies SavedRun & M2);
}
export function loadRun(): SavedRun | null {
  const r = read<SavedRun>(RUN);
  if (!r || r.v !== 1 || !r.state?.player || r.state.player.dead) return null;
  if (!SCHOOL_LIST.some(s => s.id === r.state.player.school)) return null;
  return r;
}
export function clearRun() {
  try { localStorage.removeItem(RUN); } catch { /* modo privado */ }
  write(RUN_END, new Date().toISOString());
}

// ---------- cópia do save (nuvem e código de exportar) ----------
export interface SaveBlob { v: 1; perfil: Profile | null; recorde: Record_ | null; jornada: SavedRun | null; fim: string | null; progresso?: Progress | null }

export const snapshot = (): SaveBlob => ({ v: 1, perfil: read<Profile>(PROFILE), recorde: loadBest(), jornada: read<SavedRun>(RUN), fim: read<string>(RUN_END), progresso: read<Progress>(PROG) });

/** Progresso nunca diminui: fica o maior de cada número e a soma das fases vencidas. */
function mergeProgress(a?: Progress | null, b?: Progress | null): Progress | null {
  if (!a || a.v !== 1) return b && b.v === 1 ? b : null;
  if (!b || b.v !== 1) return a;
  const m = (k: 'etapaMax' | 'chefoes' | 'jornadas' | 'mortes' | 'quedas') => Math.max(a[k] ?? 0, b[k] ?? 0);
  return { v: 1, m2: 1, etapaMax: m('etapaMax'), chefoes: m('chefoes'), jornadas: m('jornadas'), mortes: m('mortes'), quedas: m('quedas'),
    fases: [...new Set([...(a.fases ?? []), ...(b.fases ?? [])])].sort((x, y) => x - y), at: later(a.at, b.at) ?? undefined };
}

const later = (a?: string | null, b?: string | null) => ((a ?? '') >= (b ?? '') ? a : b) ?? null;
const maxMap = (a: Record<string, number> = {}, b: Record<string, number> = {}) => {
  const o: Record<string, number> = { ...a };
  for (const [k, v] of Object.entries(b)) if (typeof v === 'number' && !(o[k] >= v)) o[k] = v;
  return o;
};

/** Junta dois saves sem perder progresso: maestria, XP e recorde ficam com o maior valor,
 * escolhas (classe, escola, golpes, volume, apelido) vêm do perfil mexido por último,
 * a jornada é a mais recente e some se alguma das cópias já viu essa jornada acabar. */
export function mergeBlobs(a: SaveBlob | null, b: SaveBlob | null): SaveBlob {
  if (a) migrateBlobParts(a);
  if (b) migrateBlobParts(b);
  if (!a || a.v !== 1) return b ?? snapshot();
  if (!b || b.v !== 1) return a;
  let perfil: Profile | null = a.perfil ?? b.perfil;
  if (a.perfil && b.perfil) {
    const [old, neu] = (a.perfil.at ?? '') >= (b.perfil.at ?? '') ? [b.perfil, a.perfil] : [a.perfil, b.perfil];
    perfil = {
      ...old, ...neu,
      mastery: maxMap(old.mastery as Record<string, number>, neu.mastery as Record<string, number>),
      basicXp: maxMap(old.basicXp, neu.basicXp),
      basic: { ...old.basic, ...neu.basic },
      kits: { ...old.kits, ...neu.kits },
      seenHelp: old.seenHelp || neu.seenHelp,
      // dica vista num aparelho fica vista no outro; "Ver de novo" zera só o perfil mais novo
      dicas: neu.dicas && !neu.dicas.length ? [] : [...new Set([...(old.dicas ?? []), ...(neu.dicas ?? [])])],
      testUnlock: old.testUnlock || neu.testUnlock,
      nick: neu.nick ?? old.nick,
      chefoes: [...new Set([...(old.chefoes ?? []), ...(neu.chefoes ?? [])])],
      // "Novo" segue o perfil mais recente, mais o que só a outra cópia liberou
      novos: [...new Set([...(neu.novos ?? []), ...(old.novos ?? []).filter(c => { const i = unlockStage(c); return i != null && !(neu.chefoes ?? []).includes(bossKey(i)); })])],
    };
  }
  const recorde = !a.recorde ? b.recorde : !b.recorde ? a.recorde : a.recorde.score >= b.recorde.score ? a.recorde : b.recorde;
  const fim = later(a.fim, b.fim);
  let jornada = !a.jornada ? b.jornada : !b.jornada ? a.jornada : a.jornada.savedAt >= b.jornada.savedAt ? a.jornada : b.jornada;
  if (jornada && fim && jornada.savedAt < fim) jornada = null;
  return { v: 1, perfil, recorde, jornada, fim, progresso: mergeProgress(a.progresso, b.progresso) };
}

export const sameBlob = (a: SaveBlob, b: SaveBlob) => JSON.stringify(a) === JSON.stringify(b);

/** Grava um save (vindo da nuvem ou de um código) neste navegador e recarrega o perfil. */
export function applyBlob(b: SaveBlob) {
  migrateBlobParts(b);
  const set = (k: string, v: unknown) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem espaço */ } };
  set(PROFILE, b.perfil); set(KEY, b.recorde); set(RUN, b.jornada); set(RUN_END, b.fim);
  if (b.progresso !== undefined) set(PROG, b.progresso);
  profile = loadProfile();
  creditPastProgress(profile);
  progress = loadProgress();
  for (const cb of progListeners) cb(progress);
  profile.school = schoolFor(getClass(), profile.school);
}

// código de exportar: JSON comprimido em gzip e escrito em base64 (cabe num bloco de notas)
const CODE_PREFIX = 'RELICARIO1-';
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (t: string) => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
async function pipe(data: Uint8Array, t: CompressionStream | DecompressionStream) {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(t));
  return new Uint8Array(await out.arrayBuffer());
}

export async function exportCode(): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(snapshot()));
  return CODE_PREFIX + b64(await pipe(json, new CompressionStream('gzip')));
}

/** Lê um código de save e junta com o deste navegador. Devolve false se o código não vale. */
export async function importCode(code: string): Promise<boolean> {
  const t = code.replace(/\s+/g, '');
  if (!t.startsWith(CODE_PREFIX)) return false;
  try {
    const raw = await pipe(unb64(t.slice(CODE_PREFIX.length)), new DecompressionStream('gzip'));
    const blob = JSON.parse(new TextDecoder().decode(raw)) as SaveBlob;
    if (!blob || blob.v !== 1) return false;
    applyBlob(mergeBlobs(snapshot(), blob));
    changed?.();
    return true;
  } catch { return false; }
}
