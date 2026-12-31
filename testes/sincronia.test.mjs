import test from 'node:test';
import assert from 'node:assert/strict';
import { criarSincronia } from '../app/js/sincronia.js';

const memoria = (data, extra = {}) => ({ data, frase: 'f', humor: '', lugar: '', pessoas: '', foto_chave: '', cor: '', ...extra });
const erro = (codigo) => Object.assign(new Error(codigo), { codigo });

function montar({ copia = { memorias: [] }, servidor, fotos = {} } = {}) {
  let fila = [];
  let recusadas = [];
  let guardada = copia;
  const pedidos = [];
  const recusas = [];
  const armazem = {
    lerFila: () => fila, mudarFila: (f) => { fila = f(fila); },
    lerRecusadas: () => recusadas, mudarRecusadas: (f) => { recusadas = f(recusadas); },
    lerCopia: async () => guardada, salvarCopia: async (d) => { guardada = d; },
    lerFotoParaEnvio: async (chave) => fotos[chave] ?? null,
  };
  const chamar = async (acao, dados) => { pedidos.push([acao, dados]); return (await servidor?.(acao, dados, pedidos.length)) ?? {}; };
  const s = criarSincronia({ chamar, armazem, aoMudar() {}, aoRecusar: (e) => recusas.push(e), agendar: () => 0 });
  return { s, pedidos, recusas, armazem, copia: () => guardada };
}

test('aparece na hora e sai da fila só depois da resposta', async () => {
  const t = montar();
  await t.s.lerCopiaLocal();
  t.s.registrar('guardar', memoria('2026-01-01'));
  assert.equal(t.s.dados().memorias.length, 1);
  assert.equal(t.s.situacao().pendentes, 1);
  await t.s.sincronizar();
  assert.equal(t.s.situacao().pendentes, 0);
  assert.equal(t.copia().memorias.length, 1);
});

test('sem conexão continua na fila e vai depois, na ordem', async () => {
  let semRede = true;
  const t = montar({ servidor: () => { if (semRede) throw erro('SEM_CONEXAO'); } });
  await t.s.lerCopiaLocal();
  t.s.registrar('guardar', memoria('2026-01-01'));
  t.s.registrar('guardar', memoria('2026-01-02'));
  await t.s.sincronizar();
  assert.deepEqual([t.s.situacao().estado, t.s.situacao().pendentes], ['sem_conexao', 2]);
  semRede = false;
  t.pedidos.length = 0;
  await t.s.sincronizar();
  assert.deepEqual(t.pedidos.map(([, d]) => d.data), ['2026-01-01', '2026-01-02']);
});

test('a foto só vai no envio quando o servidor não tem', async () => {
  const fotos = { a: { foto: 'F', mini: 'M' } };
  const t = montar({ fotos, copia: { memorias: [] } });
  await t.s.lerCopiaLocal();
  t.s.registrar('guardar', memoria('2026-01-01', { foto_chave: 'a' }));
  await t.s.sincronizar();
  t.s.registrar('guardar', memoria('2026-01-01', { foto_chave: 'a', frase: 'nova' }));
  await t.s.sincronizar();
  assert.deepEqual(t.pedidos.map(([, d]) => d.foto), ['F', undefined]);
  assert.equal(t.copia().memorias[0].foto, undefined);
});

test('se o servidor perdeu a foto, ela é enviada de novo', async () => {
  const t = montar({
    fotos: { a: { foto: 'F', mini: 'M' } }, copia: { memorias: [memoria('2026-01-01', { foto_chave: 'a' })] },
    servidor: (_, dados) => { if (!dados.foto) throw erro('FALTA_FOTO'); },
  });
  await t.s.lerCopiaLocal();
  t.s.registrar('guardar', memoria('2026-01-01', { foto_chave: 'a', frase: 'nova' }));
  await t.s.sincronizar();
  assert.equal(t.pedidos.length, 2);
  assert.equal(t.recusas.length, 0);
});

test('recusa fica guardada, não trava a fila e sai se o dia for refeito', async () => {
  const t = montar({ servidor: (acao, d) => { if (d.frase === 'ruim') throw erro('DADOS_INVALIDOS'); return acao === 'carregar' ? { memorias: [] } : {}; } });
  await t.s.lerCopiaLocal();
  t.s.registrar('guardar', memoria('2026-01-01', { frase: 'ruim' }));
  t.s.registrar('guardar', memoria('2026-01-02'));
  await t.s.sincronizar();
  assert.deepEqual([t.s.situacao().pendentes, t.s.situacao().recusadas], [0, 1]);
  t.s.registrar('guardar', memoria('2026-01-01', { frase: 'boa' }));
  assert.equal(t.s.situacao().recusadas, 0);
  await t.s.sincronizar();
});

test('desfazer apagar: antes do envio só tira da fila; depois, guarda de novo', async () => {
  const m = memoria('2026-01-01', { foto_chave: 'a' });
  let semRede = false;
  const t = montar({ copia: { memorias: [m] }, servidor: () => { if (semRede) throw erro('SEM_CONEXAO'); } });
  await t.s.lerCopiaLocal();
  const acao = t.s.registrar('apagar', { data: m.data });
  await t.s.sincronizar();
  assert.equal(t.s.dados().memorias.length, 0);
  t.s.desfazerApagar(acao, m);
  await t.s.sincronizar();
  assert.deepEqual(t.pedidos.map(([a]) => a), ['apagar', 'guardar']);
  assert.deepEqual(t.s.dados().memorias, [m]);
});
