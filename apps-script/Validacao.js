/**
 * Memórias em Dia: conferência dos dados recebidos
 */

function invalido_(mensagem) {
  return new ErroApi('DADOS_INVALIDOS', mensagem);
}

function ehObjeto_(valor) {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function exigirTexto_(valor, maximo, nome) {
  if (typeof valor !== 'string') throw invalido_('Valor inválido em ' + nome + '.');
  const texto = valor.replace(/\s+/g, ' ').trim();
  if (texto.length > maximo) throw invalido_('O campo ' + nome + ' passa de ' + maximo + ' caracteres.');
  return texto;
}

function exigirData_(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) throw invalido_('Data inválida.');
  const partes = valor.split('-').map(Number);
  const data = new Date(Date.UTC(partes[0], partes[1] - 1, partes[2]));
  if (partes[0] < 1900 || data.toISOString().slice(0, 10) !== valor) throw invalido_('Data inválida.');
  if (valor > hoje_()) throw invalido_('A data não pode ser futura.');
  return valor;
}

function exigirChave_(valor) {
  if (typeof valor !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(valor)) throw invalido_('Identificador de foto inválido.');
  return valor;
}

/** JPEG em base64, sem o prefixo "data:". */
function exigirImagem_(valor, maximo) {
  if (typeof valor !== 'string' || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(valor)) throw invalido_('A foto não está em um formato aceito.');
  if (valor.length > maximo) throw invalido_('A foto é grande demais.');
  return valor;
}

function exigirMemoria_(dados) {
  const humor = dados.humor;
  if (humor !== '' && (!Number.isInteger(humor) || humor < 0 || humor > 4)) throw invalido_('Valor inválido em humor.');
  const memoria = {
    data: exigirData_(dados.data),
    frase: exigirTexto_(dados.frase, CONFIG.MAX_FRASE, 'frase'),
    humor: humor,
    lugar: exigirTexto_(dados.lugar, CONFIG.MAX_LUGAR, 'lugar'),
    pessoas: exigirTexto_(dados.pessoas, CONFIG.MAX_PESSOAS, 'pessoas'),
    foto_chave: dados.foto_chave === '' ? '' : exigirChave_(dados.foto_chave),
    cor: '',
  };
  if (memoria.foto_chave) {
    if (typeof dados.cor !== 'string' || !/^#[0-9a-f]{6}$/i.test(dados.cor)) throw invalido_('Valor inválido em cor.');
    memoria.cor = dados.cor;
  }
  if (!memoria.frase && !memoria.foto_chave) throw invalido_('Escolha uma foto ou escreva uma frase.');
  return memoria;
}
