// Montagem da tela. Texto entra sempre como texto, nunca como HTML.

const SVG = 'http://www.w3.org/2000/svg';

/** criar('button', { class: 'x', onclick: f }, 'texto', outroElemento). Atributo falso ou nulo é ignorado. */
export function criar(nome, atributos = {}, ...filhos) {
  const elemento = document.createElement(nome);
  for (const [chave, valor] of Object.entries(atributos)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (chave.startsWith('on')) elemento.addEventListener(chave.slice(2), valor);
    else elemento.setAttribute(chave, valor === true ? '' : valor);
  }
  elemento.append(...filhos.flat().filter((filho) => filho !== null && filho !== undefined && filho !== false && filho !== ''));
  return elemento;
}

export function criarSvg(desenho, atributos) {
  const svg = document.createElementNS(SVG, 'svg');
  const todos = { 'aria-hidden': 'true', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...atributos };
  for (const [nome, valor] of Object.entries(todos)) svg.setAttribute(nome, valor);
  const traco = document.createElementNS(SVG, 'path');
  traco.setAttribute('d', desenho);
  svg.append(traco);
  return svg;
}

/** Entrega um arquivo gerado no aparelho, pelos downloads do navegador. */
export function baixarArquivo(conteudo, nome) {
  const endereco = URL.createObjectURL(conteudo);
  const link = criar('a', { href: endereco, download: nome });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(endereco), 60000);
}

/** Redesenha parte da tela sem perder o foco do teclado: os botões são reconhecidos por data-foco. */
export function manterFoco(raiz, redesenhar) {
  const foco = raiz.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
  redesenhar();
  if (foco) raiz.querySelector(`[data-foco="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
}
