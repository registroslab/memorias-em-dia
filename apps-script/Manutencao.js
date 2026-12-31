/**
 * Memórias em Dia: funções para executar no editor
 *
 * instalar(): cria planilha, pasta, código de acesso e cópia semanal. Pode rodar de novo sem apagar nada.
 * gerarAcesso(): cria um código de acesso novo e desconecta os aparelhos.
 * diagnosticar(): confere propriedades, abas, pasta e cópia, sem mostrar segredos.
 */

function instalar() {
  const props = PropertiesService.getScriptProperties();
  comTrava_(function () {
    if (!propriedade_(CONFIG.PROPRIEDADES.PLANILHA)) {
      props.setProperty(CONFIG.PROPRIEDADES.PLANILHA, SpreadsheetApp.create(CONFIG.NOME_PLANILHA).getId());
      console.log('Planilha criada: ' + CONFIG.NOME_PLANILHA);
    }
    if (!propriedade_(CONFIG.PROPRIEDADES.PASTA)) {
      props.setProperty(CONFIG.PROPRIEDADES.PASTA, DriveApp.createFolder(CONFIG.NOME_PASTA).getId());
      console.log('Pasta das fotos criada: ' + CONFIG.NOME_PASTA);
    }
    prepararAbas_();
  });
  ativarCopiaSemanal();
  diagnosticarSemAcesso_();
  if (propriedade_(CONFIG.PROPRIEDADES.ACESSO)) console.log('O código de acesso continua o mesmo. Para trocar, execute gerarAcesso().');
  else gerarAcesso();
}

function prepararAbas_() {
  const planilha = abrirPlanilha_();
  planilha.setSpreadsheetTimeZone(CONFIG.FUSO);
  Object.keys(ABAS).forEach(function (nomeAba) {
    const aba = planilha.getSheetByName(nomeAba) || planilha.insertSheet(nomeAba);
    const largura = aba.getLastColumn();
    const cabecalho = largura
      ? aba.getRange(1, 1, 1, largura).getValues()[0].map(function (nome) { return String(nome).trim(); })
      : [];
    const faltam = ABAS[nomeAba].map(function (coluna) { return coluna[0]; })
      .filter(function (nome) { return cabecalho.indexOf(nome) < 0; });
    if (faltam.length) {
      const excesso = largura + faltam.length - aba.getMaxColumns();
      if (excesso > 0) aba.insertColumnsAfter(aba.getMaxColumns(), excesso);
      aba.getRange(1, largura + 1, 1, faltam.length).setValues([faltam]).setFontWeight('bold');
    }
    const completo = cabecalho.concat(faltam);
    const linhas = aba.getMaxRows() - 1;
    ABAS[nomeAba].forEach(function (coluna) {
      if (linhas > 0) aba.getRange(2, completo.indexOf(coluna[0]) + 1, linhas, 1).setNumberFormat(formatoColuna_(coluna[1]));
    });
    aba.setFrozenRows(1);
  });
}

function gerarAcesso() {
  const codigo = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty(CONFIG.PROPRIEDADES.ACESSO, codigo);
  console.log('Código de acesso novo. Guarde num lugar seguro, ele não será mostrado de novo:\n' + codigo
    + '\nQuem usava o código anterior foi desconectado.');
}

function diagnosticar() {
  const curto = propriedade_(CONFIG.PROPRIEDADES.ACESSO).length < CONFIG.MIN_CODIGO_ACESSO;
  console.log(curto ? 'ERRO: código de acesso. Execute gerarAcesso().' : 'OK: código de acesso');
  diagnosticarSemAcesso_();
  if (curto) throw new Error('Diagnóstico com erro no código de acesso.');
}

function diagnosticarSemAcesso_() {
  const erros = [];
  const conferir = function (nome, funcao) {
    try {
      console.log('OK: ' + nome + (funcao() || ''));
    } catch (erro) {
      erros.push(nome);
      // A mensagem original pode trazer o ID da planilha.
      console.log('ERRO: ' + nome + '. ' + String(erro.message).replace(/[A-Za-z0-9_-]{25,}/g, '(oculto)'));
    }
  };
  Object.keys(ABAS).forEach(function (nomeAba) {
    conferir('aba ' + nomeAba, function () { return ', ' + lerTabela_(abrirPlanilha_(), nomeAba).linhas.length + ' linhas'; });
  });
  conferir('um registro por dia', function () {
    const dias = lerTabela_(abrirPlanilha_(), 'Memorias').linhas.filter(ativa_).map(function (linha) { return linha.data; });
    if (new Set(dias).size !== dias.length) throw new Error('Há dias repetidos na planilha.');
  });
  conferir('pasta das fotos', function () {
    const pasta = DriveApp.getFolderById(propriedade_(CONFIG.PROPRIEDADES.PASTA));
    if (pasta.isTrashed()) throw new Error('Está na lixeira.');
    if (pasta.getSharingAccess() !== DriveApp.Access.PRIVATE) throw new Error('Está compartilhada por link.');
  });
  conferir('cópia semanal', function () {
    const ligada = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'copiarPlanilhaSemanal'; });
    if (!ligada) throw new Error('Execute ativarCopiaSemanal().');
  });
  if (erros.length) throw new Error('Diagnóstico com ' + erros.length + ' erro(s). Veja as linhas com ERRO no registro.');
  console.log('Diagnóstico sem erros.');
}
