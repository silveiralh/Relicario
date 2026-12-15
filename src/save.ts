// Tudo salvo só neste navegador (localStorage), sem login:
// recorde, perfil do mago (escola, ataques, maestria) e a jornada em andamento.
import { basicLevel, basicsOf, defaultBasic, SCHOOL_LIST, SchoolId } from './schools';
import type { GameState } from './state';
import { ClassId, CLASSES, CLASS_LIST, isClass, schoolFor } from './classes';

const KEY = 'magoquest.recorde.v1';
const PROFILE = 'magoquest.perfil.v1';
const RUN = 'magoquest.jornada.v1';

const read = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export interface Record_ { score: number; stage: number; floor: number; date: string }

export function loadBest(): Record_ | null { return read<Record_>(KEY); }

/** Salva se for recorde. Devolve true quando bateu o recorde anterior. */
export function submitScore(score: number, stage: number, floor: number): boolean {
  const best = loadBest();
  if (best && best.score >= score) return false;
  write(KEY, { score, stage, floor, date: new Date().toISOString() });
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
}

let profile: Profile = (() => {
  const p = read<Profile>(PROFILE);
  const base: Profile = { v: 1, school: 'arcano', basic: {}, mastery: {}, basicXp: {} };
  if (!p || p.v !== 1) return base;
  // escola ou classe em prévia não vale fora do modo prévia
  const school = SCHOOL_LIST.some(s => s.id === p.school) ? p.school : base.school;
  return { ...base, ...p, school, basic: { ...p.basic }, mastery: { ...p.mastery }, basicXp: { ...p.basicXp } };
})();

export const getProfile = () => profile;
export function saveProfile() { write(PROFILE, profile); }

export function setSchool(s: SchoolId) { profile.school = s; saveProfile(); }
export const getClass = (): ClassId => (isClass(profile.cls) && CLASS_LIST.some(c => c.id === profile.cls) ? profile.cls : 'mago');
export function setClass(c: ClassId) { profile.cls = c; profile.school = schoolFor(c, profile.school); saveProfile(); }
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

// ---------- jornada em andamento ----------
export interface SavedRun { v: 1; savedAt: string; at: 'map' | 'play'; timeCd: number; state: GameState }

export function saveRun(state: GameState, at: 'map' | 'play', timeCd: number) {
  if (state.player.dead) return;
  write(RUN, { v: 1, savedAt: new Date().toISOString(), at, timeCd, state } satisfies SavedRun);
}
export function loadRun(): SavedRun | null {
  const r = read<SavedRun>(RUN);
  if (!r || r.v !== 1 || !r.state?.player || r.state.player.dead) return null;
  if (!SCHOOL_LIST.some(s => s.id === r.state.player.school)) return null;
  return r;
}
export function clearRun() { try { localStorage.removeItem(RUN); } catch { /* modo privado */ } }
