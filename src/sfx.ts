// Efeitos sonoros sintetizados (WebAudio): nenhum arquivo de áudio, nada com direitos autorais.
//
// Mixagem: música, efeitos e interface têm canais próprios, passam pelo mudo geral e por um
// limitador (compressor) para que muitos golpes ao mesmo tempo não estourem o som.
// Cada efeito pode vir com posição no mapa: o volume cai com a distância e o som vai para
// a esquerda/direita conforme o lado em que acontece. Cada escola de magia tem o próprio timbre.
import type { SchoolId } from './schools';

type Pos = { x: number; y: number } | undefined;

let ctx: AudioContext | null = null;
let out: GainNode | null = null; // mudo geral
let musicBus: GainNode, sfxBus: GainNode, uiBus: GainNode, verbIn: GainNode;
let noiseBuf: AudioBuffer;
let muted = false;
let vol = { music: 0.8, sfx: 0.9 };
let listener = { x: 0, y: 0, set: false };

const SFX_GAIN = 0.55, MUSIC_GAIN = 1, UI_GAIN = 0.5;

function ac() {
  if (!ctx) {
    ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.2;
    comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = muted ? 0 : 1; out.connect(comp);
    musicBus = ctx.createGain(); musicBus.gain.value = MUSIC_GAIN * vol.music; musicBus.connect(out);
    sfxBus = ctx.createGain(); sfxBus.gain.value = SFX_GAIN * vol.sfx; sfxBus.connect(out);
    uiBus = ctx.createGain(); uiBus.gain.value = UI_GAIN * vol.sfx; uiBus.connect(out);
    // eco curto de sala de pedra para os efeitos
    const verb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 1.4), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb.buffer = b;
    verbIn = ctx.createGain(); verbIn.gain.value = 1;
    const vOut = ctx.createGain(); vOut.gain.value = 0.35;
    verbIn.connect(verb); verb.connect(vOut); vOut.connect(sfxBus);
    // ruído branco reaproveitado por todos os efeitos (2 s)
    const nl = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, nl, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Contexto de áudio e canal da música (passa pelo mudo e pelo limitador). */
export function audioOut() { const c = ac(); return { ctx: c, out: musicBus }; }
export function setMuted(m: boolean) {
  muted = m;
  if (ctx && out) out.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05);
}
export const isMuted = () => muted;
/** Volumes de 0 a 1 da música e dos efeitos. */
export function setVolumes(v: Partial<typeof vol>) {
  vol = { ...vol, ...v };
  if (!ctx) return;
  const t = ctx.currentTime;
  musicBus.gain.setTargetAtTime(MUSIC_GAIN * vol.music, t, 0.05);
  sfxBus.gain.setTargetAtTime(SFX_GAIN * vol.sfx, t, 0.05);
  uiBus.gain.setTargetAtTime(UI_GAIN * vol.sfx, t, 0.05);
}
export const getVolumes = () => ({ ...vol });
/** Posição do jogador no mapa (para volume e lado dos sons). */
export function setListener(x: number, y: number) { listener = { x, y, set: true }; }

// ---------------------------------------------------------------- blocos de som

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** Controle de excesso: no máximo `max` sons iguais tocando e intervalo mínimo entre eles. */
const voices = new Map<string, number[]>();
const lastAt = new Map<string, number>();
function allow(key: string, max: number, gapMs: number) {
  const now = performance.now();
  const list = (voices.get(key) ?? []).filter(t => t > now);
  if (list.length >= max) return false;
  const last = lastAt.get(key);
  if (last !== undefined && now - last < gapMs) return false;
  lastAt.set(key, now);
  list.push(now + 220); voices.set(key, list);
  return true;
}

interface Bus { c: AudioContext; t: number; node: AudioNode; dist: number }

