// Início do app: entrada, abas, indicador de gravação e aviso com "Desfazer".

import { chamarApi } from './api.js';
import * as armazem from './armazem.js';
import { dataValida } from './calculos.js';
import { dataDeHoje } from './dados.js';
import { criar } from './dom.js';
import { dataLonga } from './formatos.js';
import { ligarFotos } from './fotos.js';
import { criarSincronia } from './sincronia.js';
import { telaAjustes } from './telas/ajustes.js';
import { telaBuscar } from './telas/buscar.js';
import { telaCalendario } from './telas/calendario.js';
import { telaDia } from './telas/dia.js';
import { telaEntrada } from './telas/entrada.js';
import { telaMemoria } from './telas/memoria.js';
import { telaNesteDia } from './telas/neste-dia.js';
import { cuidarDaVersao } from './versao.js';

const TEMPO_DESFAZER_MS = 7000;

const tela = document.getElementById('tela');
const topo = document.getElementById('topo');
const abas = document.getElementById('abas');
const linkAjustes = document.getElementById('ajustes');
const gravacao = document.getElementById('gravacao');
const caixaAviso = document.getElementById('aviso');

let credenciais = armazem.lerCredenciais();
let naEntrada = false;
let rotaAberta = null;
let telaAberta = null;
let diaAberto = '';
let temporizadorAviso;
let abaAtual = 'hoje';
let navegou = false;
let tocando = false;
let desenhoAdiado = false;
let ultimaMarca = '';
const telasDasAbas = new Map();
const rolagens = new Map();

const sincronia = criarSincronia({
  chamar: (acao, dados) => chamarApi(credenciais, acao, dados),
  armazem,
  aoMudar: desenhar,
  aoRecusar: (erro) => avisar(`Uma alteração não foi aceita e ficou guardada em Ajustes. ${erro.message}`, () => { location.hash = '#/ajustes'; }, 'Ver'),
  comTrava: (funcao) => (navigator.locks ? navigator.locks.request('memorias-em-dia:envio', funcao) : funcao()),
});

ligarFotos(async (chaves, tamanho) => (await chamarApi(credenciais, 'fotos', { chaves, tamanho })).fotos);

