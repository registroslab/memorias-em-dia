import test from 'node:test';
import assert from 'node:assert/strict';
import { criarApi } from './apoio/simulador.mjs';

const JPG = (texto) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(texto)]).toString('base64');
const dia = (extra = {}) => ({ data: '2026-01-05', frase: 'Dia bom', humor: 0, lugar: 'Praia', pessoas: 'Ana', foto_chave: '', cor: '', ...extra });
const comFoto = (chave, nome, extra) => dia({ foto_chave: chave, cor: '#112233', foto: JPG(nome), mini: JPG(`m${nome}`), ...extra });
const A = crypto.randomUUID();
const B = crypto.randomUUID();
const certo = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r.dados; };
const codigo = (r) => r.erro?.codigo;
const memorias = (api) => certo(api.chamar('carregar', {})).memorias;
const jpgs = (api) => [...api.estado.arquivos.values()].filter((a) => a.nome.endsWith('.jpg')).map((a) => [a.nome, a.lixo]);
const linhas = (api) => api.estado.abas.Memorias.celulas.slice(1).filter((l) => l?.[0]);

test('sem o código certo nada responde', () => {
  const api = criarApi();
  assert.equal(codigo(api.chamar('carregar', {}, 'errado')), 'ACESSO_NEGADO');
  assert.equal(codigo(api.chamar('carregar', {}, '')), 'ACESSO_NEGADO');
  api.estado.propriedades.ACESSO_TOKEN = '';
  assert.equal(codigo(api.chamar('carregar', {}, '')), 'ACESSO_NEGADO');
  assert.equal(codigo(criarApi().chamar('constructor', {})), 'DADOS_INVALIDOS');
});

test('guarda, edita e repete sem duplicar a linha', () => {
  const api = criarApi();
  certo(api.chamar('guardar', dia()));
  certo(api.chamar('guardar', dia()));
  certo(api.chamar('guardar', dia({ frase: '=SOMA(1)', humor: '' })));
  assert.equal(linhas(api).length, 1);
  assert.deepEqual(memorias(api), [{ data: '2026-01-05', frase: '=SOMA(1)', humor: '', lugar: 'Praia', pessoas: 'Ana', foto_chave: '', cor: '' }]);
});

test('humor 0 e datas voltam como foram', () => {
  const api = criarApi();
  certo(api.chamar('guardar', dia({ data: '2025-12-31' })));
  const [m] = memorias(api);
  assert.equal(m.humor, 0);
  assert.equal(m.data, '2025-12-31');
});

test('recusa data futura ou inexistente, texto longo e dia vazio', () => {
  const api = criarApi();
  for (const extra of [{ data: '2999-01-01' }, { data: '2026-02-30' }, { data: '05/01/2026' }, { frase: 'x'.repeat(141) }, { humor: 5 }, { humor: '1' },
    { frase: ' ' }, { frase: null }, { foto_chave: 'x' }, { foto_chave: A, cor: 'red' }]) {
    assert.equal(codigo(api.chamar('guardar', dia(extra))), 'DADOS_INVALIDOS', JSON.stringify(extra));
  }
  assert.equal(codigo(api.chamar('guardar', comFoto(A, 'x', { foto: 'PHN2Zz4=' }))), 'DADOS_INVALIDOS');
  assert.equal(linhas(api).length, 0);
});

test('a foto fica em ano/mês e volta pela API, sem mostrar o ID do Drive', () => {
  for (const semConjunto of [false, true]) {
    const api = criarApi({ semConjunto });
    certo(api.chamar('guardar', comFoto(A, 'foto1')));
    assert.deepEqual(jpgs(api), [['2026-01-05.jpg', false], ['2026-01-05 (miniatura).jpg', false]]);
    const [arquivo] = [...api.estado.arquivos.values()].filter((a) => a.nome === '2026-01-05.jpg');
    const mes = api.estado.arquivos.get(arquivo.pai);
    assert.deepEqual([mes.nome, api.estado.arquivos.get(mes.pai).nome], ['01', '2026']);
    assert.equal(certo(api.chamar('fotos', { chaves: [A, B], tamanho: 'mini' })).fotos[A], JPG('mfoto1'));
    assert.deepEqual(certo(api.chamar('fotos', { chaves: [A], tamanho: 'grande' })).fotos, { [A]: JPG('foto1') });
    assert.doesNotMatch(JSON.stringify(certo(api.chamar('carregar', {}))), /arq\d/);
  }
});

test('repetir o envio da mesma foto não cria outro arquivo', () => {
  const api = criarApi();
  certo(api.chamar('guardar', comFoto(A, 'foto1')));
  certo(api.chamar('guardar', comFoto(A, 'foto1')));
  certo(api.chamar('guardar', dia({ foto_chave: A, cor: '#112233', frase: 'Só mudei a frase' })));
  assert.equal(jpgs(api).length, 2);
});