/** Abre um "evento" de som: ganho, lado (pan) e eco conforme a posição. null = longe demais ou mudo. */
function open(pos: Pos, gain = 1, verb = 0.25, ui = false): Bus | null {
  const c = ac();
  let g = gain, pan = 0, dist = 0;
  if (pos && listener.set) {
    const dx = pos.x - listener.x, dy = pos.y - listener.y;
    dist = Math.hypot(dx, dy);
    if (dist > 26) return null;
    g *= 1 / (1 + Math.max(0, dist - 3) / 6);
    pan = Math.max(-0.8, Math.min(0.8, (dx - dy) / 14)); // câmera isométrica: x-y aponta para a direita da tela
  }
  const eg = c.createGain(); eg.gain.value = g;
  let node: AudioNode = eg;
  if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; eg.connect(p); node = p; }
  node.connect(ui ? uiBus : sfxBus);
  const v = verb + Math.min(0.3, dist / 40);
  if (v > 0 && !ui) { const vg = c.createGain(); vg.gain.value = v; node.connect(vg); vg.connect(verbIn); }
  // a cadeia do evento se desfaz sozinha depois de alguns segundos
  setTimeout(() => { try { eg.disconnect(); node.disconnect(); } catch { /* já solto */ } }, 4000);
  return { c, t: c.currentTime + 0.005, node: eg, dist };
}

interface ToneOpt { f: number; to?: number; dur: number; vol: number; type?: OscillatorType; at?: number; att?: number; detune?: number; lp?: number; curve?: 'exp' | 'lin'; vib?: [number, number] }
function tone(b: Bus, o: ToneOpt) {
  const { c } = b, t = b.t + (o.at ?? 0), att = o.att ?? 0.006;
  const osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.detune) osc.detune.value = o.detune;
  if (o.to) {
    if (o.curve === 'lin') osc.frequency.linearRampToValueAtTime(o.to, t + o.dur);
    else osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t + o.dur);
  }
  if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + o.dur + 0.1); }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.vol, t + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  let src: AudioNode = osc;
  if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); src = f; }
  src.connect(g); g.connect(b.node);
  osc.start(t); osc.stop(t + o.dur + 0.05);
}

interface NoiseOpt { dur: number; vol: number; type?: BiquadFilterType; f: number; to?: number; q?: number; at?: number; att?: number; rate?: number }
function noise(b: Bus, o: NoiseOpt) {
  const { c } = b, t = b.t + (o.at ?? 0), att = o.att ?? 0.004;
  const src = c.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = o.rate ?? 1;
  const f = c.createBiquadFilter(); f.type = o.type ?? 'lowpass'; f.Q.value = o.q ?? 0.7;
  f.frequency.setValueAtTime(o.f, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.vol, t + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  src.connect(f); f.connect(g); g.connect(b.node);
  src.start(t, Math.random() * 1.5); src.stop(t + o.dur + 0.05);
}

/** Sino FM (cristal, gelo, tempo, moedas). */
function bell(b: Bus, f: number, dur: number, vol: number, at = 0, ratio = 3.5, depth = 2) {
  const { c } = b, t = b.t + at;
  const car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain();
  car.frequency.value = f; mod.frequency.value = f * ratio;
  mg.gain.setValueAtTime(f * depth, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + dur);
  mod.connect(mg); mg.connect(car.frequency);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  car.connect(g); g.connect(b.node);
  car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
}

/** Crepitar: estalinhos curtos espalhados no tempo (fogo, faíscas, gelo rachando). */
/**
 * Estalos (fogo, raio, gelo quebrando): um só ruído com o volume pulando em n estalos curtos.
 * Antes cada estalo criava 3 nós de áudio (até 40 por golpe); em luta isso era ~7% da CPU no celular.
 */
function crackle(b: Bus, n: number, span: number, vol: number, f: number, at = 0) {
  const { c } = b, t = b.t + at, dur = span + 0.03;
  const N = Math.max(16, Math.ceil(dur * 600)), curve = new Float32Array(N);
  for (let i = 0; i < n; i++) {
    const k = Math.floor((Math.random() * span / dur) * N), w = Math.max(1, Math.round(rnd(0.008, 0.025) / dur * N)), v = vol * rnd(0.4, 1);
    for (let j = 0; j < w && k + j < N; j++) curve[k + j] = Math.max(curve[k + j], v * (1 - j / w));
  }
  const src = c.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = rnd(0.8, 1.3);
  const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = 1.4; fl.frequency.value = f;
  const g = c.createGain(); g.gain.value = 0; g.gain.setValueCurveAtTime(curve, t, dur);
  src.connect(fl); fl.connect(g); g.connect(b.node);
  src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.02);
}

/** Bolha d'água: sino com o tom subindo rápido. */
function bubble(b: Bus, at: number, f = rnd(380, 900), vol = 0.12) {
  tone(b, { f, to: f * 2.4, dur: 0.07, vol, at, att: 0.004 });
}

