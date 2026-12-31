// Busca as fotos: primeiro no aparelho, depois no servidor. As miniaturas são pedidas juntas, em lotes.

import * as armazem from './armazem.js';

const LOTE = 40;
const ESPERA_LOTE_MS = 40;
const naMemoria = new Map();
const emAndamento = new Map();
let fila = [];
let temporizador;
let pedirAoServidor = async () => ({});

/** `pedir(chaves, tamanho)` devolve { chave: base64 }. */
export function ligarFotos(pedir) { pedirAoServidor = pedir; }

const comoImagem = (conteudo) => `data:image/jpeg;base64,${conteudo}`;

/** Põe a foto no quadro quando ela chegar. Se não chegar, fica o desenho da câmera. */
export async function colocarFoto(quadro, chave, reduzida) {
  quadro.classList.add('com-foto');
  const mini = naMemoria.get(chave) ?? await obter(chave, 'mini');
  if (mini) mostrar(quadro, mini);
  if (reduzida) return;
  const grande = await obter(chave, 'grande');
  if (grande) mostrar(quadro, grande);
}

function mostrar(quadro, conteudo) {
  const imagem = document.createElement('img');
  imagem.alt = '';
  imagem.src = comoImagem(conteudo);
  quadro.replaceChildren(imagem);
}

function obter(chave, tamanho) {
  const nome = `${tamanho}:${chave}`;
  if (!emAndamento.has(nome)) {
    emAndamento.set(nome, buscar(chave, tamanho).catch(() => null).finally(() => emAndamento.delete(nome)));
  }
  return emAndamento.get(nome);
}

async function buscar(chave, tamanho) {
  let conteudo = await armazem.lerFoto(chave, tamanho);
  if (!conteudo) {
    conteudo = tamanho === 'mini' ? await pedirMini(chave) : (await pedirAoServidor([chave], 'grande'))[chave];
    if (conteudo) await armazem.salvarFoto(chave, tamanho, conteudo);
  }
  if (conteudo && tamanho === 'mini') naMemoria.set(chave, conteudo);
  return conteudo ?? null;
}

function pedirMini(chave) {
  return new Promise((resolver, rejeitar) => {
    fila.push({ chave, resolver, rejeitar });
    clearTimeout(temporizador);
    temporizador = setTimeout(enviarLotes, ESPERA_LOTE_MS);
  });
}

function enviarLotes() {
  const pedidos = fila;
  fila = [];
  for (let i = 0; i < pedidos.length; i += LOTE) {
    const lote = pedidos.slice(i, i + LOTE);
    pedirAoServidor(lote.map((p) => p.chave), 'mini').then(
      (fotos) => lote.forEach((p) => p.resolver(fotos[p.chave])),
      (erro) => lote.forEach((p) => p.rejeitar(erro)),
    );
  }
}
