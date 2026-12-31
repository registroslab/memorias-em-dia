/**
 * Memórias em Dia: fotos no Drive
 *
 * Pasta: Memórias em Dia/2027/01/2027-01-01.jpg, com a miniatura ao lado. Os arquivos são particulares:
 * o app só os recebe pela API. Nada é apagado de vez, tudo vai para a lixeira do Drive.
 */

/** Devolve os IDs da foto a usar, ou null se for a que o dia já tem. */
function prepararFoto_(tabela, memoria, dados) {
  const atual = doDia_(tabela, memoria.data);
  if (atual && atual.foto_chave === memoria.foto_chave) return null;
  const apagada = tabela.linhas.filter(function (linha) {
    return linha.removido_em && linha.data === memoria.data && linha.foto_chave === memoria.foto_chave && linha.foto_id;
  }).pop();
  if (apagada && tirarDaLixeira_(apagada)) return { foto_id: apagada.foto_id, mini_id: apagada.mini_id, criada: false };
  if (dados.foto === undefined) throw new ErroApi('FALTA_FOTO', 'A foto deste dia não chegou ao servidor. Escolha a foto de novo.');
  return criarFotos_(memoria.data, exigirImagem_(dados.foto, CONFIG.MAX_FOTO), exigirImagem_(dados.mini, CONFIG.MAX_MINI));
}

function criarFotos_(data, foto, mini) {
  const pasta = pastaDoMes_(data);
  const criar = function (conteudo, nome) {
    return pasta.createFile(Utilities.newBlob(Utilities.base64Decode(conteudo), 'image/jpeg', nome)).getId();
  };
  const criada = { foto_id: criar(foto, data + '.jpg'), mini_id: '', criada: true };
  try {
    criada.mini_id = criar(mini, data + ' (miniatura).jpg');
  } catch (erro) {
    paraLixeira_(criada);
    throw erro;
  }
  return criada;
}

function pastaDoMes_(data) {
  const raiz = DriveApp.getFolderById(propriedade_(CONFIG.PROPRIEDADES.PASTA));
  const partes = data.split('-');
  const ano = procurarPasta_(raiz, partes[0]);
  const mes = ano && procurarPasta_(ano, partes[1]);
  if (mes) return mes;
  // Com trava, para dois envios juntos não criarem a mesma pasta duas vezes.
  return comTrava_(function () {
    const doAno = procurarPasta_(raiz, partes[0]) || raiz.createFolder(partes[0]);
    return procurarPasta_(doAno, partes[1]) || doAno.createFolder(partes[1]);
  });
}

function procurarPasta_(pai, nome) {
  const achadas = pai.getFoldersByName(nome);
  while (achadas.hasNext()) {
    const pasta = achadas.next();
    if (!pasta.isTrashed()) return pasta;
  }
  return null;
}

function paraLixeira_(ids) {
  [ids.foto_id, ids.mini_id].filter(Boolean).forEach(function (id) {
    try {
      DriveApp.getFileById(id).setTrashed(true);
    } catch (erro) {
      console.warn('Uma foto antiga não foi para a lixeira.');
    }
  });
}

/** Falso se a foto já foi apagada de vez: a lixeira do Drive guarda por 30 dias. */
function tirarDaLixeira_(ids) {
  try {
    [ids.foto_id, ids.mini_id].filter(Boolean).forEach(function (id) { DriveApp.getFileById(id).setTrashed(false); });
    return true;
  } catch (erro) {
    return false;
  }
}

/** Lê vários arquivos ao mesmo tempo: um mês cheio, um por um, passaria de 10 segundos. */
function lerArquivos_(ids) {
  if (!ids.length) return [];
  let respostas = [];
  try {
    const autorizacao = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
    respostas = UrlFetchApp.fetchAll(ids.map(function (id) {
      return {
        url: 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media',
        headers: autorizacao,
        muteHttpExceptions: true,
      };
    }));
  } catch (erro) {
    console.warn('Leitura em conjunto falhou. Lendo uma a uma.');
  }
  return ids.map(function (id, i) {
    try {
      const bytes = respostas[i] && respostas[i].getResponseCode() === 200
        ? respostas[i].getContent() : DriveApp.getFileById(id).getBlob().getBytes();
      return Utilities.base64Encode(bytes);
    } catch (erro) {
      return '';
    }
  });
}