/** Rasgo de ar (espadas, investidas, projéteis passando). */
function whoosh(b: Bus, dur: number, vol: number, f0: number, f1: number, at = 0) {
  noise(b, { dur, vol, type: 'bandpass', f: f0, to: f1, q: 1.4, at, att: dur * 0.4 });
}

/** Pancada grave (impacto no chão, corpo caindo, bumbo). */
function thump(b: Bus, vol: number, f = 120, dur = 0.25, at = 0) {
  tone(b, { f, to: 40, dur, vol, at, att: 0.003 });
  noise(b, { dur: dur * 0.5, vol: vol * 0.5, f: 500, at });
}

/** Choque elétrico: dente de serra com tom tremendo + chiado agudo. */
function zap(b: Bus, dur: number, vol: number, f = 180, at = 0) {
  const { c } = b, t = b.t + at;
  const o = c.createOscillator(), g = c.createGain(), hp = c.createBiquadFilter();
  o.type = 'sawtooth';
  const n = 24, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) curve[i] = f * rnd(0.5, 2.2);
  o.frequency.setValueCurveAtTime(curve, t, dur);
  hp.type = 'highpass'; hp.frequency.value = 700;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(hp); hp.connect(g); g.connect(b.node);
  o.start(t); o.stop(t + dur + 0.05);
  crackle(b, Math.round(dur * 60), dur, vol * 1.2, 5000, at);
}

/** Inchaço invertido (sombra, rebobinar): cresce devagar e corta seco. */
function swell(b: Bus, f: number, dur: number, vol: number, type: OscillatorType = 'sawtooth', lp = 600, at = 0) {
  const { c } = b, t = b.t + at;
  for (const d of [-14, 0, 11]) {
    const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = type; o.frequency.value = f; o.detune.value = d;
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(lp * 0.4, t); fl.frequency.exponentialRampToValueAtTime(lp, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol / 3, t + dur * 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);
    o.connect(fl); fl.connect(g); g.connect(b.node);
    o.start(t); o.stop(t + dur + 0.1);
  }
}

/** Sussurro: ruído com "vogais" (filtros de formante) mudando. */
function whisper(b: Bus, dur: number, vol: number, at = 0) {
  for (const [f0, f1] of [[700, 1200], [1100, 2300]]) noise(b, { dur, vol: vol / 2, type: 'bandpass', f: f0, to: f1, q: 9, at, att: dur * 0.4 });
}

// ---------------------------------------------------------------- magias por escola

const PENTA = [0, 3, 5, 7, 10, 12, 15];
const semi = (f: number, n: number) => f * Math.pow(2, n / 12);

/** Som de lançar a magia, com a "cara" de cada escola. tier = força (0 a 3). */
function castSchool(b: Bus, s: SchoolId, tier: number) {
  const k = 1 + tier * 0.15;
  switch (s) {
    case 'fogo': // labareda saindo: sopro grave + crepitar de brasa
      noise(b, { dur: 0.32, vol: 0.26 * k, type: 'bandpass', f: 380, to: 1500, q: 0.8, att: 0.05 });
      noise(b, { dur: 0.2, vol: 0.12, f: 260 });
      crackle(b, 10 + tier * 4, 0.35, 0.16, 2600);
      break;
    case 'gelo': // cristal se formando: sinos agudos + chiado gelado
      for (let i = 0; i < 3; i++) bell(b, semi(1568, pick(PENTA)), 0.35, 0.05, i * 0.03, 3.01, 1.2);
      noise(b, { dur: 0.22, vol: 0.1, type: 'highpass', f: 5000, to: 9000 });
      crackle(b, 5, 0.12, 0.12, 6000);
      break;
    case 'raio': // descarga elétrica seca
      zap(b, 0.12 + tier * 0.03, 0.12 * k, rnd(150, 230));
      tone(b, { f: 2400, to: 600, dur: 0.06, vol: 0.06, type: 'square' });
      break;
    case 'sombra': // vazio puxando: grave que cresce + sussurro
      swell(b, rnd(52, 60), 0.32, 0.13 * k, 'sawtooth', 500);
      whisper(b, 0.35, 0.1);
      break;
    case 'tempo': // tique-taque de relógio + sino dourado
      noise(b, { dur: 0.02, vol: 0.22, type: 'bandpass', f: 3200, q: 5, att: 0.001 });
      noise(b, { dur: 0.02, vol: 0.18, type: 'bandpass', f: 2100, q: 5, att: 0.001, at: 0.09 });
      bell(b, semi(880, pick([0, 7, 12])), 0.5, 0.06, 0.05, 2, 1.5);
      break;
    case 'agua': // jato: rajada molhada + bolhas
      noise(b, { dur: 0.25, vol: 0.14 * k, type: 'bandpass', f: 900, to: 2200, q: 1.2, att: 0.03 });
      for (let i = 0; i < 4; i++) bubble(b, 0.03 + i * rnd(0.03, 0.06), rnd(380, 900), 0.05);
      break;
    default: // arcano: brilho cristalino que sobe
      tone(b, { f: 660, to: 1320, dur: 0.16, vol: 0.08 * k, type: 'triangle' });
      tone(b, { f: 990, to: 1980, dur: 0.16, vol: 0.05, detune: 8, at: 0.02 });
      bell(b, semi(1760, pick(PENTA)), 0.3, 0.035, 0.05, 1.5, 1);
  }
}

