// Um dia: foto, frase, humor, lugar e pessoas. Serve para hoje e para dias passados.

import * as armazem from '../armazem.js';
import { separarPessoas, somarDias } from '../calculos.js';
import { criar, criarSvg } from '../dom.js';
import { HUMORES, dataLonga, diaEMes, maiuscula, semanaDe } from '../formatos.js';
import { prepararImagem } from '../imagem.js';
import { barraDeDias, botaoSeta, quadroFoto } from '../pecas.js';

const MAX_FRASE = 140;
const CAMPOS = ['frase', 'humor', 'lugar', 'pessoas', 'foto_chave', 'cor'];
const VAZIO = { frase: '', humor: '', lugar: '', pessoas: '', foto_chave: '', cor: '' };
const BOCAS = ['M8 13.500q4 4.5 8 0', 'M8.5 14.500q3.5 2.5 7 0', 'M8.5 15h7', 'M9 15.500q3-1.5 6 0', 'M8.5 16q3.5-3.5 7 0'];
const OLHOS = ['M9 9v1M15 9v1', 'M9 9v1M15 9v1', 'M9 9v1M15 9v1', 'M7.5 10h2.500M14 10h2.5', 'M9 9v1M15 9v1'];

const limpar = (texto) => texto.replace(/\s+/g, ' ').trim();
const iguais = (a, b) => CAMPOS.every((campo) => a[campo] === b[campo]);

