// Buscar: palavra, pessoa ou lugar, ignorando acentos. Tudo no aparelho, sem falar com o servidor.

import { buscar, maisUsados } from '../calculos.js';
import { criar } from '../dom.js';
import { contar, dataLonga } from '../formatos.js';
import { quadroFoto } from '../pecas.js';

const POR_VEZ = 30;

export function telaBuscar(app) {
  let dados;
  let limite = POR_VEZ;
  const entrada = criar('input', {
    id: 'busca', type: 'search', placeholder: 'Palavra, pessoa ou lugar', autocomplete: 'off', enterkeyhint: 'search',
    oninput: () => { limite = POR_VEZ; desenhar(); },
    onkeydown: (evento) => { if (evento.key === 'Enter') entrada.blur(); },
  });
  const sugestoes = criar('div', { class: 'sugestoes' });
  const mensagem = criar('p', { class: 'mensagem', role: 'status' });
  const lista = criar('div', { class: 'resultados' });
  const mais = criar('button', { type: 'button', class: 'botao botao-vazado', onclick: () => { limite += POR_VEZ; desenhar(); } }, 'Mostrar mais');
  const elemento = criar('div', { class: 'busca' },
    criar('h1', { class: 'titulo' }, criar('label', { for: 'busca' }, 'Buscar memória')), entrada, sugestoes, mensagem, lista, mais);

  function desenhar() {
    const texto = entrada.value.trim();
    const achadas = buscar(dados.memorias, texto);
    sugestoes.replaceChildren(...(texto ? [] : maisUsados(dados.memorias, 6)).map((nome) => criar('button', {
      type: 'button', class: 'botao botao-vazado', onclick: () => { entrada.value = nome; limite = POR_VEZ; desenhar(); },
    }, nome)));
    if (!texto) mensagem.textContent = dados.memorias.length ? '' : 'Ainda não há memórias para buscar.';
    else mensagem.textContent = achadas.length ? contar(achadas.length, 'memória encontrada', 'memórias encontradas') : 'Nada encontrado. Tente outra palavra.';
    lista.replaceChildren(...achadas.slice(0, limite).map((m) => criar('button', {
      type: 'button', class: 'resultado', onclick: () => app.verMemoria(m.data),
    }, quadroFoto(m, { reduzida: true }), criar('span', {},
      criar('strong', {}, m.frase || 'Só a foto'), criar('small', {}, dataLonga(m.data)),
      criar('small', {}, [m.lugar, m.pessoas].filter(Boolean).join(', '))))));
    mais.hidden = achadas.length <= limite;
  }

  return { elemento, atualizar(novos) { dados = novos; desenhar(); } };
}
