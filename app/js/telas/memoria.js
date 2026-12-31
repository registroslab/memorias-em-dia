// Uma memória aberta para ver, com setas para a anterior e a próxima.

import { vizinhas } from '../calculos.js';
import { criar } from '../dom.js';
import { diaEMes, semanaDe } from '../formatos.js';
import { barraDeDias, botaoSeta, botaoVoltar, instantanea, linhaResumo } from '../pecas.js';

export function telaMemoria(data, app) {
  const conteudo = criar('div');
  return {
    elemento: criar('div', { class: 'pagina-memoria' }, criar('div', { class: 'barra-voltar' }, botaoVoltar(app.voltar)), conteudo),
    existe: ({ porDia }) => porDia.has(data),
    atualizar({ memorias, porDia }) {
      const memoria = porDia.get(data);
      app.pintar(memoria.cor);
      const { anterior, proxima } = vizinhas(memorias, data);
      const seta = (nome, rotulo, destino) => {
        const botao = botaoSeta(nome, rotulo, () => app.trocarMemoria(destino));
        botao.disabled = !destino;
        return botao;
      };
      conteudo.replaceChildren(
        barraDeDias(criar('h1', { class: 'titulo' }, diaEMes(data)), criar('p', { class: 'apoio' }, `${semanaDe(data)}, ${data.slice(0, 4)}`),
          seta('anterior', 'Memória anterior', anterior), seta('proximo', 'Próxima memória', proxima)),
        instantanea(memoria), linhaResumo(memoria),
        criar('div', { class: 'botoes' },
          criar('button', { type: 'button', class: 'botao botao-perigo', onclick: () => app.apagarDia(memoria) }, 'Apagar'),
          criar('button', { type: 'button', class: 'botao', onclick: () => app.abrirDia(data) }, 'Editar')));
    },
  };
}
