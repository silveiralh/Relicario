/**
 * Atualiza um trecho da interface sem recriar o que não mudou.
 *
 * Trocar `innerHTML` inteiro a cada clique recria todos os elementos: as animações de entrada
 * tocam de novo (a lista "pisca"), a rolagem volta ao topo e as transições de CSS não acontecem,
 * porque o elemento é sempre novo. Aqui o HTML novo é comparado com o atual e só os nós
 * diferentes são trocados; os iguais ficam, com seus atributos atualizados.
 */
export function morph(host: Element, html: string) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  morphChildren(host, tpl.content);
}

const keyOf = (n: Node) => {
  if (!(n instanceof Element)) return null;
  const d = n.getAttribute('id') ?? n.getAttribute('data-i') ?? n.getAttribute('data-cl') ?? n.getAttribute('data-id')
    ?? n.getAttribute('data-tab') ?? n.getAttribute('data-mv') ?? n.getAttribute('data-slot') ?? n.getAttribute('data-r');
  return d === null ? null : `${n.tagName}#${d}`;
};

function sameKind(a: Node, b: Node) {
  if (a.nodeType !== b.nodeType) return false;
  if (!(a instanceof Element) || !(b instanceof Element)) return true;
  return a.tagName === b.tagName && keyOf(a) === keyOf(b);
}

function morphChildren(cur: Node, next: Node) {
  const want = Array.from(next.childNodes);
  let i = 0;
  for (; i < want.length; i++) {
    const n = want[i];
    const c = cur.childNodes[i];
    if (!c) { cur.appendChild(n); continue; }
    if (!sameKind(c, n)) { cur.replaceChild(n, c); continue; }
    morphNode(c, n);
  }
  while (cur.childNodes.length > want.length) cur.removeChild(cur.lastChild!);
}

function morphNode(c: Node, n: Node) {
  if (c.nodeType === Node.TEXT_NODE || c.nodeType === Node.COMMENT_NODE) {
    if (c.nodeValue !== n.nodeValue) c.nodeValue = n.nodeValue;
    return;
  }
  const a = c as Element, b = n as Element;
  if (a.isEqualNode(b)) return;
  for (const at of Array.from(a.attributes)) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
  for (const at of Array.from(b.attributes)) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  if (a instanceof HTMLInputElement) a.checked = (b as HTMLInputElement).hasAttribute('checked');
  morphChildren(a, b);
}

/** Respeita "reduzir movimento" do sistema nas animações feitas por código. */
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/**
 * Barra de vida/progresso: a largura fica fixa e o preenchimento é uma escala horizontal,
 * que o navegador anima sem recalcular o layout da página a cada quadro.
 */
export function fill(el: Element | null | undefined, frac: number) {
  if (!el) return;
  const v = `scaleX(${Math.max(0, Math.min(1, frac)).toFixed(3)})`;
  const st = (el as HTMLElement).style;
  if (st.transform !== v) st.transform = v;
}

/** Pulso de "pronto" (recarga terminou): cresce um pouco e volta. */
export function pulse(el: Element) {
  if (calm?.matches || !(el as HTMLElement).animate) return;
  (el as HTMLElement).animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)', offset: .4 }, { transform: 'scale(1)' }],
    { duration: 240, easing: 'cubic-bezier(.2, .7, .2, 1)' });
}
