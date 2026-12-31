import test from 'node:test';
import assert from 'node:assert/strict';
import { buscar, dataValida, maisUsados, montarAno, montarMes, nesteDia, somarDias, somarMeses, vizinhas } from '../app/js/calculos.js';
import { aplicarAcao, dataDeHoje } from '../app/js/dados.js';
import { dataLonga, resumoDe, semanaDe } from '../app/js/formatos.js';
import { corDe } from '../app/js/imagem.js';

const m = (data, extra = {}) => ({ data, frase: '', humor: '', lugar: '', pessoas: '', foto_chave: '', cor: '', ...extra });
const mapa = (lista) => new Map(lista.map((x) => [x.data, x]));

test('dias e meses atravessam ano, bissexto e fim de mês', () => {
  assert.equal(somarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(somarDias('2028-02-28', 1), '2028-02-29');
  assert.equal(somarDias('2027-03-01', -1), '2027-02-28');
  assert.equal(somarMeses('2026-12', 1), '2027-01');
  assert.equal(somarMeses('2027-01', -13), '2025-12');
  assert.ok(dataValida('2028-02-29') && !dataValida('2027-02-29') && !dataValida('2027-13-01') && !dataValida(''));
});

test('hoje segue Fortaleza, e não o fuso do aparelho', () => {
  assert.equal(dataDeHoje(new Date('2027-01-01T02:59:00Z')), '2026-12-31');
  assert.equal(dataDeHoje(new Date('2027-01-01T03:00:00Z')), '2027-01-01');
  assert.equal(semanaDe('2027-01-01'), 'sexta-feira');
  assert.equal(dataLonga('2027-01-01'), '1 de janeiro de 2027');
});

test('mês: espaços antes do dia 1, futuros e contagem', () => {
  const mes = montarMes(mapa([m('2027-01-02')]), '2027-01', '2027-01-03');
  assert.equal(mes.vazios, 5);
  assert.equal(mes.dias.length, 31);
  assert.deepEqual([mes.feitos, mes.passados], [1, 3]);
  assert.ok(!mes.dias[2].futuro && mes.dias[3].futuro);
  const ano = montarAno(mapa([m('2027-01-02')]), '2027', '2027-01-03');
  assert.deepEqual([ano.meses.length, ano.feitos, ano.passados], [12, 1, 3]);
});

test('neste dia: só anos anteriores, com 29/02 só em ano bissexto', () => {
  const lista = [m('2024-02-29'), m('2025-01-05'), m('2026-01-05'), m('2027-01-05'), m('2028-01-05')];
  assert.deepEqual(nesteDia(lista, '2027-01-05').map((x) => x.anos), [1, 2]);
  assert.deepEqual(nesteDia(lista, '2028-02-29').map((x) => x.anos), [4]);
  assert.deepEqual(nesteDia(lista, '2027-02-28'), []);
});

test('busca ignora acento e maiúscula e exige todas as palavras', () => {
  const lista = [m('2026-01-01', { frase: 'Café na praça', pessoas: 'Ana, Beto' }), m('2026-01-02', { frase: 'Cafe', lugar: 'Praia' })];
  assert.deepEqual(buscar(lista, 'CAFE').map((x) => x.data), ['2026-01-02', '2026-01-01']);
  assert.deepEqual(buscar(lista, 'beto café').map((x) => x.data), ['2026-01-01']);
  assert.deepEqual(buscar(lista, '  '), []);
  assert.deepEqual(maisUsados([m('a', { pessoas: 'Ana, Beto' }), m('b', { pessoas: 'Ana', lugar: 'Praia' })], 2), ['Ana', 'Beto']);
});

test('vizinhas e resumo', () => {
  const lista = [m('2026-01-01'), m('2026-01-05'), m('2026-01-09')];
  assert.deepEqual(vizinhas(lista, '2026-01-05'), { anterior: '2026-01-01', proxima: '2026-01-09' });
  assert.deepEqual(vizinhas(lista, '2026-01-09'), { anterior: '2026-01-05', proxima: null });
  assert.equal(resumoDe({ humor: 0, lugar: '', pessoas: 'Ana' }), 'Ótimo · com Ana');
  assert.equal(resumoDe({ humor: '', lugar: '', pessoas: '' }), '');
});

test('guardar e apagar no aparelho não mudam os dados recebidos', () => {
  const antes = { memorias: [m('2026-01-05')], horario: 'h' };
  const depois = aplicarAcao(antes, { acao: 'guardar', dados: m('2026-01-01', { frase: 'x' }) });
  assert.deepEqual(depois.memorias.map((x) => x.data), ['2026-01-01', '2026-01-05']);
  assert.equal(antes.memorias.length, 1);
  assert.equal(aplicarAcao(depois, { acao: 'apagar', dados: { data: '2026-01-05' } }).memorias.length, 1);
});

test('a cor do dia puxa para a cor viva, e não para o cinza', () => {
  const pixels = new Uint8ClampedArray(4 * 37 * 10);
  for (let i = 0; i < 10; i++) pixels.set(i < 7 ? [128, 128, 128, 255] : [220, 30, 30, 255], i * 4 * 37);
  const [r, g] = [1, 3].map((i) => parseInt(corDe(pixels).slice(i, i + 2), 16));
  assert.ok(r > 180 && g < 70, corDe(pixels));
});