export function telaDia(data, app) {
  let guardada = VAZIO;
  let atual = null;
  let existe = false;
  let preparando = false;
  let fotoNaTela = null;

  const titulo = criar('h1', { class: 'titulo' });
  const apoio = criar('p', { class: 'apoio' });
  const setaProximo = botaoSeta('proximo', 'Próximo dia', () => app.abrirDia(somarDias(data, 1)));
  const quadro = criar('span', { class: 'quadro-escolha' });
  const etiqueta = criar('span', { class: 'etiqueta' });
  const legenda = criar('span', { class: 'legenda' });
  const campoFoto = criar('input', { type: 'file', accept: 'image/*', 'aria-label': 'Foto do dia', onchange: escolherFoto });
  const tirarFoto = criar('button', { type: 'button', class: 'botao-texto', onclick: () => mudar({ foto_chave: '', cor: '' }) }, 'Tirar a foto deste dia');
  const frase = criar('textarea', { rows: 2, maxlength: MAX_FRASE, placeholder: 'O que você quer lembrar?', oninput: aoDigitar });
  const conta = criar('small', { class: 'conta' });
  const humores = HUMORES.map((nome, i) => criar('button', {
    type: 'button', 'aria-pressed': 'false', onclick: () => mudar({ humor: atual.humor === i ? '' : i }),
  }, criarSvg(`M12 2.500a9.5 9.5 0 1 0 0 19a9.5 9.5 0 0 0 0-19${OLHOS[i]}${BOCAS[i]}`, { width: 34, height: 34, 'stroke-width': 1.6 }), nome));
  const lugar = criar('input', { type: 'text', maxlength: 60, autocomplete: 'off', oninput: aoDigitar });
  const pessoas = criar('input', { type: 'text', maxlength: 120, autocomplete: 'off', placeholder: 'Separe os nomes com vírgula', oninput: aoDigitar });
  const mensagem = criar('p', { class: 'erro', role: 'alert' });
  const pendente = criar('p', { class: 'pendente' }, 'Alterações ainda não guardadas. ',
    criar('button', { type: 'button', class: 'botao-texto', onclick: descartar }, 'Descartar'));
  const botaoGuardar = criar('button', { type: 'submit', class: 'botao' });
  const botaoApagar = criar('button', { type: 'button', class: 'botao botao-perigo', onclick: apagar }, 'Apagar este dia');

  const elemento = criar('div', { class: 'pagina-dia' },
    barraDeDias(titulo, apoio, botaoSeta('anterior', 'Dia anterior', () => app.abrirDia(somarDias(data, -1))), setaProximo),
    criar('div', { class: 'registro' },
      criar('div', { class: 'registro-foto' },
        criar('label', { class: 'instantanea escolher' }, campoFoto, quadro, etiqueta, legenda), tirarFoto),
      criar('form', { class: 'cartao', novalidate: true, onsubmit: guardar },
        criar('label', { class: 'campo' }, 'Uma frase sobre o dia', frase), conta,
        criar('fieldset', { class: 'humores' }, criar('legend', {}, 'Como foi?'), criar('div', {}, humores)),
        criar('label', { class: 'campo' }, 'Lugar (opcional)', lugar),
        criar('label', { class: 'campo' }, 'Pessoas (opcional)', pessoas),
        mensagem, pendente, botaoGuardar, botaoApagar)));

  /** Mostra o que está em `atual`. Os campos de texto só mudam se o valor for outro, para o cursor não pular. */
  function mostrar() {
    if (elemento.isConnected) app.pintar(atual.cor);
    for (const [campo, valor] of [[frase, atual.frase], [lugar, atual.lugar], [pessoas, atual.pessoas]]) {
      if (campo.value !== valor) campo.value = valor;
    }
    humores.forEach((botao, i) => botao.setAttribute('aria-pressed', String(atual.humor === i)));
    if (fotoNaTela !== atual.foto_chave) {
      fotoNaTela = atual.foto_chave;
      quadro.replaceChildren(quadroFoto(atual));
    }
    etiqueta.textContent = preparando ? 'Preparando a foto…' : atual.foto_chave ? 'Trocar foto' : 'Escolher foto';
    tirarFoto.hidden = !atual.foto_chave;
    legenda.textContent = atual.frase || 'Sua frase aparece aqui';
    legenda.classList.toggle('vazia', !atual.frase);
    conta.textContent = `${atual.frase.length} de ${MAX_FRASE}`;
    pendente.hidden = iguais(atual, guardada);
    botaoGuardar.textContent = existe ? 'Salvar alterações' : 'Guardar memória';
    botaoGuardar.disabled = preparando;
    botaoApagar.hidden = !existe;
  }

  function mudar(campos) {
    Object.assign(atual, campos);
    mensagem.textContent = '';
    try {
      armazem.mudarRascunho(data, iguais(atual, guardada) ? null : atual);
    } catch (erro) {
      console.error(erro);
      mensagem.textContent = 'O aparelho está sem espaço. Guarde a memória agora para não perder o texto.';
    }
    mostrar();
  }

  function aoDigitar() {
    mudar({ frase: frase.value, lugar: lugar.value, pessoas: pessoas.value });
  }

  async function escolherFoto() {
    const [arquivo] = campoFoto.files;
    campoFoto.value = '';
    if (!arquivo || preparando) return;
    preparando = true;
    mensagem.textContent = '';
    mostrar();
    try {
      const { cor, ...versoes } = await prepararImagem(arquivo);
      const chave = crypto.randomUUID();
      try {
        await armazem.guardarFotoNova(chave, versoes);
      } catch (erro) {
        console.error(erro);
        mensagem.textContent = 'O aparelho está sem espaço para a foto. Libere espaço e tente de novo.';
        return;
      }
      mudar({ foto_chave: chave, cor });
    } catch (erro) {
      console.warn(erro);
      mensagem.textContent = 'Não consegui abrir essa imagem. Tente uma foto em JPG ou PNG.';
    } finally {
      preparando = false;
      mostrar();
    }
  }

  function guardar(evento) {
    evento.preventDefault();
    if (preparando) return;
    const pronta = { ...atual, frase: limpar(atual.frase), lugar: limpar(atual.lugar), pessoas: separarPessoas(limpar(atual.pessoas)).join(', ') };
    if (!pronta.frase && !pronta.foto_chave) {
      mensagem.textContent = 'Escolha uma foto ou escreva uma frase.';
      frase.focus();
      return;
    }
    if (existe && iguais(pronta, guardada)) {
      descartar();
      app.avisar('Nada mudou neste dia.');
      return;
    }
    // O rascunho só sai depois que a memória entrou na fila.
    if (!app.registrar('guardar', { data, ...pronta })) return;
    armazem.mudarRascunho(data, null);
    atual = null;
    app.redesenhar();
    document.activeElement?.blur();
    app.avisar('Memória guardada.', () => app.verMemoria(data), 'Ver');
  }

  function apagar() {
    // O que não foi guardado sai junto. O "Desfazer" traz de volta o que estava guardado.
    atual = { ...guardada };
    app.apagarDia({ data, ...guardada });
  }

  function descartar() {
    armazem.mudarRascunho(data, null);
    atual = { ...guardada };
    mensagem.textContent = '';
    mostrar();
  }

  return {
    elemento,
    atualizar({ porDia, hoje }) {
      titulo.textContent = data === hoje ? 'Hoje' : data === somarDias(hoje, -1) ? 'Ontem' : maiuscula(semanaDe(data));
      apoio.textContent = data >= somarDias(hoje, -1) ? `${semanaDe(data)}, ${diaEMes(data)}` : dataLonga(data);
      setaProximo.disabled = data >= hoje;
      const memoria = porDia.get(data);
      const mudouAqui = !atual || iguais(atual, guardada);
      existe = Boolean(memoria);
      guardada = Object.fromEntries(CAMPOS.map((campo) => [campo, memoria?.[campo] ?? VAZIO[campo]]));
      const rascunho = armazem.lerRascunho(data);
      // O que está sendo escrito nunca é trocado pelo que chegou do servidor.
      if (mudouAqui) atual = { ...VAZIO, ...(rascunho ?? guardada) };
      mostrar();
    },
  };
}
