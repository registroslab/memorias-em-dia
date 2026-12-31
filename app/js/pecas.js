// Peças usadas por mais de uma tela.

import { criar, criarSvg } from './dom.js';
import { colocarFoto } from './fotos.js';
import { resumoDe } from './formatos.js';

const TRACOS = {
  anterior: 'M15 5l-7 7 7 7',
  proximo: 'M9 5l7 7-7 7',
  camera: 'M3.5 8h4.3l1.7-2.8h5L16.2 8h4.3v11.5h-17zM12 10.3a3.3 3.3 0 1 0 0 6.6a3.3 3.3 0 0 0 0-6.6',
};
export const icone = (nome) => criarSvg(TRACOS[nome], { width: 24, height: 24 });

/** Botão só com a seta. `rotulo` é lido em voz alta. */
export function botaoSeta(nome, rotulo, aoTocar) {
  return criar('button', { type: 'button', class: 'botao botao-vazado seta', 'aria-label': rotulo, onclick: aoTocar }, icone(nome));
}

/** Título com uma seta de cada lado. */
export function barraDeDias(titulo, apoio, anterior, proximo) {
  return criar('div', { class: 'barra-dias' }, anterior, criar('div', {}, titulo, apoio), proximo);
}

/** Quadro da foto. Sem foto, mostra a câmera. `reduzida` pede só a miniatura. */
export function quadroFoto(memoria, { reduzida = false } = {}) {
  const quadro = criar('span', { class: 'quadro' }, icone('camera'));
  if (memoria?.foto_chave) colocarFoto(quadro, memoria.foto_chave, reduzida);
  return quadro;
}

/** A foto com a frase embaixo, como uma foto instantânea. Sem foto, só a frase. */
export function instantanea(memoria) {
  return criar('div', { class: 'instantanea' }, memoria.foto_chave && quadroFoto(memoria), criar('span', { class: 'legenda' }, memoria.frase));
}

export const linhaResumo = (memoria) => criar('p', { class: 'resumo-dia' }, resumoDe(memoria));

/** Pergunta antes de algo difícil de desfazer. Devolve uma promessa com true ou false. */
export function confirmar(texto, acao) {
  return new Promise((resolver) => {
    const janela = criar('dialog', { class: 'confirmacao', 'aria-label': 'Confirmação' },
      criar('p', {}, texto),
      criar('div', { class: 'botoes' },
        criar('button', { type: 'button', class: 'botao botao-vazado', onclick: () => janela.close('nao') }, 'Cancelar'),
        criar('button', { type: 'button', class: 'botao botao-perigo', onclick: () => janela.close('sim') }, acao)));
    janela.addEventListener('close', () => {
      janela.remove();
      resolver(janela.returnValue === 'sim');
    });
    document.body.append(janela);
    janela.showModal();
  });
}

export function botaoVoltar(aoVoltar, texto = 'Voltar') {
  return criar('button', { type: 'button', class: 'botao botao-vazado voltar', onclick: aoVoltar }, icone('anterior'), texto);
}
