// Co-op para 2 magos, de graça e sem login: conexão direta entre os navegadores (WebRTC).
// O PeerJS só apresenta um navegador ao outro pelo código da sala (servidor público gratuito
// 0.peerjs.com); depois os dados vão direto de um para o outro.
import Peer, { DataConnection, PeerOptions } from 'peerjs';

const PREFIX = 'magoquest-v1-';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem letras que confundem (I, L, O, 0, 1)

export function randomCode(n = 5) {
  const a = new Uint32Array(n);
  crypto.getRandomValues(a);
  return Array.from(a, v => ALPHABET[v % ALPHABET.length]).join('');
}

export function cleanCode(s: string) {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

/** Servidor de apresentação: o público gratuito, ou outro via ?peer=host:porta (testes locais). */
function peerOptions(): PeerOptions {
  const q = new URLSearchParams(location.search).get('peer');
  if (!q) return { debug: 1 };
  const [host, port] = q.split(':');
  return { host, port: Number(port || 9000), path: '/', secure: location.protocol === 'https:' && host !== 'localhost', debug: 1 };
}

export type Msg = { t: string; [k: string]: unknown };

export class Coop {
  role: 'host' | 'guest';
  code: string;
  peer: Peer;
  conn: DataConnection | null = null;
  onMsg: (m: Msg) => void = () => {};
  onOpen: () => void = () => {};
  onClose: (why: string) => void = () => {};
  closed = false;
  ready = false;
  private timer = 0;
  /** bytes enviados (para medir o tráfego) */
  sent = 0;

  private constructor(role: 'host' | 'guest', code: string) {
    this.role = role;
    this.code = code;
    this.peer = new Peer(role === 'host' ? PREFIX + code : undefined as unknown as string, peerOptions());
  }

  /** Cria a sala e espera o segundo mago. ready recebe o código quando a sala está no ar. */
  static host(ready: (code: string) => void, fail: (why: string) => void): Coop {
    const c = new Coop('host', randomCode());
    c.peer.on('open', () => ready(c.code));
    c.peer.on('error', (e: { type?: string }) => {
      if (e.type === 'unavailable-id') { fail('Esse código de sala já existe. Tente criar de novo.'); return; }
      if (!c.conn) fail(describe(e));
    });
    c.peer.on('connection', conn => {
      if (c.conn) { conn.on('open', () => { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 500); }); return; }
      c.attach(conn);
    });
    return c;
  }

  /** Entra na sala de outra pessoa pelo código. */
  static join(code: string, fail: (why: string) => void): Coop {
    const c = new Coop('guest', cleanCode(code));
    c.timer = window.setTimeout(() => { if (!c.ready) { fail('Não achei essa sala. Confira o código e se a outra pessoa ainda está esperando.'); c.close(); } }, 15000);
    c.peer.on('open', () => {
      const conn = c.peer.connect(PREFIX + c.code, { reliable: true, serialization: 'json' });
      c.attach(conn);
    });
    c.peer.on('error', (e: { type?: string }) => {
      if (c.ready || c.closed) return;
      clearTimeout(c.timer);
      fail(e.type === 'peer-unavailable' ? 'Sala não encontrada. Confira o código.' : describe(e));
      c.close();
    });
    return c;
  }

  private attach(conn: DataConnection) {
    this.conn = conn;
    conn.on('open', () => { this.ready = true; clearTimeout(this.timer); this.onOpen(); });
    conn.on('data', d => this.onMsg(d as Msg));
    conn.on('close', () => this.lost('A conexão com o outro mago caiu.'));
    conn.on('error', () => this.lost('A conexão com o outro mago caiu.'));
    // navegador do outro sumiu sem avisar (aba fechada, celular bloqueado)
    const pc = conn.peerConnection;
    if (pc) pc.addEventListener('iceconnectionstatechange', () => {
      if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') this.lost('A conexão com o outro mago caiu.');
    });
  }

  private lost(why: string) {
    if (this.closed) return;
    this.closed = true;
    this.onClose(why);
    try { this.peer.destroy(); } catch { /* já fechado */ }
  }

  get open() { return !!this.conn?.open && !this.closed; }

  send(m: Msg) {
    if (!this.open) return;
    const txt = JSON.stringify(m, round);
    this.sent += txt.length;
    this.conn!.send(JSON.parse(txt));
  }

  close() {
    this.closed = true;
    try { this.conn?.send({ t: 'bye' }); } catch { /* ok */ }
    setTimeout(() => { try { this.peer.destroy(); } catch { /* ok */ } }, 200);
  }
}

/** Arredonda números para mandar menos bytes. */
function round(_k: string, v: unknown) {
  return typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v;
}

function describe(e: { type?: string }) {
  switch (e.type) {
    case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
      return 'Não consegui falar com o servidor de salas. Confira a internet e tente de novo.';
    case 'browser-incompatible': return 'Este navegador não aceita jogo em dupla.';
    default: return 'Algo deu errado ao montar a sala. Tente de novo.';
  }
}
