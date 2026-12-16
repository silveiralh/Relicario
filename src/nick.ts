// Nome do jogador ("apelido") no jogo em dupla e no chat.
// O apelido mora no perfil (save.ts) e vem da conta quando a pessoa entra com o Google;
// aqui só se aplica a regra do chat (letras, números, 2 a 16) em quem escreve e em quem chega.
import * as save from './save';

export const NICK_MIN = 1;
export const NICK_MAX = save.NICK_MAX;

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
  return cleanNick(save.getNick());
}

export function setNick(v: string): string {
  const n = cleanNick(v);
  if (n) save.setNick(n);
  return n;
}

/** Texto de uma mensagem de chat: sem caracteres de controle, uma linha, até 120 letras. */
export const CHAT_MAX = 120;
export function cleanChat(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
}
