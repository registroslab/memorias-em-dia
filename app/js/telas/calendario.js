// Calendário: um mês em miniaturas ou o ano em cores.

import { montarAno, montarMes, somarMeses } from '../calculos.js';
import { criar, manterFoco } from '../dom.js';
import { MESES, contar, dataLonga, maiuscula } from '../formatos.js';
import { barraDeDias, botaoSeta, quadroFoto } from '../pecas.js';

const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const nomeDoMes = (mes) => maiuscula(MESES[Number(mes.slice(5)) - 1]);

export function telaCalendario(app) {
  let dados;
  let mes = null;
  let porAno = false;
  const titulo = criar('h1', { class: 'titulo' });
  const apoio = criar('p', { class: 'apoio', role: 'status' });
  const setaProximo = botaoSeta('proximo', 'Avançar', () => andar(1));
  const botoes = [['Mês', false], ['Ano', true]].map(([texto, valor]) => criar('button', {
    type: 'button', onclick: () => { porAno = valor; desenhar(); },
  }, texto));
  const quadro = criar('div');
  const elemento = criar('div', { class: 'calendario' },
    barraDeDias(titulo, apoio, botaoSeta('anterior', 'Voltar', () => andar(-1)), setaProximo),
    criar('div', { class: 'opcoes', role: 'group', 'aria-label': 'Ver por' }, botoes), quadro);

  function andar(passo) {
    mes = somarMeses(mes, porAno ? passo * 12 : passo);
    const atual = dados.hoje.slice(0, 7);
    if (mes > atual) mes = atual;
    desenhar();
  }

  function desenhar() {
    const { porDia, hoje } = dados;
    const ano = mes.slice(0, 4);
    botoes.forEach((botao, i) => botao.setAttribute('aria-pressed', String(porAno === Boolean(i))));
    titulo.textContent = porAno ? ano : `${nomeDoMes(mes)} de ${ano}`;
    setaProximo.disabled = porAno ? ano >= hoje.slice(0, 4) : mes >= hoje.slice(0, 7);
    const resumo = porAno ? montarAno(porDia, ano, hoje) : montarMes(porDia, mes, hoje);
    apoio.textContent = `${resumo.feitos} de ${contar(resumo.passados, 'dia', 'dias')} com memória`;
    manterFoco(quadro, () => quadro.replaceChildren(porAno ? gradeDoAno(resumo) : gradeDoMes(resumo)));
  }

  function gradeDoMes({ vazios, dias }) {
    return criar('div', { class: 'grade-mes' },
      LETRAS.map((letra) => criar('span', { 'aria-hidden': 'true' }, letra)),
      Array.from({ length: vazios }, () => criar('span')),
      dias.map(({ data, dia, memoria, futuro }) => criar('button', {
        type: 'button',
        'data-foco': data,
        class: [memoria && 'feito', data === dados.hoje && 'hoje'].filter(Boolean).join(' ') || null,
        disabled: futuro,
        'aria-label': `${dataLonga(data)}${memoria ? `: ${memoria.frase || 'só a foto'}` : futuro ? '' : ': adicionar memória'}`,
        onclick: () => (memoria ? app.verMemoria(data) : app.abrirDia(data)),
      }, memoria?.foto_chave && quadroFoto(memoria, { reduzida: true }),
      memoria && !memoria.foto_chave && criar('em', { 'aria-hidden': 'true' }, memoria.frase),
      criar('b', {}, String(dia)))));
  }

  function gradeDoAno({ meses }) {
    return criar('div', { class: 'grade-ano' }, meses.map((m) => criar('button', {
      type: 'button',
      'data-foco': m.mes,
      disabled: !m.passados,
      'aria-label': `${nomeDoMes(m.mes)}: ${contar(m.feitos, 'dia', 'dias')} com memória`,
      onclick: () => { mes = m.mes; porAno = false; desenhar(); scrollTo(0, 0); },
    }, criar('strong', {}, nomeDoMes(m.mes)), criar('span', {},
      Array.from({ length: m.vazios }, () => criar('i', { class: 'fora' })),
      m.dias.map(({ memoria, futuro }) => {
        const dia = criar('i', { class: memoria ? 'feito' : futuro ? 'futuro' : null });
        if (memoria?.cor) dia.style.setProperty('--cor', memoria.cor);
        return dia;
      })))));
  }

  return {
    elemento,
    atualizar(novos) {
      dados = novos;
      mes ??= dados.hoje.slice(0, 7);
      desenhar();
    },
  };
}
