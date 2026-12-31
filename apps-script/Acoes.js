/**
 * Memórias em Dia: ações da API
 *
 * Repetir qualquer ação tem o mesmo efeito de fazê-la uma vez só.
 */

function acoes_() {
  return {
    carregar: acaoCarregar_,
    guardar: acaoGuardar_,
    apagar: acaoApagar_,
    fotos: acaoFotos_,
  };
}

function acaoCarregar_() {
  const porDia = {};
  lerTabela_(abrirPlanilha_(), 'Memorias').linhas.filter(ativa_).forEach(function (linha) { porDia[linha.data] = publica_(linha); });
  return { memorias: Object.keys(porDia).sort().map(function (data) { return porDia[data]; }), horario: agora_() };
}

/**
 * Guarda o dia inteiro, novo ou editado. `foto_chave` identifica a foto: igual à atual, nada muda; vazia, tira a foto;
 * outra, precisa vir com `foto` e `mini`, a não ser que seja a de um registro apagado do mesmo dia, que volta da lixeira.
 */
function acaoGuardar_(dados) {
  const memoria = exigirMemoria_(dados);
  const planilha = abrirPlanilha_();
  // A foto é enviada ao Drive fora da trava, porque demora.
  const foto = memoria.foto_chave ? prepararFoto_(lerTabela_(planilha, 'Memorias'), memoria, dados) : null;
  let resultado;
  try {
    resultado = comTrava_(function () {
      const tabela = lerTabela_(planilha, 'Memorias');
      const atual = doDia_(tabela, memoria.data);
      const mesmaFoto = Boolean(atual && memoria.foto_chave && atual.foto_chave === memoria.foto_chave);
      if (memoria.foto_chave && !mesmaFoto && !foto) throw new ErroApi('OCUPADO', 'Este dia mudou em outro aparelho. Tente de novo.');
      const ids = mesmaFoto ? atual : foto || { foto_id: '', mini_id: '' };
      const antiga = atual && !mesmaFoto ? { foto_id: atual.foto_id, mini_id: atual.mini_id } : null;
      const nova = Object.assign({}, atual || { autor: CONFIG.AUTOR, criado_em: agora_(), removido_em: '' }, memoria, {
        foto_id: ids.foto_id, mini_id: ids.mini_id, atualizado_em: agora_(),
      });
      if (atual) gravarLinhas_(tabela, [nova]);
      else acrescentarLinhas_(tabela, [nova]);
      registrar_(planilha, 'guardar', 'ok', memoria.data);
      return { memoria: publica_(nova), antiga: antiga, sobrou: mesmaFoto };
    });
  } catch (erro) {
    if (foto && foto.criada) paraLixeira_(foto);
    throw erro;
  }
  // Só depois de a linha estar gravada.
  if (resultado.sobrou && foto && foto.criada) paraLixeira_(foto);
  if (resultado.antiga) paraLixeira_(resultado.antiga);
  return { memoria: resultado.memoria };
}

/** A linha continua na planilha, com a data da remoção. As fotos vão para a lixeira do Drive. */
function acaoApagar_(dados) {
  const data = exigirData_(dados.data);
  const planilha = abrirPlanilha_();
  const apagadas = comTrava_(function () {
    const tabela = lerTabela_(planilha, 'Memorias');
    const linhas = tabela.linhas.filter(function (linha) { return ativa_(linha) && linha.data === data; });
    linhas.forEach(function (linha) { linha.removido_em = agora_(); });
    gravarLinhas_(tabela, linhas);
    if (linhas.length) registrar_(planilha, 'apagar', 'ok', data);
    return linhas;
  });
  apagadas.forEach(paraLixeira_);
  return { data: data };
}

/** Fotos em base64. As que não existirem mais ficam de fora da resposta. */
function acaoFotos_(dados) {
  if (dados.tamanho !== 'mini' && dados.tamanho !== 'grande') throw invalido_('Tamanho de foto inválido.');
  const limite = dados.tamanho === 'mini' ? CONFIG.MAX_FOTOS_POR_PEDIDO : 4;
  if (!Array.isArray(dados.chaves) || !dados.chaves.length || dados.chaves.length > limite) throw invalido_('Lista de fotos inválida.');
  const pedidas = new Set(dados.chaves.map(exigirChave_));
  const coluna = dados.tamanho === 'mini' ? 'mini_id' : 'foto_id';
  const linhas = lerTabela_(abrirPlanilha_(), 'Memorias').linhas
    .filter(function (linha) { return ativa_(linha) && linha[coluna] && pedidas.has(linha.foto_chave); });
  const conteudos = lerArquivos_(linhas.map(function (linha) { return linha[coluna]; }));
  const fotos = {};
  linhas.forEach(function (linha, i) { if (conteudos[i]) fotos[linha.foto_chave] = conteudos[i]; });
  return { fotos: fotos };
}

function ativa_(linha) {
  return !linha.removido_em && linha.autor === CONFIG.AUTOR;
}

/** Se a planilha tiver o dia repetido por edição manual, vale a última linha, como em carregar. */
function doDia_(tabela, data) {
  return tabela.linhas.filter(function (linha) { return ativa_(linha) && linha.data === data; }).pop() || null;
}

/** O que o aparelho recebe. Os IDs do Drive ficam só no servidor. */
function publica_(linha) {
  return {
    data: linha.data, frase: linha.frase, humor: linha.humor, lugar: linha.lugar, pessoas: linha.pessoas,
    foto_chave: linha.foto_chave, cor: linha.cor,
  };
}

/** Registro sem o conteúdo do diário. Uma falha aqui não pode impedir a gravação. */
function registrar_(planilha, acao, resultado, mensagem) {
  try {
    acrescentarLinhas_(lerTabela_(planilha, 'Log'), [{ quando: agora_(), acao: acao, resultado: resultado, mensagem: mensagem }]);
  } catch (erro) {
    console.warn('Não foi possível gravar no Log.');
  }
}
