// Ícones de fantasia (game-icons.net, CC BY 3.0) renderizados como SVG inline.
// icon(): silhueta lisa na cor do texto (botões, textos do HUD).
// medal(): silhueta com brilho de cima para baixo, para os medalhões.
import { GAME_ICONS } from './data/gameIcons';

export type IconName = keyof typeof GAME_ICONS;

export function icon(name: string, size = 20, _stroke = 0) {
  const g = GAME_ICONS[name];
  if (!g) return '';
  return `<svg class="i" width="${size}" height="${size}" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true">${g[1]}</svg>`;
}

let gid = 0;
export function medal(name: string, size = 28) {
  const g = GAME_ICONS[name];
  if (!g) return '';
  const id = `mg${++gid}`;
  return `<svg class="i medal-ic" width="${size}" height="${size}" viewBox="0 0 512 512" aria-hidden="true">`
    + `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity=".78"/></linearGradient></defs>`
    + `<g fill="url(#${id})">${g[1]}</g></svg>`;
}
