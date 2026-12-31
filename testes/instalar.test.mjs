// Instalação no editor e cópia semanal da planilha.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarApi } from './apoio/simulador.mjs';

const criados = (api, tipo) => [...api.estado.arquivos.values()].filter((a) => a[tipo]);

test('instalar cria tudo uma vez e mostra o código só na primeira', () => {
  const api = criarApi({ instalada: false });
  api.executar('instalar()');
  const acesso = api.estado.propriedades.ACESSO_TOKEN;
  assert.match(acesso, /^[0-9a-f]{64}$/);
  assert.equal(api.estado.registros.filter((r) => r.includes(acesso)).length, 1);
  api.estado.registros.length = 0;
  api.executar('instalar()');
  api.executar('diagnosticar()');
  assert.equal(api.estado.propriedades.ACESSO_TOKEN, acesso);
  assert.equal(criados(api, 'planilha').length, 1);
  assert.deepEqual(criados(api, 'pasta').map((p) => p.nome), ['Memórias em Dia', 'Memórias em Dia: cópias da planilha']);
  assert.equal(api.estado.gatilhos.length, 1);
  assert.doesNotMatch(api.estado.registros.join(), new RegExp(`${acesso}|arq\\d`));
  assert.deepEqual(JSON.parse(api.contexto.doPost({ postData: { contents: JSON.stringify({ acesso, acao: 'carregar' }) } })).dados.memorias, []);
});

test('o diagnóstico acusa a pasta das fotos compartilhada', () => {
  const api = criarApi();
  api.executar('DriveApp.Access.PRIVATE = "outro"');
  assert.throws(() => api.executar('diagnosticar()'), /1 erro/);
});

test('cópia: guarda as 8 últimas e não toca em outro arquivo', () => {
  const api = criarApi();
  for (let i = 0; i < 10; i++) api.executar('copiarPlanilhaSemanal()');
  assert.deepEqual(criados(api, 'copia').map((c) => c.lixo), [true, true, true, ...Array(8).fill(false)]);
  assert.ok(criados(api, 'planilha').concat(criados(api, 'pasta')).every((a) => !a.lixo));
});
