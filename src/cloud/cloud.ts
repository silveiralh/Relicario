// Conta e save na nuvem (Firebase Auth + Firestore). O jogo continua gravando primeiro
// no localStorage; com a conta ligada, a mesma cópia sobe para saves/{uid} alguns
// segundos depois e, ao entrar noutro aparelho, as duas cópias são juntadas.
// O SDK do Firebase só é baixado quando alguém usa a conta.
import { FIREBASE_CONFIG } from './config';
import * as save from '../save';

export type CloudStatus = 'off' | 'out' | 'busy' | 'ok' | 'pending' | 'error';
export interface CloudState { status: CloudStatus; name: string; msg: string; firstLogin?: boolean }

const SIGNED = 'magoquest.conta'; // '1' = havia conta ligada neste navegador
const DIRTY = 'magoquest.conta.sujo'; // '1' = há mudança que ainda não subiu
const REDIR = 'magoquest.conta.redir'; // '1' = saiu para o login do Google e vai voltar
const PUSH_DELAY = 4000;
const MAX_BYTES = 900_000; // o documento do Firestore aceita até 1 MiB

export const cloudAvailable = () => !!FIREBASE_CONFIG;

type Sdk = Awaited<ReturnType<typeof loadSdk>>;
let sdk: Sdk | null = null;
let sdkP: Promise<Sdk> | null = null;
let state: CloudState = { status: cloudAvailable() ? 'out' : 'off', name: '', msg: '' };
const listeners = new Set<(s: CloudState) => void>();
let onRemote: (() => void) | null = null;
let timer = 0;

const flag = (k: string, on?: boolean) => {
  try { if (on === undefined) return localStorage.getItem(k) === '1'; if (on) localStorage.setItem(k, '1'); else localStorage.removeItem(k); } catch { /* */ }
  return false;
};
function set(p: Partial<CloudState>) { state = { ...state, ...p }; listeners.forEach(f => f(state)); }
export const cloudState = () => state;
export function watchCloud(f: (s: CloudState) => void) { listeners.add(f); return () => listeners.delete(f); }

async function loadSdk() {
  const [app, auth, fs] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore/lite')]);
  const a = app.initializeApp(FIREBASE_CONFIG!);
  const au = auth.getAuth(a);
  au.languageCode = 'pt-BR';
  return { auth, fs, au, db: fs.getFirestore(a) };
}
function ensureSdk() {
  if (!sdkP) {
    sdkP = loadSdk().then(s => {
      sdk = s;
      s.auth.onAuthStateChanged(s.au, u => { if (u) void signedIn(u); else signedOut(); });
      if (flag(REDIR)) {
        flag(REDIR, false);
        s.auth.getRedirectResult(s.au).then(r => { if (!r) set({ status: 'out', msg: 'O login não terminou. Tente de novo.' }); }).catch(e => {
          console.warn('[conta]', e);
          set({ status: 'out', msg: 'Não deu para entrar. Tente de novo.' });
        });
      }
      return s;
    });
  }
  return sdkP;
}

const docOf = (s: Sdk, uid: string) => s.fs.doc(s.db, 'saves', uid);

async function signedIn(u: { uid: string; displayName: string | null }) {
  flag(SIGNED, true);
  if (!save.getNick() && u.displayName) save.setNick(u.displayName.split(' ')[0]); // sugestão para a tela do apelido
  set({ status: 'busy', name: save.getNick() || u.displayName || 'Jogador', msg: 'Buscando o save da conta…' });
  save.onSaveChange(markDirty);
  try {
    const snap = await sdk!.fs.getDoc(docOf(sdk!, u.uid));
    const remote = snap.exists() ? (JSON.parse(snap.data().data as string) as save.SaveBlob) : null;
    const firstLogin = !snap.exists();
    const local = save.snapshot();
    const merged = save.mergeBlobs(local, remote);
    if (!save.sameBlob(merged, local)) { save.applyBlob(merged); onRemote?.(); }
    set({ name: save.getNick() || state.name, firstLogin });
    if (!remote || !save.sameBlob(merged, remote) || flag(DIRTY)) await push();
    else set({ status: 'ok', msg: 'Progresso salvo na conta' });
  } catch (e) {
    set({ status: 'error', msg: offline() ? 'Sem internet: o save sobe quando a conexão voltar' : 'Não foi possível ler o save da conta' });
    console.warn('[conta]', e);
  }
}
function signedOut() {
  save.onSaveChange(null);
  clearTimeout(timer);
  set({ status: cloudAvailable() ? 'out' : 'off', name: '', msg: '' });
}

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