/** Som do golpe da magia acertando. size = tamanho (0,5 a 2). */
function hitSchool(b: Bus, s: SchoolId, tier: number, size: number) {
  const k = Math.min(1.6, 0.8 + size * 0.3 + tier * 0.1);
  switch (s) {
    case 'fogo': // estouro com brasa
      thump(b, 0.22 * k, 90, 0.3);
      noise(b, { dur: 0.35, vol: 0.2 * k, f: 1800, to: 300 });
      crackle(b, 14, 0.4, 0.14, 2200, 0.03);
      break;
    case 'gelo': // gelo estilhaçando
      noise(b, { dur: 0.12, vol: 0.18 * k, type: 'highpass', f: 2500 });
      for (let i = 0; i < 4; i++) bell(b, rnd(2400, 5200), rnd(0.08, 0.2), 0.05, i * rnd(0.01, 0.04), 2.7, 1.5);
      crackle(b, 8, 0.1, 0.2, 7000);
      break;
    case 'raio': // estalo de choque
      zap(b, 0.07, 0.1 * k, rnd(220, 320));
      noise(b, { dur: 0.05, vol: 0.2, type: 'highpass', f: 3000 });
      break;
    case 'sombra': // golpe abafado e úmido
      thump(b, 0.2 * k, 70, 0.35);
      noise(b, { dur: 0.25, vol: 0.12, type: 'bandpass', f: 400, to: 160, q: 3 });
      break;
    case 'tempo': // engrenagem travando
      noise(b, { dur: 0.03, vol: 0.2, type: 'bandpass', f: 2600, q: 6, att: 0.001 });
      bell(b, semi(660, pick([0, 5, 7])), 0.35, 0.09 * k, 0.01, 1.41, 2.5);
      thump(b, 0.08, 180, 0.1);
      break;
    case 'agua': // splash
      noise(b, { dur: 0.25, vol: 0.2 * k, type: 'bandpass', f: 1800, to: 700, q: 0.9 });
      for (let i = 0; i < 3; i++) bubble(b, 0.02 + i * 0.04, rnd(500, 1100), 0.08);
      break;
    default: // arcano: tilintar de cristal + toque
      noise(b, { dur: 0.05, vol: 0.18 * k, f: 3000 });
      bell(b, semi(1320, pick(PENTA)), 0.22, 0.08 * k, 0, 2.01, 1.2);
  }
}