const app = {
  registrar: guardar,
  avisar,
  pintar,
  redesenhar: () => { ultimaMarca = ''; desenhar(); },
  voltar: () => (navegou ? history.back() : location.replace('#/hoje')),
  abrirDia: (data) => {
    const destino = data === dataDeHoje() ? '#/hoje' : `#/dia/${data}`;
    // As setas trocam de dia sem encher o histórico: "voltar" sai do registro de uma vez.
    if (/^#\/(hoje|dia\/)/.test(location.hash) || !location.hash) location.replace(destino);
    else location.hash = destino;
  },
  verMemoria: (data) => { location.hash = `#/memoria/${data}`; },
  trocarMemoria: (data) => location.replace(`#/memoria/${data}`),
  apagarDia,
  hoje: () => dataDeHoje(),
  pendentes: () => sincronia.situacao().pendentes + sincronia.situacao().recusadas,
  gravacao: () => textoGravacao(sincronia.situacao()),
  recusadas: armazem.lerRecusadas,
  tentarRecusadas: () => sincronia.tentarRecusadas(),
  descartarRecusadas: (chaves) => sincronia.descartarRecusadas(chaves),
  recarregar: () => sincronia.sincronizar({ recarregar: true }),
  /** Tenta trazer tudo do servidor antes. Se não der, vale a cópia do aparelho com o que está na fila. */
  dadosAtuais: async () => {
    await sincronia.sincronizar({ recarregar: true });
    return { atuais: sincronia.dados(), ...sincronia.situacao() };
  },
  trocarCodigo: async (acesso) => {
    const novas = { ...credenciais, acesso };
    await chamarApi(novas, 'carregar');
    armazem.salvarCredenciais(novas);
    credenciais = novas;
    sincronia.sincronizar({ recarregar: true });
  },
  sair: async () => {
    try {
      await armazem.apagarTudo();
    } catch (erro) {
      console.error(erro);
      avisar('Não consegui apagar os dados deste aparelho. Tente de novo.');
      return;
    }
    location.replace('#/hoje');
    location.reload();
  },
};

// Estas continuam vivas ao trocar de tela, para guardar filtro, busca e posição.
const ABAS = {
  calendario: () => telaCalendario(app),
  'neste-dia': () => telaNesteDia(app),
  buscar: () => telaBuscar(app),
};

function abrirAba(nome) {
  if (!telasDasAbas.has(nome)) telasDasAbas.set(nome, ABAS[nome]());
  return telasDasAbas.get(nome);
}

function abrirRota(rota, dados) {
  if (Object.hasOwn(ABAS, rota)) return abrirAba(rota);
  if (rota === 'ajustes') return telaAjustes(app);
  const [pagina, data = ''] = rota.split('/');
  if (pagina === 'hoje') return telaDia(dados.hoje, app);
  if (pagina === 'dia' && dataValida(data) && data <= dados.hoje) return telaDia(data, app);
  if (pagina === 'memoria' && dados.porDia.has(data)) return telaMemoria(data, app);
  return telaMensagem(pagina === 'memoria' ? 'Não há memória guardada nesse dia.' : 'Esse dia não pode ser aberto.');
}

function desenhar() {
  const rota = location.hash.replace(/^#\//, '') || 'hoje';
  // Redesenhar entre o toque e a soltura do dedo trocaria o botão e o toque se perderia.
  if (tocando && rota === rotaAberta) {
    desenhoAdiado = true;
    return undefined;
  }
  desenhoAdiado = false;
  const situacao = sincronia.situacao();
  if (!credenciais || situacao.estado === 'acesso_negado') return abrirEntrada();
  if (naEntrada) return undefined;
  mostrarGravacao(situacao);
  topo.hidden = false;
  abas.hidden = false;

  if (Object.hasOwn(ABAS, rota)) abaAtual = rota;
  if (rota === 'hoje' || rota.startsWith('dia/')) abaAtual = 'hoje';
  const emAjustes = rota === 'ajustes';
  if (emAjustes) linkAjustes.setAttribute('aria-current', 'page');
  else linkAjustes.removeAttribute('aria-current');
  for (const aba of abas.children) {
    if (!emAjustes && aba.hash === `#/${abaAtual}`) aba.setAttribute('aria-current', rota === abaAtual ? 'page' : 'true');
    else aba.removeAttribute('aria-current');
  }

  const dados = sincronia.dados();
  if (!dados) {
    rotaAberta = null;
    return tela.replaceChildren(...telaSemDados(situacao));
  }
  const hoje = dataDeHoje();
  const prontos = { memorias: dados.memorias, porDia: new Map(dados.memorias.map((m) => [m.data, m])), hoje };
  // A memória pode ter sido apagada com a página dela aberta. À meia-noite, "Hoje" passa a ser outro dia.
  if (rotaAberta === rota && (!(telaAberta.existe?.(prontos) ?? true) || (rota === 'hoje' && hoje !== diaAberto))) rotaAberta = null;
  const marca = JSON.stringify([hoje, dados.memorias]);
  if (rotaAberta === rota) {
    // Sem novidade nos dados não redesenha: as fotos piscariam a cada mudança na situação do envio.
    if (marca !== ultimaMarca || telaAberta.sempre) telaAberta.atualizar(prontos);
    ultimaMarca = marca;
    return undefined;
  }
  ultimaMarca = marca;
  diaAberto = hoje;

  // Só as abas retomam a posição.
  const retomar = Object.hasOwn(ABAS, rota);
  rotaAberta = rota;
  telaAberta = abrirRota(rota, prontos);
  pintar('');
  tela.replaceChildren(telaAberta.elemento);
  telaAberta.atualizar(prontos);
  return scrollTo(0, (retomar && rolagens.get(rota)) || 0);
}

/** O app pega o tom da foto aberta. Sem foto, volta ao tom padrão. */
function pintar(cor) {
  if (cor) document.documentElement.style.setProperty('--dia', cor);
  else document.documentElement.style.removeProperty('--dia');
}

function telaSemDados({ estado }) {
  if (!['sem_conexao', 'erro'].includes(estado)) return [criar('p', { class: 'mensagem' }, 'Carregando suas memórias…')];
  return [
    criar('p', { class: 'mensagem' }, 'Não consegui carregar suas memórias. Confira a internet e tente de novo.'),
    criar('button', { type: 'button', class: 'botao', onclick: () => sincronia.sincronizar({ recarregar: true }) }, 'Tentar de novo'),
  ];
}

const telaMensagem = (texto) => ({ elemento: criar('p', { class: 'mensagem' }, texto), atualizar() {} });

function abrirEntrada() {
  if (naEntrada) return;
  naEntrada = true;
  rotaAberta = null;
  topo.hidden = true;
  abas.hidden = true;
  caixaAviso.replaceChildren();
  tela.replaceChildren(telaEntrada({
    url: credenciais?.url,
    aviso: credenciais ? 'O código de acesso mudou. Digite o novo. O que ainda não foi enviado continua guardado.' : '',
    aoEntrar: async (novas, dados) => {
      armazem.salvarCredenciais(novas);
      credenciais = novas;
      await sincronia.usarCopia(dados);
      naEntrada = false;
      // Envia o que ficou pendente; o próprio envio redesenha a tela.
      await sincronia.sincronizar();
      cuidarDoEspaco();
    },
  }));
}

/** Pede ao navegador para não apagar os dados por falta de espaço e tira fotos que sobraram. */
function cuidarDoEspaco() {
  navigator.storage?.persist?.().catch(() => {});
  const dados = sincronia.dados();
  if (dados) armazem.limparFotos(dados.memorias).catch((erro) => console.warn('Não foi possível limpar as fotos.', erro));
}

function textoGravacao({ estado, pendentes, recusadas }) {
  const quantas = pendentes === 1 ? '1 pendente' : `${pendentes} pendentes`;
  const textos = {
    salvo: 'Salvo',
    salvando: 'Salvando…',
    atualizando: 'Atualizando…',
    sem_conexao: pendentes ? `Sem conexão (${quantas})` : 'Sem conexão',
    erro: pendentes ? `Servidor com problema (${quantas})` : 'Não foi possível atualizar',
  };
  return textos[estado] + (recusadas ? ` · ${recusadas} em Ajustes` : '');
}

function mostrarGravacao(situacao) {
  const texto = textoGravacao(situacao);
  if (gravacao.textContent !== texto) gravacao.textContent = texto;
}

function avisar(texto, aoTocar, botao = 'Desfazer') {
  clearTimeout(temporizadorAviso);
  const fechar = () => caixaAviso.replaceChildren();
  caixaAviso.replaceChildren(criar('div', { class: 'aviso-caixa' },
    criar('span', {}, texto),
    aoTocar && criar('button', {
      type: 'button',
      class: 'botao-texto',
      onclick: () => {
        clearTimeout(temporizadorAviso);
        fechar();
        aoTocar();
      },
    }, botao)));
  temporizadorAviso = setTimeout(fechar, TEMPO_DESFAZER_MS);
}

/** Grava na fila do aparelho. Devolve a ação, ou null se não houver espaço. */
function guardar(acao, dados) {
  try {
    return sincronia.registrar(acao, dados);
  } catch (erro) {
    console.error(erro);
    avisar('Não consegui guardar a alteração neste aparelho. Libere espaço e tente de novo.');
    return null;
  }
}

/** A foto vai para a lixeira do Drive e a linha continua na planilha: dá para desfazer. */
function apagarDia(memoria) {
  const acao = guardar('apagar', { data: memoria.data });
  if (!acao) return;
  armazem.mudarRascunho(memoria.data, null);
  if (location.hash.startsWith('#/memoria/')) app.voltar();
  avisar(`${dataLonga(memoria.data)}: dia apagado.`, () => sincronia.desfazerApagar(acao, memoria));
}

function soltar() {
  tocando = false;
  if (desenhoAdiado) desenhar();
}

const atualizarSePuder = () => {
  if (credenciais && !naEntrada && !document.hidden) sincronia.sincronizar({ recarregar: true });
};

history.scrollRestoration = 'manual';
addEventListener('hashchange', () => {
  navegou = true;
  desenhar();
});
addEventListener('scroll', () => {
  if (rotaAberta) rolagens.set(rotaAberta, scrollY);
}, { passive: true });
addEventListener('pointerdown', () => { tocando = true; }, true);
addEventListener('click', () => { tocando = false; }, true);
// O clique vem logo depois de soltar: a espera deixa ele chegar ao botão certo.
for (const evento of ['pointerup', 'pointercancel']) addEventListener(evento, () => setTimeout(soltar, 60), true);
addEventListener('online', atualizarSePuder);
// Ao voltar para o app: pode ter mudado o dia ou algo em outro aparelho.
document.addEventListener('visibilitychange', () => {
  // Sair do app no meio de um texto: tirar o foco grava o que foi digitado.
  if (document.hidden) document.activeElement?.blur();
  atualizarSePuder();
});
armazem.aoMudarEmOutraJanela(() => {
  // Saiu do aparelho na outra janela: esta não pode gravar a cópia de volta.
  if (credenciais && !armazem.lerCredenciais()) location.reload();
  else sincronia.lerCopiaLocal();
});
cuidarDaVersao((trocar) => {
  const faixa = document.getElementById('versao-nova');
  if (!faixa.hidden) return;
  const texto = faixa.querySelector('span');
  const botao = faixa.querySelector('button');
  faixa.hidden = false;
  botao.onclick = () => {
    botao.disabled = true;
    botao.textContent = 'Atualizando…';
    setTimeout(() => {
      texto.textContent = 'Não deu para atualizar agora. Feche o app e abra de novo.';
      botao.remove();
    }, 10000);
    trocar();
  };
});

desenhar();
if (credenciais) {
  await sincronia.lerCopiaLocal();
  atualizarSePuder();
  cuidarDoEspaco();
}
