// Neste dia: a mesma data nos anos anteriores.

import { nesteDia, somarDias } from '../calculos.js';
import { criar } from '../dom.js';
import { contar, diaEMes } from '../formatos.js';
import { barraDeDias, botaoSeta, instantanea, linhaResumo } from '../pecas.js';

export function telaNesteDia(app) {
  let dados;
  let data = null;
  const titulo = criar('h1', { class: 'titulo' });
  const apoio = criar('p', { class: 'apoio' });
  const setaProximo = botaoSeta('proximo', 'Próximo dia', () => andar(1));
  const lista = criar('div', { class: 'lembrancas' });
  const elemento = criar('div', {},
    barraDeDias(titulo, apoio, botaoSeta('anterior', 'Dia anterior', () => andar(-1)), setaProximo), lista);

  function andar(passo) {
    const nova = somarDias(data ?? dados.hoje, passo);
    // Em hoje, volta a acompanhar a virada do dia.
    data = nova === dados.hoje ? null : nova;
    desenhar();
  }

  function desenhar() {
    const dia = data ?? dados.hoje;
    titulo.textContent = diaEMes(dia);
    apoio.textContent = data ? 'Nos anos anteriores' : 'O que aconteceu neste dia';
    setaProximo.disabled = !data;
    const achadas = nesteDia(dados.memorias, dia);
    lista.replaceChildren(...(achadas.length
      ? achadas.map(({ memoria, anos }) => criar('section', {},
        criar('h2', { class: 'secao' }, `Há ${contar(anos, 'ano', 'anos')}, em ${memoria.data.slice(0, 4)}`),
        criar('button', { type: 'button', class: 'abrir', onclick: () => app.verMemoria(memoria.data) }, instantanea(memoria)),
        linhaResumo(memoria)))
      : [criar('p', { class: 'mensagem' }, 'Nenhuma memória nesta data em anos anteriores. O que você guardar agora aparece aqui no ano que vem.')]));
  }

  return { elemento, atualizar(novos) { dados = novos; desenhar(); } };
}
