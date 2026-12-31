// O que fica guardado no aparelho.
// Endereço, código, rascunhos e fila de envio: localStorage. Cópia dos dados e fotos: IndexedDB, porque são grandes.
// A fila guarda só a chave da foto; a foto espera no IndexedDB até ser enviada.

const PREFIXO = 'memorias-em-dia:';
const BANCO = 'memorias-em-dia';
const LOJAS = ['copia', 'minis', 'grandes'];
const NOMES = ['credenciais', 'fila', 'recusadas', 'rascunhos'];
// Fotos inteiras já enviadas que continuam no aparelho, para reabrir rápido e sem internet.
const MAX_GRANDES = 80;
const UMA_HORA_MS = 36e5;

const ler = (nome) => JSON.parse(localStorage.getItem(PREFIXO + nome) ?? 'null');
const gravar = (nome, valor) => localStorage.setItem(PREFIXO + nome, JSON.stringify(valor));

export const lerCredenciais = () => ler('credenciais');
export const salvarCredenciais = (credenciais) => gravar('credenciais', credenciais);

export const lerFila = () => ler('fila') ?? [];
/** Lê e grava de uma vez, para outra janela do app não perder ações. */
export const mudarFila = (funcao) => gravar('fila', funcao(lerFila()));

/** Ações que o servidor não aceitou, cada uma com o `motivo`. Ficam aqui até a pessoa tentar de novo ou descartar. */
export const lerRecusadas = () => ler('recusadas') ?? [];
export const mudarRecusadas = (funcao) => gravar('recusadas', funcao(lerRecusadas()));

/** O que foi digitado e ainda não foi guardado, por dia. Assim nada se perde se o celular fechar o app. */
export const lerRascunho = (data) => (ler('rascunhos') ?? {})[data] ?? null;
export function mudarRascunho(data, rascunho) {
  const todos = ler('rascunhos') ?? {};
  if (rascunho) todos[data] = rascunho;
  else delete todos[data];
  gravar('rascunhos', todos);
}

export function aoMudarEmOutraJanela(funcao) {
  addEventListener('storage', (evento) => {
    if (evento.key?.startsWith(PREFIXO)) funcao();
  });
}

/** Sem a cópia o app continua funcionando, só abre mais devagar. Por isso a falha não interrompe. */
export const lerCopia = () => semFalhar(() => operar('copia', 'readonly', (loja) => loja.get('dados')), null);
export const salvarCopia = (dados) => semFalhar(() => operar('copia', 'readwrite', (loja) => loja.put(dados, 'dados')));

/** Rejeita se não couber: a pessoa precisa saber que a foto não foi guardada. */
export async function guardarFotoNova(chave, { foto, mini }) {
  await operar('grandes', 'readwrite', (loja) => loja.put({ conteudo: foto, em: Date.now() }, chave));
  await operar('minis', 'readwrite', (loja) => loja.put({ conteudo: mini, em: Date.now() }, chave));
}

const lojaDe = (tamanho) => (tamanho === 'mini' ? 'minis' : 'grandes');
export const lerFoto = async (chave, tamanho) => (await semFalhar(() => operar(lojaDe(tamanho), 'readonly', (loja) => loja.get(chave))))?.conteudo ?? null;
export const salvarFoto = (chave, tamanho, conteudo) => semFalhar(() => operar(lojaDe(tamanho), 'readwrite', (loja) => loja.put({ conteudo, em: Date.now() }, chave)));

/** As duas versões da foto, para enviar. Null se o aparelho não tiver a foto inteira. */
export async function lerFotoParaEnvio(chave) {
  const [foto, mini] = await Promise.all([lerFoto(chave, 'grande'), lerFoto(chave, 'mini')]);
  return foto && mini ? { foto, mini } : null;
}

/** Tira fotos que nenhum dia usa e o excesso de fotos inteiras. Nunca tira o que ainda não foi enviado. */
export async function limparFotos(memorias) {
  const rascunhos = Object.values(ler('rascunhos') ?? {});
  const porEnviar = new Set([...rascunhos, ...[...lerFila(), ...lerRecusadas()].map((a) => a.dados)].map((d) => d.foto_chave));
  const emUso = new Set([...memorias.map((m) => m.foto_chave), ...porEnviar]);
  for (const loja of ['minis', 'grandes']) {
    const itens = [];
    await operar(loja, 'readonly', (l) => {
      const pedido = l.openCursor();
      pedido.onsuccess = () => {
        const cursor = pedido.result;
        if (!cursor) return;
        itens.push({ chave: cursor.key, em: cursor.value.em });
        cursor.continue();
      };
      return pedido;
    });
    // A folga evita tirar a foto que outra janela acabou de escolher.
    const soltas = itens.filter((i) => !emUso.has(i.chave) && Date.now() - i.em > UMA_HORA_MS);
    const usadas = itens.filter((i) => emUso.has(i.chave) && !porEnviar.has(i.chave)).sort((a, b) => b.em - a.em);
    const excesso = loja === 'grandes' ? usadas.slice(MAX_GRANDES) : [];
    const sair = [...soltas, ...excesso];
    if (sair.length) await operar(loja, 'readwrite', (l) => sair.map(({ chave }) => l.delete(chave)).at(-1));
  }
}

/** Tira deste aparelho o código, os rascunhos, a fila, a cópia e as fotos. Rejeita se não puder apagar. */
export async function apagarTudo() {
  for (const loja of LOJAS) await operar(loja, 'readwrite', (l) => l.clear());
  for (const nome of NOMES) localStorage.removeItem(PREFIXO + nome);
}

async function semFalhar(funcao, reserva) {
  try {
    return (await funcao()) ?? reserva;
  } catch (erro) {
    console.warn('O armazenamento deste aparelho falhou.', erro);
    return reserva;
  }
}

let banco;
function abrirBanco() {
  banco ??= new Promise((resolver, rejeitar) => {
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => LOJAS.forEach((loja) => pedido.result.createObjectStore(loja));
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => {
      banco = undefined;
      rejeitar(pedido.error);
    };
  });
  return banco;
}

async function operar(loja, modo, funcao) {
  const transacao = (await abrirBanco()).transaction(loja, modo);
  const pedido = funcao(transacao.objectStore(loja));
  return new Promise((resolver, rejeitar) => {
    transacao.oncomplete = () => resolver(pedido.result);
    transacao.onabort = () => rejeitar(transacao.error);
  });
}