/** Nova (Espaço) de cada escola: versão grande e com eco. */
function novaSchool(b: Bus, s: SchoolId) {
  thump(b, 0.4, 100, 0.6);
  noise(b, { dur: 0.7, vol: 0.25, type: 'bandpass', f: 300, to: 2400, q: 0.7, att: 0.08 });
  switch (s) {
    case 'fogo': crackle(b, 40, 0.8, 0.18, 2400); noise(b, { dur: 0.9, vol: 0.2, f: 900, to: 200 }); break;
    case 'gelo': for (let i = 0; i < 8; i++) bell(b, rnd(1800, 5000), 0.5, 0.04, i * 0.04, 3.01, 1.4); crackle(b, 20, 0.4, 0.15, 7000); break;
    case 'raio': zap(b, 0.45, 0.14, 150); zap(b, 0.25, 0.1, 260, 0.15); break;
    case 'sombra': swell(b, 40, 0.5, 0.3, 'sawtooth', 700); whisper(b, 0.8, 0.22, 0.1); break;
    case 'tempo': for (let i = 0; i < 6; i++) noise(b, { dur: 0.02, vol: 0.2, type: 'bandpass', f: i % 2 ? 2100 : 3200, q: 5, at: i * 0.08, att: 0.001 }); bell(b, 440, 1.2, 0.08, 0.05, 2, 1.6); break;
    case 'agua': for (let i = 0; i < 10; i++) bubble(b, i * 0.04, rnd(300, 1000), 0.1); noise(b, { dur: 0.6, vol: 0.2, type: 'bandpass', f: 1200, to: 500 }); break;
    default: [0, 4, 7, 12].forEach((n, i) => bell(b, semi(880, n), 0.6, 0.05, i * 0.05, 2.01, 1));
  }
}

// ---------------------------------------------------------------- API usada pelo jogo

export const spellSfx = {
  cast(school: SchoolId, tier = 0, pos?: Pos) {
    if (!allow('cast' + school, 3, 45)) return;
    const b = open(pos, 1, 0.15); if (b) castSchool(b, school, tier);
  },
  hit(school: SchoolId, tier = 0, size = 1, pos?: Pos, small = false) {
    if (!allow('hit' + school, small ? 2 : 4, small ? 70 : 35)) return;
    const b = open(pos, small ? 0.55 : 1, 0.2); if (b) hitSchool(b, school, tier, size);
  },
  nova(school: SchoolId, pos?: Pos) {
    const b = open(pos, 1.1, 0.5); if (b) novaSchool(b, school);
  },
  chain(school: SchoolId, pos?: Pos) {
    if (!allow('chain', 2, 80)) return;
    const b = open(pos, 0.9, 0.2); if (b) { zap(b, 0.18, 0.1, 200); if (school !== 'raio') hitSchool(b, school, 0, 0.6); }
  },
};

/** Golpes de classe (armas, investidas, escudo...). */
export const moveSfx = {
  start(mtype: string, school: SchoolId, pos?: Pos) {
    if (!allow('mv' + mtype, 3, 50)) return;
    const b = open(pos, 1, 0.15); if (!b) return;
    switch (mtype) {
      case 'slash': whoosh(b, 0.18, 0.3, 900, 3200); break;
      case 'spin': whoosh(b, 0.35, 0.28, 600, 2600); whoosh(b, 0.25, 0.2, 2600, 800, 0.18); break;
      case 'dash': case 'dodge': whoosh(b, 0.25, 0.25, 400, 1800); noise(b, { dur: 0.15, vol: 0.08, f: 300 }); break;
      case 'slam': whoosh(b, 0.3, 0.18, 300, 900); break;
      case 'arrow': case 'rain': tone(b, { f: 180, to: 90, dur: 0.12, vol: 0.18, type: 'triangle' }); whoosh(b, 0.15, 0.18, 2500, 5000, 0.02); break;
      case 'throw': whoosh(b, 0.14, 0.2, 1800, 4200); break;
      case 'shield': thump(b, 0.2, 200, 0.15); bell(b, 520, 0.4, 0.06, 0.01, 1.41, 2); break;
      case 'summon': swell(b, 65, 0.4, 0.2, 'sawtooth', 500); whisper(b, 0.4, 0.14); break;
      case 'turret': thump(b, 0.18, 160, 0.15); bell(b, 990, 0.25, 0.04, 0.05, 3, 1); break;
      case 'bomb': tone(b, { f: 300, to: 500, dur: 0.15, vol: 0.08, type: 'triangle' }); break;
      case 'heal': break; // o som da cura vem no evento 'heal'
      default: castSchool(b, school, 1);
    }
  },
  hit(mtype: string, school: SchoolId, pos?: Pos) {
    if (!allow('mh' + mtype, 3, 50)) return;
    const b = open(pos, 1, 0.25); if (!b) return;
    if (mtype === 'slam' || mtype === 'nova') { thump(b, 0.45, 90, 0.5); noise(b, { dur: 0.5, vol: 0.2, f: 900, to: 150 }); crackle(b, 10, 0.3, 0.1, 1200); }
    else if (mtype === 'slash' || mtype === 'spin' || mtype === 'dash') weaponHit(b);
    else hitSchool(b, school, 1, 1);
  },
};

