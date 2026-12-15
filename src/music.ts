// Trilha ambiente de masmorra gerada na hora (WebAudio): sem arquivos e sem direitos autorais.
// Zumbido grave, acordes menores lentos, sinos esparsos, gotas e vento, tudo com eco de caverna.
import { audioOut } from './sfx';

type Mood = 'menu' | 'dungeon' | 'boss';

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
// Ré menor: acordes (notas MIDI) e escala para os sinos
const CHORDS = [[50, 57, 62, 65], [46, 53, 58, 62], [43, 50, 55, 58], [45, 52, 57, 61], [50, 57, 62, 65], [41, 48, 53, 57], [43, 50, 55, 58], [45, 52, 57, 64]];
const BELLS = [74, 76, 77, 79, 81, 84, 86, 89];

let started = false;
let bus: GainNode, verb: ConvolverNode, dry: GainNode, wet: GainNode;
let droneF: BiquadFilterNode;
let windG: GainNode;
let mood: Mood = 'menu';
let next = { chord: 0, bell: 0, drip: 0 }, chordI = 0;

function impulse(c: AudioContext, secs: number) {
  const len = Math.floor(c.sampleRate * secs), b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  return b;
}

function voice(c: AudioContext, freq: number, t: number, dur: number, vol: number, type: OscillatorType, attack: number, to: AudioNode, detune = 0) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq; o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.setTargetAtTime(0.0001, t + dur - attack * 0.5, attack * 0.45);
  o.connect(g); g.connect(to);
  o.start(t); o.stop(t + dur + attack * 2);
}

function start() {
  const { ctx: c, out } = audioOut();
  bus = c.createGain(); bus.gain.value = 0; bus.connect(out);
  bus.gain.linearRampToValueAtTime(0.55, c.currentTime + 4);
  verb = c.createConvolver(); verb.buffer = impulse(c, 4.5);
  dry = c.createGain(); dry.gain.value = 0.55;
  wet = c.createGain(); wet.gain.value = 0.75;
  dry.connect(bus); verb.connect(wet); wet.connect(bus);

  // zumbido grave contínuo (Ré + Lá), com filtro que respira devagar
  droneF = c.createBiquadFilter(); droneF.type = 'lowpass'; droneF.frequency.value = 260; droneF.Q.value = 3;
  const dg = c.createGain(); dg.gain.value = 0.05;
  droneF.connect(dg); dg.connect(dry); dg.connect(verb);
  for (const [f, det] of [[NOTE(38), -6], [NOTE(38), 7], [NOTE(45), 0], [NOTE(26), 0]] as [number, number][]) {
    const o = c.createOscillator(); o.type = f < 50 ? 'sine' : 'sawtooth'; o.frequency.value = f; o.detune.value = det;
    o.connect(droneF); o.start();
  }
  const lfo = c.createOscillator(), lg = c.createGain();
  lfo.frequency.value = 0.05; lg.gain.value = 120; lfo.connect(lg); lg.connect(droneF.frequency); lfo.start();

  // vento de corredor: ruído filtrado que vai e volta
  const len = c.sampleRate * 4, nb = c.createBuffer(1, len, c.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;
  const ns = c.createBufferSource(); ns.buffer = nb; ns.loop = true;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.8;
  windG = c.createGain(); windG.gain.value = 0.012;
  const wl = c.createOscillator(), wlg = c.createGain(); wl.frequency.value = 0.07; wlg.gain.value = 260; wl.connect(wlg); wlg.connect(bp.frequency); wl.start();
  ns.connect(bp); bp.connect(windG); windG.connect(verb); windG.connect(dry); ns.start();

  next = { chord: c.currentTime + 0.5, bell: c.currentTime + 3, drip: c.currentTime + 5 };
  setInterval(tick, 200);
}

function tick() {
  const { ctx: c } = audioOut();
  const now = c.currentTime, ahead = now + 0.6;
  const tense = mood === 'boss', calm = mood === 'menu';
  while (next.chord < ahead) {
    const ch = CHORDS[chordI++ % CHORDS.length], len = tense ? 4 : 8;
    ch.forEach((n, i) => {
      voice(c, NOTE(n), next.chord + i * 0.04, len, (i === 0 ? 0.03 : 0.018), 'triangle', 2.2, verb, i % 2 ? 5 : -5);
      voice(c, NOTE(n + 12), next.chord + 0.1, len, 0.006, 'sine', 2.8, verb);
    });
    if (tense) voice(c, NOTE(ch[0] - 12), next.chord, 1.2, 0.05, 'sawtooth', 0.05, dry);
    next.chord += len;
  }
  while (next.bell < ahead) {
    const n = BELLS[Math.floor(Math.random() * BELLS.length)];
    const t = next.bell;
    voice(c, NOTE(n), t, 2.4, calm ? 0.035 : 0.025, 'sine', 0.008, verb);
    voice(c, NOTE(n) * 2.76, t, 0.9, 0.008, 'sine', 0.005, verb); // brilho metálico
    if (Math.random() < 0.35) voice(c, NOTE(n + (Math.random() < 0.5 ? -5 : 3)), t + 0.32, 2, 0.02, 'sine', 0.008, verb);
    next.bell += (calm ? 2.2 : 3) + Math.random() * 4;
  }
  while (next.drip < ahead) {
    const o = c.createOscillator(), g = c.createGain(), t = next.drip, f = 1400 + Math.random() * 900;
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.09);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g); g.connect(verb); g.connect(dry); o.start(t); o.stop(t + 0.2);
    next.drip += 4 + Math.random() * 9;
  }
}

/** Liga a trilha (precisa de um toque/clique do jogador antes, regra dos navegadores). */
export function startMusic() { if (!started) { started = true; start(); } }

/** Clima da trilha: menu (calmo), masmorra, chefão (mais tenso). */
export function setMood(m: Mood) {
  mood = m;
  if (!started) return;
  const { ctx: c } = audioOut();
  droneF.frequency.setTargetAtTime(m === 'boss' ? 520 : m === 'menu' ? 230 : 300, c.currentTime, 1.5);
  windG.gain.setTargetAtTime(m === 'menu' ? 0.008 : 0.016, c.currentTime, 2);
}
