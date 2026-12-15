// Nome do jogador ("nick") no jogo em dupla e no chat.
// Ponto ÚNICO do código para o nome: hoje fica só no navegador (localStorage); quando existir
// uma conta de verdade, basta trocar getNick/setNick para ler e gravar o nome da conta.

const KEY = 'mq-nick';
export const NICK_MIN = 2;
export const NICK_MAX = 16;

/**
 * Limpa um nick (digitado aqui ou vindo do outro navegador, que nunca é confiável):
 * só letras (com acento), números, espaço e . _ -; espaços repetidos viram um; corta no máximo.
 * Devolve '' se não sobrar um nome válido.
 */
export function cleanNick(v: unknown): string {
  if (typeof v !== 'string') return '';
  const s = v.normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, NICK_MAX).trim();
  return s.length >= NICK_MIN ? s : '';
}

export function getNick(): string {
  try { return cleanNick(localStorage.getItem(KEY)); } catch { return ''; }
}

export function setNick(v: string): string {
  const n = cleanNick(v);
  if (n) try { localStorage.setItem(KEY, n); } catch { /* navegador sem armazenamento: vale só nesta visita */ }
  return n;
}

/** Texto de uma mensagem de chat: sem caracteres de controle, uma linha, até 120 letras. */
export const CHAT_MAX = 120;
export function cleanChat(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
}