/** Lâmina acertando carne/armadura. */
function weaponHit(b: Bus) {
  thump(b, 0.25, 150, 0.12);
  noise(b, { dur: 0.08, vol: 0.2, type: 'bandpass', f: 2500, q: 1.5 });
  if (Math.random() < 0.5) bell(b, rnd(1800, 2600), 0.12, 0.03, 0, 1.41, 3); // clang de metal às vezes
}

export const sfx = {
  unlock() { ac(); },
  /** Lançamento genérico (sem escola conhecida). */
  cast(pos?: Pos) { spellSfx.cast('arcano', 0, pos); },
  hit(pos?: Pos) {
    if (!allow('hit', 4, 35)) return;
    const b = open(pos, 0.9, 0.2); if (b) weaponHit(b);
  },
  kill(kind?: string, pos?: Pos) {
    if (!allow('kill', 4, 40)) return;
    const big = kind === 'boss';
    const b = open(pos, big ? 1.3 : 0.9, big ? 0.7 : 0.25); if (!b) return;
    if (big) {
      thump(b, 0.45, 70, 1.2); noise(b, { dur: 1.6, vol: 0.25, f: 1400, to: 80 });
      [0, 3, 7, 12, 15].forEach((n, i) => bell(b, semi(392, n), 1.4, 0.06, 0.2 + i * 0.09, 2.01, 1));
      return;
    }
    // corpo desmanchando em pó: baque + chiado que some + ossos caindo
    thump(b, 0.22, kind === 'warrior' ? 90 : 130, 0.3);
    noise(b, { dur: 0.4, vol: 0.14, type: 'bandpass', f: 1600, to: 400, q: 0.8 });
    for (let i = 0; i < 4; i++) noise(b, { dur: 0.03, vol: 0.1, type: 'bandpass', f: rnd(1200, 2400), q: 6, at: 0.08 + i * rnd(0.03, 0.07), att: 0.001 });
    tone(b, { f: 520, to: 180, dur: 0.25, vol: 0.04, type: 'triangle', at: 0.02 });
  },
  hurt() {
    if (!allow('hurt', 1, 120)) return;
    const b = open(undefined, 1, 0.1); if (!b) return;
    thump(b, 0.3, 110, 0.2);
    tone(b, { f: 220, to: 110, dur: 0.18, vol: 0.12, type: 'sawtooth', lp: 900 });
    noise(b, { dur: 0.12, vol: 0.12, type: 'bandpass', f: 900, q: 1 });
  },
  pickup(pos?: Pos) {
    if (!allow('pickup', 3, 40)) return;
    const b = open(pos, 0.8, 0.3); if (!b) return;
    const f = semi(1760, pick(PENTA));
    bell(b, f, 0.25, 0.08, 0, 3.01, 0.8);
    bell(b, f * 1.5, 0.2, 0.05, 0.05, 3.01, 0.8);
  },
  nova(school: SchoolId = 'arcano', pos?: Pos) { spellSfx.nova(school, pos); },
  enemyCast(pos?: Pos) {
    if (!allow('ecast', 2, 120)) return;
    const b = open(pos, 0.6, 0.3); if (!b) return;
    tone(b, { f: 330, to: 220, dur: 0.25, vol: 0.12, type: 'triangle', vib: [9, 20] });
    whisper(b, 0.2, 0.12);
  },
  stair() {
    const b = open(undefined, 0.9, 0.5); if (!b) return;
    noise(b, { dur: 0.9, vol: 0.18, f: 300, to: 120, att: 0.1 }); // pedra arrastando
    [0, 4, 7, 12].forEach((n, i) => bell(b, semi(523, n), 0.8, 0.05, 0.3 + i * 0.1, 2.01, 1));
  },
  rewind() {
    const b = open(undefined, 1, 0.6); if (!b) return;
    tone(b, { f: 1400, to: 200, dur: 1.0, vol: 0.08, vib: [14, 60] });
    swell(b, 110, 0.9, 0.14, 'triangle', 2000);
    for (let i = 0; i < 10; i++) noise(b, { dur: 0.02, vol: 0.14, type: 'bandpass', f: i % 2 ? 2100 : 3200, q: 5, at: i * (0.1 - i * 0.006), att: 0.001 });
  },
  heartbeat() {
    const b = open(undefined, 1, 0); if (!b) return;
    thump(b, 0.3, 70, 0.18); thump(b, 0.2, 62, 0.16, 0.22);
  },
  death() {
    const b = open(undefined, 1, 0.8); if (!b) return;
    [0, -1, -5, -12].forEach((n, i) => tone(b, { f: semi(294, n), dur: 1.6, vol: 0.06, type: 'triangle', at: i * 0.18, att: 0.05, lp: 1400 }));
    thump(b, 0.5, 60, 1); noise(b, { dur: 1.4, vol: 0.12, f: 600, to: 80 });
  },
};