test('trocar ou tirar a foto manda a antiga para a lixeira', () => {
  const api = criarApi();
  certo(api.chamar('guardar', comFoto(A, 'foto1')));
  certo(api.chamar('guardar', comFoto(B, 'foto2')));
  assert.deepEqual(jpgs(api).map(([, lixo]) => lixo), [true, true, false, false]);
  certo(api.chamar('guardar', dia()));
  assert.ok(jpgs(api).every(([, lixo]) => lixo));
});

test('foto que não chegou é avisada, sem gravar o dia', () => {
  const api = criarApi();
  assert.equal(codigo(api.chamar('guardar', dia({ foto_chave: A, cor: '#112233' }))), 'FALTA_FOTO');
  assert.equal(linhas(api).length, 0);
});

test('se a planilha falhar, a foto nova vai para a lixeira e a antiga fica', () => {
  const api = criarApi();
  certo(api.chamar('guardar', comFoto(A, 'foto1')));
  api.executar('gravarLinhas_ = function () { throw new Error("falhou"); }');
  assert.equal(codigo(api.chamar('guardar', comFoto(B, 'foto2'))), 'INTERNO');
  assert.deepEqual(jpgs(api).map(([, lixo]) => lixo), [false, false, true, true]);
  assert.equal(memorias(api)[0].foto_chave, A);
});

test('com outra gravação em andamento, avisa e não deixa foto solta', () => {
  const api = criarApi();
  certo(api.chamar('guardar', comFoto(A, 'foto1')));
  api.estado.travada = true;
  assert.equal(codigo(api.chamar('guardar', comFoto(B, 'foto2'))), 'OCUPADO');
  assert.deepEqual(jpgs(api).map(([, lixo]) => lixo), [false, false, true, true]);
});

test('apagar mantém a linha, manda a foto para a lixeira e pode ser desfeito', () => {
  const api = criarApi();
  certo(api.chamar('guardar', comFoto(A, 'foto1')));
  certo(api.chamar('apagar', { data: '2026-01-05' }));
  certo(api.chamar('apagar', { data: '2026-01-05' }));
  assert.deepEqual(memorias(api), []);
  assert.equal(linhas(api).length, 1);
  assert.ok(jpgs(api).every(([, lixo]) => lixo));
  assert.deepEqual(certo(api.chamar('fotos', { chaves: [A], tamanho: 'mini' })).fotos, {});
  // Desfazer: a foto volta da lixeira, sem precisar ser enviada de novo.
  certo(api.chamar('guardar', dia({ foto_chave: A, cor: '#112233' })));
  assert.deepEqual(jpgs(api).map(([, lixo]) => lixo), [false, false]);
  assert.equal(memorias(api).length, 1);
});

test('foto apagada de vez da lixeira pode ser enviada de novo', () => {
  const api = criarApi();
  certo(api.chamar('guardar', comFoto(A, 'foto1')));
  certo(api.chamar('apagar', { data: '2026-01-05' }));
  for (const [id, a] of api.estado.arquivos) if (a.nome.endsWith('.jpg')) api.estado.arquivos.delete(id);
  assert.equal(codigo(api.chamar('guardar', dia({ foto_chave: A, cor: '#112233' }))), 'FALTA_FOTO');
  certo(api.chamar('guardar', comFoto(A, 'foto1')));
  assert.equal(certo(api.chamar('fotos', { chaves: [A], tamanho: 'grande' })).fotos[A], JPG('foto1'));
});

test('colunas trocadas de lugar e extras na planilha não atrapalham', () => {
  const api = criarApi();
  certo(api.chamar('guardar', dia()));
  const aba = api.estado.abas.Memorias;
  aba.maxColunas += 1;
  for (const tabela of [aba.celulas, aba.formatos]) tabela.forEach((l, i) => { if (l) l.unshift(tabela === aba.celulas ? (i ? 'minha nota' : 'extra') : '@'); });
  certo(api.chamar('guardar', dia({ frase: 'Outra' })));
  assert.equal(aba.celulas[1][0], 'minha nota');
  assert.equal(memorias(api)[0].frase, 'Outra');
});

test('o Log não copia nada do diário', () => {
  const api = criarApi();
  certo(api.chamar('guardar', dia({ frase: 'Segredo', lugar: 'Esconderijo' })));
  certo(api.chamar('apagar', { data: '2026-01-05' }));
  const log = api.estado.abas.Log.celulas.slice(1).filter((l) => l?.[0]);
  assert.deepEqual(log.map((l) => l.slice(1)), [['guardar', 'ok', '2026-01-05'], ['apagar', 'ok', '2026-01-05']]);
});