function markDirty() {
  flag(DIRTY, true);
  if (state.status === 'ok') set({ status: 'pending', msg: 'Salvando na conta…' });
  clearTimeout(timer);
  timer = window.setTimeout(() => void push(), PUSH_DELAY);
}

async function push() {
  const u = sdk?.au.currentUser;
  if (!u) return;
  clearTimeout(timer);
  const data = JSON.stringify(save.snapshot());
  if (data.length > MAX_BYTES) { set({ status: 'error', msg: 'O save ficou grande demais para a conta' }); return; }
  if (offline()) { set({ status: 'pending', msg: 'Sem internet: o save sobe quando a conexão voltar' }); return; }
  set({ status: 'pending', msg: 'Salvando na conta…' });
  try {
    await sdk!.fs.setDoc(docOf(sdk!, u.uid), { data, nick: save.getNick(), at: sdk!.fs.serverTimestamp() });
    flag(DIRTY, false);
    set({ status: 'ok', msg: 'Progresso salvo na conta' });
  } catch (e) {
    set({ status: 'error', msg: 'Não foi possível salvar na conta agora' });
    console.warn('[conta]', e);
  }
}

/** Chamado na abertura do jogo. `refresh` redesenha o menu quando o save da conta muda algo. */
export function initCloud(refresh: () => void) {
  onRemote = refresh;
  if (!cloudAvailable()) return;
  window.addEventListener('online', () => { if (flag(DIRTY)) void push(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && flag(DIRTY)) void push(); });
  if (flag(SIGNED) || flag(REDIR)) { set({ status: 'busy', msg: 'Entrando na conta…' }); void ensureSdk(); }
}

/** Baixa o SDK antes do clique em "Entrar": a janela de login precisa abrir no próprio
 * toque, senão o navegador a bloqueia. */
export function preloadCloud() { if (cloudAvailable()) void ensureSdk().catch(() => {}); }

export async function signIn() {
  if (!cloudAvailable()) return;
  const loaded = sdk; // com o SDK já baixado, a janela abre dentro do toque
  set({ status: 'busy', msg: 'Abrindo o login do Google…' });
  try {
    const s = loaded ?? await ensureSdk();
    const provider = new s.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try { await s.auth.signInWithPopup(s.au, provider); }
    catch (e) {
      const code = (e as { code?: string }).code ?? '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        // sem janela de login: vai para a página do Google e volta (a abertura do jogo termina o login)
        flag(REDIR, true);
        await s.auth.signInWithRedirect(s.au, provider);
        return;
      }
      throw e;
    }
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    console.warn('[conta]', e);
    set({ status: 'out', msg: code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' ? '' : offline() ? 'Sem internet para entrar agora' : 'Não deu para entrar. Tente de novo.' });
  }
}

export async function signOut() {
  if (flag(DIRTY)) await push();
  flag(SIGNED, false);
  if (sdk) await sdk.auth.signOut(sdk.au);
}

/** Apaga o save da nuvem e a conta. O progresso deste navegador continua aqui. */
export async function deleteAccount(): Promise<boolean> {
  const s = sdk, u = s?.au.currentUser;
  if (!s || !u) return false;
  set({ status: 'busy', msg: 'Apagando a conta…' });
  save.onSaveChange(null);
  try {
    await s.fs.deleteDoc(docOf(s, u.uid));
    try { await s.auth.deleteUser(u); }
    catch (e) {
      if ((e as { code?: string }).code !== 'auth/requires-recent-login') throw e;
      await s.auth.reauthenticateWithPopup(u, new s.auth.GoogleAuthProvider());
      await s.auth.deleteUser(u);
    }
    flag(SIGNED, false); flag(DIRTY, false);
    return true;
  } catch (e) {
    console.warn('[conta]', e);
    save.onSaveChange(markDirty);
    set({ status: 'error', msg: 'Não deu para apagar agora. Tente de novo.' });
    return false;
  }
}

/** Salva o apelido e sobe na hora, se houver conta. */
export function renameNick(n: string) {
  save.setNick(n);
  if (state.status !== 'off' && state.status !== 'out') set({ name: save.getNick() || state.name, firstLogin: false });
}