/** Sons da interface (passar o mouse, clicar, trocar de escola). */
export const uiSfx = {
  hover() { if (!ctx || !allow('uih', 1, 40)) return; const b = open(undefined, 1, 0, true); if (b) bell(b, 2093, 0.06, 0.03, 0, 2, 0.3); },
  click() {
    const b = open(undefined, 1, 0, true); if (!b) return;
    noise(b, { dur: 0.03, vol: 0.2, type: 'bandpass', f: 2200, q: 2, att: 0.001 }); // clique de pedra/madeira
    tone(b, { f: 520, to: 700, dur: 0.08, vol: 0.06, type: 'triangle' });
  },
  swap() {
    const b = open(undefined, 1, 0, true); if (!b) return;
    whoosh(b, 0.4, 0.12, 400, 2200);
    [0, 7, 12].forEach((n, i) => bell(b, semi(784, n), 0.4, 0.04, 0.08 + i * 0.06, 2.01, 1));
  },
  equip() {
    const b = open(undefined, 1, 0, true); if (!b) return;
    thump(b, 0.12, 220, 0.08); bell(b, 988, 0.3, 0.05, 0.04, 1.41, 2);
  },
};

export const sfx2 = {
  block(pos?: Pos) {
    if (!allow('block', 2, 60)) return;
    const b = open(pos, 1, 0.3); if (!b) return;
    bell(b, rnd(700, 900), 0.4, 0.08, 0, 1.41, 3); noise(b, { dur: 0.06, vol: 0.18, type: 'highpass', f: 2000 });
  },
  blink(pos?: Pos) {
    if (!allow('blink', 2, 60)) return;
    const b = open(pos, 1, 0.3); if (!b) return;
    whoosh(b, 0.25, 0.22, 3000, 500); tone(b, { f: 400, to: 1600, dur: 0.18, vol: 0.05 });
  },
  freeze() {
    const b = open(undefined, 1, 0.5); if (!b) return;
    noise(b, { dur: 0.6, vol: 0.2, type: 'highpass', f: 3000, to: 8000, att: 0.05 });
    for (let i = 0; i < 10; i++) bell(b, rnd(1800, 5000), 0.5, 0.04, i * 0.05, 3.01, 1.4);
    crackle(b, 30, 0.6, 0.16, 6500);
    thump(b, 0.2, 90, 0.4, 0.35);
  },
  meteor(pos?: Pos) {
    if (!allow('meteor', 3, 50)) return;
    const b = open(pos, 1.1, 0.4); if (!b) return;
    thump(b, 0.5, 80, 0.6);
    noise(b, { dur: 0.7, vol: 0.28, f: 1400, to: 120 });
    crackle(b, 18, 0.5, 0.14, 1800, 0.05);
  },
  plate() { const b = open(undefined, 1, 0.4); if (!b) return; thump(b, 0.18, 140, 0.15); bell(b, 660, 0.35, 0.05, 0.02, 2.01, 1); },
  fail() { const b = open(undefined, 1, 0.3); if (!b) return; tone(b, { f: 220, to: 150, dur: 0.35, vol: 0.08, type: 'square', lp: 900 }); tone(b, { f: 233, to: 155, dur: 0.35, vol: 0.06, type: 'square', lp: 900 }); },
  solved() { const b = open(undefined, 1, 0.5); if (!b) return; [0, 4, 7, 12].forEach((n, i) => bell(b, semi(660, n), 0.5, 0.06, i * 0.09, 2.01, 1)); },
  /** Relíquia/tesouro: brilho mágico ascendente. */
  relic() { const b = open(undefined, 1, 0.6); if (!b) return; [0, 4, 7, 11, 14, 19].forEach((n, i) => bell(b, semi(523, n), 0.9, 0.05, i * 0.08, 2.01, 1.2)); swell(b, 131, 0.8, 0.08, 'triangle', 1500); },
  /** Baú abrindo: madeira rangendo + moedas e brilho. */
  chest(pos?: Pos) {
    const b = open(pos, 1, 0.4); if (!b) return;
    tone(b, { f: 90, to: 140, dur: 0.35, vol: 0.12, type: 'sawtooth', lp: 500, vib: [28, 25] });
    thump(b, 0.2, 120, 0.15, 0.3);
    for (let i = 0; i < 9; i++) bell(b, rnd(2200, 4200), 0.18, 0.035, 0.35 + i * rnd(0.03, 0.06), 1.41, 2.5);
    [0, 4, 7, 12].forEach((n, i) => bell(b, semi(784, n), 0.6, 0.04, 0.4 + i * 0.07, 2.01, 1));
  },
  /** Cura: brilho suave e arejado (sempre o mesmo, combina com o verde). */
  heal(pos?: Pos) {
    if (!allow('heal', 1, 200)) return;
    const b = open(pos, 1, 0.5); if (!b) return;
    [0, 5, 9, 12].forEach((n, i) => tone(b, { f: semi(523, n), dur: 0.7, vol: 0.05, at: i * 0.07, att: 0.08, vib: [5, 4] }));
    noise(b, { dur: 0.6, vol: 0.06, type: 'highpass', f: 6000, att: 0.2 });
  },
  boss() {
    const b = open(undefined, 1.2, 0.8); if (!b) return;
    // trompa grave + tambores
    tone(b, { f: 73, dur: 1.6, vol: 0.12, type: 'sawtooth', att: 0.15, lp: 500 });
    tone(b, { f: 110, dur: 1.6, vol: 0.08, type: 'sawtooth', att: 0.2, lp: 600, detune: 6 });
    [0, 0.35, 0.55, 1.0].forEach(t => thump(b, 0.32, 70, 0.4, t));
  },
  /** Aprimoramento/nível: fanfarra curta. */
  upgrade() { const b = open(undefined, 1, 0.4); if (!b) return; [0, 7, 12].forEach((n, i) => tone(b, { f: semi(523, n), dur: 0.35, vol: 0.07, type: 'triangle', at: i * 0.08 })); bell(b, 2093, 0.5, 0.04, 0.24, 2.01, 1); },
  /** Corrente da âncora (Porto). */
  anchor(pos?: Pos) { const b = open(pos, 1, 0.4); if (!b) return; for (let i = 0; i < 6; i++) bell(b, rnd(900, 1500), 0.12, 0.04, i * 0.04, 1.41, 3); thump(b, 0.2, 80, 0.4, 0.2); },
  /** Engrenagem (Mina). */
  gear(pos?: Pos) { const b = open(pos, 1, 0.3); if (!b) return; for (let i = 0; i < 8; i++) noise(b, { dur: 0.02, vol: 0.14, type: 'bandpass', f: 1800, q: 4, at: i * 0.05, att: 0.001 }); thump(b, 0.2, 110, 0.2); },
  /** Raízes rompendo o chão: madeira estalando + terra. */
  roots(pos?: Pos) {
    if (!allow('roots', 3, 60)) return;
    const b = open(pos, 0.9, 0.3); if (!b) return;
    thump(b, 0.25, 90, 0.3);
    noise(b, { dur: 0.3, vol: 0.12, f: 700, to: 200 });
    for (let i = 0; i < 5; i++) noise(b, { dur: 0.025, vol: 0.12, type: 'bandpass', f: rnd(500, 1100), q: 5, at: i * rnd(0.02, 0.05), att: 0.001 });
  },
  /** Fantasma (Véu Espectral). */
  ghost(pos?: Pos) { const b = open(pos, 1, 0.6); if (!b) return; tone(b, { f: 600, to: 300, dur: 0.8, vol: 0.05, vib: [6, 30], att: 0.2 }); whisper(b, 0.7, 0.12); },
};
